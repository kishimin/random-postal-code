import { z } from "zod";

/*
 * The areas a random draw can be limited to (Issue #191, api-design.md
 * section 4.1): Japan's 47 prefectures and the 8 regions they form. The API
 * filters by them and the mobile app offers them, so both read this one list.
 */

/**
 * The regions from north to south, each with its prefectures in JIS X 0401
 * order. A prefecture's name is the one Japan Post's data uses, which is how
 * an address is matched to it. 北海道 is a region of one prefecture, so region
 * names say 地方 and a list showing both never names two choices the same.
 */
export const regions = [
  {
    id: "hokkaido",
    name: "北海道地方",
    prefectures: [{ code: "01", name: "北海道" }],
  },
  {
    id: "tohoku",
    name: "東北地方",
    prefectures: [
      { code: "02", name: "青森県" },
      { code: "03", name: "岩手県" },
      { code: "04", name: "宮城県" },
      { code: "05", name: "秋田県" },
      { code: "06", name: "山形県" },
      { code: "07", name: "福島県" },
    ],
  },
  {
    id: "kanto",
    name: "関東地方",
    prefectures: [
      { code: "08", name: "茨城県" },
      { code: "09", name: "栃木県" },
      { code: "10", name: "群馬県" },
      { code: "11", name: "埼玉県" },
      { code: "12", name: "千葉県" },
      { code: "13", name: "東京都" },
      { code: "14", name: "神奈川県" },
    ],
  },
  {
    id: "chubu",
    name: "中部地方",
    prefectures: [
      { code: "15", name: "新潟県" },
      { code: "16", name: "富山県" },
      { code: "17", name: "石川県" },
      { code: "18", name: "福井県" },
      { code: "19", name: "山梨県" },
      { code: "20", name: "長野県" },
      { code: "21", name: "岐阜県" },
      { code: "22", name: "静岡県" },
      { code: "23", name: "愛知県" },
    ],
  },
  {
    id: "kinki",
    name: "近畿地方",
    prefectures: [
      { code: "24", name: "三重県" },
      { code: "25", name: "滋賀県" },
      { code: "26", name: "京都府" },
      { code: "27", name: "大阪府" },
      { code: "28", name: "兵庫県" },
      { code: "29", name: "奈良県" },
      { code: "30", name: "和歌山県" },
    ],
  },
  {
    id: "chugoku",
    name: "中国地方",
    prefectures: [
      { code: "31", name: "鳥取県" },
      { code: "32", name: "島根県" },
      { code: "33", name: "岡山県" },
      { code: "34", name: "広島県" },
      { code: "35", name: "山口県" },
    ],
  },
  {
    id: "shikoku",
    name: "四国地方",
    prefectures: [
      { code: "36", name: "徳島県" },
      { code: "37", name: "香川県" },
      { code: "38", name: "愛媛県" },
      { code: "39", name: "高知県" },
    ],
  },
  {
    id: "kyushu-okinawa",
    name: "九州・沖縄地方",
    prefectures: [
      { code: "40", name: "福岡県" },
      { code: "41", name: "佐賀県" },
      { code: "42", name: "長崎県" },
      { code: "43", name: "熊本県" },
      { code: "44", name: "大分県" },
      { code: "45", name: "宮崎県" },
      { code: "46", name: "鹿児島県" },
      { code: "47", name: "沖縄県" },
    ],
  },
] as const;

export type Region = (typeof regions)[number];
export type Prefecture = Region["prefectures"][number];

/** The 47 prefectures in JIS X 0401 order. */
export const prefectures: readonly Prefecture[] = regions.flatMap(
  (region): readonly Prefecture[] => region.prefectures,
);

/** A prefecture's code or a region's id: a value the `area` parameter takes. */
export type Area = Prefecture["code"] | Region["id"];

const areas: readonly Area[] = [
  ...regions.map((region) => region.id),
  ...prefectures.map((prefecture) => prefecture.code),
];

export const areaSchema = z.enum(areas);

/**
 * The names of the prefectures an area is made of. An address belongs to the
 * area when its `prefecture` is one of them.
 * @param {Area} area - A prefecture's code or a region's id.
 */
export const prefectureNamesIn = (area: Area): ReadonlySet<string> =>
  new Set(
    regions.flatMap((region) =>
      region.prefectures
        .filter(({ code }) => region.id === area || code === area)
        .map(({ name }) => name),
    ),
  );
