import {
  afterEach,
  beforeEach,
  describe,
  expect,
  jest,
  test,
} from "@jest/globals";
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { PostalCode } from "@zipnami/shared";
import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from "@testing-library/react-native";
import { renderRouter } from "expo-router/testing-library";
import path from "node:path";
import { AccessibilityInfo, Alert, Linking } from "react-native";
import { FAVORITES_STORAGE_KEY, type Favorite } from "../lib/favorites";
import { COLLECTION_STORAGE_KEY } from "../lib/prefecture-collection";

/*
 * The favorites, collection and area screens beyond what the Issue #191
 * acceptance test holds: what is announced, what is asked before something is
 * lost, and what a person is told when the device cannot keep their data.
 */

const tokyo: PostalCode = {
  postalCode: "1000001",
  addresses: [{ prefecture: "東京都", city: "千代田区", town: "千代田" }],
};

const removeTokyo = "郵便番号 100-0001 をお気に入りから外す";
const noteLabel = "郵便番号 100-0001 のメモ";
const saveLabel = "郵便番号 100-0001 のメモを保存";
const tokyoMapLink = "東京都千代田区千代田をGoogle マップで開く";

const settle = async (): Promise<void> => {
  await act(async () => {
    for (let turn = 0; turn < 40; turn += 1) await Promise.resolve();
  });
};

const open = async (initialUrl: string): Promise<void> => {
  await renderRouter(path.resolve(__dirname, "../app"), { initialUrl });
  await settle();
};

const storeFavorites = async (favorites: readonly Favorite[]) => {
  await AsyncStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(favorites));
};

const press = async (name: string): Promise<void> => {
  await fireEvent.press(screen.getByRole("button", { name }));
  await settle();
};

const saveIsDisabled = (): boolean =>
  screen.queryByRole("button", { name: saveLabel, disabled: true }) !== null;

/** The one alert shown, read as a screen reader does: all of its text. */
const alertText = (): string =>
  within(screen.getByRole("alert"))
    .getAllByText(/.+/)
    .map((element) => [element.props.children].flat().join(""))
    .join("。");

let announce: jest.SpiedFunction<
  typeof AccessibilityInfo.announceForAccessibility
>;
let alertSpy: jest.SpiedFunction<typeof Alert.alert>;

beforeEach(async () => {
  await AsyncStorage.clear();
  announce = jest
    .spyOn(AccessibilityInfo, "announceForAccessibility")
    .mockImplementation(() => undefined);
  alertSpy = jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
});

afterEach(() => {
  jest.restoreAllMocks();
});

/** Answers the confirmation the way the button with this text does. */
const answerConfirmation = async (text: string): Promise<void> => {
  const buttons = alertSpy.mock.calls.at(-1)?.[2] ?? [];
  const button = buttons.find((candidate) => candidate.text === text);
  if (button === undefined) throw new Error(`no ${text} in the confirmation`);
  await act(() => {
    button.onPress?.();
  });
  await settle();
};

describe("removing a favorite", () => {
  test("without a note happens at once and is announced", async () => {
    await storeFavorites([{ ...tokyo, note: "" }]);
    await open("/favorites");

    await press(removeTokyo);

    expect(alertSpy).not.toHaveBeenCalled();
    expect(screen.queryByLabelText("お気に入り 100-0001")).toBeNull();
    expect(announce).toHaveBeenCalledWith("お気に入りから外しました");
  });

  test("with a note asks first, because the note goes with it", async () => {
    await storeFavorites([{ ...tokyo, note: "皇居" }]);
    await open("/favorites");

    await press(removeTokyo);
    expect(alertSpy).toHaveBeenCalledTimes(1);
    await answerConfirmation("キャンセル");
    expect(screen.getByLabelText("お気に入り 100-0001")).toBeTruthy();
    expect(announce).not.toHaveBeenCalled();

    await press(removeTokyo);
    await answerConfirmation("外す");
    expect(screen.queryByLabelText("お気に入り 100-0001")).toBeNull();
  });
});

describe("a favorite's note", () => {
  beforeEach(async () => {
    await storeFavorites([{ ...tokyo, note: "皇居" }]);
    await open("/favorites");
  });

  test("can be saved only once it has been changed, and saving is announced", async () => {
    expect(saveIsDisabled()).toBe(true);

    await fireEvent.changeText(screen.getByLabelText(noteLabel), "春に行く");
    expect(saveIsDisabled()).toBe(false);
    await press(saveLabel);

    expect(saveIsDisabled()).toBe(true);
    expect(announce).toHaveBeenLastCalledWith("メモを保存しました");
    expect(screen.getByText("メモを保存しました")).toBeTruthy();
  });

  test("over the limit cannot be saved, says why, and stays in the field", async () => {
    const tooLong = "波".repeat(201);

    await fireEvent.changeText(screen.getByLabelText(noteLabel), tooLong);

    expect(saveIsDisabled()).toBe(true);
    expect(alertText()).toBe("メモは200文字までです。1文字減らしてください。");
    expect(screen.getByLabelText(noteLabel).props.value).toBe(tooLong);
  });
});

describe("a favorite's address", () => {
  test("that cannot be opened in a map is reported within its favorite", async () => {
    jest.spyOn(Linking, "openURL").mockRejectedValue(new Error("no handler"));
    await storeFavorites([{ ...tokyo, note: "" }]);
    await open("/favorites");

    await fireEvent.press(screen.getByRole("link", { name: tokyoMapLink }));

    const favorite = within(screen.getByLabelText("お気に入り 100-0001"));
    await waitFor(() => {
      expect(favorite.getByRole("alert")).toBeTruthy();
    });
    expect(alertText()).toContain("地図を開けませんでした");
    expect(announce).toHaveBeenLastCalledWith(
      expect.stringContaining("地図を開けませんでした"),
    );
  });
});

describe("a device that cannot keep the data", () => {
  const unreadable =
    "この端末に保存したデータを読み込めませんでした。いま追加した内容は、アプリを閉じると消えます。";
  const unsaved =
    "この端末に保存できませんでした。最後の変更は、アプリを閉じると消えます。";

  test.each(["/favorites", "/collection"])(
    "says on %s that the stored data could not be read",
    async (route) => {
      const getItem = jest.mocked(AsyncStorage.getItem);
      const original = getItem.getMockImplementation();
      if (original === undefined) throw new Error("no storage mock");
      getItem.mockImplementation(() =>
        Promise.reject(new Error("unavailable")),
      );
      try {
        await open(route);

        expect(alertText()).toBe(unreadable);
      } finally {
        getItem.mockImplementation(original);
      }
    },
  );

  test("says that a change could not be stored", async () => {
    await storeFavorites([{ ...tokyo, note: "" }]);
    await open("/favorites");
    expect(screen.queryByRole("alert")).toBeNull();

    jest
      .mocked(AsyncStorage.setItem)
      .mockImplementationOnce(() => Promise.reject(new Error("disk full")));
    await press(removeTokyo);

    expect(alertText()).toBe(unsaved);
  });
});

describe("the favorites screen", () => {
  test("says how to add one when there is none", async () => {
    await open("/favorites");

    expect(screen.getByText(/まだお気に入りはありません/)).toBeTruthy();
  });
});

describe("the collection screen", () => {
  test("shows each region's own progress", async () => {
    await AsyncStorage.setItem(
      COLLECTION_STORAGE_KEY,
      JSON.stringify(["13", "14", "27"]),
    );
    await open("/collection");

    expect(
      screen.getByRole("header", { name: "関東地方 7のうち2" }),
    ).toBeTruthy();
    expect(
      screen.getByRole("header", { name: "四国地方 4のうち0" }),
    ).toBeTruthy();
  });
});

describe("the choice of area", () => {
  test("marks the chosen area and stays on the screen", async () => {
    await open("/area");

    await fireEvent.press(screen.getByRole("radio", { name: "中部地方" }));
    await settle();

    expect(
      screen
        .getAllByRole("radio", { checked: true })
        .map((radio) => String(radio.props.accessibilityLabel)),
    ).toEqual(["中部地方"]);
  });
});
