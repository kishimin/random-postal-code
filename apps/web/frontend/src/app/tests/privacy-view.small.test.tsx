import { render, screen, within } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import { PrivacyView } from "../views/PrivacyView";

/*
 * Component-level counterpart to acceptance/privacy-and-attribution.medium.test.ts
 * (Issue #10, rewritten for Issue #97). The acceptance test is the source of
 * truth for the contract; these Small tests exercise the same structural
 * contract against the component alone, without a browser, for fast feedback
 * while it is built.
 *
 * The page takes Figma's five section headings; the sentences under them are
 * the application's own accurate disclosure, moved under the matching heading
 * (owner decision on Issue #97, 2026-11-06). Regex patterns mirror
 * acceptance/selectors/privacy-selectors.ts by intent (subject plus, where the
 * criterion is a denial, a negative ending within one sentence) rather than by
 * import: application source does not depend on the acceptance/ directory,
 * which is Playwright-only and owned by a different role in this repository's
 * ATDD workflow.
 */
const headings = {
  collectedInformation: "1. 取得する情報",
  purposeOfUse: "2. 利用目的",
  advertisingAndAnalytics: "3. 広告とアクセス解析",
  history: "4. 履歴",
  contact: "5. お問い合わせ",
} as const;

const sectionOf = (name: string) => screen.getByRole("region", { name });

describe("PrivacyView", () => {
  test("has Figma's five section headings, each heading its own region, under the page's one h1", () => {
    render(<PrivacyView />);

    // ui-design.md section 8: one h1 per page. The disclosure's own sections
    // sit under the page title rather than beside it.
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(
      screen.getByRole("heading", { level: 1, name: "プライバシーポリシー" }),
    ).toBeInTheDocument();

    for (const name of Object.values(headings)) {
      expect(
        screen.getByRole("heading", { level: 2, name }),
      ).toBeInTheDocument();
      expect(sectionOf(name)).toBeVisible();
    }
  });

  test("lists the sections in Figma's order", () => {
    render(<PrivacyView />);

    const names = screen
      .getAllByRole("heading", { level: 2 })
      .map((heading) => heading.textContent);

    expect(names).toEqual(Object.values(headings));
  });

  // Issue #196: choosing the link is what hands the place to X.
  test("2. 利用目的 states what sharing on X sends, and that nothing goes before", () => {
    render(<PrivacyView />);

    const purpose = sectionOf(headings.purposeOfUse);
    expect(purpose).toHaveTextContent(
      /「Xで共有」を選ぶと[^。]*郵便番号[^。]*住所[^。]*Xへ送信されます。/,
    );
    expect(purpose).toHaveTextContent(
      /選ぶまで[^。]*Xには何も送信されません。/,
    );
  });

  test("1. 取得する情報 states that no location, own identifier, or stored advertising identifier is collected", () => {
    render(<PrivacyView />);

    const section = sectionOf(headings.collectedInformation);

    expect(section).toHaveTextContent(
      /位置情報[^。]*(?:しません|していません|ありません|ない)/,
    );
    expect(section).toHaveTextContent(
      /(?:独自|自前|Zipnami)[^。]*(?:識別子|ID)[^。]*(?:しません|していません|ありません|ない)/i,
    );
    expect(section).toHaveTextContent(
      /広告[^。]*(?:識別子|ID)[^。]*(?:しません|していません|ありません|ない)/i,
    );
    // Each disclosure sits in the section it belongs to, not in all of them.
    expect(section).not.toHaveTextContent(/Google\s*(?:Maps|マップ)/i);
    expect(section).not.toHaveTextContent(/AdSense|アドセンス/i);
  });

  // Issue #20: the denial covers Zipnami itself. The AdMob SDK in the Android
  // app collects more, and the Data safety form declares it, so this page
  // must not read as a promise that nothing of the kind is collected.
  test("1. 取得する情報 scopes the location denial to Zipnami and discloses what the Android app's AdMob SDK may collect", () => {
    render(<PrivacyView />);

    const section = sectionOf(headings.collectedInformation);

    expect(section).toHaveTextContent(/Zipnami自身は位置情報を取得しません/);
    expect(section).toHaveTextContent(
      /Android[^。]*AdMob[^。]*おおよその位置情報/,
    );
    expect(section).toHaveTextContent(/AdMob[^。]*IPアドレス/);
    expect(section).toHaveTextContent(
      /AdMob[^。]*利用状況[^。]*診断[^。]*広告ID/,
    );
  });

  test("2. 利用目的 documents what Google Maps receives and when", () => {
    render(<PrivacyView />);

    const section = sectionOf(headings.purposeOfUse);

    expect(section).toHaveTextContent(/Google\s*(?:Maps|マップ)/i);
    // Issue #8 embeds the map, so the disclosure must describe it as in use.
    // It said "not yet implemented" until then, which would understate what
    // reaches Google from the moment a deployment supplies a key.
    expect(section).not.toHaveTextContent(/未実装|導入します/);
    expect(section).toHaveTextContent(/住所[^。]*Google[^。]*送信/);
    // Each disclosure sits in the section it belongs to, not in all of them.
    expect(section).not.toHaveTextContent(/AdSense|Analytics|アドセンス/i);
    expect(section).not.toHaveTextContent(/履歴|位置情報/);
  });

  // apps/mobile/src/hooks/use-external-map.ts hands the chosen address to
  // Google Maps, which is a purpose of use the Web sentence above does not
  // cover for the Android app.
  test("2. 利用目的 says the Android app sends the chosen address to Google Maps when it opens it", () => {
    render(<PrivacyView />);

    const section = sectionOf(headings.purposeOfUse);

    expect(section).toHaveTextContent(
      /Android[^。]*住所[^。]*Google[^。]*送信/,
    );
  });

  // Issue #92: design.md section 8 names Google Analytics among the services
  // /privacy distinguishes from what Zipnami itself stores.
  test("3. 広告とアクセス解析 documents AdSense, Google Analytics, and consent", () => {
    render(<PrivacyView />);

    const section = sectionOf(headings.advertisingAndAnalytics);

    expect(section).toHaveTextContent(/AdSense|アドセンス/i);
    expect(section).toHaveTextContent(/同意|コンセント|Consent/i);
    expect(section).toHaveTextContent(/Google\s*Analytics/);
    // What is sent: pages visited, where the visit came from, device, region.
    expect(section).toHaveTextContent(
      /(?:ページ|閲覧)[^。]*(?:参照元|リファラ)[^。]*(?:端末|デバイス)[^。]*(?:地域|国)/,
    );
    expect(section).toHaveTextContent(/_ga\b/);
    expect(section).toHaveTextContent(/Cookie|クッキー/i);
    // The AdSense consent sentence also names these regions and consent, so
    // the measurement's own behavior there is told apart by its cookies.
    expect(section).toHaveTextContent(
      /欧州経済領域[^。]*英国[^。]*スイス[^。]*同意[^。]*Cookie/,
    );
    expect(section).toHaveTextContent(/オプトアウト/);
    // Each disclosure sits in the section it belongs to, not in all of them.
    expect(section).not.toHaveTextContent(/Google\s*(?:Maps|マップ)/i);
    expect(section).not.toHaveTextContent(/履歴|位置情報/);
  });

  // Issue #20: the Google Play listing links this page as the Android app's
  // privacy policy, so it has to describe what the app does that the Web
  // site does not. Each statement keeps its subject in the sentence.
  test("3. 広告とアクセス解析 says the Android app shows Google AdMob ads that use the advertising ID", () => {
    render(<PrivacyView />);

    const section = sectionOf(headings.advertisingAndAnalytics);

    expect(section).toHaveTextContent(/Android[^。]*AdMob/);
    expect(section).toHaveTextContent(
      /(?:アプリ|AdMob)[^。]*広告ID|広告ID[^。]*(?:アプリ|AdMob)/,
    );
    // Zipnami's own API is outside what the advertising ID reaches.
    expect(section).toHaveTextContent(
      /広告ID[^。]*API[^。]*送信され(?:ません|ない)/,
    );
  });

  test("3. 広告とアクセス解析 says the Android app asks for consent before ads and otherwise shows non-personalized ads", () => {
    render(<PrivacyView />);

    const section = sectionOf(headings.advertisingAndAnalytics);

    expect(section).toHaveTextContent(
      /アプリ[^。]*欧州経済領域[^。]*英国[^。]*スイス[^。]*広告[^。]*同意/,
    );
    expect(section).toHaveTextContent(
      /アプリ[^。]*同意[^。]*パーソナライズされていない広告または制限付き広告/,
    );
  });

  // apps/mobile/src/lib/ads-startup.ts shows no banner when a consent step
  // fails or ads are not allowed, and falls back to non-personalized ads only
  // when the stored choices cannot be read. One sentence for both would say
  // the app shows ads in a case where it shows none.
  test("3. 広告とアクセス解析 tells a failed consent step (no banner) apart from unreadable stored choices (non-personalized ads)", () => {
    render(<PrivacyView />);

    const section = sectionOf(headings.advertisingAndAnalytics);

    expect(section).toHaveTextContent(
      /アプリ[^。]*(?:失敗した場合|許可されない場合)[^。]*広告を表示しません/,
    );
    expect(section).not.toHaveTextContent(/失敗[^。]*パーソナライズ/);
    expect(section).toHaveTextContent(
      /アプリ[^。]*読み取れない場合[^。]*パーソナライズされていない広告/,
    );
  });

  test("4. 履歴 documents that the history is saved in the browser and never sent to the server", () => {
    render(<PrivacyView />);

    const section = sectionOf(headings.history);

    // Both halves of the history statement are required within one sentence:
    // "履歴" alone would be satisfied by a page that never says where the
    // history lives.
    expect(section).toHaveTextContent(
      /履歴[^。]*(?:ブラウザ|端末)|(?:ブラウザ|端末)[^。]*履歴/,
    );
    // Issue #7 ships the history, so the disclosure must describe it as in
    // use. The production /privacy still called it "not yet implemented"
    // while the deployed site kept history (Issue #21's deployed check).
    // Banning the old phrases alone would let another "not available yet"
    // wording through, so the sentence must also say it is saved now.
    expect(section).not.toHaveTextContent(/未実装|実装後/);
    expect(section).toHaveTextContent(
      /履歴[^。]*ブラウザ[^。]*保存し(?!ていません|ません)/,
    );
    // The other half of the promise: history-storage.ts only touches
    // localStorage, so nothing of it reaches the Worker.
    expect(section).toHaveTextContent(
      /履歴[^。]*(?:サーバー|サーバ)[^。]*送信し(?:ません|ない)/,
    );
    // Each disclosure sits in the section it belongs to, not in all of them.
    expect(section).not.toHaveTextContent(/AdSense|Analytics|アドセンス/i);
    expect(section).not.toHaveTextContent(/Google\s*(?:Maps|マップ)|Cookie/i);
  });

  test("4. 履歴 says the Android app keeps its history on the device and never sends it to the server", () => {
    render(<PrivacyView />);

    const section = sectionOf(headings.history);

    expect(section).toHaveTextContent(
      /アプリ[^。]*履歴[^。]*(?:端末|デバイス)|アプリ[^。]*(?:端末|デバイス)[^。]*履歴/,
    );
    expect(section).toHaveTextContent(
      /アプリ[^。]*履歴[^。]*(?:サーバー|サーバ)[^。]*送信し(?:ません|ない)/,
    );
  });

  // Issue #159: the App Store listing links this page as the iOS app's privacy
  // policy, and the App Privacy answers declare what the AdMob SDK collects
  // (docs/app-store-privacy.md). Each statement keeps "iOS" in its own
  // sentence, so it cannot be read as one about the Web site or the Android app.
  test("1. 取得する情報 discloses what the iOS app's AdMob SDK may collect", () => {
    render(<PrivacyView />);

    const section = sectionOf(headings.collectedInformation);

    // Each declared kind is held separately, so dropping one fails here.
    for (const kind of [
      "おおよその位置情報",
      "利用状況",
      "診断情報",
      "クラッシュ",
      "パフォーマンス",
      "広告ID（IDFA）",
      "端末の識別子",
    ]) {
      expect(section).toHaveTextContent(new RegExp(`iOS[^。]*${kind}`));
    }
  });

  test("2. 利用目的 says the iOS app sends the chosen address to Google Maps when it opens it", () => {
    render(<PrivacyView />);

    const section = sectionOf(headings.purposeOfUse);

    expect(section).toHaveTextContent(/iOS[^。]*住所[^。]*Google[^。]*送信/);
  });

  test("3. 広告とアクセス解析 says the iOS app shows Google AdMob ads that use the advertising identifier (IDFA)", () => {
    render(<PrivacyView />);

    const section = sectionOf(headings.advertisingAndAnalytics);

    expect(section).toHaveTextContent(/iOS[^。]*AdMob[^。]*IDFA/);
  });

  test("3. 広告とアクセス解析 says the iOS app asks for App Tracking Transparency permission before tracking", () => {
    render(<PrivacyView />);

    const section = sectionOf(headings.advertisingAndAnalytics);

    expect(section).toHaveTextContent(
      /iOS[^。]*App Tracking Transparency[^。]*許可[^。]*トラッキング/,
    );
  });

  test("3. 広告とアクセス解析 says the iOS app asks for consent in the EEA, the UK and Switzerland before ads", () => {
    render(<PrivacyView />);

    const section = sectionOf(headings.advertisingAndAnalytics);

    expect(section).toHaveTextContent(
      /iOS[^。]*欧州経済領域[^。]*英国[^。]*スイス[^。]*広告[^。]*同意/,
    );
  });

  test("3. 広告とアクセス解析 says the iOS app shows no ads when consent fails and only non-personalized or limited ads when consent is not given", () => {
    render(<PrivacyView />);

    const section = sectionOf(headings.advertisingAndAnalytics);

    expect(section).toHaveTextContent(
      /iOS版アプリは、同意の手順が失敗した場合[^。]*広告を表示しません/,
    );
    expect(section).toHaveTextContent(
      /iOS版アプリは、同意が得られない場合[^。]*パーソナライズされていない広告または制限付き広告のみを表示します/,
    );
  });

  test("4. 履歴 says the iOS app keeps its history on the device and never sends it to the server", () => {
    render(<PrivacyView />);

    const section = sectionOf(headings.history);

    expect(section).toHaveTextContent(/iOS[^。]*履歴[^。]*端末内[^。]*保存し/);
    expect(section).toHaveTextContent(
      /iOS[^。]*履歴[^。]*(?:サーバー|サーバ)[^。]*送信し(?:ません|ない)/,
    );
  });

  // Issue #191: the apps keep more than the history, and the store answers
  // (docs/app-store-privacy.md, docs/google-play-data-safety.md) declare it as
  // not collected. Each app has its own sentence, as with the history.
  test.each(["Android版アプリ", "iOS版アプリ"])(
    "4. 履歴 says %s keeps favorites, notes and the prefecture collection on the device only",
    (app) => {
      render(<PrivacyView />);

      expect(sectionOf(headings.history)).toHaveTextContent(
        new RegExp(
          `${app}[^。]*お気に入り[^。]*メモ[^。]*都道府県[^。]*端末内にのみ保存し[^。]*サーバーには送信しません`,
        ),
      );
    },
  );

  test("1. 取得する情報 says the apps send the area a person chose to draw from", () => {
    render(<PrivacyView />);

    expect(sectionOf(headings.collectedInformation)).toHaveTextContent(
      /アプリで[^。]*地方や都道府県を選[^。]*選んだ範囲[^。]*ZipnamiのAPIへ送信/,
    );
  });

  // Issue #105: the contact method is a Google Form, linked and not embedded.
  test("5. お問い合わせ links once to the Google Form and says how what is entered is used", () => {
    render(<PrivacyView />);

    const section = sectionOf(headings.contact);

    // One link only: the form is the single means of contact.
    expect(within(section).getAllByRole("link")).toHaveLength(1);
    expect(
      within(section).getByRole("link", { name: "お問い合わせフォーム" }),
    ).toHaveAttribute(
      "href",
      expect.stringMatching(/^https:\/\/docs\.google\.com\/forms\//),
    );
    // "Googleフォーム" alone would match a looser pattern, even in a sentence
    // denying its use, so the sentence must say Google provides it.
    expect(section).toHaveTextContent(
      /Google[^。]*(?:提供|サービス)[^。]*フォーム/,
    );
    // The form's three questions, so a visitor knows a name is asked for.
    expect(section).toHaveTextContent(/名前[^。]*問い合わせの種類[^。]*内容/);
    expect(section).toHaveTextContent(
      /入力[^。]*問い合わせ[^。]*(?:利用|使用)/,
    );
    // The form collects no email address, so the page must not promise one.
    expect(section).toHaveTextContent(/返信[^。]*(?:できません|しません)/);
    // Each disclosure sits in the section it belongs to, not in all of them.
    expect(section).not.toHaveTextContent(/AdSense|Analytics|履歴|位置情報/i);
  });
});
