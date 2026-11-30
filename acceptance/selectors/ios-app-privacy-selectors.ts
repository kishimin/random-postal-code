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
  /** The policy names the iOS app at all. */
  iosApp: /iOS|iPhone/,

  /** The iOS app's banner is Google AdMob. */
  adMob: aboutIosApp("AdMob"),

  /** The advertising identifier the AdMob SDK reads on an iPhone (IDFA). */
  advertisingId: aboutIosApp("広告ID|広告識別子|IDFA"),

  /**
   * The iOS app asks for App Tracking Transparency permission before
   * tracking: tracking and permission in the same sentence.
   */
  trackingPermission: aboutIosApp(
    "トラッキング[^。]*許可|許可[^。]*トラッキング|App Tracking Transparency",
  ),

  /** The iOS app's history stays on the device it was made on. */
  historyOnDevice: new RegExp(
    `${ios}(?=[^。]*履歴)[^。]*(?:端末|デバイス|iPhone)(?:内|に|上)`,
  ),

  /*
   * The data types the App Privacy answers declare for the AdMob SDK, in the
   * page's words. Each is one of the seven App Store Connect types, or a pair
   * of them the page may name together.
   */
  collectedData: {
    /** Coarse Location. */
    approximateLocation: aboutIosApp(
      "おおよその位置|おおまかな位置|大まかな位置",
    ),
    /** Product Interaction. */
    usage: aboutIosApp("利用状況|操作"),
    /** Crash Data and Other Diagnostic Data. */
    diagnostics: aboutIosApp("診断|クラッシュ"),
    /** Device ID and Advertising Data. */
    identifiers: aboutIosApp("広告ID|広告識別子|IDFA|デバイスID|端末の識別子"),
    /** Performance Data. */
    performance: aboutIosApp("パフォーマンス|性能"),
  },
} as const;
