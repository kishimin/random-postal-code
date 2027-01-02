/**
 * Japanese strings the privacy and attribution disclosure (Issue #10) shows.
 *
 * ui-design.md section 12 leaves the exact copy to this Issue; the MVP ships
 * Japanese only (section 9), so there is no locale to select between.
 *
 * The page takes Figma's five section headings (node 46:165, Issue #97), and
 * the sentences under them are the application's own accurate disclosure,
 * moved under the matching heading (owner decision on Issue #97,
 * https://github.com/kishimin/random-postal-code/issues/97#issuecomment-6670298264).
 * design.md section 8 divides the page by those same five sections, so the
 * page follows them rather than a split between what Zipnami stores and what
 * third-party services process.
 */
export type PrivacyLink = {
  readonly label: string;
  readonly href: string;
};

export type PrivacySection = {
  /** The id its heading carries, which names the section's region. */
  readonly headingId: string;
  readonly heading: string;
  readonly paragraphs: readonly string[];
  /** A link shown after the paragraphs, for a section that points elsewhere. */
  readonly link?: PrivacyLink;
};

/*
 * 1. 取得する情報: design.md section 8 ("the absence of location
 * collection") and section 7 ("The Zipnami API neither receives nor stores
 * advertising identifiers"). AdSense may still set its own identifiers
 * client-side, which is why `googleAdSense` below says so explicitly rather
 * than leaving a reader to infer no advertising identifier exists anywhere
 * from the server-scoped denial here.
 *
 * The last sentence is the iOS app's (Issue #159). The App Store listing links
 * this page as the app's privacy policy, and the App Privacy answers
 * (docs/app-store-privacy.md) declare what the AdMob SDK may collect. Google
 * maps no iOS SDK data to App Store Connect's types, so the answers declare
 * generously, and the sentence names the same kinds of data. It names the iOS
 * app so it cannot be read as one about the Web site or the Android app.
 *
 * The area sentence (Issue #191) is about both apps. It says what is sent and
 * why, and not that nothing records it: Cloudflare's request logs can hold a
 * request's URL for a while.
 */
const collectedInformation: PrivacySection = {
  headingId: "privacy-collected-information-heading",
  heading: "1. 取得する情報",
  paragraphs: [
    "Zipnami自身は位置情報を取得しません。",
    "Zipnamiは独自の利用者識別子を発行しません。",
    "広告配信のための識別子をサーバーに保存することはありません。",
    "Android版アプリでは、Google AdMobのSDKが、IPアドレスから推定されるおおよその位置情報、アプリの利用状況、診断情報、広告IDを取得する場合があります。",
    "iOS版アプリでは、Google AdMobのSDKが、おおよその位置情報、アプリの利用状況、診断情報（クラッシュ・パフォーマンス）、広告ID（IDFA）や端末の識別子を取得する場合があります。",
    "Android版アプリとiOS版アプリで地方や都道府県を選んで生成すると、選んだ範囲を、郵便番号を選ぶためにZipnamiのAPIへ送信します。",
  ],
};

/*
 * 2. 利用目的: the embedded Google Map (design.md section 2).
 *
 * `googleMaps` is worded to match what this codebase actually does today
 * rather than the finished product. It names what reaches Google and when:
 * the embed requests the selected address only once the map region scrolls
 * into view (`AddressMap.tsx`), and the external link hands the address to
 * Google Maps itself. It said "not yet implemented" until Issue #8 shipped
 * the embed, which Codex review on that PR flagged as understating it.
 *
 * The last sentence is about sharing on X (Issue #196). X receives the place
 * when the link opens, not only once the person posts, so it says so.
 */
const purposeOfUse: PrivacySection = {
  headingId: "privacy-purpose-of-use-heading",
  heading: "2. 利用目的",
  paragraphs: [
    "選択した住所を地図に表示するため、Google Maps（Maps Embed API）を利用しています。地図の領域が画面に表示されると、選択した住所がGoogleへ送信され、Googleのサーバーから地図が読み込まれます。Google側の設定により、お使いのブラウザにCookieが保存される場合があります。「Googleマップで開く」を選ぶと、その住所でGoogleマップのサイトを開きます。",
    "Android版アプリで住所を選んでGoogleマップで開くと、その住所がGoogleへ送信されます。",
    "iOS版アプリで住所を選んでGoogleマップで開くと、その住所がGoogleへ送信されます。",
    "Webサイトとアプリで「Xで共有」を選ぶと、Xの投稿画面が開き、表示中の郵便番号、その住所、ZipnamiのURLがXへ送信されます。選ぶまで、Xには何も送信されません。",
  ],
};

/*
 * 3. 広告とアクセス解析: design.md section 2 lists Google AdSense and
 * consent handling as MVP scope. The consent platform is Google Privacy &
 * messaging (Issue #39; design.md section 12), so `consent` names it.
 *
 * `googleAnalytics*` (Issue #92) disclose what the visit measurement sends,
 * the `_ga` cookies, how the consent regions behave, and how to opt out. They
 * state the data design.md section 7 lists, and say the measurement is
 * Google's, not Zipnami's, like the services around them.
 *
 * `consent` describes what Google's own AdSense tag does once the "European
 * regulations" message is published in the AdSense account, which
 * docs/deployment.md makes part of production setup. Nothing in this codebase
 * gates or downgrades ad requests itself (`AdSlot.tsx` pushes to
 * `adsbygoogle` and leaves the decision to the platform), so the sentence is
 * true only once that message is published. The release review in design.md
 * section 12 confirms it.
 *
 * The three paragraphs after the web consent one are the Android app's (Issue #20). The Google Play
 * listing links this page as the app's privacy policy, and Play requires it to
 * cover what the app does: AdMob banners that may read the advertising ID, and
 * the consent the app asks for with Google's UMP before ads
 * (apps/mobile/src/lib/ads-startup.ts). The Zipnami API receives neither, as
 * design.md section 7 says. They name "アプリ" in each sentence so that no
 * statement about the Web site can be read as one about the app.
 *
 * The last three paragraphs are the iOS app's (Issue #159), which the App Store
 * listing links the same way. The AdMob banner may use the advertising
 * identifier (IDFA), and because the App Privacy answers declare data as used
 * for tracking (docs/app-store-privacy.md), the app asks for App Tracking
 * Transparency permission before tracking (expo-tracking-transparency in
 * apps/mobile/app.config.ts). Consent is the same UMP flow as Android's. Each
 * names "iOS版アプリ" so it is not read as the Web site's or Android's.
 */
const advertisingAndAnalytics: PrivacySection = {
  headingId: "privacy-advertising-and-analytics-heading",
  heading: "3. 広告とアクセス解析",
  paragraphs: [
    "広告の配信にはGoogle AdSenseを利用しています。AdSense側の設定により、お使いのブラウザに広告用の識別子やCookieが保存される場合があります。",
    "アクセス状況の把握にはGoogle Analyticsを利用しています。閲覧したページ、参照元、お使いの端末の種類、おおよその地域といったアクセス情報がGoogleへ送信されます。Zipnamiが独自のイベントを送信することはありません。計測のため、Googleがお使いのブラウザに_gaなどのCookieを保存する場合があります。",
    "欧州経済領域（EEA）、英国、スイスからのアクセスでは、Googleの同意管理プラットフォーム（プライバシーとメッセージ）で同意が得られるまで、Cookieを保存せず、個人を特定しない範囲の情報のみをGoogleへ送信します。それ以外の地域からのアクセスは、同意を求めずに計測します。",
    "計測を望まない場合は、同意メッセージで同意しないか、Googleが提供するGoogle Analyticsオプトアウトアドオンをブラウザに導入することで、オプトアウトできます。",
    "欧州経済領域（EEA）、英国、スイスからのアクセスには、Googleの同意管理プラットフォーム（プライバシーとメッセージ）が同意を求めるメッセージを表示します。パーソナライズ広告に同意しない場合や同意が得られる前は、パーソナライズされていない広告または制限付き広告が表示されます。選択はこのメッセージからいつでも変更できます。",
    "Android版アプリでは、広告の配信にGoogle AdMobのバナー広告を利用しています。AdMobは、お使いのAndroid端末の広告IDなどを利用して、広告を選んだり、広告の効果を測ったりする場合があります。",
    "アプリが利用するAdMobの広告IDは、ZipnamiのAPIには送信されません。",
    "Android版アプリでは、欧州経済領域（EEA）、英国、スイスで広告を表示する前に、Googleのユーザーメッセージングプラットフォーム（UMP）を使って同意をおたずねします。アプリは、同意の手順が失敗した場合や広告の配信が許可されない場合、広告を表示しません。アプリは、同意が得られない場合や、保存された同意の選択を読み取れない場合、パーソナライズされていない広告または制限付き広告のみを表示します。",
    "iOS版アプリでは、Google AdMobのバナー広告を表示し、AdMobはお使いのiPhoneの広告ID（IDFA）などを利用して、広告を選んだり、広告の効果を測ったりする場合があります。",
    "iOS版アプリでは、広告のためのトラッキングにお使いのiPhoneの広告IDなどを利用する前に、App Tracking Transparencyによる許可をおたずねし、許可されない場合はトラッキングを行いません。",
    "iOS版アプリでは、欧州経済領域（EEA）、英国、スイスで広告を表示する前に、Googleのユーザーメッセージングプラットフォーム（UMP）を使って同意をおたずねします。iOS版アプリは、同意の手順が失敗した場合や広告の配信が許可されない場合、広告を表示しません。iOS版アプリは、同意が得られない場合や、保存された同意の選択を読み取れない場合、パーソナライズされていない広告または制限付き広告のみを表示します。",
  ],
};

/*
 * 4. 履歴: design.md section 8 ("browser-local history").
 *
 * The sentence states what the code does today. It said "not yet
 * implemented" until Issue #7 shipped the history, and the deployed /privacy
 * kept saying so after the deployed site already kept history (Issue #21).
 * The history is the visitor's own browser storage (`localStorage`), which
 * the Worker never receives, so the sentence names both where it lives and
 * where it does not go.
 *
 * The Android app keeps its own history in the device's storage
 * (`@react-native-async-storage/async-storage`, design.md section 6.3) and
 * never sends it to the server either; the second sentence says so. The iOS app
 * (Issue #159) does the same, so the third sentence says it, and the App
 * Privacy answers declare the history as not collected.
 *
 * Both apps also keep favorites, their notes and the prefecture collection
 * (Issue #191) in the same storage, and nothing sends them either.
 */
const history: PrivacySection = {
  headingId: "privacy-history-heading",
  heading: "4. 履歴",
  paragraphs: [
    "生成した郵便番号の履歴は、お使いのブラウザ内にのみ保存し、サーバーには送信しません。",
    "Android版アプリの履歴は、お使いの端末内にのみ保存し、サーバーには送信しません。",
    "iOS版アプリの履歴は、お使いの端末内にのみ保存し、サーバーには送信しません。",
    "Android版アプリのお気に入り、お気に入りに付けたメモ、都道府県コレクションは、お使いの端末内にのみ保存し、サーバーには送信しません。",
    "iOS版アプリのお気に入り、お気に入りに付けたメモ、都道府県コレクションは、お使いの端末内にのみ保存し、サーバーには送信しません。",
  ],
};

/*
 * 5. お問い合わせ: design.md section 8 (Issue #105).
 *
 * Figma draws the heading and no link, so the words are the application's
 * own. The form is linked and not embedded, so the Content-Security-Policy
 * does not change. It collects no email address, which is why the section
 * says no reply is possible rather than leaving a visitor waiting for one.
 * The address is the form's public responder URL, recorded on Issue #105
 * (issuecomment-6904686822); anyone may open it, so it is not a secret.
 */
const contact: PrivacySection = {
  headingId: "privacy-contact-heading",
  heading: "5. お問い合わせ",
  paragraphs: [
    "お問い合わせは、Googleが提供するGoogleフォームで受け付けています。",
    "フォームでは、お名前（ニックネーム可）、問い合わせの種類、内容をお聞きします。",
    "フォームに入力された内容は、お問い合わせへの対応にのみ利用します。",
    "メールアドレスは収集しないため、返信はできません。",
  ],
  link: {
    label: "お問い合わせフォーム",
    href: "https://docs.google.com/forms/d/e/1FAIpQLSej3EUlVYPDsE6AzzILNLYqqu1kJlDWBJE-vxuNjk8jzqjSnQ/viewform",
  },
};

/** The page's sections, in Figma's order. */
export const privacySections: readonly PrivacySection[] = [
  collectedInformation,
  purposeOfUse,
  advertisingAndAnalytics,
  history,
  contact,
];
