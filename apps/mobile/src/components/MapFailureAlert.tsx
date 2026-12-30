import { useEffect } from "react";
import { AccessibilityInfo } from "react-native";
import { generatorText } from "../lib/generator-text";
import { AlertBox } from "./AlertBox";

/**
 * Says that an address could not be opened in a map. Keep it mounted while
 * nothing has failed: it follows useExternalMap's count, not `failed`, so a
 * second failure while the alert is still shown is announced too.
 * @param {object} props - What useExternalMap reports.
 * @param {boolean} props.failed - Whether the last attempt failed.
 * @param {number} props.failureCount - How many attempts have failed.
 */
export const MapFailureAlert = ({
  failed,
  failureCount,
}: {
  failed: boolean;
  failureCount: number;
}) => {
  // iOS does not read an alert that appears by itself, so it is announced.
  useEffect(() => {
    if (failureCount > 0) {
      AccessibilityInfo.announceForAccessibility(
        `${generatorText.mapFailureHeading}。${generatorText.mapFailureBody}`,
      );
    }
  }, [failureCount]);

  return failed ? (
    <AlertBox
      heading={generatorText.mapFailureHeading}
      body={generatorText.mapFailureBody}
    />
  ) : null;
};
