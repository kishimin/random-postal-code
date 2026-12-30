import type { PostalCode } from "@zipnami/shared";
import { describe, expect, test } from "vitest";
import { collect, parseStoredCollection } from "./prefecture-collection";

const inPrefectures = (
  ...names: [string, ...string[]]
): PostalCode["addresses"] => {
  const [first, ...rest] = names;
  const address = (prefecture: string) => ({
    prefecture,
    city: "市",
    town: "町",
  });
  return [address(first), ...rest.map(address)];
};
const resultIn = (...names: [string, ...string[]]): PostalCode => ({
  postalCode: "4980000",
  addresses: inPrefectures(...names),
});

describe("collect", () => {
  test("adds the prefecture of a result", () => {
    expect(collect([], [resultIn("東京都")])).toEqual(["13"]);
  });

  test("adds every prefecture a result has an address in, once each", () => {
    expect(collect(["13"], [resultIn("愛知県", "三重県", "愛知県")])).toEqual([
      "13",
      "23",
      "24",
    ]);
  });

  test("gives back the same collection when nothing is new, so nothing is redrawn", () => {
    const collected = ["13", "27"] as const;

    expect(collect(collected, [resultIn("大阪府"), resultIn("東京都")])).toBe(
      collected,
    );
  });

  test("ignores a prefecture that is not one of the 47", () => {
    expect(collect([], [resultIn("Tokyo")])).toEqual([]);
  });
});

describe("parseStoredCollection", () => {
  test("restores what was stored", () => {
    expect(parseStoredCollection(JSON.stringify(["13", "27"]))).toEqual([
      "13",
      "27",
    ]);
  });

  test.each([
    ["nothing is stored", null],
    ["the text is not JSON", "{not json"],
    ["the JSON is not a list", JSON.stringify("13")],
  ])("is empty when %s", (_, stored) => {
    expect(parseStoredCollection(stored)).toEqual([]);
  });

  test("keeps each known prefecture once and drops everything else", () => {
    expect(
      parseStoredCollection(
        JSON.stringify(["13", "48", "kanto", 27, null, "13", "47"]),
      ),
    ).toEqual(["13", "47"]);
  });
});
