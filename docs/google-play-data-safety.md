# Google Play Data safety and ads declaration

This is the answer sheet for the Android app's Play Console forms (Issue #20): the Data safety form and the App content declarations for ads and the advertising ID. Fill the forms from this file, not from memory, and keep it in step with the production build. `acceptance/mobile-google-play-release.medium.test.ts` reads the SDK versions below from the installed packages and fails when this file names an older one.

The Android production build is the subject: `eas build --platform android --profile production` with the production AdMob IDs (see `apps/mobile/README.md`). iOS is not covered here; the App Store answers are in `docs/app-store-privacy.md` (`docs/design.md` section 6.3).

## What the app does with data

- Zipnami asks the Zipnami API for a random postal code and its addresses. When the person has chosen a region or prefecture to draw from, the request names it, and the API uses it only to pick the postal code. It is a choice in the app, not the person's location. The request carries no identifier of the person, the device or the advertising ID, and the API stores none (`docs/design.md` section 7).
- Generation history is kept only on the device, in `@react-native-async-storage/async-storage`, at most 20 entries. It is not collected: it never leaves the device and is not synchronised.
- Favorites, the notes written on them (at most 200 characters each) and the prefecture collection (Issue #191) are kept only on the device, in the same storage. They are not collected: they never leave the device and are not synchronised.
- Android's own backup of app data to the person's Google account is turned off (`android.allowBackup` is `false` in `apps/mobile/app.config.ts`), so none of the above is copied there either.
- The app uses no location, camera, microphone or contacts permission. The address maps are links that open Google Maps outside the app.
- 「Xで共有」 on the current result is a link that opens X outside the app (Issue #196). Its URL holds the postal code, the address its addresses share and the Zipnami URL. Nothing is sent to X until the person chooses it, and it carries no note, history or identifier. The app contains no X SDK.
- The only other code that handles data is Google's advertising code, listed next.

## SDKs in the production build

Each line names an SDK and the exact version the production build installs.

- react-native-google-mobile-ads 17.4.0 (the React Native wrapper of Google AdMob; also provides `AdsConsent`)
- Google Mobile Ads SDK (Android) 25.5.0 (the AdMob SDK the wrapper bundles)
- User Messaging Platform (Android) 4.0.0 (Google's consent SDK, called through `AdsConsent`)
- @react-native-async-storage/async-storage 2.2.0 (on-device storage of the history, favorites, notes and prefecture collection; no network access)

When a version changes, update the line and re-read Google's current Data safety guidance for the new Google Mobile Ads SDK before the next release.

## Data safety form

Answer the form's first questions as follows.

| Question                                       | Answer                                                                                                                                             |
| ---------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Does the app collect or share user data?       | Yes. The Google Mobile Ads SDK collects the data types below.                                                                                      |
| Is all of the data encrypted in transit?       | Yes. The Zipnami API is HTTPS only, and the Google Mobile Ads SDK sends its data encrypted in transit.                                             |
| Do you provide a way to request data deletion? | No. The app holds no account and the developer holds no data. The history, favorites, notes and prefecture collection are deleted by uninstalling. |
| Does the app follow the Families policy?       | Not applicable. The app is not designed for children.                                                                                              |

### Data types

These are the data types Google lists for the Google Mobile Ads SDK. Each is declared as collected and shared, because the SDK sends it to Google for the purposes shown. Each type is declared as required (not optional) where the form asks. The SDK collects it automatically whenever ads load, and outside the regions where UMP shows a consent form the app offers no way to decline that collection. Consent only switches between personalized and non-personalized or limited ads, and Play counts collection as optional only when every user, in every region, can decline it. Revisit this answer if the app ever adds a way for everyone to turn ads off.

| Category                 | Data type            | Purposes                                                           |
| ------------------------ | -------------------- | ------------------------------------------------------------------ |
| Location                 | Approximate location | Advertising or marketing, Analytics, Fraud prevention and security |
| App activity             | App interactions     | Advertising or marketing, Analytics, Fraud prevention and security |
| App info and performance | Crash logs           | Analytics                                                          |
| App info and performance | Diagnostics          | Analytics, Fraud prevention and security                           |
| Device or other IDs      | Device or other IDs  | Advertising or marketing, Analytics, Fraud prevention and security |

Device or other IDs covers the advertising ID, which the SDK reads when the person has not reset or opted out of it.

### Data types declared as not collected

- Personal info (name, email address, user IDs, address, phone number): the app has no account and no form.
- Precise location: the app never requests location permission.
- Photos and videos, audio files, files and docs, contacts, calendar, messages: the app does not use them.
- Generation history: kept only on the device and never sent anywhere, so it is not collected.
- Favorites, their notes and the prefecture collection: kept only on the device and never sent anywhere, so they are not collected.
- Web browsing history, search history: not collected. A map link opens Google Maps in another app or the browser, which the person then uses under Google's own terms. 「Xで共有」 opens X the same way, under X's terms.

## Ads declaration

- Contains ads: Yes. The start screen shows one Google AdMob banner in its 広告 region.
- Advertising ID: the app uses it. Answer Yes under App content, Advertising ID, with the purposes Advertising or marketing, Analytics and Fraud prevention, security, and compliance. The manifest carries `com.google.android.gms.permission.AD_ID`, which the AdMob library adds when Gradle merges its manifest. The production config does not block it. Android 13 and later apps that target API 33 or later must declare the permission to read the advertising ID.
- Target audience: not designed for children. Do not enable child-directed treatment.

## Consent

The app asks for consent before any ad request, with Google's User Messaging Platform through `AdsConsent` (Issue #15).

- In the EEA, the UK and Switzerland, the person sees Google's consent form first. Where no form is required, the SDK reports `NOT_REQUIRED` and ads are personalised.
- When the person does not consent, or the stored choices cannot be read, the app requests non-personalized ads only (`requestNonPersonalizedAdsOnly`).
- When a consent step fails, or the SDK reports that ads cannot be requested, the app shows no banner (`startAds` in `apps/mobile/src/lib/ads-startup.ts` returns `unavailable`).
- `delayAppMeasurementInit` is `true` in the `react-native-google-mobile-ads` plugin of `apps/mobile/app.config.ts`. Without it the SDK starts app measurement when the app launches, before the person has answered. With it, measurement starts only when the app calls `initialize()`, after the consent flow has finished (`apps/mobile/src/lib/ads-startup.ts`).
- The UMP messages are configured in the AdMob console (Privacy and messaging), outside this repository. They have to be published for the production app ID before release; the release checklist has the step.

## Assumptions

These are the points that could not be checked from the repository. Confirm them in Play Console before submitting.

- Google's current guidance for AdMob lists the data types above. The Google Mobile Ads SDK's behaviour can change with its version, so the table is a copy of that guidance on the day the SDK version above was installed, not a measurement of the network traffic.
- Declaring the data as collected and shared, and as optional, follows Google's AdMob guidance. If Play Console's wording at submission asks differently, follow the console and record the difference under Evidence in the release checklist.
- The privacy policy at https://zipnami.pages.dev/privacy describes the app's advertising, consent, history, favorites, notes and prefecture collection. It must be publicly reachable when the form is submitted.
