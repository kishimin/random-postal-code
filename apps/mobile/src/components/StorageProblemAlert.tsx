import { placesText } from "../lib/places-text";
import type { StorageProblem } from "../lib/storage-problem";
import { AlertBox } from "./AlertBox";

/**
 * Says that what a person keeps here will not outlast the app. The history
 * loses its entries quietly, but these a person chose to keep. PlacesProvider
 * announces it.
 */
export const StorageProblemAlert = ({
  problem,
}: {
  problem: StorageProblem | undefined;
}) =>
  problem === undefined ? null : (
    <AlertBox body={placesText.storageProblem[problem]} />
  );
