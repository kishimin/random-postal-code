import {
  afterEach,
  beforeEach,
  describe,
  expect,
  jest,
  test,
} from "@jest/globals";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { fireEvent, screen, within } from "@testing-library/react-native";
import { renderRouter } from "expo-router/testing-library";
import path from "node:path";
import { Linking } from "react-native";

/*
 * Acceptance test for Issue #196, the app half: a person can share the
 * current result on X, on Android and iOS.
 *
 * Leaving the app is observed where it happens, at React Native's Linking,
 * as Issue #14's test does for the map. What is held is the address of X's
 * Web Intent and which place and site it carries. The sentence around them is
 * copy that may change, so it is not held here. Whether the X app or the
 * browser answers the link is the device's choice and is checked on one.
 *
 * The app's own route directory is rendered through Expo Router's testing
 * library under both jest-expo presets, as in Issues #13 and #14.
 */

jest.mock("@react-native-async-storage/async-storage", () =>
  // jest.mock factories are hoisted above the imports, so they require.
  require("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);

process.env.EXPO_PUBLIC_API_BASE_URL = "https://api.zipnami-acceptance.example";

const appDirectory = path.resolve(
  __dirname,
  "..",
  "apps",
  "mobile",
  "src",
  "app",
);

// Two addresses that share a prefecture and a city but not a town.
const honjo = {
  postalCode: "3670030",
  addresses: [
    { prefecture: "埼玉県", city: "本庄市", town: "朝日町" },
    { prefecture: "埼玉県", city: "本庄市", town: "早稲田の杜" },
  ],
};
const sapporo = {
  postalCode: "0640941",
  addresses: [{ prefecture: "北海道", city: "札幌市中央区", town: "旭ケ丘" }],
};

const shareName = /X.*共有/;
const originalFetch = globalThis.fetch;

const currentResult = () => screen.getByLabelText("今回の結果");

const generate = async (actionName: string, displayed: string) => {
  await fireEvent.press(screen.getByRole("button", { name: actionName }));
  await within(currentResult()).findByText(displayed);
};

const share = () =>
  fireEvent.press(
    within(currentResult()).getByRole("link", { name: shareName }),
  );

const openedUrls = () =>
  jest.mocked(Linking.openURL).mock.calls.map(([url]) => url);

beforeEach(async () => {
  await AsyncStorage.clear();
  const answers = [honjo, sapporo];
  globalThis.fetch = jest.fn<typeof fetch>(() =>
    Promise.resolve(
      new Response(JSON.stringify(answers.shift() ?? sapporo), { status: 200 }),
    ),
  );
  jest.spyOn(Linking, "openURL").mockResolvedValue(true);
  await renderRouter(appDirectory);
  await screen.findByRole("button", { name: "ランダム生成する" });
});

afterEach(() => {
  globalThis.fetch = originalFetch;
  jest.restoreAllMocks();
});

describe("Issue #196: sharing the current result on X from the app", () => {
  test("there is nothing to share before there is a result", () => {
    expect(screen.queryByRole("link", { name: shareName })).toBeNull();
  });

  test("opens X's composer with the postal code, the shared address and a link to Zipnami, only when it is chosen", async () => {
    await generate("ランダム生成する", "〒367-0030");
    expect(openedUrls()).toEqual([]);

    await share();

    expect(openedUrls()).toHaveLength(1);
    const composer = new URL(openedUrls()[0] ?? "");
    expect(`${composer.origin}${composer.pathname}`).toBe(
      "https://x.com/intent/tweet",
    );
    const text = composer.searchParams.get("text") ?? "";
    expect(text).toContain("367-0030");
    expect(text).toContain("埼玉県本庄市");
    // A town that only one of the addresses has would name the wrong place.
    expect(text).not.toContain("朝日町");
    expect(text).not.toContain("早稲田の杜");
    expect(new URL(composer.searchParams.get("url") ?? "").origin).toBe(
      "https://zipnami.pages.dev",
    );
  });

  test("generating again shares the new result", async () => {
    await generate("ランダム生成する", "〒367-0030");
    await generate("もう一度、波に乗る", "〒064-0941");

    await share();

    const text = new URL(openedUrls()[0] ?? "").searchParams.get("text") ?? "";
    expect(text).toContain("064-0941");
    expect(text).toContain("北海道札幌市中央区旭ケ丘");
    expect(text).not.toContain("367-0030");
  });

  test("says so when X cannot be opened, and keeps the result", async () => {
    await generate("ランダム生成する", "〒367-0030");
    jest
      .mocked(Linking.openURL)
      .mockRejectedValue(new Error("No Activity found to handle Intent"));

    await share();

    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(within(currentResult()).getByText("〒367-0030")).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "もう一度、波に乗る" }),
    ).toBeEnabled();
  });
});
