# App Store App Privacy declaration

This is the answer sheet for the iOS app's App Store Connect forms (Issue #159): the App Privacy questions, the tracking answer and the other store settings that depend on what the app does with data. Fill the forms from this file, not from memory, and keep it in step with the production build. The owner entered these answers in App Store Connect on 2026-11-30 (Issue #159 comments). `acceptance/mobile-app-store-release.medium.test.ts` reads the data types below, and `acceptance/mobile-app-store-privacy-policy.medium.test.ts` holds that the privacy policy page says the same about the iOS app.

The iOS production build is the subject: `eas build --platform ios --profile production` with the production AdMob IDs (see `apps/mobile/README.md` and `docs/app-store-release-checklist.md`).

## What the app does with data

- Zipnami asks the Zipnami API for a random postal code and its addresses. When the person has chosen a region or prefecture to draw from, the request names it, and the API uses it only to pick the postal code. It is a choice in the app, not the person's location. The request carries no identifier of the person, the device or the advertising identifier, and the API stores none (`docs/design.md` section 7).
- Generation history is kept only on the device, in `@react-native-async-storage/async-storage`, at most 20 entries. The history is not collected: it never leaves the device and is not synchronised.
- Favorites, the notes written on them (at most 200 characters each) and the prefecture collection (Issue #191) are kept only on the device, in the same storage. They are not collected: they never leave the device and are not synchronised.
- The app uses no location, camera, microphone or contacts permission. The address maps are links that open Google Maps outside the app.
- 「Xで共有」 on the current result is a link that opens X outside the app (Issue #196). Its URL holds the postal code, the address its addresses share and the Zipnami URL. Nothing is sent to X until the person chooses it, and it carries no note, history or identifier. The app contains no X SDK.
- The only other code that handles data is Google's advertising code, listed next.

## SDKs in the production build

- react-native-google-mobile-ads 17.4.0 (the React Native wrapper of Google AdMob; also provides `AdsConsent`)
- Google Mobile Ads SDK (iOS) 13.10.0 (the AdMob SDK the wrapper bundles)
- User Messaging Platform (iOS) 3.1.0 (Google's consent SDK, called through `AdsConsent`)
- expo-tracking-transparency (draws the App Tracking Transparency prompt; configured in `apps/mobile/app.config.ts`)
- @react-native-async-storage/async-storage 2.2.0 (on-device storage of the history, favorites, notes and prefecture collection; no network access)

When a version changes, update the line and re-read Google's current disclosure guidance for the new Google Mobile Ads SDK before the next release.

## App Privacy answers

Question "Do you or your third-party partners collect data from this app?": Yes. The Google Mobile Ads (AdMob) SDK collects the data types below.

Google publishes no table that maps the AdMob SDK on iOS to App Store Connect's data types (https://developers.google.com/admob/ios/privacy/data-disclosure), so the answers declare generously: every type the SDK may collect is declared, and a type is declared as used for tracking wherever the SDK can use it to recognise a device or person across other companies' apps and sites.

| Data type             | Purposes                           | Linkage                | Tracking              |
| --------------------- | ---------------------------------- | ---------------------- | --------------------- |
| Coarse Location       | Third-Party Advertising, Analytics | Linked to the user     | Used for tracking     |
| Device ID             | Third-Party Advertising, Analytics | Linked to the user     | Used for tracking     |
| Product Interaction   | Third-Party Advertising, Analytics | Linked to the user     | Used for tracking     |
| Advertising Data      | Third-Party Advertising, Analytics | Linked to the user     | Used for tracking     |
| Performance Data      | Third-Party Advertising, Analytics | Linked to the user     | Not used for tracking |
| Crash Data            | Analytics, App Functionality       | Not linked to the user | Not used for tracking |
| Other Diagnostic Data | Third-Party Advertising, Analytics | Not linked to the user | Not used for tracking |

### Declared as not collected

- Generation history: kept only on the device and never sent anywhere, so the history is declared as not collected.
- Favorites, their notes and the prefecture collection: kept only on the device and never sent anywhere, so they are not collected. A note is text the person writes, which would be user content if it ever left the device.
- Contact info, user content, search history, browsing history, purchases, financial info, health and fitness, sensitive info, contacts: the app has no account and no form, and sends none of these anywhere.
- Precise location: the app never requests location permission.

## Tracking

Data types declared as used for tracking may be used that way only after the person allows it, so the app asks for the App Tracking Transparency permission before the ad SDK starts. The prompt text is `userTrackingPermission` in `apps/mobile/app.config.ts` (the `expo-tracking-transparency` plugin). When the person refuses, the app still works and the ad SDK uses no advertising identifier (IDFA).

## Consent

Where Google's User Messaging Platform requires it (the EEA, the UK and Switzerland), the app shows the consent form before any ad request, as on Android (`docs/google-play-data-safety.md`, Consent). The UMP messages are configured in the AdMob console, outside this repository, and have to be published for the iOS app before release.

## Other store settings

| Setting               | Answer                                                                                                                                  |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| App Store Connect app | Apple ID 6840972990 (pinned in the EAS submit profile), bundle ID `io.github.kishimin.zipnami`                                          |
| Privacy policy URL    | https://zipnami.pages.dev/privacy                                                                                                       |
| Price                 | Free                                                                                                                                    |
| Availability          | Japan only. Distribution in the EU needs trader information under the Digital Services Act, which is not provided.                      |
| Age rating            | 4+ (no objectionable content; the app is not designed for children, and child-directed treatment is not enabled)                        |
| Category              | Utilities (primary), Reference (secondary)                                                                                              |
| Encryption            | No non-exempt encryption (`ITSAppUsesNonExemptEncryption` is `false` in `apps/mobile/app.json`), so no export answer is asked per build |
| Devices               | iPhone only (no iPad; `supportsTablet` is `false` in `apps/mobile/app.json`)                                                            |

## Assumptions

These are the points that could not be checked from the repository.

- The answers follow Google's AdMob guidance as generously as the console allows. If App Store Connect's wording asks differently at a later submission, follow the console and record the difference under Evidence in `docs/app-store-release-checklist.md`.
- The privacy policy at https://zipnami.pages.dev/privacy describes the iOS app's advertising, tracking permission, history, favorites, notes and prefecture collection. It must be publicly reachable when the form is submitted.
