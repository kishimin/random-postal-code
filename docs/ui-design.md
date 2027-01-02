# Zipnami Web MVP UI Design

## 1. Scope and Ownership

This document is the source of truth for the Zipnami Web MVP user interface. It refines [design.md](./design.md) and Issues [#5](https://github.com/kishimin/random-postal-code/issues/5) through [#10](https://github.com/kishimin/random-postal-code/issues/10), and [#16](https://github.com/kishimin/random-postal-code/issues/16) through [#17](https://github.com/kishimin/random-postal-code/issues/17).

The Web UI owns presentation, client state, browser-local history, map actions, optional advertising surfaces, consent presentation, and accessible feedback. It consumes but does not redefine the contracts in [api-design.md](./api-design.md).

## 2. Experience Principles

- One primary action generates a postal code; the initial screen never generates automatically.
- The postal code and all associated addresses are the primary content.
- Maps, ads, and consent are optional capabilities and never gate core results.
- Information remains usable with keyboard input, screen readers, zoom, large text, reduced motion, and third-party failures.
- The MVP UI language is Japanese. Product and API type names remain implementation concerns, not display labels.

## 3. Information Architecture

### 3.1 Web Routes

| Route                      | Page               | Purpose                                                                    |
| -------------------------- | ------------------ | -------------------------------------------------------------------------- |
| `/`                        | Generator          | Generate, inspect, copy, map, and revisit results                          |
| `/privacy`                 | Privacy            | Explain what is collected, why, ads and analytics, history, and contact    |
| `/about`                   | About              | What Zipnami does, why, its limits, and links to privacy and the data page |
| `/guide/postal-code`       | Postal codes       | How Japanese postal codes are assigned, with sourced examples              |
| `/guide/address`           | Codes and places   | Why a postal code and an address are not one-to-one, with dataset examples |
| `/guide/data`              | Data               | Where Zipnami's data comes from, when it was retrieved, how it is changed  |
| `/guide/how-to-use`        | How to use         | Generating, addresses, maps, copying, and the browser-local history        |
| `/guide`                   | Guide index        | Every guide, grouped by category (section 5.5, Issue #170)                 |
| `/guide/history`           | Seven digits       | How the 7-digit code replaced the old 3- and 5-digit codes, and why        |
| `/guide/business-code`     | Business codes     | Codes Japan Post assigns to large businesses and post office boxes         |
| `/guide/writing`           | Writing and lookup | Writing a code on mail, the code box, address omission, looking one up     |
| `/guide/barcode`           | Barcodes           | The customer barcode built from a postal code and the address numbers      |
| `/guide/municipality-code` | Municipality codes | The local government code next to the postal code in Japan Post's data     |

Two further destinations have no route of their own.

| Destination  | Reached when                                            | Purpose                                                               |
| ------------ | ------------------------------------------------------- | --------------------------------------------------------------------- |
| Not found    | A requested path matches no route above                 | State that the address is wrong and offer a way back to the generator |
| Global error | A render fails in a way that would leave no usable page | State that the screen could not be shown and offer a way back         |

Every route in the first table is prerendered at build time into its own HTML
file (Issue #169, superseding the SPA fallback of Issue #5). A direct navigation
or a refresh of a route receives that route's own HTML: its `h1`, its body text,
its document title, its meta description, and a canonical URL on the production
origin, all readable without running JavaScript. The client application then
mounts over that markup and behaves exactly as the client-rendered SPA did,
including in-app navigation between routes.

A path that matches no route answers HTTP 404 with the not-found destination,
also prerendered. Pages no longer answers every path with `index.html`. The
global error destination keeps its client-side reach (section 3.2). Both
destinations keep the header, the main landmark, and the footer attribution
that the routed screens carry. Neither exposes internal error detail.

The site also serves a `robots.txt` that allows every crawler and names the
sitemap, and a `sitemap.xml` that lists exactly the routes of the first table as
absolute production URLs.

Android routes and navigation are V2 work tracked by Issues #12 through #15 and #20. They are not Web MVP requirements.

### 3.2 Where the Global Error Destination Renders

The global error destination has two forms. Which one answers is decided by
where the failure happened, because that decides how much of the frame is left.

| Failure                   | Renders                  | Why                                                       |
| ------------------------- | ------------------------ | --------------------------------------------------------- |
| A route's own component   | Content without a frame  | The layout is still mounted around it                     |
| The shared layout itself  | A full screen with frame | The router replaced the layout; nothing else supplies one |
| Anything above the router | A full screen with frame | There is no router left to render a frame                 |

A single full-screen form cannot serve all three. Inside a layout that is still
mounted it produces a second banner, a second contentinfo, and a `main`
landmark nested in another. A single content-only form cannot either: the two
lower rows leave nothing around it, so the header and footer attribution this
section requires would be absent.

The router decides this before any error boundary above it can, so the choice
belongs to the route configuration rather than to a boundary. A boundary
outside the router is still required — it answers the third row, which the
router never sees.

## 4. Primary State Model

The Generator feature owns an exclusive state instead of independent loading, data, and error booleans.

```ts
type GeneratorState =
  | { status: "idle" }
  | { status: "loading"; previousResult?: PostalCode }
  | { status: "success"; result: PostalCode }
  | { status: "error"; error: UiError; previousResult?: PostalCode };

type UiError =
  | { kind: "offline" }
  | { kind: "service-unavailable"; requestId?: string }
  | { kind: "invalid-response"; requestId?: string }
  | { kind: "unexpected"; requestId?: string };
```

- Idle shows instructions and the generate action with an empty result region.
- Loading disables only duplicate generation. Navigation, prior result, and history remain usable.
- Success replaces the current result and prepends it to local history exactly once.
- Error shows an understandable retry action. When a prior result exists, it remains visible and is not reinserted into history.
- A failed request never creates a history entry.

## 5. Web Page Design

### 5.1 Generator Layout

```text
+------------------------------------------------------+
| Header: Zipnami                         Privacy       |
+------------------------------------------------------+
| Intro                                                |
| [ Generate a postal code ]                           |
| Status / error / retry                               |
+------------------------------------------------------+
| Eyebrow + result headline (once a result exists)     |
+-----------------------------+------------------------+
| Current result              | Map                    |
| 100-0001  [Copy] [Share]    | selected address       |
| Address list                | embedded map/fallback  |
+-----------------------------+------------------------+
| Recent history (up to 20)                            |
+------------------------------------------------------+
| Japan Post attribution | Privacy | © kishimin 2026   |
+------------------------------------------------------+
```

Once a result exists, its eyebrow (`TODAY'S DESTINATION`) and its headline (`波が運んできた場所`) come first in DOM and reading order, outside the result card. Below `1024px`, they sit above the result, and result and map stack in one column. At and above `1024px`, they span both columns above the result card and the map; the result and the map use two columns split `560:720`, with the result first in DOM and reading order, and the map panel's top and bottom edges line up with the result card's (Figma node `1:4`, owner decision on Issue #111, 2026-11-07). The result card holds the postal code, the area line, the address count, the copy action, the addresses, and the generate action.

The main content container is fluid with a maximum width of `1312px`, which leaves `64px` side margins at a `1440px` viewport (Issue #111). The header and footer keep their own `1200px` container until the header's Figma layout is applied (Issue #113); no primary content or action may require horizontal scrolling at a `320px` viewport. History remains below the current result so older entries never compete with the primary action.

### 5.2 Web Components and Ownership

```text
src/
  app/
    routes/                    # Generator and Privacy route composition
  api/                         # API client and runtime response validation
  features/postal-generator/
    components/                # GenerateAction, CurrentResult, AddressList
    hooks/                     # Request lifecycle and feature orchestration
  features/history/
    components/                # HistoryList and HistoryItem
    storage/                   # Versioned browser persistence adapter
  features/maps/
    components/                # AddressMap and MapFallback
  features/advertising/        # AdSense slot and consent boundary
  components/ui/               # Presentation-only reusable controls
```

Shared `ui` components extend native HTML props and do not fetch data, navigate, or access global state. Feature components own domain presentation. Route components compose features and own page-level navigation. Do not generalize a component until at least two real consumers require the same presentation contract.

### 5.3 Current Result

- Display the postal code visually as `NNN-NNNN` while preserving the canonical seven-digit value for API and storage.
- The copy action copies the canonical seven digits unless Issue #6 explicitly changes the user contract before implementation.
- Render every address in source order; do not collapse multiple addresses into a summary.
- The first address is the initial map selection.
- Selecting another address changes only the map target, not the current result or history.
- Every address provides a clearly named external Google Maps link with an encoded full-address query.
- One link, `Xで共有`, sits beside the copy action (Issue #196). It opens X's post composer in a new tab, filled in with the postal code, the area line of section 9.2, the Zipnami URL, and the hashtag `Zipnami`. When the addresses share no prefecture, the address is left out. It is a link and not a button, because it goes to another site, and it has no Figma node: it takes the look of the outline button beside it.

Copy success is announced in a polite status region and does not move focus. Copy failure leaves the result usable and offers a concise error near the action.

### 5.4 Web History

Each history entry stores the canonical `PostalCode`, all addresses, and no server identifier. New successful generations are prepended, duplicates are retained, and entries beyond 20 are removed from the end. Corrupt or unsupported persisted data is discarded or migrated without blocking generation.

The history is one list, closed until the `履歴を展開` control opens it. The control keeps that visible label and reports its state with `aria-expanded` (and `aria-controls` once the list is mounted), and a chevron beside the label turns over while the list is open. An opened entry shows its postal code and every stored address, so every stored address stays reachable. Expanding history must not change the current map selection unless the user explicitly chooses a map action from that entry.

### 5.5 Guide Pages and the Generator's Overview

AdSense rejected the site for screens without publisher content (Issue #120). Issue #121 adds the site's own written content: five guide pages and an overview on the generator. The owner decided on 2026-11-10 to add the pages as ordinary client-rendered SPA routes, like `/privacy`, with no build-time prerendering (answer B on Issue #121), and to add prerendering only if AdSense rejected the site again for missing publisher content. It did on 2026-11-25, so every route is now prerendered (section 3.1, Issue #169). The pages need no generation and no API request to show their content.

**Navigation.** The footer of every screen carries one navigation landmark named `ガイド`, with five links in this order: `サイトについて` (`/about`), `郵便番号のしくみ` (`/guide/postal-code`), `郵便番号と住所` (`/guide/address`), `データについて` (`/guide/data`), and `使い方` (`/guide/how-to-use`). This applies to the generator in every state, `/privacy`, the guide pages themselves, the not-found destination, and the global error destination. On a guide page, the link to that page stays and carries `aria-current="page"`, so the five links read the same on every screen. The header is unchanged.

**Guide index and categories (Issue #170).** AdSense rejected the site a second time on 2026-11-25 for low-value content, so Issue #170 expands the five pages and adds five more articles. The footer's `ガイド` navigation keeps its five links unchanged. Right after it, the footer of every screen carries a second navigation landmark named `すべてのガイド` with one link, `ガイド一覧`, that opens `/guide`. On `/guide` that link carries `aria-current="page"`. The guide index lists every guide under its category, so every guide is two clicks from any screen: `ガイド一覧` in the footer, then the guide.

The ten guides, their categories, and where each is linked:

| Route                      | Page name (h1)                 | Category                 | Footer `ガイド` | Guide index |
| -------------------------- | ------------------------------ | ------------------------ | --------------- | ----------- |
| `/about`                   | `サイトについて`               | `Zipnamiについて`        | Yes             | Yes         |
| `/guide/how-to-use`        | `使い方`                       | `Zipnamiについて`        | Yes             | Yes         |
| `/guide/data`              | `データについて`               | `Zipnamiについて`        | Yes             | Yes         |
| `/guide/postal-code`       | `郵便番号のしくみ`             | `郵便番号の基本`         | Yes             | Yes         |
| `/guide/address`           | `郵便番号と住所`               | `郵便番号の基本`         | Yes             | Yes         |
| `/guide/history`           | `7桁の郵便番号になるまで`      | `郵便番号の基本`         | No              | Yes         |
| `/guide/writing`           | `郵便番号の書き方と調べ方`     | `郵便番号の基本`         | No              | Yes         |
| `/guide/business-code`     | `事業所の個別郵便番号`         | `郵便番号をもっと詳しく` | No              | Yes         |
| `/guide/barcode`           | `郵便番号とバーコード`         | `郵便番号をもっと詳しく` | No              | Yes         |
| `/guide/municipality-code` | `郵便番号と地方公共団体コード` | `郵便番号をもっと詳しく` | No              | Yes         |

The guide index (`/guide`) has one `h1`, `ガイド一覧`, a lead, and one region per category in the order above, each named by its visible `h2` (the category name). Each region says in a sentence what its guides cover and links to its guides by their page names, in the table's order. The index ends with the same `トップへ戻る` link as every guide. It has no sources section, because it states no facts of its own. Its document title is `ガイド一覧 | Zipnami`, and it has its own meta description.

**Related guides.** Each of the ten guides has a region named `関連するガイド`, placed after its body sections and before `参考にした資料`. It links to at least two other guides by their page names. These links are navigation, not body text.

**Generator overview.** While the generator shows no result (`idle`, the first `loading`, and `error` with no result shown; section 4), three sections follow the start card, each a region named by its own visible `h2`:

- `Zipnamiでできること` names the three core capabilities: drawing a postal code at random, seeing every address it covers with a map, and copying it and finding it again in the browser-local history.
- `こんなときに使えます` (Issue #186) says what a random postal code is useful for, with at least three uses. It is in the prerendered HTML of `/`, has no links, and repeats no text of a guide. A use is named only if Zipnami supports it today.
- `郵便番号をもっと知る` links to the four guides: `郵便番号のしくみ`, `郵便番号と住所`, `データについて`, and `使い方`. Each link uses the guide's own name.

Once a result is shown, all three sections are removed, so the result keeps the place the generate action points to. The generate action stays the first control in `main`.

**Each guide page** has:

- one `h1` with the page's name;
- body sections, each a region named by its own visible `h2`;
- a `参考にした資料` section that lists the sources it relies on as links;
- after the sources, as the last thing in the page's own content, one link named `トップへ戻る` (the not-found destination's words) that opens `/`. It is not a region and has no heading. The header logo was the only way home from a guide page; the owner chose to add the link at the end of the article only, not to the header or the footer's `ガイド` navigation (Issue #121, 2026-11-11);
- a document title built by `pageTitle` from the page's name (section 9.2), and a `<meta name="description">` whose text is that page's own one-sentence summary. Both are in the page's prerendered HTML and are kept in sync from JavaScript as the visitor navigates. Leaving a guide page restores the site's default description.

Page names (the `h1`, the footer link, and the title) are: `サイトについて`, `郵便番号のしくみ`, `郵便番号と住所`, `データについて`, and `使い方`.

**Content rules.** The copy lives in UI-owned resources (section 9). These pages have no Figma node, so their copy is not taken from Figma. It follows these rules:

- Every factual claim names its source on the page, in the `参考にした資料` section, and dates and numbers are written as the source writes them. The sources are official pages only (Issue #170):
  - Japan Post (日本郵便): the KEN_ALL readme (<https://www.post.japanpost.jp/service/search/zipcode/download/readme.html>), the download page (<https://www.post.japanpost.jp/service/search/zipcode/download/>), the business-code readme (<https://www.post.japanpost.jp/service/search/zipcode/download/office/readme.html>), the 郵便番号・バーコードマニュアル (<https://www.post.japanpost.jp/service/search/zipcode/zipmanual/>), the address-omission FAQ (<https://www.post.japanpost.jp/question/35.html>), and the postal code search (<https://www.post.japanpost.jp/service/search/zipcode/>).
  - 総務省: the 全国地方公共団体コード仕様 (<https://www.soumu.go.jp/main_content/000137948.pdf>) and its code page (<https://www.soumu.go.jp/denshijiti/code.html>).
- Every claim about Zipnami's data cites `packages/postal-data/README.md`.
- A claim none of those sources states is not made. That includes the date the postal code system started (the sources give only 平成10年2月 for the 7-digit system), any meaning of the digits beyond what the manual says about how the old 3- and 5-digit codes were extended, and how often Japan Post updates the data.
- The examples are real entries of the committed dataset (`packages/postal-data/data/ken-all.source.csv`), shown as Zipnami shows them. Every postal code a guide writes in the `NNN-NNNN` form is a code of that dataset, at the version `/guide/data` names. A code that is not in it (an old 3- or 5-digit code, a 私書箱 suffix, a business code) is never written in that form.
- Each of the ten guides has at least 2,000 Japanese characters of body text, counted without whitespace, headings, the related-guides links and the sources. No two guides repeat the same paragraph.
- The data page states the retrieval date and the record counts that `packages/postal-data/README.md` records. It says that Zipnami's data is updated by hand, with no fixed schedule. It never says the data is updated continuously.
- No guide page publishes a means of contact (owner decision on Issue #121, 2026-11-10). The only means of contact is the Google Form linked from `/privacy` (Issue #105). No page names an operator other than the footer's `© kishimin 2026`.

**Advertisement.** Each of the ten guides carries one advertising region (Issue #186, section 7.1). It sits between two body sections near the middle of the guide, so its neighbours are always the guide's own text: never the related guides, the sources, the `トップへ戻る` link, the header, or the footer. The AdSense policy forbids ads next to navigation, where they invite accidental clicks. The guide index is a list of links and carries no ad.

## 6. Android V2 Boundary

Android screen design, device-local history, external Android map intents, AdMob, UMP, and Google Play delivery are V2 work tracked by Issues #12 through #15 and #20. They are intentionally not implementation or acceptance requirements for this document.

### 6.1 Mobile Map Links

The mobile app's screen design is owned by its Issues, not by this document. The one exception is the map link, which follows the Web so both clients mark the same action the same way (Issue #174).

Each address in the mobile current result, in each history entry, and in each favorite (Issue #191) is a link that opens Google Maps. It must look tappable without relying on its colour, as section 10 requires of every Web link (WCAG 1.4.1):

- **At rest**, the address text is underlined, like the Web's map link (`MapAddressActions.tsx`). There is no icon and no extra visible text: the underline is the Web's cue, and a second cue would only make the two clients differ.
- **While pressed**, the link's area takes a light tint of the link colour behind the text. The tint is a background, not a lowered opacity, so the text keeps its AA contrast while pressed.
- **For screen readers**, the link stays one element with role `link` and the label `<address>をGoogle マップで開く`. Nothing inside it is announced on its own.
- **Size**, the link's touch target stays at least 44pt high.

The appearance is checked visually, on a device or emulator, not by tests that read colour or size values, in the same way as section 10's manual checks.

### 6.2 Mobile Share Link

The mobile current result has the same `Xで共有` link as the Web (section 5.3, Issue #196), with the same content, after the favorite button. It is announced as one link by its visible text, and its touch target is at least 44pt high. When X cannot be opened, an alert says so and is announced; the result stays as it is. History entries and favorites have no share link, so a favorite's note is never near one.

## 7. Web Maps, Advertising, and Consent

The Web map occupies a labeled region after a result exists. Before generation, the region may be absent rather than displaying an empty iframe. Loading and failure states reserve enough space to avoid disruptive layout shifts. A map failure shows a fallback with the selected address and external link.

Advertising uses a dedicated region labeled as advertising where required. The region and its visible `広告` label appear once AdSense reports the unit filled. Until then, and when the ad is unavailable, blocked, or unfilled, the slot collapses with no label and no region, because an empty box that says `広告` tells a visitor nothing; it never displays an application error. The slot keeps its width while it waits, because AdSense refuses to fill a unit that has none. Consent failure follows the most privacy-preserving supported advertising mode and never blocks generation.

### 7.1 Where Ads May Be Requested

Google ads may be requested only on screens that carry publisher content. AdSense rejected the site for ads on screens without it (Issue #120), so eligibility is an explicit allowlist rather than a rule that every screen inherits. Only the ten guides of section 5.5 are eligible: they are the site's own written content. The generator's result screen was the only eligible screen until those guides existed (Issue #120). AdSense rejected the site again on 2026-12-12, and the result holds only Japan Post's data, so it no longer carries an ad (owner answer A on Issue #186, 2026-12-14: <https://github.com/kishimin/random-postal-code/issues/186#issuecomment-7680045336>).

"Requesting an ad" means any of: loading the AdSense loader (`adsbygoogle.js`), rendering an `ins.adsbygoogle` unit, or calling `adsbygoogle.push`. A screen that is not eligible does none of the three. Hiding or collapsing the slot alone does not make a screen ineligible.

| Route                      | State (section 4)                                  | Eligible |
| -------------------------- | -------------------------------------------------- | -------- |
| `/about`                   | Any                                                | Yes      |
| `/guide/postal-code`       | Any                                                | Yes      |
| `/guide/address`           | Any                                                | Yes      |
| `/guide/data`              | Any                                                | Yes      |
| `/guide/how-to-use`        | Any                                                | Yes      |
| `/guide/history`           | Any                                                | Yes      |
| `/guide/writing`           | Any                                                | Yes      |
| `/guide/business-code`     | Any                                                | Yes      |
| `/guide/barcode`           | Any                                                | Yes      |
| `/guide/municipality-code` | Any                                                | Yes      |
| `/`                        | Every state: `idle`, `loading`, `success`, `error` | No       |
| `/guide`                   | Any                                                | No       |
| `/privacy`                 | Any                                                | No       |
| Not found                  | Any                                                | No       |
| Global error               | Any                                                | No       |
| Any other route            | Any                                                | No       |

Each eligible route is listed by its own path, not by a `/guide/*` pattern: a guide added later needs its own row here before it carries an ad.

- Navigating from an eligible screen to an ineligible one leaves no ad unit behind and makes no new ad request on the ineligible screen. Navigating from one guide to another shows exactly one ad unit, the new guide's.
- No prerendered HTML carries the ad unit or the loader: the slot is added by the client (Issue #169).
- An ad loader already fetched on an eligible screen may stay in the browser after navigation; what is forbidden on an ineligible screen is a new loader request, a rendered unit, or a push.
- Account-level Auto ads can place ads independently of this table. Its setting is checked by the owner in the AdSense console and recorded in [release-checklist.md](./release-checklist.md); it must not override the table above.
- Consent presentation remains governed by Issue #39.

## 8. Accessibility Contract

- Use one `h1` per page and hierarchical headings for result, map, and history regions.
- Use native `button`, `a`, and list semantics before ARIA alternatives.
- Provide visible focus and logical focus order matching DOM order.
- Keep interactive targets at least `44px` in each dimension where layout permits and never below WCAG minimum spacing requirements.
- Announce loading, successful results, copy feedback, and request errors without repeatedly announcing unchanged content.
- Set `aria-busy` on the result region during generation; do not move focus automatically to ordinary success content.
- Move focus to an error summary only when immediate action is required; otherwise announce it through an assertive or polite region appropriate to urgency.
- Give every address map action a unique accessible name containing enough address context.
- Support browser zoom to 200%, text enlargement, screen orientation changes, and reduced motion.
- Do not convey selection, loading, success, error, or advertising status by color alone.

## 9. Visual and Content Contract

- Use the existing Zipnami logo and favicon assets without embedding text alternatives into decorative images.
- Keep postal codes visually prominent and use tabular numerals when the chosen font supports them.
- Use a spacing scale based on `4px` increments and preserve whitespace between primary action, result, history, and advertising.
- Maintain sufficient text and control contrast in every supported theme.
- Avoid meaning-dependent animation; any decorative motion respects reduced-motion preferences.
- Japanese display strings live in UI-owned resources rather than API models. The MVP does not expose a language selector.

### 9.1 Figma Source and Screen Map

The Figma file `40UjUstDqllFYEaQ31J8L0` is the single visual source for the seventeen screens below. Where Figma and an accessibility requirement (WCAG 2.2 AA) disagree, AA wins and Figma is corrected, not the implementation (owner decision on Issue #97, 2026-11-05). Each row names the screen, its Figma node id, and the issue that owns its behavior — or marks the row `V2` or an open gap when no issue owns it yet.

| #   | Screen                      | Node     | Owner                               |
| --- | --------------------------- | -------- | ----------------------------------- |
| 01  | Web / Desktop / Start       | `11:2`   | #5, #6, #16                         |
| 02  | Web / Desktop / Result      | `11:3`   | #6, #8, #16                         |
| 03  | Web / Tablet / Start        | `11:4`   | #5, #6, #16                         |
| 04  | Web / Tablet / Result       | `11:5`   | #6, #8, #16                         |
| 05  | Web / Mobile / Start        | `11:6`   | #5, #6, #16                         |
| 06  | Web / Mobile / Result       | `11:7`   | #6, #8, #16                         |
| 07  | Android / Start             | `11:8`   | V2 (#13)                            |
| 08  | Android / Result            | `11:9`   | V2 (#13)                            |
| 09  | Web / Desktop / Field Error | `27:33`  | Open gap — not covered by any issue |
| 10  | Web / Mobile / Field Error  | `27:56`  | Open gap — not covered by any issue |
| 11  | Web / Desktop / API Error   | `27:72`  | #6, #17                             |
| 12  | Web / Mobile / API Error    | `27:93`  | #6, #17                             |
| 13  | 404 / Desktop               | `27:100` | #26                                 |
| 14  | 404 / Mobile                | `27:112` | #26                                 |
| 15  | Global Error / Desktop      | `27:123` | #26                                 |
| 16  | Global Error / Mobile       | `27:131` | #26                                 |
| 17  | Privacy Policy / Desktop    | `46:165` | #10, #97                            |

Figma draws no mobile frame for the privacy page (row 17). At mobile widths it follows the desktop frame's order and headings, with the side margins and footer of the other mobile frames (rows 05 and 06).

The guide pages of section 5.5 and the generator's overview sections have no Figma node yet. The owner decided on 2026-11-10 to build them from the existing screens and the section 9.3 tokens without waiting for Figma (answer Y on Issue #121). Their layout follows the privacy page (row 17): one column, at most `720px` wide, a card surface for each section. They are compared with Figma once the screens are added there.

Screens 09 and 10 (Field Error) are an open gap, not covered by any issue: Figma shows one address among several failing to load inside an otherwise successful result, but the Web API (Issues #3, #4) answers a request as a whole — a rejected dataset entry empties the dataset rather than producing a partial address list — and the frontend's `UiError` model (section 4 above) has only whole-request kinds (`offline`, `service-unavailable`, `invalid-response`, `unexpected`), not a partial-failure kind. Issue #25's own Notes section named screens 13 through 16 (404 and Global Error) as the uncovered ones instead; that claim is now stale, since Issue #26 (closed) covers both and is attributed to it above.

### 9.2 Color, Type, and Copy Values

The Figma file fixes these values per screen; recording them here makes that existing design decision legible without opening Figma.

**Color.** Page/frame surface `#FAFBFA`; header/card surface `#FFFFFF`; text primary `#091F33`; text secondary `#526B78`; brand/accent `#0F6E9E` (primary action surfaces, outline-button strokes and labels, and small accent text such as the eyebrow; Figma used `#148CC7` until 2026-11-05 and was changed to meet AA); accent surface (the "Mystery card") `#E5F7F7`; error text/icon `#CC292E`; error surface `#FFF0F0`; address-card border `#D1E3E5`; map panel surface `#E8EDE3`; map pin `#E04D40`; advertising slot surface `#F5F5F0`. (Figma's own canvas backdrop behind each screen's frame — `#F0F5F7` on some screens, `#FFFFFF` on others — is a board color, not a screen surface, and is not listed.)

**Type.** Font family `Inter` at weights 400 (regular), 600 (semibold), and 700 (bold). Representative sizes: desktop display headline 52px with 68px line-height, desktop body 17px with 28px line-height, mobile display headline 34px with 46px line-height, mobile body 14px with 22px line-height, button label 16px, eyebrow label 11-13px (mobile 11px, desktop 13px), footer/caption 11-12px (varies by screen). `Inter` has no Japanese glyphs, and every screen's body is Japanese (section 2); the Figma file's text styles name only `Inter` and do not specify a CJK fallback, so which Japanese-capable family renders that text is chosen in section 9.3.

**Copy.** The literal strings fixed on every screen are the brand wordmark `"ZIPNAMI"`, the footer's privacy link `"プライバシーポリシー"`, the footer's five guide links (section 5.5), the Japan Post attribution, and `"© kishimin 2026"`. One exception: on `/privacy` itself, the footer's link reads `"ホームに戻る"` and goes to `/`, so the page never links to itself and the label says where the link goes. It keeps the privacy link's look. Every other screen, including the not-found and global error screens, keeps `"プライバシーポリシー"` linking to `/privacy` (owner decision on Issue #112, 2026-11-07). Per-screen headline, body, and control copy is deliberately not fixed in this document; it is left to the mapped Figma node in section 9.1, because transcribing that literal Japanese text here would create a second source of truth that can drift from Figma without anything catching it — the same reason this repository's `CLAUDE.md` gives for not duplicating acceptance criteria into `docs/ACCEPTANCE.md`. Every control's visible label is its Figma text, and the acceptance tests find controls by that text exactly. The guide pages, which have no Figma node, follow section 5.5 instead.

**Where Figma is not taken literally** (owner decisions on Issue #97, 2026-11-05):

- The privacy page (row 17) takes its layout and its five section headings from Figma (`1. 取得する情報`, `2. 利用目的`, `3. 広告とアクセス解析`, `4. 履歴`, `5. お問い合わせ`), but the sentences under them are the application's own accurate disclosure (section 7), moved under the matching heading: the Figma body names no service, gives no contact, and promises a history deletion the application does not have. Owner decision on Issue #97, 2026-11-06; the fifth heading returned with Issue #105 on 2026-11-15.
- `5. お問い合わせ` holds the contact method, a Google Form (Issue #105; owner decision 2026-11-15). Figma draws no link there, so the section's words are the application's own: it says the form is a Google service, how what is entered is used, and that no reply is possible. It carries one link, `お問い合わせフォーム`, whose destination is the form's `https://docs.google.com/forms/...` responder URL. The link opens the form in the same tab like the page's other links; the form is not embedded.
- `地図に表示` and `Google マップで開く` repeat on every address in Figma. Their visible labels are Figma's, and their accessible names include the address (for example `沖縄県宜野湾市大山 1丁目を地図に表示`), so a screen reader can tell them apart (section 8).
- The history's `履歴を展開` opens the list. An opened entry shows every address of its postal code, so every stored address stays reachable (section 5).
- `広告掲載エリア` inside the advertising slot is a placeholder in the mock, not copy; the slot shows the ad, or collapses (section 7).

**Result screen** (owner decisions on Issue #111, 2026-11-07):

- The area line under the postal code (Figma `#2:24`) is built from the addresses, not copied from Figma. It joins the leading address components that every address of the postal code shares, compared field by field: prefecture, then city, then town. A component that differs in any address, and every component after it, is left out. With one address, the line is that address. When not even the prefecture is shared, the line is not shown. Figma's example reads `沖縄県宜野湾市大山`; for its three addresses (`大山1丁目` to `大山3丁目`) the rule gives `沖縄県宜野湾市`, because the owner chose the component rule over cutting town names.
- Each address is two lines: the address, then `地図に表示` and `Google マップで開く`, right-aligned (Figma `1:4`). `地図に表示` is Figma's outline button, and the selected address keeps the accent surface. The selected address's `地図に表示` also stays filled: the accent surface differs from white by too little luminance to show the selection without color (WCAG 1.4.1, section 8), and AA wins over Figma (section 9.1).
- `郵便番号をコピー` keeps its position inside the result card, under the postal code. Figma puts it at the right of the headline row; the owner decided not to move it.

The Figma design already fixes the color, typography, and copy values recorded in 9.2 above; elevation tokens are not yet fixed by that design. Section 9.3 records how those values are adopted into theme code.

### 9.3 Theme Tokens and Font Stack

Issue #97 adopts the section 9.2 values as Tailwind v4 theme tokens, declared in an `@theme` block of `apps/web/frontend/src/theme/globals.css`. Components reach colors and type sizes only through the utilities those tokens generate (`bg-page`, `text-ink`, `text-display`, and so on); a raw hex value, a Tailwind default palette color, a Tailwind default font size, or an arbitrary `text-[17px]` in a component is a defect. The table rows below pair each section 9.2 value with the token that holds it.

**Font stack.** The font token is `--font-sans`. The stack is `Inter` first, then `Hiragino Sans`, `Hiragino Kaku Gothic ProN`, `Yu Gothic`, `Noto Sans JP`, `Meiryo`, and the generic `sans-serif`. `Inter` is self-hosted: the `@fontsource-variable/inter` package is bundled by Vite and serves weights 400, 600, and 700 from the site's own origin. The Japanese families are the ones the operating systems ship (Hiragino on Apple platforms, Yu Gothic and Meiryo on Windows, Noto Sans JP on Android and Linux), so Japanese text needs no web font and no third-party font host; the privacy page lists third-party processing, and a font CDN would add to it.

| Role                 | Token         | Stack                                                                                                      |
| -------------------- | ------------- | ---------------------------------------------------------------------------------------------------------- |
| Font family (all UI) | `--font-sans` | `Inter`, `Hiragino Sans`, `Hiragino Kaku Gothic ProN`, `Yu Gothic`, `Noto Sans JP`, `Meiryo`, `sans-serif` |

**Color tokens.** One color per row.

| Role                                | Value     | Token                    | Utility suffix   |
| ----------------------------------- | --------- | ------------------------ | ---------------- |
| Page/frame surface                  | `#FAFBFA` | `--color-page`           | `page`           |
| Header/card surface                 | `#FFFFFF` | `--color-card`           | `card`           |
| Text primary                        | `#091F33` | `--color-ink`            | `ink`            |
| Text secondary                      | `#526B78` | `--color-ink-muted`      | `ink-muted`      |
| Brand/accent                        | `#0F6E9E` | `--color-brand`          | `brand`          |
| Accent surface (the "Mystery card") | `#E5F7F7` | `--color-accent-surface` | `accent-surface` |
| Error text/icon                     | `#CC292E` | `--color-error`          | `error`          |
| Error surface                       | `#FFF0F0` | `--color-error-surface`  | `error-surface`  |
| Address-card border                 | `#D1E3E5` | `--color-card-border`    | `card-border`    |
| Map panel surface                   | `#E8EDE3` | `--color-map-surface`    | `map-surface`    |
| Map pin                             | `#E04D40` | `--color-map-pin`        | `map-pin`        |
| Advertising slot surface            | `#F5F5F0` | `--color-ad-surface`     | `ad-surface`     |

**Type-scale tokens.** Each size is a `--text-*` token with its `--text-*--line-height` where section 9.2 gives one. The responsive pairs switch at the `lg` breakpoint (`1024px`, the same point where section 5.1 changes the layout); below it, the mobile size applies.

| Role                                      | Size        | Token               |
| ----------------------------------------- | ----------- | ------------------- |
| Desktop display headline                  | 52px / 68px | `--text-display`    |
| Desktop body                              | 17px / 28px | `--text-body`       |
| Mobile display headline                   | 34px / 46px | `--text-display-sm` |
| Mobile body                               | 14px / 22px | `--text-body-sm`    |
| Button label                              | 16px        | `--text-button`     |
| Desktop eyebrow label                     | 13px        | `--text-eyebrow`    |
| Footer/caption                            | 12px        | `--text-caption`    |
| Mobile eyebrow label and smallest caption | 11px        | `--text-caption-sm` |

Sizes the Figma nodes use that section 9.2 does not list are tokens too, so a component still never carries a one-off size: `--text-giant` (72px, the 404 numeral), `--text-mystery` (48px, the start card's placeholder code and the error mark), `--text-display-md` (42px / 56px, the tablet headline and the desktop result code), `--text-title` (36px, the result headline), `--text-headline` (30px, the 404 and global error headlines), `--text-heading` (24px, the desktop wordmark and the error panel headline), and `--text-action` (19px, the primary action label and the small-screen wordmark).

**Contrast.** White (`#FFFFFF`) on the brand color (`#0F6E9E`) is 5.61:1, and the brand color on the page surface (`#FAFBFA`) is 5.41:1, so both pass WCAG 2.2 AA (1.4.3) for normal text. A primary action's label and a small eyebrow therefore use the sizes and the color Figma draws; no departure is needed for contrast.

**Wordmark and footer.** The wordmark is the markup text `ZIPNAMI`, Figma's literal, so the header link's accessible name is the word a visitor reads. The footer shows `© kishimin 2026` as its own line on every screen, including the global error screen, whose Figma frame draws no wordmark but whose acceptance criterion requires one.

## 10. Responsive Verification

Verify at minimum:

- narrow phone: `320px` and `390px` widths;
- tablet: `768px` width;
- desktop: `1024px` and `1440px` widths;
- 200% browser zoom;
- portrait and landscape orientations where supported.

Tests assert content availability and state behavior, not exact pixel appearance. Use visual regression baselines for stable representative states after visual tokens are fixed.

**Automated coverage.** `acceptance/web-responsive-accessibility.medium.test.ts` (Issue #16) runs an axe-core WCAG A/AA scan and asserts layout, keyboard operability, focus, naming, and announcement behavior across the widths above, on every configured Playwright project, for the generator (idle, loading, success, error), the privacy screen, and the not-found destination.

**Manual checks.** The items below are not observable through Playwright's DOM and accessibility-tree APIs, or fall outside the automated test's stable-state scope, and must be verified by hand before a release that touches the Web UI:

- Screen-reader announcements of the loading, result, error, copy-success, and route-change states, using NVDA with Chrome or Edge on Windows, VoiceOver with Safari on macOS and iOS, and TalkBack with Chrome on Android. Confirm the text section 8's live regions carry is actually spoken, not only present in the DOM.
- Unchanged content is not re-announced: repeating the same failure, or copying the same result twice, must not repeat the same utterance a second time.
- 200% browser zoom and OS-level text enlargement, checked against the same viewport widths as the automated scan.
- Portrait and landscape orientation on an actual or emulated mobile device.
- `prefers-reduced-motion`: any decorative motion stops or is substantially reduced.
- Focus indicator visibility and contrast (the automated test holds only that an indicator exists, not that it is legible).
- The advertising region's visual boundary (CR-004 of Issue #9's review): a border, background, or equivalent that separates it from application content by more than the label text alone.
- Link affordance is not carried by color alone (CR-005 of Issue #10's review): every in-content link is recognizable as a link — e.g. underlined — without relying on its color.
- The global error screen's (`AppErrorContent`/`AppErrorView`) focus move and document title: a browser cannot be driven to the render failure that reaches this screen, so unit and medium tests hold this instead of the acceptance test.
- Maps (Issue #8) and history (Issue #7) are not yet built and this list covers none of their behavior; whichever Issue delivers them must add its own automated and manual checks rather than assume this checklist already applies to them.

## 11. Test Contract

- Small tests cover pure formatting, state reduction, history retention, storage validation, URL construction, and component behavior without real services.
- Medium tests cover route navigation, API client boundaries, browser persistence, and map/ad adapters with controlled substitutes.
- Large tests cover representative deployed Pages-to-Workers journeys and production-like Web SDK configuration without real advertisement interaction.
- User interaction tests use user-level interactions rather than dispatching isolated DOM events.
- Route transition tests use the production route configuration rather than test-only routes.
- Accessibility automation (`acceptance/web-responsive-accessibility.medium.test.ts`) covers stable Web states with axe-core WCAG A/AA scans; section 10's manual checklist covers the keyboard, screen-reader, zoom, and appearance verification it does not replace.

Classify tests by actual dependencies, not by component, integration, or E2E labels. Every overall coverage metric must reach at least 80% when repository coverage commands exist.

## 12. Unresolved Implementation Details

Resolved by Issue #97 (section 9.3): adopting section 9.2's Figma-fixed design tokens into theme code, and the Japanese-capable font stack that renders every screen's body text. Only the light theme exists; a dark theme is out of scope.

The UI foundation Issues resolve:

- the component library, if any;
- browser persistence adapters and version keys;
- per-screen Japanese copy (left to the Figma nodes in section 9.1);
- clipboard output with or without the display hyphen; and
- SDK-specific empty-ad and consent presentation.

These decisions must preserve the state model, information order, optional-service isolation, and accessibility contract above.
