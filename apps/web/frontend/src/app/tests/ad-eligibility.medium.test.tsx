import { RouterProvider, createMemoryHistory } from "@tanstack/react-router";
import { render, screen, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import type { PostalCode } from "@zipnami/shared";
import { HttpResponse, delay, http } from "msw";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { worker } from "../../api/mocks/browser";
import {
  allGuidePages,
  guideIndexPage,
  guidePageAt,
} from "../../features/guides/guide-pages";
import { generateActionName } from "../../tests/generator-controls";
import { createAppRouter } from "../routes/app-router";

/*
 * Issues #120 and #186 (ui-design.md section 7.1): only the ten guides may
 * request an ad -- load the AdSense loader, render an `ins.adsbygoogle` unit,
 * or push onto `adsbygoogle`. Every other route, and the generator in every
 * state, does none of the three.
 *
 * Rendered through the production route configuration so each row of the
 * contract's table is exercised as a visitor reaches it.
 */

const RANDOM_ENDPOINT = "http://localhost:8787/api/random";
const ADSENSE_LOADER_URL =
  "https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js";

const result: PostalCode = {
  postalCode: "1000001",
  addresses: [{ prefecture: "東京都", city: "千代田区", town: "千代田" }],
};

const guide = guidePageAt("/guide/postal-code");

const renderAt = (path: string) =>
  render(
    <RouterProvider
      router={createAppRouter(createMemoryHistory({ initialEntries: [path] }))}
    />,
  );

/** Waits past one render-and-effect cycle so a deferred request would have run. */
const flushEffects = () =>
  new Promise<void>((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
  });

const loaderScripts = () =>
  // The loader is appended to document.head outside any React tree, so
  // Testing Library has no query for it.
  // eslint-disable-next-line testing-library/no-node-access -- see above
  Array.from(document.head.querySelectorAll('script[src*="adsbygoogle.js"]'));

/** What the page has pushed onto the AdSense queue, if it has one at all. */
const adPushes = (): unknown[] => {
  const queue: unknown = Reflect.get(window, "adsbygoogle");
  return Array.isArray(queue) ? queue : [];
};

const resetAdState = () => {
  Reflect.deleteProperty(window, "adsbygoogle");
  loaderScripts().forEach((script) => {
    script.remove();
  });
};

const expectNoAdRequested = () => {
  expect(screen.queryByTestId("advertising-ad-slot")).not.toBeInTheDocument();
  expect(
    screen.queryByRole("region", { name: "広告" }),
  ).not.toBeInTheDocument();
  expect(loaderScripts()).toHaveLength(0);
  expect(adPushes()).toHaveLength(0);
};

describe("ad eligibility (ui-design.md section 7.1)", () => {
  beforeEach(resetAdState);
  afterEach(resetAdState);

  test("the initial generator screen requests no ad", async () => {
    renderAt("/");
    await screen.findByRole("button", { name: generateActionName });
    await flushEffects();

    expectNoAdRequested();
  });

  test("the first generation's loading state requests no ad", async () => {
    worker.use(
      http.get(RANDOM_ENDPOINT, async () => {
        await delay("infinite");
        return HttpResponse.json(result);
      }),
    );
    const user = userEvent.setup();
    renderAt("/");

    await user.click(
      await screen.findByRole("button", { name: generateActionName }),
    );
    await flushEffects();

    expect(
      screen.getByRole("button", { name: generateActionName }),
    ).toBeDisabled();
    expectNoAdRequested();
  });

  test("an API failure with no result shown requests no ad", async () => {
    worker.use(
      http.get(RANDOM_ENDPOINT, () =>
        HttpResponse.json(
          {
            error: {
              code: "DATA_UNAVAILABLE",
              message: "Postal code data is temporarily unavailable.",
              requestId: "01JEXAMPLE0000000000000000",
            },
          },
          { status: 503 },
        ),
      ),
    );
    const user = userEvent.setup();
    renderAt("/");

    await user.click(
      await screen.findByRole("button", { name: generateActionName }),
    );
    await screen.findByRole("button", { name: "再試行する" });
    await flushEffects();

    expectNoAdRequested();
  });

  // The result is Japan Post's data, not content of the site's own.
  test("a shown result requests no ad", async () => {
    worker.use(http.get(RANDOM_ENDPOINT, () => HttpResponse.json(result)));
    const user = userEvent.setup();
    renderAt("/");

    await user.click(
      await screen.findByRole("button", { name: generateActionName }),
    );
    await screen.findByRole("button", { name: "もう一度、波に乗る" });
    await flushEffects();

    expectNoAdRequested();
  });

  // The eligible rows. Without them, every "requests no ad" case here would
  // also hold for a build that never advertises.
  test.each(allGuidePages)(
    "$path requests its ad once: the loader, one unit, one push",
    async ({ path, name }) => {
      renderAt(path);
      await screen.findByRole("heading", { level: 1, name });
      await flushEffects();

      expect(screen.getAllByTestId("advertising-ad-slot")).toHaveLength(1);
      expect(loaderScripts()).toHaveLength(1);
      expect(adPushes()).toHaveLength(1);
    },
  );

  test("the guide index requests no ad", async () => {
    renderAt(guideIndexPage.path);
    await screen.findByRole("heading", { level: 1, name: guideIndexPage.name });
    await flushEffects();

    expectNoAdRequested();
  });

  test("an unknown address requests no ad", async () => {
    renderAt("/nonexistent");
    await screen.findByRole("heading", { level: 1 });
    await flushEffects();

    expectNoAdRequested();
  });

  test("moving to another guide replaces the ad unit and requests one ad for the new one", async () => {
    const user = userEvent.setup();
    renderAt(guide.path);
    await screen.findByRole("heading", { level: 1, name: guide.name });
    await flushEffects();
    const firstUnit = screen.getByTestId("advertising-ad-slot");
    const next = guidePageAt("/guide/history");

    await user.click(
      within(screen.getByRole("main")).getByRole("link", { name: next.name }),
    );
    await screen.findByRole("heading", { level: 1, name: next.name });
    await flushEffects();

    const units = screen.getAllByTestId("advertising-ad-slot");
    expect(units).toHaveLength(1);
    // A new element: AdSense fills a unit once and refuses it a second time.
    expect(units[0]).not.toBe(firstUnit);
    expect(adPushes()).toHaveLength(2);
  });

  test("leaving a guide for the privacy page leaves no ad unit behind, pushes nothing more, and requests no loader of its own", async () => {
    // The loader is held mid-download, so the visitor leaves while it is
    // still in flight. The shared substitute answers at once, and whether its
    // load event had fired by the time of the click decided this test's
    // outcome run by run (Issue #156).
    worker.use(
      http.get(ADSENSE_LOADER_URL, async () => {
        await delay("infinite");
        return HttpResponse.text("");
      }),
    );
    const user = userEvent.setup();
    renderAt(guide.path);
    await screen.findByRole("heading", { level: 1, name: guide.name });
    await flushEffects();
    const pushesOnGuide = adPushes().length;
    const loadersOnGuide = loaderScripts();
    expect(pushesOnGuide).toBe(1);
    expect(loadersOnGuide).toHaveLength(1);

    await user.click(
      screen.getByRole("link", { name: "プライバシーポリシー" }),
    );
    await screen.findByRole("heading", { name: /プライバシー/, level: 1 });
    await flushEffects();

    expect(screen.queryByTestId("advertising-ad-slot")).not.toBeInTheDocument();
    expect(adPushes()).toHaveLength(pushesOnGuide);
    // Compared by element, not by count. Leaving removes a loader that is
    // still downloading (use-adsense-script.ts's cleanup) and keeps one that
    // has finished, so the count may drop and still be correct. What the
    // privacy page must not do is request a loader of its own, and that
    // shows as an element the guide did not have.
    expect(
      loaderScripts().filter((script) => !loadersOnGuide.includes(script)),
    ).toEqual([]);
  });

  test("a privacy page opened directly requests no ad", async () => {
    renderAt("/privacy");
    await screen.findByRole("heading", { name: /プライバシー/, level: 1 });
    await flushEffects();

    expectNoAdRequested();
  });
});
