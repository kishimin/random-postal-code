import { describe, expect, test } from "vitest";
import { areaName } from "./area-name";

describe("areaName", () => {
  test("is all of Japan when no area is chosen", () => {
    expect(areaName(undefined)).toBe("日本全国");
  });

  test.each([
    ["13", "東京都"],
    ["01", "北海道"],
    ["hokkaido", "北海道地方"],
    ["kyushu-okinawa", "九州・沖縄地方"],
  ] as const)("names %s as %s", (area, name) => {
    expect(areaName(area)).toBe(name);
  });
});
