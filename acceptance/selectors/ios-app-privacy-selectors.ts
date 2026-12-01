/*
 * What the Issue #159 privacy policy test looks for on /privacy.
 *
 * The App Store listing links the same privacy policy URL as Google Play, and
 * the page has to describe the iOS app the way the App Privacy answers in
 * docs/app-store-privacy.md do. Each expression fixes, within one sentence
 * (`[^。]` stops at the full stop), that the sentence is about the iOS app and
 * what it has to say; the rest of the wording is the page's own, as with
 * mobile-app-privacy-selectors.ts (ADR-0054).
 *
 * "About the iOS app" is a lookahead for iOS or iPhone anywhere later in the
 * same sentence, so a sentence about the Android app or the Web site cannot
 * satisfy it, while "iOS版アプリでは、…" and "…お使いのiPhoneの…" both can.
 *
 * Tightened with the owner's approval on Issue #182 (ADR-0080): one
 * expression per declared data type, and the history and tracking
 * permission statements require the negative or asking verb, so the
 * opposite statement does not pass.
 */

/** iOS or iPhone, later in the same sentence. */
const ios = String.raw`(?=[^。]*(?:iOS|iPhone))`;

/**
 * A statement about the iOS app.
 * @param statement - What the sentence has to say, as a regular expression
 *   source that does not cross a full stop.
 * @returns The expression that finds the statement in a sentence naming iOS.
 */
const aboutIosApp = (statement: string): RegExp =>
  new RegExp(`${ios}[^。]*(?:${statement})`);

export const iosAppPrivacySelectors = {
  /** The iOS app's banner is Google AdMob. */
  adMob: aboutIosApp("AdMob"),

  /** The advertising identifier the AdMob SDK reads on an iPhone (IDFA). */
  advertisingId: aboutIosApp("広告ID|広告識別子|IDFA"),

  /**
   * The iOS app asks for App Tracking Transparency permission before
   * tracking: tracking and the permission in the same sentence, with an
   * asking verb that no negation follows before the next comma or full stop
   * ("おたずねしません", "求めない" and "得ずに" do not pass).
   */
  trackingPermission: aboutIosApp(
    "(?:App Tracking Transparency|トラッキング)[^。]*許可を[^、。]*?(?:おたずね|お尋ね|求め|確認|いただ|お願い|得)(?![^、。]*(?:ません|ない|ず))",
  ),

  /**
   * The iOS app's history stays on the device it was made on, and the same
   * sentence says it is not sent ("サーバーにも送信します" does not pass).
   */
  historyOnDevice: new RegExp(
    `${ios}(?=[^。]*履歴)(?=[^。]*(?:送信し|送信され|送り|送ら|出し)(?:ません|ない))[^。]*(?:端末|デバイス|iPhone)(?:内|に|上)`,
  ),

  /*
   * The data types the App Privacy answers declare for the AdMob SDK, in the
   * page's words: one expression for each of the seven App Store Connect
   * types, so the page dropping one of them is caught.
   */
  collectedData: {
    /** Coarse Location. */
    coarseLocation: aboutIosApp("おおよその位置|おおまかな位置|大まかな位置"),
    /** Device ID. */
    deviceId: aboutIosApp("端末の識別子|端末識別子|デバイスID|端末ID"),
    /** Product Interaction. */
    productInteraction: aboutIosApp("利用状況|操作"),
    /** Advertising Data. */
    advertisingData: aboutIosApp("広告ID|広告識別子|IDFA|広告データ"),
    /** Performance Data. */
    performanceData: aboutIosApp("パフォーマンス|性能"),
    /** Crash Data. */
    crashData: aboutIosApp("クラッシュ"),
    /** Other Diagnostic Data. */
    otherDiagnosticData: aboutIosApp("診断"),
  },
} as const;
