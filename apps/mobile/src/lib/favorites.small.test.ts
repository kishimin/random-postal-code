import type { PostalCode } from "@zipnami/shared";
import { describe, expect, test } from "vitest";
import {
  addFavorite,
  findFavorite,
  isNoteTooLong,
  noteLength,
  parseStoredFavorites,
  removeFavorite,
  writeNote,
} from "./favorites";

const tokyo: PostalCode = {
  postalCode: "1000001",
  addresses: [{ prefecture: "東京都", city: "千代田区", town: "千代田" }],
};
const osaka: PostalCode = {
  postalCode: "5300001",
  addresses: [{ prefecture: "大阪府", city: "大阪市北区", town: "梅田" }],
};

describe("addFavorite", () => {
  test("puts the newest first, with an empty note", () => {
    expect(addFavorite(addFavorite([], tokyo), osaka)).toEqual([
      { ...osaka, note: "" },
      { ...tokyo, note: "" },
    ]);
  });

  test("keeps the one that is there, with its note, when added again", () => {
    const favorites = writeNote(addFavorite([], tokyo), "1000001", "皇居");

    expect(addFavorite(favorites, tokyo)).toEqual([{ ...tokyo, note: "皇居" }]);
  });
});

describe("removeFavorite", () => {
  test("removes only the postal code it names", () => {
    const favorites = addFavorite(addFavorite([], tokyo), osaka);

    expect(removeFavorite(favorites, "5300001")).toEqual([
      { ...tokyo, note: "" },
    ]);
  });
});

describe("findFavorite", () => {
  test("finds a favorite by its postal code, and nothing for another", () => {
    const favorites = addFavorite([], tokyo);

    expect(findFavorite(favorites, "1000001")).toEqual({ ...tokyo, note: "" });
    expect(findFavorite(favorites, "5300001")).toBeUndefined();
  });
});

describe("writeNote", () => {
  const favorites = addFavorite(addFavorite([], tokyo), osaka);

  test("writes, changes and clears the note of one favorite", () => {
    const written = writeNote(favorites, "1000001", "春に行く");
    expect(written.map(({ note }) => note)).toEqual(["", "春に行く"]);

    const changed = writeNote(written, "1000001", "秋に行く");
    expect(changed.map(({ note }) => note)).toEqual(["", "秋に行く"]);

    const cleared = writeNote(changed, "1000001", "");
    expect(cleared.map(({ note }) => note)).toEqual(["", ""]);
  });

  test("leaves the note as it was when the new one is over the limit", () => {
    const written = writeNote(favorites, "1000001", "春に行く");

    expect(writeNote(written, "1000001", "波".repeat(201))).toEqual(written);
  });
});

describe("the note limit", () => {
  test.each([
    ["200 characters", "波".repeat(200), 200, false],
    ["201 characters", "波".repeat(201), 201, true],
    // One emoji is one character to a person but two UTF-16 units.
    ["200 emoji", "🌊".repeat(200), 200, false],
    ["201 emoji", "🌊".repeat(201), 201, true],
  ])("counts %s as a person does", (_, note, length, tooLong) => {
    expect(noteLength(note)).toBe(length);
    expect(isNoteTooLong(note)).toBe(tooLong);
  });
});

describe("parseStoredFavorites", () => {
  test("restores what was stored, in order, with the notes", () => {
    const favorites = writeNote(
      addFavorite(addFavorite([], tokyo), osaka),
      "1000001",
      "皇居",
    );

    expect(parseStoredFavorites(JSON.stringify(favorites))).toEqual(favorites);
  });

  test.each([
    ["nothing is stored", null],
    ["the text is not JSON", "{not json"],
    ["the JSON is not a list", JSON.stringify({ postalCode: "1000001" })],
  ])("is empty when %s", (_, stored) => {
    expect(parseStoredFavorites(stored)).toEqual([]);
  });

  // Unlike the history, a favorite was chosen and written on by hand, so one
  // damaged entry must not take the others with it.
  test("keeps a place whose note cannot be read, without the note", () => {
    const stored = JSON.stringify([{ ...osaka, note: 5 }, tokyo]);

    expect(parseStoredFavorites(stored)).toEqual([
      { ...osaka, note: "" },
      { ...tokyo, note: "" },
    ]);
  });

  test("drops only the entries that cannot be read", () => {
    const stored = JSON.stringify([
      { postalCode: "12", addresses: [], note: "" },
      null,
      { ...tokyo, note: "皇居" },
    ]);

    expect(parseStoredFavorites(stored)).toEqual([{ ...tokyo, note: "皇居" }]);
  });

  test("keeps the first of two entries for one postal code", () => {
    const stored = JSON.stringify([
      { ...tokyo, note: "新しい" },
      { ...tokyo, note: "古い" },
    ]);

    expect(parseStoredFavorites(stored)).toEqual([
      { ...tokyo, note: "新しい" },
    ]);
  });
});
