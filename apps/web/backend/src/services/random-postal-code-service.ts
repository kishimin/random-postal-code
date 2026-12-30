import {
  postalCodeSchema,
  prefectureNamesIn,
  type Area,
  type PostalCode,
} from "@zipnami/shared";
import type { PostalCodeRepository } from "../repositories/postal-code-repository.ts";
import { pickRandomIndex } from "./pick-random-index.ts";

/**
 * The outcome of one selection attempt, one layer below the HTTP status
 * codes api-design.md section 4.2 maps these to. A controller reads this
 * union rather than catching an exception, so every failure a controller
 * must answer is a value it can switch over exhaustively.
 */
export type PostalCodeSelectionResult =
  | { readonly outcome: "ok"; readonly postalCode: PostalCode }
  | { readonly outcome: "dataUnavailable" }
  | { readonly outcome: "internalError" };

// api-design.md section 4.2 maps a missing, unreadable, empty, or invalid
// dataset to 503 DATA_UNAVAILABLE. A repository translates its own missing
// or unreadable artifact into an empty collection (section 5), so checking
// emptiness and per-entry validity here covers all four states regardless of
// which PostalCodeRepository implementation is plugged in.
//
// Re-running this per entry on every request would duplicate the validation
// GeneratedDatasetRepository already did once at module evaluation, and
// costs tens of milliseconds of CPU per request at Issue #34's dataset size
// -- enough to exceed Cloudflare's free-plan CPU limit. Dropping entry-level
// validation here instead would let a repository stub that returns a
// partially-corrupt array (the acceptance test's DATA_UNAVAILABLE-on-corrupt
// case) serve an invalid entry, so the check is memoized by collection
// identity rather than removed. Even once per isolate is too much for the
// full dataset (Issue #88), so a repository that declares `entriesValidated`
// skips it entirely; this memo now serves only repositories that do not.
const usableCollectionCache = new WeakMap<readonly PostalCode[], boolean>();

const isUsableCollection = (postalCodes: readonly PostalCode[]): boolean => {
  const cached = usableCollectionCache.get(postalCodes);

  if (cached !== undefined) {
    return cached;
  }

  const usable =
    postalCodes.length > 0 &&
    postalCodes.every((entry) => postalCodeSchema.safeParse(entry).success);

  usableCollectionCache.set(postalCodes, usable);

  return usable;
};

/**
 * How often an area's draw is repeated before the area's postal codes are
 * listed instead. The smallest prefecture, 香川県, holds 1 in 170 of the
 * dataset's postal codes, so all of these miss with a probability of about
 * 1 in 10^13.
 */
const AREA_DRAW_LIMIT = 5000;

/**
 * Picks one of the postal codes that have an address in `area`, each equally
 * likely, or undefined when there is none.
 *
 * It draws from the whole collection until it lands in the area: every draw
 * is uniform, so what it lands on is uniform among the area's postal codes.
 * Listing them first would be simpler, but one pass over the full dataset
 * takes about 6 ms on a development machine, too close to the Workers Free
 * plan's 10 ms of CPU per request (Issue #88). The list is therefore only the
 * fallback that ends a run of misses and detects an area with nothing in it.
 */
const pickInArea = (
  postalCodes: readonly PostalCode[],
  area: Area,
): PostalCode | undefined => {
  const names = prefectureNamesIn(area);
  const isInArea = (postalCode: PostalCode | undefined): boolean =>
    postalCode?.addresses.some(({ prefecture }) => names.has(prefecture)) ??
    false;

  // An iterator, so only as many draws are made as it takes to land.
  for (const _draw of Array(AREA_DRAW_LIMIT).keys()) {
    const drawn = postalCodes[pickRandomIndex(postalCodes.length)];
    if (isInArea(drawn)) return drawn;
  }

  const inArea = postalCodes.filter(isInArea);
  return inArea[pickRandomIndex(inArea.length)];
};

/**
 * Selects one postal code uniformly at random from what the repository
 * exposes, or from the part of it that belongs to `area` when one is given,
 * or reports why none could be selected.
 *
 * A repository rejection is caught here rather than left to propagate: it is
 * a failure no lower layer translated into an explicit collection state, so
 * it is reported as `internalError` (api-design.md section 4.2's "unexpected
 * application failure") instead of crashing the request. `.catch()` rather
 * than try/catch, so no reassignable local variable is needed to carry the
 * result out of the block.
 */
export const selectRandomPostalCode = async (
  repository: PostalCodeRepository,
  area?: Area,
): Promise<PostalCodeSelectionResult> => {
  const postalCodes = await repository.listPostalCodes().catch(() => undefined);

  if (postalCodes === undefined) {
    return { outcome: "internalError" };
  }

  const usable =
    repository.entriesValidated === true
      ? postalCodes.length > 0
      : isUsableCollection(postalCodes);

  if (!usable) {
    return { outcome: "dataUnavailable" };
  }

  if (area !== undefined) {
    const inArea = pickInArea(postalCodes, area);

    // The area itself is valid, so a dataset without any postal code in it is
    // an incomplete dataset, not a wrong request (api-design.md section 4.2).
    return inArea === undefined
      ? { outcome: "dataUnavailable" }
      : { outcome: "ok", postalCode: inArea };
  }

  const index = pickRandomIndex(postalCodes.length);
  const postalCode = postalCodes[index];

  // `noUncheckedIndexedAccess` is not enabled, so the compiler does not
  // connect this access back to `isUsableCollection`'s `length > 0` guard
  // above. A sparse collection (a hole, which `Array.prototype.every`
  // silently skips) reaches this line with a valid index but an absent
  // entry; guarding explicitly turns that into a classified failure instead
  // of a 200 with `postalCode: undefined`.
  if (postalCode === undefined) {
    return { outcome: "internalError" };
  }

  return { outcome: "ok", postalCode };
};
