import { useEffect } from "react";
import { AccessibilityInfo } from "react-native";
import { AlertBox } from "./AlertBox";

/**
 * Says that a link could not be opened outside the app. Keep it mounted while
 * nothing has failed: it follows useExternalLink's count, not `failed`, so a
 * second failure while the alert is still shown is announced too.
 * @param {object} props - The message, and what useExternalLink reports.
 * @param {string} props.heading - What could not be opened.
 * @param {string} props.body - Why, and what the person can still do.
 * @param {boolean} props.failed - Whether the last attempt failed.
 * @param {number} props.failureCount - How many attempts have failed.
 */
export const LinkFailureAlert = ({
  heading,
  body,
  failed,
  failureCount,
}: {
  heading: string;
  body: string;
  failed: boolean;
  failureCount: number;
}) => {
  // iOS does not read an alert that appears by itself, so it is announced.
  useEffect(() => {
    if (failureCount > 0) {
      AccessibilityInfo.announceForAccessibility(`${heading}。${body}`);
    }
  }, [body, failureCount, heading]);

  return failed ? <AlertBox heading={heading} body={body} /> : null;
};
