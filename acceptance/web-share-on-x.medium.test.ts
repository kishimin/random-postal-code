import type { PostalCode } from "@zipnami/shared";
import { expect, test as shellTest } from "./fixtures";
import { normalizedPostalCodes } from "./fixtures/postal-code-dataset.ts";
import {
  createPostalCodeGeneratorPage,
  type PostalCodeGeneratorPage,
  respondWith,
} from "./pages/postal-code-generator-page.ts";
import {
  createShareOnXPage,
  type ShareOnXPage,
} from "./pages/share-on-x-page.ts";

/*
 * Acceptance test for Issue #196, the Web half: a person can share the
 * current result on X.
 *
 * What is held is what reaches X's documented Web Intent
 * (https://docs.x.com/x-for-websites/post-button/guides/web-intent): which
 * place and which site the composer is filled in with. The sentence around
 * them is copy that may change, so it is not held here. The app's half is
 * mobile-share-on-x.medium.test.tsx. The wording of the privacy page and of
 * the store data documents is reviewed, not tested.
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

// Two addresses that share a prefecture and a city but not a town.
const sharedCity = datasetEntry("3670030");
const oneAddress = datasetEntry("0640941");

const test = shellTest.extend<{
  postalCodeGeneratorPage: PostalCodeGeneratorPage;
  shareOnXPage: ShareOnXPage;
}>({
  postalCodeGeneratorPage: async ({ page }, use) => {
    await use(createPostalCodeGeneratorPage(page));
  },
  shareOnXPage: async ({ page }, use) => {
    await use(createShareOnXPage(page));
  },
});

test.describe("Issue #196: sharing the current result on X from the Web", () => {
  test.beforeEach(async ({ postalCodeGeneratorPage, shareOnXPage }) => {
    await shareOnXPage.isolateFromX();
    await postalCodeGeneratorPage.stubRandomEndpoint([
      respondWith(sharedCity),
      respondWith(oneAddress),
    ]);
    await postalCodeGeneratorPage.navigate();
  });

  test("there is nothing to share before there is a result", async ({
    postalCodeGeneratorPage,
    shareOnXPage,
  }) => {
    await expect(postalCodeGeneratorPage.generateAction()).toBeVisible();
    await expect(shareOnXPage.shareAction()).toHaveCount(0);
  });

  test("the keyboard opens X's composer with the postal code, the shared address, and a link to Zipnami, and X is not contacted before that", async ({
    postalCodeGeneratorPage,
    shareOnXPage,
  }) => {
    await postalCodeGeneratorPage.generate();
    await expect(shareOnXPage.shareAction()).toBeVisible();
    expect(shareOnXPage.requestsToX()).toEqual([]);

    const composer = await shareOnXPage.shareWithKeyboard();

    expect(`${composer.origin}${composer.pathname}`).toBe(
      "https://x.com/intent/tweet",
    );
    const text = composer.searchParams.get("text") ?? "";
    expect(text).toContain("367-0030");
    expect(text).toContain("埼玉県本庄市");
    // A town that only one of the addresses has would name the wrong place.
    expect(text).not.toContain("朝日町");
    expect(text).not.toContain("早稲田の杜");
    expect(new URL(composer.searchParams.get("url") ?? "").origin).toBe(
      "https://zipnami.pages.dev",
    );
    // The result is still there to go back to.
    await expect(shareOnXPage.resultRegion()).toContainText("367-0030");
  });

  test("generating again shares the new result", async ({
    postalCodeGeneratorPage,
    shareOnXPage,
  }) => {
    await postalCodeGeneratorPage.generate();
    await expect(shareOnXPage.resultRegion()).toContainText("367-0030");
    await postalCodeGeneratorPage.generate();
    await expect(shareOnXPage.resultRegion()).toContainText("064-0941");

    const composer = await shareOnXPage.shareWithKeyboard();

    const text = composer.searchParams.get("text") ?? "";
    expect(text).toContain("064-0941");
    expect(text).toContain("北海道札幌市中央区旭ケ丘");
    expect(text).not.toContain("367-0030");
  });
});
