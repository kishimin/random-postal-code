import type { Page } from "@playwright/test";

// X's own hosts. Everything they are asked for is answered by the test.
const xHostPattern = /^https:\/\/(?:[\w-]+\.)*(?:x|twitter)\.com\//;

/**
 * Page Object for sharing the current result on X (Issue #196).
 *
 * X is answered at the network boundary, so no test reaches it. The whole
 * browser context is covered, because the composer may open in a new tab.
 * @param page - The Playwright page driving the browser.
 */
export const createShareOnXPage = (page: Page) => {
  const requests: string[] = [];

  /** Answers X in place of the real site. Call before navigating. */
  const isolateFromX = () =>
    page.context().route(xHostPattern, async (route) => {
      requests.push(route.request().url());
      await route.fulfill({
        status: 200,
        contentType: "text/html",
        body: "<title>X</title>",
      });
    });

  const resultRegion = () =>
    page.getByRole("main").getByTestId("result-region");

  // By its accessible name's meaning, not its exact words: it says it shares,
  // and where.
  const shareAction = () =>
    page.getByRole("main").getByRole("link", { name: /X.*共有/ });

  /** Every request the browser made to X so far. */
  const requestsToX = (): readonly string[] => [...requests];

  /**
   * Activates the share action from the keyboard and returns the composer
   * that opened in a new tab.
   */
  const shareWithKeyboard = async () => {
    const opened = page.context().waitForEvent("page");
    await shareAction().press("Enter");
    const composer = await opened;
    await composer.waitForURL(xHostPattern);
    return new URL(composer.url());
  };

  return {
    isolateFromX,
    resultRegion,
    shareAction,
    requestsToX,
    shareWithKeyboard,
  };
};

export type ShareOnXPage = ReturnType<typeof createShareOnXPage>;
