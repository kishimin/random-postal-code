import { useRef } from "react";
import { adsenseScriptUrl } from "../config";
import { useAdFilled } from "../hooks/use-ad-filled";
import { useAdsenseScript } from "../hooks/use-adsense-script";
import { advertisingText } from "../site-text";
import { AdSlot } from "./AdSlot";

type AdvertisingRegionProps = {
  clientId: string;
  slotId: string;
  testMode: boolean;
};

const ADVERTISING_LABEL_ID = "advertising-region-label";

// The same horizontal padding in both states: AdSense sizes the ad to the
// width its unit has while it waits, so padding added only once it is filled
// would leave the ad wider than its box.
const horizontalPaddingClass = "px-4";
const filledClass = `${horizontalPaddingClass} mt-6 rounded-field bg-ad-surface py-4 text-center`;
const waitingClass = `${horizontalPaddingClass} has-[ins[data-ad-status=unfilled]]:hidden`;

/**
 * The advertisement region (ui-design.md section 5.2: "AdSense slot and
 * consent boundary"; section 7: "a dedicated region labeled as advertising").
 *
 * Rendering it is what requests an ad: it starts the loader and its unit
 * pushes onto `adsbygoogle`. So the caller decides where it may be rendered
 * (ui-design.md section 7.1) and must not mount it anywhere else. It renders
 * independent of whether the loader script ever succeeds -- design.md section
 * 7 requires an optional dependency's failure to leave core behavior
 * untouched, and this region carries none of that core behavior itself.
 *
 * Until AdSense fills the unit the section has no label, no name, and so no
 * region role, and nothing but the unit takes up space: an empty box that
 * says 広告 in the middle of a guide tells a visitor nothing, whether the ad
 * is late, blocked, or not there to serve. The section stays in the layout
 * rather than being hidden until then, because a unit inside a
 * `display: none` ancestor has no width, and AdSense refuses to fill it ("No
 * slot size for availableWidth=0", Issue #98). Only AdSense's own "unfilled"
 * verdict hides it, since AdSense still sizes such a unit to 280px.
 *
 * `<p>` rather than a heading: ui-design.md section 8 lists headings for
 * content, not advertising, so this label does not add another entry to the
 * page's heading outline.
 *
 * The background and label styling are presentation only (CR-004 of
 * Issue #9's review): without them, the only thing separating this region
 * from application content was the word "広告" itself. ADR-0012 keeps
 * appearance out of automated tests, so nothing here asserts these classes;
 * the manual checklist in ui-design.md section 10 covers the visual result.
 */
export const AdvertisingRegion = ({
  clientId,
  slotId,
  testMode,
}: AdvertisingRegionProps) => {
  useAdsenseScript(adsenseScriptUrl(clientId));
  const sectionRef = useRef<HTMLElement>(null);
  const isFilled = useAdFilled(sectionRef);

  return (
    <section
      ref={sectionRef}
      aria-labelledby={isFilled ? ADVERTISING_LABEL_ID : undefined}
      className={isFilled ? filledClass : waitingClass}
    >
      {isFilled && (
        <p
          id={ADVERTISING_LABEL_ID}
          className={"mb-2 text-caption-sm font-semibold text-ink-muted"}
        >
          {advertisingText.regionLabel}
        </p>
      )}
      <AdSlot clientId={clientId} slotId={slotId} testMode={testMode} />
    </section>
  );
};
