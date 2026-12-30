import type { ReactNode } from "react";
import { PlacesContext, usePlacesState } from "../hooks/use-places";

/** Gives every screen the same favorites, collection and chosen area. */
export const PlacesProvider = ({ children }: { children: ReactNode }) => (
  <PlacesContext value={usePlacesState()}>{children}</PlacesContext>
);
