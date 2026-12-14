import { guidePages } from "./guide-pages";

/** One thing the overview says: a title and the sentence that explains it. */
export type OverviewItem = {
  readonly title: string;
  readonly body: string;
};

/*
 * The copy of the sections that follow the generator's start card while no
 * result is shown (ui-design.md section 5.5). The three capabilities are the
 * ones the guides explain: drawing a postal code at random, seeing every
 * address it covers with a map, and copying it and finding it again in the
 * browser-local history.
 *
 * The uses say what that is good for (Issue #186). Each rests on something the
 * site does today, and none repeats the wording of /about, whose own list of
 * uses is longer.
 */
export const generatorOverview = {
  capabilitiesHeading: "Zipnamiでできること",
  capabilities: [
    {
      title: "郵便番号をランダムに選ぶ",
      body: "日本郵便のデータにある郵便番号から、1つを同じ確率で選びます。",
    },
    {
      title: "住所と地図で確かめる",
      body: "選んだ郵便番号に対応する住所をすべて表示し、地図で場所を確かめられます。",
    },
    {
      title: "コピーして履歴から見直す",
      body: "郵便番号をコピーでき、生成した結果はお使いのブラウザに最大20件残ります。",
    },
  ] satisfies readonly OverviewItem[],
  usesHeading: "こんなときに使えます",
  uses: [
    {
      title: "次に出かける町を選びたいとき",
      body: "くじを引くように番号を1つ引いて、出てきた町を行き先の候補にできます。気が向かなければ、何度でも引き直せます。",
    },
    {
      title: "地理のクイズや授業の題材を探しているとき",
      body: "出てきた地名をそのまま問題にできます。日本のどのあたりにある町なのかは、一緒に表示される地図で確かめられます。",
    },
    {
      title: "郵便番号の入力欄を試したいとき",
      body: "実在する郵便番号と住所の組が表示されるので、住所の自動入力や画面の見え方を、本物の値で確かめられます。",
    },
  ] satisfies readonly OverviewItem[],
  learnMoreHeading: "郵便番号をもっと知る",
} as const;

/**
 * The four guides the overview links, each by its own name. サイトについて is
 * left to the footer: the overview is about learning more about postal codes.
 */
export const learnMoreGuides = guidePages.filter(
  (page) => page.path !== "/about",
);
