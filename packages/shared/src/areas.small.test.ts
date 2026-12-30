import { describe, expect, test } from "vitest";
import {
  areaSchema,
  prefectureNamesIn,
  prefectures,
  regions,
} from "./index.ts";

describe("regions and prefectures", () => {
  test("lists the 47 prefectures once each, in JIS X 0401 order", () => {
    expect(prefectures.map((prefecture) => prefecture.code)).toEqual(
      Array.from({ length: 47 }, (_, index) =>
        String(index + 1).padStart(2, "0"),
      ),
    );
    expect(new Set(prefectures.map((prefecture) => prefecture.name)).size).toBe(
      47,
    );
  });

  test("groups them into the 8 regions Issue #191 defines, by name and size", () => {
    expect(
      regions.map((region) => [
        region.id,
        region.name,
        region.prefectures.length,
      ]),
    ).toEqual([
      ["hokkaido", "北海道地方", 1],
      ["tohoku", "東北地方", 6],
      ["kanto", "関東地方", 7],
      ["chubu", "中部地方", 9],
      ["kinki", "近畿地方", 7],
      ["chugoku", "中国地方", 5],
      ["shikoku", "四国地方", 4],
      ["kyushu-okinawa", "九州・沖縄地方", 8],
    ]);
  });

  test("names a region apart from the prefecture of the same name", () => {
    const names = [...regions, ...prefectures].map((area) => area.name);

    expect(new Set(names).size).toBe(names.length);
  });
});

describe("areaSchema", () => {
  test.each(["01", "13", "47", "hokkaido", "kyushu-okinawa"])(
    "accepts %j",
    (area) => {
      expect(areaSchema.safeParse(area).success).toBe(true);
    },
  );

  test.each([
    "",
    "0",
    "1",
    "00",
    "48",
    "013",
    "東京都",
    "Kanto",
    "constructor",
  ])("rejects %j", (area) => {
    expect(areaSchema.safeParse(area).success).toBe(false);
  });
});

describe("prefectureNamesIn", () => {
  test("gives the one prefecture a prefecture code stands for", () => {
    expect([...prefectureNamesIn("13")]).toEqual(["東京都"]);
  });

  test("gives every prefecture of a region", () => {
    expect([...prefectureNamesIn("shikoku")]).toEqual([
      "徳島県",
      "香川県",
      "愛媛県",
      "高知県",
    ]);
  });
});
