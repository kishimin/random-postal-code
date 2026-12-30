import {
  apiErrorResponseSchema,
  postalCodeSchema,
  type PostalCode,
} from "@zipnami/shared";
import { describe, expect, test } from "vitest";
import { createApp } from "../apps/web/backend/src/app.ts";
import worker from "../apps/web/backend/src/index.ts";
import { normalizedPostalCodes } from "./fixtures/postal-code-dataset.ts";

/*
 * Acceptance test for Issue #191, the API half: `GET /api/random` can be
 * limited to one prefecture or one region. The app half is
 * mobile-place-collecting.medium.test.tsx.
 *
 * Each test name states the criterion it holds. As in Issue #4's test
 * (random-postal-code-api.medium.test.ts), the user here is a client holding
 * a request, so everything is observed in the HTTP response. What the real
 * dataset has to satisfy is driven through the Worker that is deployed; what
 * needs a collection small enough to reason about goes through `createApp`.
 *
 * The filter is the query parameter `area` (docs/api-design.md section 4.1):
 * a two-digit JIS X 0401 prefecture code or a region's name. It is not named
 * `prefecture`, because Issue #4's locked test requires
 * `?prefecture=東京都` to stay a 400.
 *
 * That a request without a filter behaves as before is held by Issue #4's
 * test, which this Issue leaves untouched; only that such a request still
 * draws from the whole collection is added here.
 */

const origin = "https://zipnami.example";

type WorkerFetchArguments = Parameters<typeof worker.fetch>;

/** One request against the Worker wrangler deploys, entry point included. */
const deployed = async (path: string): Promise<Response> =>
  await worker.fetch(
    new Request(`${origin}${path}`),
    {} as WorkerFetchArguments[1],
    {
      waitUntil: (promise: Promise<unknown>) => void promise,
      passThroughOnException: () => {},
    } as unknown as WorkerFetchArguments[2],
  );

/** The application over a known collection. */
const serving = (postalCodes: readonly PostalCode[]) => {
  const app = createApp({
    postalCodeRepository: { listPostalCodes: async () => postalCodes },
  });
  return async (path: string): Promise<Response> =>
    await app.fetch(new Request(`${origin}${path}`));
};

type Respond = (path: string) => Promise<Response>;

const draw = async (respond: Respond, path: string): Promise<PostalCode> => {
  const response = await respond(path);
  expect(response.status, `${path} ${await response.clone().text()}`).toBe(200);
  return postalCodeSchema.parse(await response.json());
};

const drawMany = async (
  respond: Respond,
  path: string,
  count: number,
): Promise<PostalCode[]> => {
  const draws: PostalCode[] = [];
  for (let index = 0; index < count; index += 1) {
    draws.push(await draw(respond, path));
  }
  return draws;
};

const drawnCodes = (draws: readonly PostalCode[]): string[] =>
  [...new Set(draws.map((entry) => entry.postalCode))].sort();

/** The Issue's definition of the regions, in JIS X 0401 order. */
const regions: ReadonlyArray<{
  area: string;
  prefectures: ReadonlyArray<readonly [code: string, name: string]>;
}> = [
  { area: "hokkaido", prefectures: [["01", "北海道"]] },
  {
    area: "tohoku",
    prefectures: [
      ["02", "青森県"],
      ["03", "岩手県"],
      ["04", "宮城県"],
      ["05", "秋田県"],
      ["06", "山形県"],
      ["07", "福島県"],
    ],
  },
  {
    area: "kanto",
    prefectures: [
      ["08", "茨城県"],
      ["09", "栃木県"],
      ["10", "群馬県"],
      ["11", "埼玉県"],
      ["12", "千葉県"],
      ["13", "東京都"],
      ["14", "神奈川県"],
    ],
  },
  {
    area: "chubu",
    prefectures: [
      ["15", "新潟県"],
      ["16", "富山県"],
      ["17", "石川県"],
      ["18", "福井県"],
      ["19", "山梨県"],
      ["20", "長野県"],
      ["21", "岐阜県"],
      ["22", "静岡県"],
      ["23", "愛知県"],
    ],
  },
  {
    area: "kinki",
    prefectures: [
      ["24", "三重県"],
      ["25", "滋賀県"],
      ["26", "京都府"],
      ["27", "大阪府"],
      ["28", "兵庫県"],
      ["29", "奈良県"],
      ["30", "和歌山県"],
    ],
  },
  {
    area: "chugoku",
    prefectures: [
      ["31", "鳥取県"],
      ["32", "島根県"],
      ["33", "岡山県"],
      ["34", "広島県"],
      ["35", "山口県"],
    ],
  },
  {
    area: "shikoku",
    prefectures: [
      ["36", "徳島県"],
      ["37", "香川県"],
      ["38", "愛媛県"],
      ["39", "高知県"],
    ],
  },
  {
    area: "kyushu-okinawa",
    prefectures: [
      ["40", "福岡県"],
      ["41", "佐賀県"],
      ["42", "長崎県"],
      ["43", "熊本県"],
      ["44", "大分県"],
      ["45", "宮崎県"],
      ["46", "鹿児島県"],
      ["47", "沖縄県"],
    ],
  },
];

const prefectures = regions.flatMap((region) => region.prefectures);

const belongsTo = (
  postalCode: PostalCode,
  names: ReadonlyArray<string>,
): boolean =>
  postalCode.addresses.some((address) => names.includes(address.prefecture));

/** One postal code per prefecture, so a region's exact membership shows. */
const onePerPrefecture: readonly PostalCode[] = prefectures.map(
  ([code, name]) => ({
    postalCode: `${code}00000`,
    addresses: [{ prefecture: name, city: "市", town: "町" }],
  }),
);

describe("Issue #191: a random postal code from one region or prefecture", () => {
  test("the Issue defines 47 prefectures in 8 regions", () => {
    expect(regions).toHaveLength(8);
    expect(prefectures).toHaveLength(47);
  });

  test.each(prefectures)(
    "area=%s: every postal code the deployed Worker returns belongs to %s",
    async (code, name) => {
      const draws = await drawMany(deployed, `/api/random?area=${code}`, 10);

      expect(draws.filter((entry) => !belongsTo(entry, [name]))).toEqual([]);
    },
  );

  test.each(regions)(
    "area=$area: every postal code the deployed Worker returns belongs to the region",
    async ({ area, prefectures: members }) => {
      const names = members.map(([, name]) => name);
      const draws = await drawMany(deployed, `/api/random?area=${area}`, 20);

      expect(draws.filter((entry) => !belongsTo(entry, names))).toEqual([]);
    },
  );

  test.each(regions)(
    "area=$area draws from every prefecture of the region and from no other",
    async ({ area, prefectures: members }) => {
      // At most 9 entries can match, so 300 draws miss one with probability
      // below 9 x (8/9)^300, about 1 in 10^14.
      const draws = await drawMany(
        serving(onePerPrefecture),
        `/api/random?area=${area}`,
        300,
      );

      expect(drawnCodes(draws)).toEqual(
        members.map(([code]) => `${code}00000`).sort(),
      );
    },
  );

  test("without a filter every prefecture can still come up", async () => {
    // 47 entries: 2000 draws miss one with probability about 1 in 10^17.
    const draws = await drawMany(
      serving(onePerPrefecture),
      "/api/random",
      2000,
    );

    expect(drawnCodes(draws)).toEqual(
      onePerPrefecture.map((entry) => entry.postalCode).sort(),
    );
  });

  test("a postal code whose addresses are in two prefectures belongs to both, with every address in the result", async () => {
    // 4980000 has one address in 愛知県 (23) and one in 三重県 (24), and it
    // is the collection's only entry in either.
    const source = normalizedPostalCodes.find(
      (entry) => entry.postalCode === "4980000",
    );

    for (const area of ["23", "24", "chubu", "kinki"]) {
      const result = await draw(
        serving(normalizedPostalCodes),
        `/api/random?area=${area}`,
      );

      expect(result, area).toEqual(source);
    }
  });

  test("every postal code of the area is as likely as any other, however many addresses it has there", async () => {
    const town = (prefecture: string, name: string) => ({
      prefecture,
      city: "市",
      town: name,
    });
    const collection: readonly PostalCode[] = [
      { postalCode: "1000001", addresses: [town("東京都", "一")] },
      {
        postalCode: "1000002",
        addresses: [
          town("東京都", "一"),
          town("東京都", "二"),
          town("東京都", "三"),
          town("東京都", "四"),
          town("東京都", "五"),
          town("東京都", "六"),
        ],
      },
      {
        postalCode: "1000003",
        addresses: [town("埼玉県", "一"), town("東京都", "二")],
      },
      // Outside the area. Placed together, so a draw that moved on to the next
      // match after landing here would favour one entry.
      ...Array.from({ length: 30 }, (_, index) => ({
        postalCode: `53000${String(index).padStart(2, "0")}`,
        addresses: [town("大阪府", "一")] as [ReturnType<typeof town>],
      })),
    ];

    const draws = await drawMany(
      serving(collection),
      "/api/random?area=13",
      1500,
    );
    const count = (postalCode: string): number =>
      draws.filter((entry) => entry.postalCode === postalCode).length;

    // Each is expected 500 times with a standard deviation of about 18, so
    // 350 is eight of them away, while weighting by address would give the
    // two smaller ones about 190 at most.
    for (const postalCode of ["1000001", "1000002", "1000003"]) {
      expect(count(postalCode), postalCode).toBeGreaterThan(350);
    }
    expect(
      count("1000001") + count("1000002") + count("1000003"),
      "a postal code outside the area was drawn",
    ).toBe(1500);
  });

  test.each([
    ["a prefecture code that does not exist", "area=48"],
    ["a prefecture code of zero", "area=00"],
    ["a prefecture code without its leading zero", "area=1"],
    ["a prefecture's name", "area=%E6%9D%B1%E4%BA%AC%E9%83%BD"],
    ["an unknown region", "area=atlantis"],
    ["a name every object has", "area=constructor"],
    ["an empty area", "area="],
    ["an area given twice", "area=13&area=27"],
    ["an unknown parameter", "region=kanto"],
    ["an unknown parameter beside a valid area", "area=13&city=chiyoda"],
  ])("answers 400 INVALID_REQUEST to %s (?%s)", async (_, query) => {
    const response = await deployed(`/api/random?${query}`);
    const text = await response.text();

    expect(response.status, text).toBe(400);
    expect(apiErrorResponseSchema.parse(JSON.parse(text)).error.code).toBe(
      "INVALID_REQUEST",
    );
  });
});
