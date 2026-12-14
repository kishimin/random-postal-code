import { guides, type Guide } from "./guide-selectors.ts";

/*
 * What the Issue #186 acceptance tests locate the guides' advertisement and
 * the generator overview's new section by. Every string is ui-design.md
 * section 5.5's contract.
 */

/** The overview's section on what a random postal code is useful for. */
export const usesSectionHeading = "こんなときに使えます";

/** How many uses Issue #186 asks that section to describe. */
export const minimumUses = 3;

/*
 * The guide a test opens when any one guide will do, such as to have an ad
 * requested before moving on. Every guide is eligible (ui-design.md section
 * 7.1), and the tests that hold the placement itself visit all ten.
 */
export const anyGuide: Guide = guides[1];
