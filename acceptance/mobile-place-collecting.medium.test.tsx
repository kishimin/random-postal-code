import {
  afterEach,
  beforeEach,
  describe,
  expect,
  jest,
  test,
} from "@jest/globals";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from "@testing-library/react-native";
import { router } from "expo-router";
import { renderRouter } from "expo-router/testing-library";
import path from "node:path";
import { Linking, Platform } from "react-native";

/*
 * Acceptance test for Issue #191, the app half: favorites with notes,
 * generating from a region or prefecture, and the prefecture collection. The
 * API half is random-postal-code-area.medium.test.ts.
 *
 * Each test name states the criterion it holds. The app's own route directory
 * is rendered through Expo Router's testing library, once as iOS and once as
 * Android (ADR-0082), as in Issue #14's test. `fetch` answers like
 * `GET /api/random`, and device storage is the mock AsyncStorage ships, which
 * keeps what is written for the whole file, so a restart is an unmount
 * followed by a fresh render.
 *
 * How a person finds things
 * -------------------------
 * Everything is found by role and accessible name, which is also what
 * VoiceOver and TalkBack go by: a control without either fails here.
 *
 * - Start screen: the current result and each history entry have a button
 *   「郵便番号 100-0001 をお気に入りに追加」, which becomes
 *   「…をお気に入りから外す」. Links lead to 「お気に入り」, to
 *   「都道府県コレクション」, and to the choice of area, whose name carries the
 *   area chosen now, 「生成する範囲 日本全国」.
 * - Favorites: an area 「お気に入りの一覧」 with one labelled entry
 *   「お気に入り 100-0001」 for each, holding a text field for its note, a
 *   button that saves it, and the addresses as map links.
 * - Choice of area: one radio button for each area.
 * - Collection: how many of 47, and one labelled entry per prefecture.
 *
 * What this test deliberately does not pin
 * ----------------------------------------
 * - The keys and format of what is stored, except the history of the app
 *   version before this Issue, which is input here: a device that updates
 *   already holds it.
 * - Colours and layout. They are checked by eye. Only that a collected
 *   prefecture reads differently as text is held.
 * - The wording of the privacy documents, which is reviewed, not tested.
 */

jest.mock("@react-native-async-storage/async-storage", () =>
  // jest.mock factories are hoisted above the imports, so they require.
  require("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);

const apiBaseUrl = "https://api.zipnami-acceptance.example";
process.env.EXPO_PUBLIC_API_BASE_URL = apiBaseUrl;

const appDirectory = path.resolve(
  __dirname,
  "..",
  "apps",
  "mobile",
  "src",
  "app",
);

const currentResultLabel = "今回の結果";
const historyLabel = "生成の履歴";
const favoritesLabel = "お気に入りの一覧";
const favoritesLink = "お気に入り";
const collectionLink = "都道府県コレクション";
const allOfJapan = "日本全国";
const generateLabels = /^(?:ランダム生成する|もう一度、波に乗る|再試行する)$/;

/** What the version before this Issue stores its history under. */
const previousVersionHistoryKey = "zipnami.generation-history.v1";

type Address = { prefecture: string; city: string; town: string };
type Result = { postalCode: string; addresses: Address[] };

const tokyo: Result = {
  postalCode: "1000001",
  addresses: [{ prefecture: "東京都", city: "千代田区", town: "千代田" }],
};
const osaka: Result = {
  postalCode: "5300001",
  addresses: [{ prefecture: "大阪府", city: "大阪市北区", town: "梅田" }],
};
/** One postal code with an address in each of two prefectures. */
const aichiAndMie: Result = {
  postalCode: "4980000",
  addresses: [
    { prefecture: "愛知県", city: "弥富市", town: "" },
    { prefecture: "三重県", city: "桑名郡木曽岬町", town: "" },
  ],
};

const numberedInOkinawa = (index: number): Result => ({
  postalCode: `90000${String(index).padStart(2, "0")}`,
  addresses: [
    { prefecture: "沖縄県", city: "那覇市", town: `テスト町${String(index)}` },
  ],
});

const code = (result: Result): string =>
  `${result.postalCode.slice(0, 3)}-${result.postalCode.slice(3)}`;
const addName = (result: Result): string =>
  `郵便番号 ${code(result)} をお気に入りに追加`;
const removeName = (result: Result): string =>
  `郵便番号 ${code(result)} をお気に入りから外す`;
const mapLinkName = ({ prefecture, city, town }: Address): string =>
  `${prefecture}${city}${town}をGoogle マップで開く`;

const answer = (result: Result): Response =>
  new Response(JSON.stringify(result), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });

const offline = (): Error => new TypeError("Network request failed");

const queueFetch = (
  ...outcomes: Array<Result | Error>
): jest.Mock<typeof fetch> => {
  const mock = jest.fn<typeof fetch>();
  for (const outcome of outcomes) {
    mock.mockImplementationOnce(() =>
      outcome instanceof Error
        ? Promise.reject(outcome)
        : Promise.resolve(answer(outcome)),
    );
  }
  globalThis.fetch = mock;
  return mock;
};

const requestedUrls = (mock: jest.Mock<typeof fetch>): URL[] =>
  mock.mock.calls.map(
    ([input]) => new URL(input instanceof Request ? input.url : String(input)),
  );

/** Lets pending promise callbacks, such as a storage read or write, run. */
const settle = async (): Promise<void> => {
  await act(async () => {
    for (let turn = 0; turn < 40; turn += 1) await Promise.resolve();
  });
};

const start = async (): Promise<void> => {
  await renderRouter(appDirectory, { initialUrl: "/" });
  await settle();
};

const restart = async (): Promise<void> => {
  await settle();
  await screen.unmount();
  await start();
};

const press = async (
  role: "button" | "link" | "radio",
  name: string | RegExp,
): Promise<void> => {
  await fireEvent.press(screen.getByRole(role, { name }));
  await settle();
};

/** Back to the start screen from whichever screen is shown. */
const backToStart = async (): Promise<void> => {
  if (screen.getPathname() !== "/") {
    await act(async () => {
      router.back();
    });
    await settle();
  }
  expect(screen.getPathname()).toBe("/");
};

const generate = async (result: Result): Promise<void> => {
  await press("button", generateLabels);
  await waitFor(() => {
    expect(
      within(screen.getByLabelText(currentResultLabel)).getByText(
        `〒${code(result)}`,
      ),
    ).toBeTruthy();
  });
  await settle();
};

const current = () => within(screen.getByLabelText(currentResultLabel));
const history = () => within(screen.getByLabelText(historyLabel));

const addCurrent = async (result: Result): Promise<void> => {
  await fireEvent.press(
    current().getByRole("button", { name: addName(result) }),
  );
  await settle();
};

const openFavorites = async (): Promise<void> => {
  await press("link", favoritesLink);
};

/** The favorites shown, by the postal code each entry is labelled with. */
const favoriteCodes = (): string[] =>
  within(screen.getByLabelText(favoritesLabel))
    .queryAllByLabelText(/^お気に入り \d{3}-\d{4}$/)
    .map((entry) =>
      String(entry.props.accessibilityLabel).replace("お気に入り ", ""),
    );

const favorite = (result: Result) =>
  within(screen.getByLabelText(`お気に入り ${code(result)}`));

const noteField = (result: Result) =>
  favorite(result).getByLabelText(`郵便番号 ${code(result)} のメモ`);

const typeNote = async (result: Result, note: string): Promise<void> => {
  await fireEvent.changeText(noteField(result), note);
  await settle();
};

const saveNote = async (result: Result): Promise<void> => {
  await fireEvent.press(
    favorite(result).getByRole("button", {
      name: `郵便番号 ${code(result)} のメモを保存`,
    }),
  );
  await settle();
};

const savedNoteAfterRestart = async (result: Result): Promise<string> => {
  await restart();
  await openFavorites();
  return String(noteField(result).props.value);
};

const chooseArea = async (name: string): Promise<void> => {
  await press("link", /^生成する範囲 /);
  await press("radio", name);
  await backToStart();
};

/** The number of prefectures the collection screen reports, out of 47. */
const collectedCount = (): number => {
  const [, count] =
    /47都道府県のうち(\d+)/.exec(
      String(
        screen.getByLabelText(/^47都道府県のうち\d+/).props.accessibilityLabel,
      ),
    ) ?? [];
  return Number(count);
};

const collected = (): string[] =>
  screen
    .queryAllByLabelText(/^\S+[都道府県] 出た$/)
    .map((entry) =>
      String(entry.props.accessibilityLabel).replace(" 出た", ""),
    );

const notCollected = (): string[] =>
  screen
    .queryAllByLabelText(/^\S+[都道府県] まだ出ていない$/)
    .map((entry) =>
      String(entry.props.accessibilityLabel).replace(" まだ出ていない", ""),
    );

const originalFetch = globalThis.fetch;

beforeEach(async () => {
  await AsyncStorage.clear();
  jest.spyOn(Linking, "canOpenURL").mockResolvedValue(true);
  jest.spyOn(Linking, "openURL").mockResolvedValue(true);
});

afterEach(() => {
  globalThis.fetch = originalFetch;
  jest.restoreAllMocks();
});

describe(`Issue #191 on ${Platform.OS}: favorites with notes`, () => {
  test("the current result can be added to favorites and removed again", async () => {
    queueFetch(tokyo);
    await start();
    await generate(tokyo);

    await addCurrent(tokyo);
    await openFavorites();
    expect(favoriteCodes()).toEqual([code(tokyo)]);
    await backToStart();

    await fireEvent.press(
      current().getByRole("button", { name: removeName(tokyo) }),
    );
    await settle();
    expect(
      current().getByRole("button", { name: addName(tokyo) }),
    ).toBeTruthy();
    await openFavorites();
    expect(favoriteCodes()).toEqual([]);
  });

  test("a history entry can be added to favorites, and a favorite removed on the favorites screen", async () => {
    queueFetch(tokyo, osaka);
    await start();
    await generate(tokyo);
    await generate(osaka);

    await fireEvent.press(
      history().getByRole("button", { name: addName(tokyo) }),
    );
    await settle();
    await openFavorites();
    expect(favoriteCodes()).toEqual([code(tokyo)]);

    await fireEvent.press(
      favorite(tokyo).getByRole("button", { name: removeName(tokyo) }),
    );
    await settle();
    expect(favoriteCodes()).toEqual([]);

    await restart();
    await openFavorites();
    expect(favoriteCodes()).toEqual([]);
  });

  test("a postal code that is already a favorite is not added a second time", async () => {
    queueFetch(tokyo, osaka, tokyo);
    await start();
    await generate(tokyo);
    await addCurrent(tokyo);
    await generate(osaka);
    await generate(tokyo);

    // Drawn again, it is already a favorite wherever it is shown.
    expect(screen.queryAllByRole("button", { name: addName(tokyo) })).toEqual(
      [],
    );
    expect(
      current().getByRole("button", { name: removeName(tokyo) }),
    ).toBeTruthy();
    await openFavorites();
    expect(favoriteCodes()).toEqual([code(tokyo)]);
  });

  test("a note can be written, changed and cleared, and is still there after a restart", async () => {
    queueFetch(tokyo);
    await start();
    await generate(tokyo);
    await addCurrent(tokyo);
    await openFavorites();

    await typeNote(tokyo, "皇居のまわりを歩く");
    await saveNote(tokyo);
    expect(await savedNoteAfterRestart(tokyo)).toBe("皇居のまわりを歩く");

    await typeNote(tokyo, "春に行く");
    await saveNote(tokyo);
    expect(await savedNoteAfterRestart(tokyo)).toBe("春に行く");

    await typeNote(tokyo, "");
    await saveNote(tokyo);
    expect(await savedNoteAfterRestart(tokyo)).toBe("");
    expect(favoriteCodes()).toEqual([code(tokyo)]);
  });

  test("a note of 200 characters is kept whole, and a longer one is never stored", async () => {
    const longest = "波".repeat(200);
    queueFetch(tokyo);
    await start();
    await generate(tokyo);
    await addCurrent(tokyo);
    await openFavorites();

    await typeNote(tokyo, longest);
    await saveNote(tokyo);
    expect(await savedNoteAfterRestart(tokyo)).toBe(longest);

    await typeNote(tokyo, `${longest}超`);
    await saveNote(tokyo);
    expect(await savedNoteAfterRestart(tokyo)).toBe(longest);
  });

  test("favorites and their notes outlive a restart and the 20-entry history", async () => {
    const later = Array.from({ length: 20 }, (_, index) =>
      numberedInOkinawa(index + 1),
    );
    queueFetch(tokyo, ...later);
    await start();
    await generate(tokyo);
    await addCurrent(tokyo);
    await openFavorites();
    await typeNote(tokyo, "最初の一枚");
    await saveNote(tokyo);
    await backToStart();

    for (const result of later) await generate(result);
    expect(history().queryByText(`〒${code(tokyo)}`)).toBeNull();

    expect(await savedNoteAfterRestart(tokyo)).toBe("最初の一枚");
    expect(favoriteCodes()).toEqual([code(tokyo)]);
  });

  test("each address of a favorite opens in Google Maps", async () => {
    queueFetch(aichiAndMie);
    await start();
    await generate(aichiAndMie);
    await addCurrent(aichiAndMie);
    await restart();
    await openFavorites();

    for (const address of aichiAndMie.addresses) {
      await fireEvent.press(
        favorite(aichiAndMie).getByRole("link", { name: mapLinkName(address) }),
      );
      await settle();
      const opened = new URL(
        String(jest.mocked(Linking.openURL).mock.calls.at(-1)?.[0]),
      );
      expect(`${opened.origin}${opened.pathname}`).toBe(
        "https://www.google.com/maps/search/",
      );
      expect(opened.searchParams.get("query")).toBe(
        `${address.prefecture}${address.city}${address.town}`,
      );
    }
  });
});

describe(`Issue #191 on ${Platform.OS}: generating from an area`, () => {
  test("all of Japan is the default, and all of Japan, 8 regions and 47 prefectures are offered", async () => {
    const request = queueFetch(tokyo);
    await start();
    await generate(tokyo);
    expect(requestedUrls(request).map((url) => url.href)).toEqual([
      `${apiBaseUrl}/api/random`,
    ]);

    await press("link", `生成する範囲 ${allOfJapan}`);

    expect(screen.getAllByRole("radio")).toHaveLength(1 + 8 + 47);
    expect(screen.getAllByRole("radio", { checked: true })).toHaveLength(1);
    expect(
      screen.getByRole("radio", { name: allOfJapan, checked: true }),
    ).toBeTruthy();
  });

  test.each([
    ["東京都", "13"],
    ["北海道", "01"],
    ["北海道地方", "hokkaido"],
    ["関東地方", "kanto"],
    ["九州・沖縄地方", "kyushu-okinawa"],
  ])(
    "with %s chosen, the app asks the API for that area and says which it is",
    async (name, area) => {
      const request = queueFetch(tokyo);
      await start();

      await chooseArea(name);
      expect(
        screen.getByRole("link", { name: `生成する範囲 ${name}` }),
      ).toBeTruthy();
      await generate(tokyo);

      expect(requestedUrls(request).map((url) => url.href)).toEqual([
        `${apiBaseUrl}/api/random?area=${area}`,
      ]);
    },
  );

  test("all of Japan can be chosen again", async () => {
    const request = queueFetch(tokyo, osaka);
    await start();

    await chooseArea("東京都");
    await generate(tokyo);
    await chooseArea(allOfJapan);
    await generate(osaka);

    expect(requestedUrls(request).map((url) => url.search)).toEqual([
      "?area=13",
      "",
    ]);
  });

  test("the result shows every address, also one outside the chosen area", async () => {
    queueFetch(aichiAndMie);
    await start();
    await chooseArea("三重県");
    await generate(aichiAndMie);

    for (const address of aichiAndMie.addresses) {
      expect(
        current().getByRole("link", { name: mapLinkName(address) }),
      ).toBeTruthy();
    }
  });
});

describe(`Issue #191 on ${Platform.OS}: the prefecture collection`, () => {
  test("shows how many of the 47 prefectures have come up and which have not", async () => {
    queueFetch(tokyo);
    await start();
    await press("link", collectionLink);
    expect(collectedCount()).toBe(0);
    expect(collected()).toEqual([]);
    expect(new Set(notCollected()).size).toBe(47);

    await backToStart();
    await generate(tokyo);
    await press("link", collectionLink);

    expect(collectedCount()).toBe(1);
    expect(collected()).toEqual(["東京都"]);
    expect(notCollected()).toHaveLength(46);
    expect(notCollected()).not.toContain("東京都");
  });

  test("a result marks every prefecture it belongs to, and a failed request marks none", async () => {
    queueFetch(aichiAndMie, offline());
    await start();
    await generate(aichiAndMie);
    await press("button", generateLabels);
    await waitFor(() => {
      expect(screen.getByRole("alert")).toBeTruthy();
    });

    await press("link", collectionLink);

    expect(collectedCount()).toBe(2);
    expect([...collected()].sort()).toEqual(["三重県", "愛知県"].sort());
  });

  test("outlives a restart and does not shrink when results leave the history", async () => {
    const later = Array.from({ length: 20 }, (_, index) =>
      numberedInOkinawa(index + 1),
    );
    queueFetch(tokyo, ...later);
    await start();
    await generate(tokyo);
    for (const result of later) await generate(result);
    expect(history().queryByText(`〒${code(tokyo)}`)).toBeNull();

    await restart();
    await press("link", collectionLink);

    expect([...collected()].sort()).toEqual(["東京都", "沖縄県"].sort());
    expect(collectedCount()).toBe(2);
  });

  test("counts what the history already held when the app was updated, and keeps it once it has left the history", async () => {
    await AsyncStorage.setItem(
      previousVersionHistoryKey,
      JSON.stringify([osaka, tokyo]),
    );
    const later = Array.from({ length: 20 }, (_, index) =>
      numberedInOkinawa(index + 1),
    );
    queueFetch(...later);
    await start();
    await press("link", collectionLink);
    expect([...collected()].sort()).toEqual(["大阪府", "東京都"].sort());

    await backToStart();
    for (const result of later) await generate(result);
    await restart();
    await press("link", collectionLink);

    expect([...collected()].sort()).toEqual(
      ["大阪府", "東京都", "沖縄県"].sort(),
    );
  });

  test("a collected prefecture reads differently from an uncollected one in visible text, not only in colour", async () => {
    queueFetch(tokyo);
    await start();
    await generate(tokyo);
    await press("link", collectionLink);

    const visible = (label: string): string =>
      within(screen.getByLabelText(label))
        .getAllByText(/.+/)
        .map((element) => [element.props.children].flat().join(""))
        .join("|");
    const tokyoText = visible("東京都 出た").replace("東京都", "");
    const osakaText = visible("大阪府 まだ出ていない").replace("大阪府", "");

    expect(tokyoText).not.toBe(osakaText);
  });
});

describe(`Issue #191 on ${Platform.OS}: what holds for all three`, () => {
  test("favorites, notes and the collection are never sent: every request is a bodiless GET of /api/random with at most an area", async () => {
    const request = queueFetch(tokyo, osaka);
    await start();
    await generate(tokyo);
    await addCurrent(tokyo);
    await openFavorites();
    await typeNote(tokyo, "ひみつのメモ");
    await saveNote(tokyo);
    await restart();
    await press("link", collectionLink);
    await backToStart();
    await chooseArea("大阪府");
    await generate(osaka);

    expect(request).toHaveBeenCalledTimes(2);
    expect(requestedUrls(request).map((url) => url.href)).toEqual([
      `${apiBaseUrl}/api/random`,
      `${apiBaseUrl}/api/random?area=27`,
    ]);
    for (const [input, init] of request.mock.calls) {
      const method =
        input instanceof Request ? input.method : (init?.method ?? "GET");
      expect(method.toUpperCase()).toBe("GET");
      expect(init?.body ?? undefined).toBeUndefined();
      expect(JSON.stringify(init?.headers ?? {})).not.toContain("ひみつ");
    }
  });

  test.each<[string, () => Promise<string | null>]>([
    [
      "the storage cannot be read",
      () => Promise.reject(new Error("storage unavailable")),
    ],
    ["what is stored is not JSON", () => Promise.resolve("{not json")],
    [
      "what is stored has an unexpected shape",
      () => Promise.resolve(JSON.stringify([{ unexpected: true }, null, 3])),
    ],
  ])("a person can still generate when %s", async (_, read) => {
    // Put back by hand: the library's mock is not a spy, so
    // jest.restoreAllMocks() would leave the replacement in place.
    const getItem = jest.mocked(AsyncStorage.getItem);
    const original = getItem.getMockImplementation();
    if (original === undefined) throw new Error("no storage mock");
    getItem.mockImplementation(read);
    try {
      queueFetch(tokyo);
      await start();

      await generate(tokyo);
      await addCurrent(tokyo);
      await openFavorites();
      expect(favoriteCodes()).toEqual([code(tokyo)]);
      await backToStart();
      await press("link", collectionLink);
      expect(collected()).toEqual(["東京都"]);
    } finally {
      getItem.mockImplementation(original);
    }
  });
});
