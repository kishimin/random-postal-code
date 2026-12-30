import AsyncStorage from "@react-native-async-storage/async-storage";
import type { Area, PostalCode } from "@zipnami/shared";
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from "react";
import {
  addFavorite,
  FAVORITES_STORAGE_KEY,
  parseStoredFavorites,
  removeFavorite,
  writeNote,
  type Favorite,
} from "../lib/favorites";
import {
  HISTORY_STORAGE_KEY,
  parseStoredHistory,
} from "../lib/generation-history";
import {
  collect,
  COLLECTION_STORAGE_KEY,
  parseStoredCollection,
  type PrefectureCode,
} from "../lib/prefecture-collection";
import type { StorageProblem } from "../lib/storage-problem";
import { useStoredValue, type ValueStorage } from "./use-stored-value";

const favoritesStorage: ValueStorage<readonly Favorite[]> = {
  initial: [],
  read: async () =>
    parseStoredFavorites(await AsyncStorage.getItem(FAVORITES_STORAGE_KEY)),
  write: (favorites) =>
    AsyncStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(favorites)),
};

const collectionStorage: ValueStorage<readonly PrefectureCode[]> = {
  initial: [],
  // The history is counted on every launch, not only on the first one after
  // the update: it costs nothing, needs no "already done" mark that could be
  // wrong, and also repairs a collection that was damaged. A history that
  // cannot be read must not make the collection unreadable too.
  read: async () => {
    const [collection, history] = await Promise.all([
      AsyncStorage.getItem(COLLECTION_STORAGE_KEY),
      AsyncStorage.getItem(HISTORY_STORAGE_KEY).catch(() => null),
    ]);
    return collect(
      parseStoredCollection(collection),
      parseStoredHistory(history),
    );
  },
  write: (collection) =>
    AsyncStorage.setItem(COLLECTION_STORAGE_KEY, JSON.stringify(collection)),
};

/** What Issue #191 lets a person gather, shared by every screen. */
export type Places = {
  readonly favorites: readonly Favorite[];
  readonly favoritesProblem: StorageProblem | undefined;
  readonly addToFavorites: (result: PostalCode) => void;
  readonly removeFromFavorites: (postalCode: string) => void;
  readonly saveNote: (postalCode: string, note: string) => void;
  readonly collected: readonly PrefectureCode[];
  readonly collectionProblem: StorageProblem | undefined;
  readonly collectFrom: (result: PostalCode) => void;
  /** Rises with every change that could not be stored. */
  readonly storageFailureCount: number;
  /** The area to draw from; undefined is all of Japan. */
  readonly area: Area | undefined;
  readonly chooseArea: (area: Area | undefined) => void;
};

export const PlacesContext = createContext<Places | undefined>(undefined);

/**
 * The one copy of a person's places, which PlacesProvider hands to the
 * screens. The area is not stored: every launch starts from all of Japan, so
 * nobody is left wondering why only one prefecture comes up.
 */
export const usePlacesState = (): Places => {
  const favorites = useStoredValue(favoritesStorage);
  const collection = useStoredValue(collectionStorage);
  const [area, chooseArea] = useState<Area>();
  const { update: updateFavorites } = favorites;
  const { update: updateCollection } = collection;

  const addToFavorites = useCallback(
    (result: PostalCode) => {
      updateFavorites((current) => addFavorite(current, result));
    },
    [updateFavorites],
  );
  const removeFromFavorites = useCallback(
    (postalCode: string) => {
      updateFavorites((current) => removeFavorite(current, postalCode));
    },
    [updateFavorites],
  );
  const saveNote = useCallback(
    (postalCode: string, note: string) => {
      updateFavorites((current) => writeNote(current, postalCode, note));
    },
    [updateFavorites],
  );
  const collectFrom = useCallback(
    (result: PostalCode) => {
      updateCollection((current) => collect(current, [result]));
    },
    [updateCollection],
  );

  const storageFailureCount = favorites.failureCount + collection.failureCount;

  return useMemo(
    () => ({
      favorites: favorites.value,
      favoritesProblem: favorites.problem,
      addToFavorites,
      removeFromFavorites,
      saveNote,
      collected: collection.value,
      collectionProblem: collection.problem,
      collectFrom,
      storageFailureCount,
      area,
      chooseArea,
    }),
    [
      favorites.value,
      favorites.problem,
      addToFavorites,
      removeFromFavorites,
      saveNote,
      collection.value,
      collection.problem,
      collectFrom,
      storageFailureCount,
      area,
    ],
  );
};

/** The person's places. Only screens under PlacesProvider may ask. */
export const usePlaces = (): Places => {
  const places = useContext(PlacesContext);
  if (places === undefined) {
    throw new Error("usePlaces needs a PlacesProvider above it");
  }
  return places;
};
