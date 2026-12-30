import { postalCodeSchema, type PostalCode } from "@zipnami/shared";
import { parseStoredList } from "./stored-list";

/** A result a person kept, with what they wrote about it (Issue #191). */
export type Favorite = PostalCode & { readonly note: string };

/** How many characters a note may have. */
export const NOTE_LIMIT = 200;

/**
 * The key the favorites are stored under, as one JSON array. The suffix is
 * the format's version, as with the history's key.
 */
export const FAVORITES_STORAGE_KEY = "zipnami.favorites.v1";

/**
 * The characters of a note, counted by code point: by UTF-16 unit, which
 * `length` counts, one emoji would use up two. Hermes has no Intl.Segmenter,
 * so an emoji joined from several still counts as several.
 * @param {string} note - The note to measure.
 */
export const noteLength = (note: string): number => Array.from(note).length;

/**
 * Whether a note is over the limit and may not be stored.
 * @param {string} note - The note to check.
 */
export const isNoteTooLong = (note: string): boolean =>
  noteLength(note) > NOTE_LIMIT;

/**
 * The favorite for a postal code, if it is one.
 * @param {readonly Favorite[]} favorites - The favorites.
 * @param {string} postalCode - Seven digits.
 */
export const findFavorite = (
  favorites: readonly Favorite[],
  postalCode: string,
): Favorite | undefined =>
  favorites.find((favorite) => favorite.postalCode === postalCode);

/**
 * The favorites with a result added first. One that is already there stays
 * as it is: adding it again must neither duplicate it nor lose its note.
 * @param {readonly Favorite[]} favorites - The favorites, newest first.
 * @param {PostalCode} result - The result to keep.
 */
export const addFavorite = (
  favorites: readonly Favorite[],
  result: PostalCode,
): readonly Favorite[] =>
  findFavorite(favorites, result.postalCode) === undefined
    ? [{ ...result, note: "" }, ...favorites]
    : favorites;

/**
 * The favorites without one postal code.
 * @param {readonly Favorite[]} favorites - The favorites.
 * @param {string} postalCode - The one to remove.
 */
export const removeFavorite = (
  favorites: readonly Favorite[],
  postalCode: string,
): readonly Favorite[] =>
  favorites.filter((favorite) => favorite.postalCode !== postalCode);

/**
 * The favorites with one note replaced; an empty note clears it. A note over
 * the limit changes nothing, rather than being cut: a person should decide
 * what to leave out.
 * @param {readonly Favorite[]} favorites - The favorites.
 * @param {string} postalCode - The favorite the note belongs to.
 * @param {string} note - The whole new note.
 */
export const writeNote = (
  favorites: readonly Favorite[],
  postalCode: string,
  note: string,
): readonly Favorite[] =>
  isNoteTooLong(note)
    ? favorites
    : favorites.map((favorite) =>
        favorite.postalCode === postalCode ? { ...favorite, note } : favorite,
      );

const favoriteFrom = (entry: unknown): Favorite | undefined => {
  const result = postalCodeSchema.safeParse(entry);
  if (!result.success) return undefined;
  const { note } = entry as { note?: unknown };
  return { ...result.data, note: typeof note === "string" ? note : "" };
};

/**
 * The favorites a stored value holds. Entries that cannot be read are left
 * out and the rest kept, unlike the history, which discards everything: a
 * person chose each of these and may have written on it. For the same reason
 * a place whose note cannot be read stays, without the note.
 * @param {string | null} stored - What the device returned for the key.
 */
export const parseStoredFavorites = (
  stored: string | null,
): readonly Favorite[] =>
  parseStoredList(stored)
    .map(favoriteFrom)
    .filter((favorite) => favorite !== undefined)
    .filter(
      (favorite, index, all) =>
        all.findIndex(
          ({ postalCode }) => postalCode === favorite.postalCode,
        ) === index,
    );
