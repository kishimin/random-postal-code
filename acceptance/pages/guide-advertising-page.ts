import type { Page } from "@playwright/test";
import { adSlotSelector } from "../selectors/advertising-selectors.ts";
import { guideArticleSelectors } from "../selectors/guide-article-selectors.ts";
import { guideSelectors } from "../selectors/guide-selectors.ts";
import { usesSectionHeading } from "../selectors/guide-advertising-selectors.ts";
import {
  createAdvertisingPage,
  type DocumentRect,
} from "./advertising-page.ts";
import { createGuideBackToTopPage } from "./guide-back-to-top-page.ts";

/** What a visitor meets above or below the advertisement on a guide. */
export type NeighbourKind = "body section" | "other";

/** The piece of the page nearest the advertisement on one side. */
export type Neighbour = {
  readonly kind: NeighbourKind;
  /** Its heading or role, so a failure says what was next to the ad. */
  readonly name: string;
  readonly links: number;
};

type Landmark = Neighbour & { readonly rect: DocumentRect };

const bottomOf = (rect: DocumentRect) => rect.y + rect.height;

// Sub-pixel layout rounding differs between engines, so edges that only
// touch may cross by a fraction of a pixel.
const touching = 0.5;

/**
 * Page Object for the advertisement on a guide page, and for the generator
 * overview's section on what a random postal code is useful for (Issue #186).
 *
 * Where the advertisement sits is read from geometry, not from the document's
 * markup: the criterion is about what a visitor sees next to it, and a visitor
 * sees boxes. Everything is located by role and accessible name (ADR-0012).
 *
 * A new file, because the existing Page Objects are locked. It composes the
 * Issue #9 one for the advertisement itself.
 * @param page - The Playwright page driving the browser.
 */
export const createGuideAdvertisingPage = (page: Page) => {
  const advertising = createAdvertisingPage(page);
  const backToTop = createGuideBackToTopPage(page);

  const main = () => page.getByRole("main");

  const region = (name: string) =>
    main().getByRole("region", { name, exact: true });

  // The second-level headings that do not head body text.
  const notBody: readonly string[] = [
    guideSelectors.sourcesHeading,
    guideArticleSelectors.relatedGuidesHeading,
  ];

  const headingNames = async () =>
    (await main().getByRole("heading", { level: 2 }).allInnerTexts()).map(
      (name) => name.trim(),
    );

  /** The guide's body sections, by their visible headings, in order. */
  const bodySectionNames = async () =>
    (await headingNames()).filter((name) => !notBody.includes(name));

  const bodySection = (name: string) => region(name);

  // Everything on the guide the advertisement could end up next to.
  const landmarks = async (): Promise<readonly Landmark[]> => {
    const sections: Landmark[] = [];

    for (const name of await headingNames()) {
      sections.push({
        kind: notBody.includes(name) ? "other" : "body section",
        name,
        links: await region(name).getByRole("link").count(),
        rect: await advertising.documentRectOf(region(name)),
      });
    }

    const others = [
      ["header", page.getByRole("banner")],
      ["h1", main().getByRole("heading", { level: 1 })],
      ["トップへ戻る", backToTop.backToTopLinks()],
      ["footer", page.getByRole("contentinfo")],
    ] as const;
    for (const [name, locator] of others) {
      sections.push({
        kind: "other",
        name,
        links: await locator.getByRole("link").count(),
        rect: await advertising.documentRectOf(locator),
      });
    }

    return sections;
  };

  /**
   * What is nearest above and nearest below the advertisement, or undefined
   * on a side with nothing.
   */
  const advertisementNeighbours = async () => {
    const advertisement = await advertising.documentRectOf(
      advertising.advertisingRegion(),
    );
    const all = await landmarks();

    const [above] = all
      .filter(({ rect }) => bottomOf(rect) <= advertisement.y + touching)
      .sort((first, second) => bottomOf(second.rect) - bottomOf(first.rect));
    const [below] = all
      .filter(({ rect }) => rect.y >= bottomOf(advertisement) - touching)
      .sort((first, second) => first.rect.y - second.rect.y);

    const describe = (neighbour: Landmark | undefined) =>
      neighbour && {
        kind: neighbour.kind,
        name: neighbour.name,
        links: neighbour.links,
      };

    return { above: describe(above), below: describe(below) };
  };

  /**
   * Where the guide's own text and controls are: its h1, its lead, each of its
   * sections, and every link and button on the page.
   */
  const contentRects = async (): Promise<readonly DocumentRect[]> => {
    const sections = (await headingNames()).map(region);

    return [
      await advertising.documentRectOf(
        main().getByRole("heading", { level: 1 }),
      ),
      await advertising.documentRectOf(main().getByRole("paragraph").first()),
      ...(await Promise.all(
        sections.map((section) => advertising.documentRectOf(section)),
      )),
      ...(await advertising.documentRectsOf(
        page.getByRole("link").or(page.getByRole("button")),
      )),
    ];
  };

  /**
   * Every control inside an ad unit, wherever the unit is. A slot with no ad
   * is not a region (ui-design.md section 7), so the region cannot answer
   * this for it.
   */
  const interactiveControlsInsideAdUnits = () => {
    const units = page.locator(adSlotSelector);

    return units.getByRole("button").or(units.getByRole("link"));
  };

  /** The overview's section on what a random postal code is useful for. */
  const usesSection = () => region(usesSectionHeading);

  const usesHeading = () =>
    usesSection().getByRole("heading", {
      level: 2,
      name: usesSectionHeading,
      exact: true,
    });

  const uses = () => usesSection().getByRole("listitem");

  /** Each line of text the uses show, trimmed. */
  const usesTexts = async () =>
    (await uses().allInnerTexts())
      .flatMap((text) => text.split("\n"))
      .map((line) => line.trim())
      .filter((line) => line !== "");

  /** Everything main says, as one string. */
  const mainText = () => main().innerText();

  /** The first control a visitor reaches in main, in document order. */
  const firstControlInMain = () =>
    main().getByRole("button").or(main().getByRole("link")).first();

  return {
    ...advertising,
    /** Follows the guide's トップへ戻る link, staying in the application. */
    followBackToTop: backToTop.followBackToTop,
    backToTopLink: backToTop.backToTopLinks,
    bodySectionNames,
    bodySection,
    advertisementNeighbours,
    contentRects,
    interactiveControlsInsideAdUnits,
    usesSection,
    usesHeading,
    uses,
    usesTexts,
    mainText,
    firstControlInMain,
  };
};

export type GuideAdvertisingPage = ReturnType<
  typeof createGuideAdvertisingPage
>;
