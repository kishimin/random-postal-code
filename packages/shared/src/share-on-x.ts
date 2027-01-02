import type { PostalCode } from "./schemas/postal-code.schema.ts";
import { sharedArea } from "./shared-area.ts";

/*
 * Sharing a result on X (Issue #196, docs/ui-design.md section 5.3). The Web
 * and the mobile app open the same link, so both share the same words.
 */

// X's documented endpoint for a post:
// https://docs.x.com/x-for-websites/post-button/guides/web-intent
const composerUrl = "https://x.com/intent/tweet";

// Always production, also from a development build: a shared link has to work
// for whoever reads the post.
const siteUrl = "https://zipnami.pages.dev/";

// X counts a Japanese character as 2 and allows 280, and the rest of the post
// takes about 80.
const longestPlace = 80;

/**
 * The area as the post names it. Japan Post writes the lot numbers a code
 * covers in parentheses after the town, and some lists are longer than a
 * post. Such a list is left out whole: cut short, it would name other lots.
 */
const placeName = (area: string): string =>
  area.length > longestPlace ? area.replace(/（.*$/, "") : area;

const shareText = ({ postalCode, addresses }: PostalCode): string => {
  const displayed = `〒${postalCode.slice(0, 3)}-${postalCode.slice(3)}`;
  const area = sharedArea(addresses);
  const place =
    area === undefined ? displayed : `${displayed} ${placeName(area)}`;
  return `${place}\n波が運んできた場所です。`;
};

/**
 * The link that opens X's post composer filled in with a result. The query is
 * percent-encoded by hand because React Native's URL does not implement
 * `searchParams` on every version.
 * @param {PostalCode} result - The result to share.
 */
export const shareOnXHref = (result: PostalCode): string => {
  const query = Object.entries({
    text: shareText(result),
    url: siteUrl,
    hashtags: "Zipnami",
  })
    .map(([name, value]) => `${name}=${encodeURIComponent(value)}`)
    .join("&");
  return `${composerUrl}?${query}`;
};
