import AsyncStorage from "@react-native-async-storage/async-storage";
import type { PostalCode } from "@zipnami/shared";
import { useCallback } from "react";
import {
  HISTORY_STORAGE_KEY,
  parseStoredHistory,
  prependToHistory,
} from "../lib/generation-history";
import { useStoredValue, type ValueStorage } from "./use-stored-value";

const historyStorage: ValueStorage<readonly PostalCode[]> = {
  initial: [],
  read: async () =>
    parseStoredHistory(await AsyncStorage.getItem(HISTORY_STORAGE_KEY)),
  write: (history) =>
    AsyncStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(history)),
};

/**
 * The generation history, kept on the device (Issue #14). It never reaches
 * the server and is not shared with the Web client.
 *
 * A storage that fails is not reported: it does not stop a person from
 * generating, and it loses only the convenience of remembering.
 */
export const useGenerationHistory = (): {
  history: readonly PostalCode[];
  loaded: boolean;
  record: (result: PostalCode) => void;
} => {
  const { value, loaded, update } = useStoredValue(historyStorage);

  const record = useCallback(
    (result: PostalCode) => {
      update((history) => prependToHistory(history, result));
    },
    [update],
  );

  return { history: value, loaded, record };
};
