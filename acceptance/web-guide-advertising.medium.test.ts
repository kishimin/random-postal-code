import type { PostalCode } from "@zipnami/shared";
import { expect, test as shellTest } from "./fixtures";
import { normalizedPostalCodes } from "./fixtures/postal-code-dataset.ts";
import {
  createAccessibilityPage,
  type AccessibilityPage,
} from "./pages/accessibility-page.ts";
import {
  createAdEligibilityPage,
  type AdActivity,
  type AdEligibilityPage,
} from "./pages/ad-eligibility-page.ts";
import { rectanglesOverlap } from "./pages/advertising-page.ts";
import {
  createDependencyFailurePage,
  refuseLiveThirdPartyRequests,
  type DependencyFailurePage,
} from "./pages/dependency-failure-page.ts";
import {
  createGuideAdvertisingPage,
  type GuideAdvertisingPage,
} from "./pages/guide-advertising-page.ts";
import {
  createGuideArticlePage,
  type GuideArticlePage,
} from "./pages/guide-article-page.ts";
import { createGuidePage, type GuidePage } from "./pages/guide-page.ts";
import {
  createPostalCodeGeneratorPage,
  respondUnavailable,
  respondWith,
  type PostalCodeGeneratorPage,
} from "./pages/postal-code-generator-page.ts";
import { representativeViewports } from "./selectors/accessibility-selectors.ts";
import { advertisingSelectors } from "./selectors/advertising-selectors.ts";
import { figmaCopy } from "./selectors/figma-copy.ts";
import {
  anyGuide,
  minimumUses,
  usesSectionHeading,
} from "./selectors/guide-advertising-selectors.ts";
import {
  categorizedGuides,
  guideIndex,
} from "./selectors/guide-article-selectors.ts";

/*
 * Acceptance test for Issue #186: Show ads on the original guide pages instead
 * of the generator's result screen.
 *
 * Each test name starts with the acceptance criterion it holds, numbered in
 * the Issue's order:
 *
 *   AC-2  Each of the ten guides shows exactly one advertising region with a
 *         visible 広告 label.
 *   AC-3  The region sits between two body sections, next to no navigation,
 *         and overlaps no text or control.
 *   AC-4  No state of `/` that shows a result requests an ad.
 *   AC-5  Moving from a guide to a screen without ads leaves no unit behind
 *         and requests nothing; moving to another guide shows one unit.
 *   AC-6  When advertising fails, never answers, or throws, the guide stays
 *         readable and its links work, and so do generating, reading and
 *         copying on the generator afterwards.
 *   AC-8  The overview says what a random postal code is useful for, while no
 *         result is shown.
 *
 * Held by other acceptance tests, rewritten for this Issue with the owner's
 * approval (ADR-0080,
 * https://github.com/kishimin/random-postal-code/issues/186#issuecomment-7680045336):
 *
 * - AC-2's counts (one loader request, one unit, one push) on each guide:
 *   web-guide-pages (AC-9) and web-guide-articles (AC-10).
 * - AC-4's idle, first loading and first error states, `/privacy` and the
 *   not-found screen: web-ad-eligibility (AC-2). `/guide`:
 *   web-guide-articles (AC-10).
 * - AC-6's loader that stops being retried: web-advertising-boundary. The
 *   retry after an API failure, and the same journeys against a real Worker:
 *   dependency-failure-isolation and web-mvp-end-to-end.
 *
 * Held unchanged: AC-7 (no loader in the prerendered HTML) by
 * web-crawlable-pages and web-crawlable-pages-build.
 *
 * Not held by a test: AC-1, AC-9 and AC-10 are about documents and process,
 * settled by review of the change.
 *
 * Nothing here contacts Google. The loader is answered by the Issue #9
 * substitute, which fills any unit it finds, or by one of the failures, and
 * the Issue #17 guard refuses every other third-party request, a shown
 * result's map included.
 */

/**
 * Finds a postal code in the shared acceptance dataset.
 * @param postalCode - The canonical seven-digit code to look up.
 */
const datasetEntry = (postalCode: string): PostalCode => {
  const entry = normalizedPostalCodes.find(
    (candidate) => candidate.postalCode === postalCode,
  );

  if (!entry) {
    throw new Error(`The acceptance dataset has no postal code ${postalCode}.`);
  }

  return entry;
};

const result = datasetEntry("3670030");

// The widths the guides are held at elsewhere: desktop, tablet, phone, and the
// narrowest phone.
const criterionWidths = [1440, 768, 390, 320];
const criterionViewports = representativeViewports.filter((viewport) =>
  criterionWidths.includes(viewport.width),
);

// How long a screen is watched for a late ad request, as in the Issue #120
// acceptance test. Generous rather than tuned: what is held is an absence.
const settleWindow = 2000;

// Long enough for a bounded retry schedule to finish, as in the Issue #9
// acceptance test.
const retryScheduleWindow = 4000;

const nothingRequested: AdActivity = { loaderRequests: 0, pushes: 0 };

/*
 * Extends the shell fixture rather than editing it (committed files under
 * acceptance/ are locked). The ad observer is only set up by the tests that
 * ask for it, and then before anything navigates.
 *
 * `page` itself is extended so the third-party guard is the first route every
 * test installs: Playwright consults the most recent matching route first, so
 * each substitute installed afterwards still answers its own requests.
 */
const test = shellTest.extend<{
  accessibilityPage: AccessibilityPage;
  adEligibilityPage: AdEligibilityPage;
  dependencyFailurePage: DependencyFailurePage;
  guideAdvertisingPage: GuideAdvertisingPage;
  guideArticlePage: GuideArticlePage;
  guidePage: GuidePage;
  postalCodeGeneratorPage: PostalCodeGeneratorPage;
}>({
  page: async ({ page }, use) => {
    await refuseLiveThirdPartyRequests(page);
    await use(page);
  },
  accessibilityPage: async ({ page }, use) => {
    await use(createAccessibilityPage(page));
  },
  adEligibilityPage: async ({ page }, use) => {
    const adEligibilityPage = createAdEligibilityPage(page);
    await adEligibilityPage.recordAdPushes();
    await adEligibilityPage.answerAdRequestsWithFilledAds();
    await use(adEligibilityPage);
  },
  dependencyFailurePage: async ({ page }, use) => {
    const dependencyFailurePage = createDependencyFailurePage(page);
    await use(dependencyFailurePage);
    await dependencyFailurePage.releaseHeldAdvertisingRequests();
  },
  guideAdvertisingPage: async ({ page }, use) => {
    await use(createGuideAdvertisingPage(page));
  },
  guideArticlePage: async ({ page }, use) => {
    await use(createGuideArticlePage(page));
  },
  guidePage: async ({ page }, use) => {
    await use(createGuidePage(page));
  },
  postalCodeGeneratorPage: async ({ page }, use) => {
    await use(createPostalCodeGeneratorPage(page));
  },
});

/**
 * Holds that the current screen requested no ad since `before`, and shows
 * none, on arrival and again after a late request has had time to arrive.
 * @param adEligibilityPage - The ad observer.
 * @param before - The activity to compare against.
 */
const expectNoAdRequestedSince = async (
  adEligibilityPage: AdEligibilityPage,
  before: AdActivity,
) => {
  await expect(adEligibilityPage.adUnits()).toHaveCount(0);
  await expect(adEligibilityPage.advertisingRegion()).toHaveCount(0);

  await adEligibilityPage.letLateAdRequestsArrive(settleWindow);

  expect(await adEligibilityPage.adActivity()).toEqual(before);
  await expect(adEligibilityPage.adUnits()).toHaveCount(0);
  await expect(adEligibilityPage.advertisingRegion()).toHaveCount(0);
};

/**
 * Opens a guide and waits until its ad is shown, so a later screen has an ad
 * to leave behind. Returns the activity at that point.
 * @param guidePage - The guide pages' Page Object.
 * @param adEligibilityPage - The ad observer.
 */
const openGuideWithItsAd = async (
  guidePage: GuidePage,
  adEligibilityPage: AdEligibilityPage,
): Promise<AdActivity> => {
  await guidePage.navigate(anyGuide.path);
  await expect(guidePage.heading(anyGuide.name)).toBeVisible();
  await expect(adEligibilityPage.advertisingRegion()).toBeVisible();
  await expect(adEligibilityPage.adUnits()).toHaveCount(1);

  return adEligibilityPage.adActivity();
};

test.describe("Issue #186: each guide carries one advertisement between two of its body sections", () => {
  for (const guide of categorizedGuides) {
    test(`AC-2 AC-3 ${guide.path}: one advertising region with a visible 広告 label sits between two body sections at 1440, 768, 390 and 320px, next to no navigation and over no text or control`, async ({
      accessibilityPage,
      guideAdvertisingPage,
      guidePage,
    }) => {
      await guideAdvertisingPage.substituteAdvertisingSdk();
      await guidePage.navigate(guide.path);
      await expect(guidePage.heading(guide.name)).toBeVisible();

      const advertisement = guideAdvertisingPage.advertisingRegion();
      await expect(advertisement).toHaveCount(1);
      await expect(
        accessibilityPage.visibleTextInside(
          advertisement,
          advertisingSelectors.regionLabel,
        ),
      ).toBeVisible();

      for (const viewport of criterionViewports) {
        await accessibilityPage.resizeTo(viewport);
        const rect = await guideAdvertisingPage.documentRectOf(advertisement);

        // An advertisement with no area is next to nothing and over nothing.
        expect(rect.width, viewport.name).toBeGreaterThan(0);
        expect(rect.height, viewport.name).toBeGreaterThan(0);

        // Body text on both sides. A section that ends in a list of links is
        // navigation too, so neither neighbour may hold one.
        const { above, below } =
          await guideAdvertisingPage.advertisementNeighbours();
        expect(
          { above: above?.kind, below: below?.kind },
          `${viewport.name}: ${JSON.stringify({ above, below })}`,
        ).toEqual({ above: "body section", below: "body section" });
        expect(above?.links, above?.name).toBe(0);
        expect(below?.links, below?.name).toBe(0);

        const content = await guideAdvertisingPage.contentRects();
        expect(
          content.filter((occupied) => rectanglesOverlap(rect, occupied)),
          viewport.name,
        ).toEqual([]);

        expect(
          await accessibilityPage.hasHorizontalOverflow(),
          viewport.name,
        ).toBe(false);
      }
    });
  }
});

test.describe("Issue #186: the generator requests no ad once it shows a result", () => {
  test("AC-4 a shown result, the next generation while it loads, and its failure request no ad", async ({
    adEligibilityPage,
    postalCodeGeneratorPage,
  }) => {
    await postalCodeGeneratorPage.stubRandomEndpoint([
      respondWith(result),
      respondUnavailable(),
    ]);
    await postalCodeGeneratorPage.navigate();
    await postalCodeGeneratorPage.generate();
    await expect(
      postalCodeGeneratorPage.postalCodeDisplay(result.postalCode),
    ).toBeVisible();
    await expectNoAdRequestedSince(adEligibilityPage, nothingRequested);

    // Loading, with the earlier result still shown.
    postalCodeGeneratorPage.holdResponses();
    await postalCodeGeneratorPage.generate();
    await expect(postalCodeGeneratorPage.generateAction()).toBeDisabled();
    await expect(
      postalCodeGeneratorPage.postalCodeDisplay(result.postalCode),
    ).toBeVisible();
    await expectNoAdRequestedSince(adEligibilityPage, nothingRequested);
    await expect(postalCodeGeneratorPage.generateAction()).toBeDisabled();

    // Failed, with the earlier result still shown.
    postalCodeGeneratorPage.releaseResponses();
    await expect(postalCodeGeneratorPage.retryAction()).toBeVisible();
    await expect(
      postalCodeGeneratorPage.postalCodeDisplay(result.postalCode),
    ).toBeVisible();
    await expectNoAdRequestedSince(adEligibilityPage, nothingRequested);
  });
});

test.describe("Issue #186: moving on from a guide", () => {
  test("AC-5 from a guide to the generator and a result there, no ad unit is left behind and no ad is requested", async ({
    adEligibilityPage,
    guideAdvertisingPage,
    guidePage,
    postalCodeGeneratorPage,
  }) => {
    await postalCodeGeneratorPage.stubRandomEndpoint([respondWith(result)]);
    const onGuide = await openGuideWithItsAd(guidePage, adEligibilityPage);

    // Within the application, so the document the guide's ad was rendered
    // into is the one the generator now occupies.
    await guideAdvertisingPage.followBackToTop();
    await expect(postalCodeGeneratorPage.startAction()).toBeVisible();
    await expectNoAdRequestedSince(adEligibilityPage, onGuide);

    await postalCodeGeneratorPage.generate();
    await expect(
      postalCodeGeneratorPage.postalCodeDisplay(result.postalCode),
    ).toBeVisible();
    await expectNoAdRequestedSince(adEligibilityPage, onGuide);
  });

  test("AC-5 going back from a guide to the generator it was opened from leaves no ad unit behind and requests no ad", async ({
    adEligibilityPage,
    guidePage,
    postalCodeGeneratorPage,
  }) => {
    await postalCodeGeneratorPage.navigate();
    await expect(postalCodeGeneratorPage.startAction()).toBeVisible();

    await guidePage.follow(guidePage.footerGuideLink(anyGuide.name));
    await expect(guidePage.heading(anyGuide.name)).toBeVisible();
    await expect(adEligibilityPage.advertisingRegion()).toBeVisible();
    const onGuide = await adEligibilityPage.adActivity();
    expect(onGuide.loaderRequests).toBeGreaterThan(0);

    await adEligibilityPage.goBack();
    await expect(postalCodeGeneratorPage.startAction()).toBeVisible();

    await expectNoAdRequestedSince(adEligibilityPage, onGuide);
  });

  test("AC-5 from a guide to the guide index, no ad unit is left behind and no ad is requested", async ({
    adEligibilityPage,
    guideArticlePage,
    guidePage,
  }) => {
    const onGuide = await openGuideWithItsAd(guidePage, adEligibilityPage);

    await guidePage.follow(guideArticlePage.footerIndexLink());
    await expect(guidePage.heading(guideIndex.name)).toBeVisible();

    await expectNoAdRequestedSince(adEligibilityPage, onGuide);
  });

  test("AC-5 from a guide to another guide, the new guide shows exactly one ad unit, requested once", async ({
    adEligibilityPage,
    guideArticlePage,
    guidePage,
  }) => {
    const onGuide = await openGuideWithItsAd(guidePage, adEligibilityPage);

    const link = guideArticlePage.relatedGuideLinks().first();
    const nextName = (await link.innerText()).trim();
    expect(nextName).not.toBe(anyGuide.name);
    await guidePage.follow(link);
    await expect(guidePage.heading(nextName)).toBeVisible();

    await expect(adEligibilityPage.advertisingRegion()).toBeVisible();
    await expect(adEligibilityPage.adUnits()).toHaveCount(1);

    await adEligibilityPage.letLateAdRequestsArrive(settleWindow);
    await expect(adEligibilityPage.adUnits()).toHaveCount(1);
    // One more push, for the new guide's own unit, and not one per visit of
    // every unit so far. The loader already in the document is not asked for
    // again.
    expect(await adEligibilityPage.adActivity()).toEqual({
      loaderRequests: onGuide.loaderRequests,
      pushes: onGuide.pushes + 1,
    });
  });
});

/*
 * The three ways advertising fails that the criterion names. Each installs its
 * failure before navigating, and counts the requests that met it. A request is
 * counted as it arrives, a moment before its failure reaches the page, so the
 * test also gives the page time to react before it looks.
 */
const advertisingFailures = [
  {
    name: "every advertising request fails",
    install: (pages: FailurePages) =>
      pages.guideAdvertisingPage.failEveryAdvertisingRequest(),
    occurrences: (pages: FailurePages) =>
      pages.guideAdvertisingPage.advertisingScriptRequestCount(),
  },
  {
    name: "no advertising request is ever answered",
    install: (pages: FailurePages) =>
      pages.dependencyFailurePage.holdEveryAdvertisingRequest(),
    occurrences: (pages: FailurePages) =>
      pages.dependencyFailurePage.advertisingRequestCount(),
  },
  {
    name: "the advertising script throws",
    install: (pages: FailurePages) =>
      pages.dependencyFailurePage.serveThrowingAdvertisingSdk(),
    occurrences: (pages: FailurePages) =>
      pages.dependencyFailurePage.answeredAdvertisingRequestCount(),
  },
] as const;

type FailurePages = {
  readonly dependencyFailurePage: DependencyFailurePage;
  readonly guideAdvertisingPage: GuideAdvertisingPage;
};

test.describe("Issue #186: a guide whose advertising fails", () => {
  for (const failure of advertisingFailures) {
    test(`AC-6 when ${failure.name}, the guide's text stays readable with no empty box labelled 広告, its links work, and a result can then be generated, read and copied`, async ({
      dependencyFailurePage,
      guideAdvertisingPage,
      guideArticlePage,
      guidePage,
      postalCodeGeneratorPage,
    }) => {
      const pages = { dependencyFailurePage, guideAdvertisingPage };
      await postalCodeGeneratorPage.recordClipboardWrites();
      await postalCodeGeneratorPage.stubRandomEndpoint([respondWith(result)]);
      await failure.install(pages);
      await guidePage.navigate(anyGuide.path);
      await expect(guidePage.heading(anyGuide.name)).toBeVisible();

      // There has to have been something to fail, or this would hold for a
      // guide that never advertises.
      await expect.poll(() => failure.occurrences(pages)).toBeGreaterThan(0);

      const sections = await guideAdvertisingPage.bodySectionNames();
      expect(sections.length).toBeGreaterThanOrEqual(2);
      for (const name of sections) {
        await expect(guideAdvertisingPage.bodySection(name)).toBeVisible();
      }
      // ui-design.md section 7: a slot with no ad collapses, label included.
      // Looked at again once the retries have run, for a label that arrives
      // late.
      await expect(guideAdvertisingPage.advertisingRegion()).toHaveCount(0);
      await guideAdvertisingPage.letFurtherAttemptsArrive(retryScheduleWindow);
      await expect(guideAdvertisingPage.advertisingRegion()).toHaveCount(0);

      const link = guideArticlePage.relatedGuideLinks().first();
      const nextName = (await link.innerText()).trim();
      await guidePage.follow(link);
      await expect(guidePage.heading(nextName)).toBeVisible();
      await expect(guidePage.notFoundHeading()).toHaveCount(0);

      // And the way home, where the core works in the same document.
      await guideAdvertisingPage.followBackToTop();
      await expect.poll(() => guidePage.currentPath()).toBe("/");
      await expect(postalCodeGeneratorPage.startAction()).toBeVisible();

      await postalCodeGeneratorPage.generate();
      await expect(
        postalCodeGeneratorPage.postalCodeDisplay(result.postalCode),
      ).toBeVisible();
      for (const address of result.addresses) {
        await expect(
          postalCodeGeneratorPage.addressEntry(address),
        ).toBeVisible();
      }
      await postalCodeGeneratorPage.copy();
      await expect
        .poll(() => postalCodeGeneratorPage.clipboardWrites())
        .toContain(result.postalCode);
    });
  }
});

test.describe("Issue #186: the overview says what a random postal code is useful for", () => {
  test.beforeEach(async ({ guideAdvertisingPage }) => {
    await guideAdvertisingPage.failEveryAdvertisingRequest();
  });

  test(`AC-8 before any generation, / has a section headed ${usesSectionHeading} with at least three uses, and the generate action stays the first control in main`, async ({
    guideAdvertisingPage,
    postalCodeGeneratorPage,
  }) => {
    await postalCodeGeneratorPage.navigate();
    await expect(postalCodeGeneratorPage.startAction()).toBeVisible();

    await expect(guideAdvertisingPage.usesHeading()).toBeVisible();
    expect(await guideAdvertisingPage.uses().count()).toBeGreaterThanOrEqual(
      minimumUses,
    );
    for (const use of await guideAdvertisingPage.uses().all()) {
      await expect(use).toBeVisible();
    }

    await expect(
      guideAdvertisingPage.firstControlInMain(),
    ).toHaveAccessibleName(figmaCopy.startAction);
  });

  test("AC-8 the section stays while a first generation loads and then fails with no result, and is gone once a result is shown", async ({
    guideAdvertisingPage,
    postalCodeGeneratorPage,
  }) => {
    await postalCodeGeneratorPage.stubRandomEndpoint([
      respondUnavailable(),
      respondWith(result),
    ]);
    await postalCodeGeneratorPage.navigate();

    postalCodeGeneratorPage.holdResponses();
    await postalCodeGeneratorPage.generate();
    await expect(postalCodeGeneratorPage.generateAction()).toBeDisabled();
    await expect(guideAdvertisingPage.usesHeading()).toBeVisible();

    postalCodeGeneratorPage.releaseResponses();
    await expect(postalCodeGeneratorPage.retryAction()).toBeVisible();
    await expect(guideAdvertisingPage.usesHeading()).toBeVisible();
    await expect(
      guideAdvertisingPage.firstControlInMain(),
    ).toHaveAccessibleName(figmaCopy.retryAction);

    await postalCodeGeneratorPage.generate();
    await expect(
      postalCodeGeneratorPage.postalCodeDisplay(result.postalCode),
    ).toBeVisible();
    await expect(guideAdvertisingPage.usesSection()).toHaveCount(0);
  });

  test("AC-8 no guide repeats the section's text", async ({
    guideAdvertisingPage,
    guidePage,
    postalCodeGeneratorPage,
  }) => {
    await postalCodeGeneratorPage.navigate();
    await expect(guideAdvertisingPage.usesHeading()).toBeVisible();
    const texts = [
      usesSectionHeading,
      ...(await guideAdvertisingPage.usesTexts()),
    ];
    expect(texts.length).toBeGreaterThan(minimumUses);

    const repeated: string[] = [];
    for (const guide of categorizedGuides) {
      await guidePage.navigate(guide.path);
      await expect(guidePage.heading(guide.name)).toBeVisible();
      const guideText = await guideAdvertisingPage.mainText();
      repeated.push(
        ...texts
          .filter((text) => guideText.includes(text))
          .map((text) => `${guide.path}: ${text}`),
      );
    }
    expect(repeated).toEqual([]);
  });
});

test.describe("Issue #186: the overview's uses, read without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("AC-8 the prerendered HTML of / carries the section and its uses", async ({
    guideAdvertisingPage,
    postalCodeGeneratorPage,
  }) => {
    await postalCodeGeneratorPage.navigate();

    await expect(guideAdvertisingPage.usesHeading()).toBeVisible();
    expect(await guideAdvertisingPage.uses().count()).toBeGreaterThanOrEqual(
      minimumUses,
    );
  });
});
