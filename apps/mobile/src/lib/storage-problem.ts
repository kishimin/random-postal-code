/**
 * What a person should know about a value kept on the device: the stored one
 * could not be read, so the one on screen lasts until the app closes, or the
 * last change could not be stored.
 */
export type StorageProblem = "unreadable" | "unsaved";
