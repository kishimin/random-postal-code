import { describe, expect, test } from "vitest";
import { shareOnXHref, type PostalCode } from "./index.ts";

const tokyo: PostalCode = {
  postalCode: "1000001",
  addresses: [{ prefecture: "東京都", city: "千代田区", town: "千代田" }],
};

const parametersOf = (result: PostalCode) => {
  const query = shareOnXHref(result).split("?")[1] ?? "";
  return Object.fromEntries(
    query.split("&").map((pair) => {
      const [name, value] = pair.split("=");
      return [name, decodeURIComponent(value ?? "")];
    }),
  );
};

// Issue #196, docs/ui-design.md section 5.3.
describe("shareOnXHref", () => {
  test("fills X's composer with the place, Zipnami's address and its hashtag", () => {
    expect(shareOnXHref(tokyo)).toMatch(/^https:\/\/x\.com\/intent\/tweet\?/);
    expect(parametersOf(tokyo)).toEqual({
      text: "〒100-0001 東京都千代田区千代田\n波が運んできた場所です。",
      url: "https://zipnami.pages.dev/",
      hashtags: "Zipnami",
    });
  });

  test("names only the part that several addresses share", () => {
    const { text } = parametersOf({
      postalCode: "9012223",
      addresses: [
        { prefecture: "沖縄県", city: "宜野湾市", town: "大山1丁目" },
        { prefecture: "沖縄県", city: "宜野湾市", town: "大山2丁目" },
      ],
    });

    expect(text).toBe("〒901-2223 沖縄県宜野湾市\n波が運んできた場所です。");
  });

  test("leaves the address out when the addresses share no prefecture", () => {
    const { text } = parametersOf({
      postalCode: "4980000",
      addresses: [
        { prefecture: "愛知県", city: "弥富市", town: "" },
        { prefecture: "三重県", city: "桑名郡木曽岬町", town: "" },
      ],
    });

    expect(text).toBe("〒498-0000\n波が運んできた場所です。");
  });

  // Japan Post lists the lot numbers a code covers in parentheses after the
  // town. 891-1275's list alone is longer than a whole post may be.
  test("leaves out a list of lot numbers that would not fit in a post", () => {
    const lots = Array.from({ length: 60 }, () => "３６４９").join("、");
    const { text } = parametersOf({
      postalCode: "8911275",
      addresses: [
        {
          prefecture: "鹿児島県",
          city: "鹿児島市",
          town: `川上町（${lots}）`,
        },
      ],
    });

    expect(text).toBe(
      "〒891-1275 鹿児島県鹿児島市川上町\n波が運んできた場所です。",
    );
  });

  test("keeps a short note after the town", () => {
    const { text } = parametersOf({
      postalCode: "1000004",
      addresses: [
        { prefecture: "東京都", city: "千代田区", town: "大手町（１丁目）" },
      ],
    });

    expect(text).toContain("東京都千代田区大手町（１丁目）");
  });

  test("keeps a character with a meaning in a URL inside the text", () => {
    const result: PostalCode = {
      postalCode: "1000001",
      addresses: [{ prefecture: "東京都", city: "A&B", town: "1#2=3" }],
    };

    expect(parametersOf(result)).toMatchObject({
      text: "〒100-0001 東京都A&B1#2=3\n波が運んできた場所です。",
      hashtags: "Zipnami",
    });
  });
});
