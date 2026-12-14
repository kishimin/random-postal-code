import { ClientOnly } from "@tanstack/react-router";
import { useState } from "react";
import { AdvertisingRegion } from "../../features/advertising/components/AdvertisingRegion";
import { parseAppEnv } from "../schemas/env.schema";

const ConfiguredAdvertisingRegion = () => {
  const [env] = useState(() => parseAppEnv(import.meta.env));

  return (
    <AdvertisingRegion
      clientId={env.googleAdsenseClientId}
      slotId={env.googleAdsenseSlotId}
      testMode={env.useTestAds}
    />
  );
};

/**
 * The one advertisement of a guide page (ui-design.md section 7.1).
 *
 * The environment is read here, in the application layer, because the
 * features/ boundary does not allow the advertising feature to import it.
 *
 * Left out of the prerendered HTML: the client replaces that markup when it
 * mounts, so a unit shipped in it would be a second one, thrown away before
 * AdSense could fill it.
 */
export const GuideAdvertisement = () => (
  <ClientOnly>
    <ConfiguredAdvertisingRegion />
  </ClientOnly>
);
