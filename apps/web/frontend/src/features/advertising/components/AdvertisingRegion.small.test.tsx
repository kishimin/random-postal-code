import { render, screen, within } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import { AdvertisingRegion } from "./AdvertisingRegion";
// The unit's width is what the stylesheet makes of the region, so the width
// test below holds nothing without it.
import "../../../theme/globals.css";

const renderRegion = () =>
  render(
    <AdvertisingRegion
      clientId={"ca-pub-1234567890123456"}
      slotId={"0000000000"}
      testMode={true}
    />,
  );

/**
 * Reports a unit's outcome the way the AdSense SDK does: by setting
 * `data-ad-status` on it.
 * @param {"filled" | "unfilled"} status - The outcome to report.
 */
const reportAdStatus = (status: "filled" | "unfilled") => {
  screen
    .getByTestId("advertising-ad-slot")
    .setAttribute("data-ad-status", status);
};

const queryRegion = () => screen.queryByRole("region", { name: "広告" });

describe("AdvertisingRegion", () => {
  // ui-design.md section 7: an empty box that says 広告 tells a visitor
  // nothing, so there is no region and no label until there is an ad.
  test("shows no region and no label before the ad unit is filled", () => {
    renderRegion();

    expect(queryRegion()).not.toBeInTheDocument();
    expect(screen.queryByText("広告")).not.toBeInTheDocument();
    expect(screen.getByTestId("advertising-ad-slot")).toBeInTheDocument();
  });

  // acceptance/selectors/advertising-selectors.ts's regionLabel: located by an
  // accessible label rather than only colour (ui-design.md sections 7 and 8).
  test("becomes one labeled advertising region around the same unit once the unit is filled", async () => {
    renderRegion();
    const unit = screen.getByTestId("advertising-ad-slot");

    reportAdStatus("filled");

    const region = await screen.findByRole("region", { name: "広告" });
    expect(within(region).getByText("広告")).toBeVisible();
    // The same element: a unit replaced here would lose the ad it holds.
    expect(within(region).getByTestId("advertising-ad-slot")).toBe(unit);
  });

  // AdSense sizes an ad to the width its unit has when it asks for one. A
  // unit that got narrower once filled would leave the ad wider than its box.
  test("keeps the unit at the width it had before it was filled", async () => {
    renderRegion();
    const unit = screen.getByTestId("advertising-ad-slot");
    const widthWhenRequested = unit.getBoundingClientRect().width;
    expect(widthWhenRequested).toBeGreaterThan(0);

    reportAdStatus("filled");
    await screen.findByRole("region", { name: "広告" });

    expect(unit.getBoundingClientRect().width).toBe(widthWhenRequested);
  });

  test("shows no region for a unit AdSense had no ad for", async () => {
    renderRegion();

    reportAdStatus("filled");
    await screen.findByRole("region", { name: "広告" });
    reportAdStatus("unfilled");

    await expect.poll(queryRegion).toBeNull();
    expect(screen.queryByText("広告")).not.toBeInTheDocument();
  });

  // ui-design.md section 7: a failed or unfilled ad must never leave behind a
  // control a visitor could mistake for one of Zipnami's own actions.
  test("carries none of the application's own interactive controls", async () => {
    renderRegion();
    reportAdStatus("filled");

    const region = await screen.findByRole("region", { name: "広告" });
    expect(within(region).queryAllByRole("button")).toHaveLength(0);
    expect(within(region).queryAllByRole("link")).toHaveLength(0);
  });

  test("forwards the client ID and test-ad configuration to the AdSense slot", () => {
    render(
      <AdvertisingRegion
        clientId={"ca-pub-9999999999999999"}
        slotId={"1111111111"}
        testMode={false}
      />,
    );

    const slot = screen.getByTestId("advertising-ad-slot");
    expect(slot).toHaveAttribute("data-ad-client", "ca-pub-9999999999999999");
    expect(slot).toHaveAttribute("data-ad-slot", "1111111111");
    expect(slot).not.toHaveAttribute("data-adtest");
  });
});
