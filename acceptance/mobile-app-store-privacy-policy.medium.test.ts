import { expect, test as shellTest } from "./fixtures";
import {
  createAdvertisingPage,
  type AdvertisingPage,
} from "./pages/advertising-page.ts";
import {
  createPrivacyDisclosurePage,
  type PrivacyDisclosurePage,
} from "./pages/privacy-disclosure-page.ts";
import { iosAppPrivacySelectors } from "./selectors/ios-app-privacy-selectors.ts";
import { privacySelectors } from "./selectors/privacy-selectors.ts";

/*
 * Acceptance test for Issue #159, AC-3, the page half: the privacy policy
 * whose URL the App Store listing gives describes the iOS app's data use the
 * same way as the App Privacy answers.
 *
 * The answers are recorded in docs/app-store-privacy.md and held by
 * mobile-app-store-release.medium.test.ts. They declare that the AdMob SDK
 * collects coarse location, product interaction, crash and other diagnostic
 * data, the device ID and advertising data, and performance data, some of it
 * for tracking, and that the history is not collected. So the page has to say
 * the same about the iOS app: it shows AdMob ads that use the advertising
 * identifier (IDFA), it asks for App Tracking Transparency permission before
 * tracking, it keeps the history on the device and does not send it, and the
 * collected-information section names each of those data types for the iOS
 * app.
 *
 * Each statement is held inside the section of Figma's headings it belongs
 * under and inside one sentence about the iOS app, as Issue #20's test does
 * for the Android app, so a sentence about the Android app or the Web site
 * does not satisfy it. That the page is publicly reachable on the deployed
 * site is the release checklist's (docs/app-store-release-checklist.md).
 * Whether the wording is legally sufficient is not held here.
 *
 * A separate "the policy names the iOS app" test was dropped with the owner's
 * approval on Issue #182: every test below already needs a sentence naming
 * the iOS app, so it had no failure of its own.
 *
 * Nothing here contacts Google: every advertising request is refused first.
 */

const test = shellTest.extend<{
  advertisingPage: AdvertisingPage;
  privacyDisclosurePage: PrivacyDisclosurePage;
}>({
  advertisingPage: async ({ page }, use) => {
    await use(createAdvertisingPage(page));
  },
  privacyDisclosurePage: async ({ page }, use) => {
    await use(createPrivacyDisclosurePage(page));
  },
});

const { collectedInformation, advertisingAndAnalytics, history } =
  privacySelectors.sectionHeadings;

test.describe("Issue #159: the privacy policy describes the iOS app as the App Privacy answers do", () => {
  test.beforeEach(async ({ advertisingPage, privacyDisclosurePage }) => {
    await advertisingPage.failEveryAdvertisingRequest();
    await privacyDisclosurePage.navigate();
    await expect(privacyDisclosurePage.heading()).toBeVisible();
  });

  test("AC-3 the advertising section says the iOS app shows Google AdMob ads that use the advertising identifier", async ({
    privacyDisclosurePage,
  }) => {
    await expect(
      privacyDisclosurePage.sectionStating(
        advertisingAndAnalytics,
        iosAppPrivacySelectors.adMob,
      ),
    ).toHaveCount(1);
    await expect(
      privacyDisclosurePage.sectionStating(
        advertisingAndAnalytics,
        iosAppPrivacySelectors.advertisingId,
      ),
    ).toHaveCount(1);
  });

  test("AC-3 the advertising section says the iOS app asks for tracking permission", async ({
    privacyDisclosurePage,
  }) => {
    await expect(
      privacyDisclosurePage.sectionStating(
        advertisingAndAnalytics,
        iosAppPrivacySelectors.trackingPermission,
      ),
    ).toHaveCount(1);
  });

  test("AC-3 the history section says the iOS app keeps its history on the device and does not send it", async ({
    privacyDisclosurePage,
  }) => {
    await expect(
      privacyDisclosurePage.sectionStating(
        history,
        iosAppPrivacySelectors.historyOnDevice,
      ),
    ).toHaveCount(1);
  });

  for (const [dataType, statement] of Object.entries(
    iosAppPrivacySelectors.collectedData,
  )) {
    test(`AC-3 the collected-information section names the iOS app's ${dataType} data`, async ({
      privacyDisclosurePage,
    }) => {
      await expect(
        privacyDisclosurePage.sectionStating(collectedInformation, statement),
      ).toHaveCount(1);
    });
  }
});
