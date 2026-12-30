import { prefectures, regions, type Area } from "@zipnami/shared";

/** The name of an area as the app shows it; no area is all of Japan. */
export const areaName = (area: Area | undefined): string =>
  regions.find(({ id }) => id === area)?.name ??
  prefectures.find(({ code }) => code === area)?.name ??
  "日本全国";
