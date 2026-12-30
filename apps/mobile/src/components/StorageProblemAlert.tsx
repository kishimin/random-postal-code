import { useEffect } from "react";
import { AccessibilityInfo } from "react-native";
import { placesText } from "../lib/places-text";
import type { StorageProblem } from "../lib/storage-problem";
import { AlertBox } from "./AlertBox";

/**
 * Says that what a person keeps here will not outlast the app. The history
 * loses its entries quietly, but these a person chose to keep.
 */
export const StorageProblemAlert = ({
  problem,
}: {
  problem: StorageProblem | undefined;
}) => {
  const message =
    problem === undefined ? undefined : placesText.storageProblem[problem];

  // iOS does not read an alert that appears by itself, so it is announced.
  useEffect(() => {
    if (message !== undefined) {
      AccessibilityInfo.announceForAccessibility(message);
    }
  }, [message]);

  return message === undefined ? null : <AlertBox body={message} />;
};
