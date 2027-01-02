import { openURL } from "expo-linking";
import { useCallback, useRef, useState } from "react";

/**
 * Opens a link outside the app and remembers whether the last attempt failed.
 * The operating system picks the app that answers it.
 *
 * `canOpenURL` is not asked first. On Android 11 and later it answers false
 * for https links unless the manifest declares the intent in `<queries>`,
 * which would turn a working device into a failure. Trying and catching
 * is the check that cannot be wrong.
 *
 * `failureCount` rises with every failure, so a second failure while the
 * first is still shown is a change a screen can announce; `failed` alone
 * would stay true and say nothing new.
 */
export const useExternalLink = (): {
  failed: boolean;
  failureCount: number;
  open: (href: string) => Promise<void>;
  dismiss: () => void;
} => {
  const [failed, setFailed] = useState(false);
  const [failureCount, setFailureCount] = useState(0);
  // Opening can overlap: only the latest request may settle the state, or a
  // slow earlier one would overwrite what the person last asked for.
  const latestRequest = useRef(0);

  const open = useCallback(async (href: string) => {
    latestRequest.current += 1;
    const request = latestRequest.current;
    try {
      await openURL(href);
      if (request === latestRequest.current) setFailed(false);
    } catch {
      if (request === latestRequest.current) {
        setFailed(true);
        setFailureCount((count) => count + 1);
      }
    }
  }, []);

  const dismiss = useCallback(() => {
    // A request still in flight belongs to what was dismissed.
    latestRequest.current += 1;
    setFailed(false);
  }, []);

  return { failed, failureCount, open, dismiss };
};
