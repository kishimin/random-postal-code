import { useEffect, type ReactNode } from "react";
import { AccessibilityInfo } from "react-native";
import { PlacesContext, usePlacesState } from "../hooks/use-places";
import { placesText } from "../lib/places-text";

/** Gives every screen the same favorites, collection and chosen area. */
export const PlacesProvider = ({ children }: { children: ReactNode }) => {
  const places = usePlacesState();
  const { storageFailureCount } = places;
  const problem = places.favoritesProblem ?? places.collectionProblem;

  // iOS does not read an alert that appears by itself, so it is announced.
  // It is done here and not by the alert, which several mounted screens may
  // show at once, and it follows the count, so every change that could not be
  // stored is announced and not only the first.
  useEffect(() => {
    if (problem !== undefined) {
      AccessibilityInfo.announceForAccessibility(
        placesText.storageProblem[problem],
      );
    }
  }, [problem, storageFailureCount]);

  return <PlacesContext value={places}>{children}</PlacesContext>;
};
