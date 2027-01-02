# Zipnami Web MVP Design

## 1. Purpose

This document is the source of truth for the current Zipnami MVP product design and technical contracts. Implementation tasks and their acceptance criteria are tracked in [GitHub Issues](https://github.com/kishimin/random-postal-code/issues). Detailed contracts are defined in [api-design.md](./api-design.md) and [ui-design.md](./ui-design.md).

## 2. Product Scope

Zipnami selects a unique Japanese postal code uniformly at random from Japan Post public data and displays every address associated with that postal code on the Web.

The MVP includes:

- generating, regenerating, and copying a random postal code;
- displaying every address associated with the selected postal code;
- an embedded Google Map and external map links on the Web;
- browser-local history;
- sharing the current result on X (Issue #196);
- Google AdSense on the Web;
- consent handling where required;
- a privacy policy and Japan Post data attribution; and
- distribution through Cloudflare Pages and Cloudflare Workers.

The MVP excludes authentication, user accounts, favorites, history synchronization, regional filters, GPS, location collection, posting to or signing in to a social service, push notifications, payments, multilingual UI, and the Android and iOS apps. The mobile apps are developed now, in parallel with the Web MVP but outside it, under section 6.3 and Issues #12 through #15 and #20. Favorites and the regional filter exist in the mobile app only (section 6.3, Issue #191).

## 3. System Architecture

```text
Japan Post CSV
      |
      v (build-time normalization)
packages/postal-data ---> apps/web/backend (Hono on Workers)
                                  |
                       GET /api/random over HTTPS
                         |
                         v
apps/web/frontend (React/Vite on Pages)
        |
 browser storage and Google Maps/AdSense
```

The repository is a Bun workspaces monorepo with these ownership boundaries:

```text
apps/
  mobile/         # Expo and React Native app for Android and iOS
  web/
    frontend/     # React, Vite, Pages, and browser-specific behavior
    backend/      # Hono, Workers, public API, and CORS
    contact-form/ # Apps Script bound to the Google contact form (Issue #105)
packages/
  shared/         # Pure types and validation contracts shared by clients and API
  postal-data/    # Japan Post data retrieval, normalization, and artifacts
```

The frontend and backend are separate projects that must support independent deployment and rollback. The frontend reads the public API URL from the build-time `VITE_API_BASE_URL` variable.

`apps/web/contact-form` holds the source of the Google Apps Script that runs inside the contact form's own script editor and posts one Discord message per response. It is not deployed by CI: the owner pastes `src/notify-discord.cjs` into the form once and attaches its trigger there. The file is a classic script, as Apps Script requires, and exports its functions to Node only when a `module` object exists, so the workspace can test it.

## 4. Domain and Data Contracts

### 4.1 Types

```ts
type Address = {
  prefecture: string;
  city: string;
  town: string;
};

type PostalCode = {
  postalCode: string; // Seven digits without a hyphen
  addresses: Address[];
};
```

### 4.2 Invariants

- The sampling population is unique seven-digit postal codes, not source CSV rows.
- Every unique postal code has the same selection probability. When a draw is limited to an area (section 5.1), this holds among the postal codes that belong to the area.
- Every address for a postal code is retained in `addresses`.
- Only addresses with identical `prefecture`, `city`, and `town` values are deduplicated.
- Address order preserves first occurrence in the Japan Post source.
- Runtime address lookup does not depend on an external API.

### 4.3 Data Generation

The official Japan Post dataset is retrieved and normalized to UTF-8 at build time. The process produces a deterministic artifact that satisfies the invariants above: the same input must produce the same content and order. The source, retrieval date, transformation, and update procedure must be documented.

## 5. API Contract

### 5.1 Random Postal Code

```http
GET /api/random
Accept: application/json
```

On success, the API returns `200 application/json` with a `PostalCode` value.

```json
{
  "postalCode": "1000001",
  "addresses": [
    {
      "prefecture": "Tokyo",
      "city": "Chiyoda City",
      "town": "Chiyoda"
    }
  ]
}
```

An optional `area` query parameter limits the draw to one of the 47 prefectures or 8 regions (Issue #191). Only the mobile app sends it; without it the API draws from all of Japan. The API does not provide authentication, history persistence, search, any other filter, or write operations. A data-loading failure must return a JSON error response instead of appearing successful. [api-design.md](./api-design.md) defines the shared error envelope and status mapping.

### 5.2 CORS and Configuration

- Production permits only configured Pages origins by exact match.
- Origin comparison includes scheme, host, and port; prefix and substring matching are prohibited.
- `Access-Control-Allow-Origin: *` is prohibited.
- Development permits only the explicitly configured Vite origin.
- Allowed methods and headers are limited to those required by `GET /api/random`.
- Worker secrets must not appear in frontend environment variables, distributed assets, or Git history.

## 6. Client Design

### 6.1 Web States

The Web client distinguishes at least these states:

- Initial: show the generate action without fetching automatically.
- Loading: communicate progress and prevent duplicate submission.
- Success: display the postal code and every address.
- Error: distinguish offline, API, and malformed-response failures and allow retry.

A successful regeneration replaces the current result and prepends it to history. A failure must not unnecessarily discard the last successful result.

### 6.2 Web

- Use a React, TypeScript, and Vite SPA whose content routes are prerendered at build time (Issue #169). The build renders each route in `docs/ui-design.md` section 3.1 to its own HTML file, holding that page's `h1`, body text, `<title>`, meta description, and canonical URL, so a crawler that runs no JavaScript reads each page's own content. The client then mounts and behaves as the SPA did.
- Support direct navigation and refresh by serving each route's own prerendered file. A path no route claims answers HTTP 404 with the prerendered not-found screen; there is no catch-all SPA fallback.
- Serve `robots.txt`, allowing every crawler and naming the sitemap, and `sitemap.xml`, listing exactly the prerendered content routes as absolute URLs on the production origin `https://zipnami.pages.dev`.
- Name the AdSense publisher in the `<head>` of every page with `<meta name="google-adsense-account">`, from `VITE_GOOGLE_ADSENSE_CLIENT_ID`. The tag loads no ad code, so the screens that may request ads are unchanged (`docs/ui-design.md` section 7.1). A build without a real publisher ID emits no tag.
- Display the selected address through Maps Embed API and provide an external map link for every address.
- Copy the postal code to the clipboard.
- Store history only in the browser, newest first, retaining duplicates, with a maximum of 20 entries.
- When adding entry 21, remove the oldest entry.
- Share the current result on X through a link (section 7).

### 6.3 Mobile App Boundary

Android and iOS are one Expo (React Native) application in `apps/mobile`, tracked by Issues #12 through #15 and #20. On 2026-11-16 the owner moved it out of V2: it is developed now, in parallel with the Web MVP but outside it. The mobile app, including Expo, AdMob, UMP, and store delivery, must not delay, be bundled with, or become acceptance criteria for the Web MVP. When a Web MVP Issue under #22 can be started, it goes first.

- Each mobile Issue holds for both Android and iOS. iOS is verified by automated tests and by `expo export --platform ios` succeeding. No Mac is available, so no iOS simulator check is required. The owner has had an iPhone for TestFlight since 2026-11-26, so device checks go through TestFlight.
- Google Play delivery is Issue #20. App Store delivery is Issue #159: on 2026-11-30 the owner decided to ship to the App Store in parallel with Google Play, built and submitted from a Windows PC through EAS (`docs/app-store-release-checklist.md`).
- Manual checks through Expo Go are not planned.
- Mobile history is stored on the device with `@react-native-async-storage/async-storage`, newest first, at most 20 entries as one JSON array under one key; it is never sent to the server or synchronized with Web. Each address opens an external Google Maps search URL through `expo-linking`; no map SDK or location permission is used (owner decision on #14, 2026-11-17).
- The mobile app also keeps favorites, one note of at most 200 characters on each, and a collection of the prefectures that have come up (Issue #191). Each is stored on the device in the same storage as the history, under a key of its own, so removing a result from the 20-entry history removes nothing from them. None of them is ever sent to the server or synchronized. If the storage cannot be read, generation still works, the app says that what is added will not last, and nothing is written over what is stored during that run. Stored content that is damaged is left out and the rest kept.
- The current result can be shared on X, through the same link as the Web and opened with `expo-linking` (section 7, Issue #196).
- The area to draw from is chosen in the app and sent as `area` (section 5.1). It is kept only while the app runs: every launch starts from all of Japan.
- Mobile ads are one AdMob banner through `react-native-google-mobile-ads`, with consent through its built-in `AdsConsent` (UMP) and, on iOS, `expo-tracking-transparency` (owner decision on #15, option A, 2026-11-18). AdMob app IDs come from `ADMOB_ANDROID_APP_ID` and `ADMOB_IOS_APP_ID` and banner units from `EXPO_PUBLIC_AD_BANNER_UNIT_ID_ANDROID` and `_IOS`; Google's test IDs are used until production IDs exist, and always in development and automated runs.

## 7. External Services and Failure Boundaries

Google Maps, AdSense, Google Analytics, and consent services are optional dependencies isolated from core Web behavior. Their failure must not make an already successful postal code, addresses, history, or regeneration unavailable.

- Only production has a Web Maps API key, restricted by HTTP referrer to the production origin and by API to the Maps Embed API. Development runs without a key, so the map falls back to its external link; a key that also allowed localhost would weaken the production restriction.
- Sharing on X (Issue #196) is a link to X's documented Web Intent, `https://x.com/intent/tweet`, built in `packages/shared` for both clients. It carries the postal code, the address its addresses share, the Zipnami URL, and a hashtag. No X script, button, or API is used, so nothing reaches X until the person chooses the link, and the post is written and sent on X.
- Ads must not obscure primary actions or retry indefinitely.
- In regions that require consent, complete the selected Web consent flow before eligible ad requests.
- The Zipnami API neither receives nor stores advertising identifiers.
- Google Analytics 4 measures visits to the Web (Issue #92). Only production carries a measurement ID (`G-` format, built in as `VITE_GOOGLE_ANALYTICS_MEASUREMENT_ID` and supplied as `ZIPNAMI_WEB_GA_MEASUREMENT_ID`). A build without one, such as development, CI, and end-to-end test builds, loads no Analytics script and makes no request to Google Analytics.
  - The tag loads asynchronously and is never awaited. If it fails to load, is blocked, or never answers, core Web behavior is unaffected.
  - Google consent mode defaults are declared before the tag is configured: `denied` for the EEA, the UK, and Switzerland, and `granted` everywhere else. The visitor's choice then comes from the Google Privacy & messaging message shared with AdSense (Issue #39).
  - The application sends no custom events. Page views, including screen changes of the single-page application, are counted by the tag's enhanced measurement through browser history changes, so the application does not send `page_view` itself.
  - It processes page views, referrers, region, and device information, and may set the `_ga` cookies. The Zipnami API neither receives nor stores any of it.

## 8. Privacy and Accessibility

`/privacy` is divided into the five sections of its Figma frame: what is collected, what it is used for, advertising and analytics, history, and contact. It names Google Maps, X, AdSense, Google Analytics, and consent services, and documents browser-local history, the absence of location collection, and Japan Post attribution.

It is also the privacy policy the Google Play listing of the Android app links (Issue #20), and Play requires it to cover the app. Under the same five headings it says that the app shows a Google AdMob banner that may use the advertising ID, which the Zipnami API never receives; that the app asks for consent through Google's UMP in the EEA, the UK, and Switzerland before ads and otherwise shows non-personalized ads; and that the app keeps its history, favorites, notes, and prefecture collection only on the device. The Data safety answers are in `docs/google-play-data-safety.md`. The App Store listing of the iOS app links the same page (Issue #159), so under the same headings it says the same about the iOS app: the AdMob banner may use the advertising identifier (IDFA), the app asks for App Tracking Transparency permission before tracking, and the history, favorites, notes, and prefecture collection stay on the device. The App Privacy answers are in `docs/app-store-privacy.md`.

The contact method is a Google Form (Issue #105, moved into the MVP by the owner on 2026-11-15). The contact section links to the form and does not embed it, so the Content-Security-Policy is unchanged. It says the form is a Google service, which fields it asks for, that what is entered is used only to handle the inquiry, and that no reply is possible. The form collects no email address. Its Apps Script (section 3) sends Discord only the selected inquiry type and a link to the responses page; the name and the content never leave Google.

The Web uses semantic HTML, keyboard-operable controls, visible focus, meaningful names, and appropriate announcements for dynamic results and errors. State is not conveyed by color alone. Advertising areas are distinguishable from application content.

## 9. Quality and Test Design

Code changes proceed one behavior at a time from a test list through Red, Green, and Refactor. Tests express observable contracts instead of implementation details.

Test size is classified as Small, Medium, or Large by actual dependencies, not by tools or labels such as unit or E2E. After the repository defines its naming convention, use `.small.test.ts`, `.medium.test.ts`, and `.large.test.ts`.

At minimum, verify:

- normalization: grouping, identical-address deduplication, order, multiple addresses, and determinism;
- selection: unique postal codes are the sampling unit and source row counts do not bias selection;
- API: success, data failure, invalid state, and permitted and denied CORS origins;
- UI: initial, loading, success, regeneration, error, history, maps, and optional dependency failure;
- security: secrets are absent from distributed assets and origins require exact matches; and
- release: Pages-to-Workers flow, privacy publication, and Web advertising configuration.

Before completing a code branch, run every repository-defined formatter, type check or compiler, linter or static analyzer, test, coverage task, and production build relevant to the change. Every metric in the overall coverage summary must be at least 80%. Do not invent missing commands; record why an unavailable check was skipped.

## 10. Deployment and Operations

- Frontend: deploy `apps/web/frontend` statically to Cloudflare Pages.
- Backend: deploy `apps/web/backend` as an independent Cloudflare Worker.
- Deploy and roll back Pages and Workers independently.
- Deploy automatically once `CI (Push)` succeeds for a push to `main`, deploying the commit CI verified (Issue #108). Each half deploys only when it changed since the commit that half last deployed successfully, as recorded by every deploy; documentation and acceptance tests deploy nothing, and anything shared deploys both. A half never automatically receives a commit older than the one it has live. A manual dispatch remains.
- Report a failed deploy or failed production tests to Discord with the rollback command. Nothing rolls back automatically.
- Run the production tests (Large, Issue #104) from Pages through Workers.
- Do not print secrets in deployment logs.
- Ensure Web advertising declarations and consent configuration match the production build.

## 11. Completion and Traceability

The MVP is complete when every MVP Issue under [tracker Issue #22](https://github.com/kishimin/random-postal-code/issues/22) is closed with its acceptance criteria satisfied, this design is satisfied, and reproducible final acceptance evidence is recorded. The mobile app Issues (section 6.3) and Issues marked `v2` are not required for MVP completion.

When the design changes, update this contract and its affected scope before synchronizing the corresponding Issue acceptance criteria and branch plan. If the reasoning or rejected alternatives behind a decision require long-term preservation, create an ADR instead of mixing decision history into this current-state design.

## 12. Details Resolved During Implementation

The following details are resolved during the owning Issue's Red/Green cycles without changing MVP externally observable behavior. They must not be guessed from this document alone.

| Detail                                                 | Owning Issue | Resolution gate                                                                                                                           |
| ------------------------------------------------------ | -----------: | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Exact package versions and quality commands            |           #1 | Verify official toolchain compatibility and fix them in the lockfile and workspace scripts                                                |
| Runtime-schema implementation                          |           #2 | Implement the API contracts without coupling shared code to a client or server framework                                                  |
| Postal artifact file format                            |           #3 | Verify determinism, Worker size constraints, and loading failures                                                                         |
| Web history keys and migration                         |           #7 | Fix the smallest first-release contract with persistence tests                                                                            |
| Production Pages origin, Worker URL, and project names |          #19 | Fix them from the provisioned Cloudflare resources and deployment configuration                                                           |
| Exact AdSense and consent configuration                |      #9, #39 | Human-review the production configuration before release. The consent platform is Google Privacy & messaging (decided on #39, 2026-10-17) |

External billing, API-key restrictions, and consent affect production accounts. Before release, a human must compare their configuration screens with the production Web build rather than relying only on automated output.
