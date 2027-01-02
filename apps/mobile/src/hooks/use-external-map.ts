import type { Address } from "@zipnami/shared";
import { useCallback } from "react";
import { buildExternalMapHref } from "../lib/map-url";
import { useExternalLink } from "./use-external-link";

/**
 * Opens an address in the device's own map (Issue #14) and remembers whether
 * the last attempt failed. The app embeds no map and asks for no location
 * permission.
 */
export const useExternalMap = () => {
  const { open: openLink, ...link } = useExternalLink();

  const open = useCallback(
    (address: Address) => openLink(buildExternalMapHref(address)),
    [openLink],
  );

  return { ...link, open };
};
