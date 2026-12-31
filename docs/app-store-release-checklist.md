# App Store release checklist

This is the list of steps that prepare the iOS app for the App Store (Issue #159) and that only the owner can run, because they need the owner's Apple, App Store Connect, Expo and AdMob accounts and an iPhone. What the repository can check by itself is held by `acceptance/mobile-app-store-release.medium.test.ts` and `acceptance/mobile-app-store-privacy-policy.medium.test.ts`.

Every step runs from a Windows PC (a browser and `bunx eas-cli` in `apps/mobile`) or from the iPhone itself (TestFlight, screenshots, the App Store). EAS builds and signs the app in the cloud, so no step needs more than these two.

A box is ticked only after the step it names has been run and passed. Record the date, the build or version, and what was seen under Evidence. A step that cannot be run yet stays open and says what it waits for.

The App Privacy answers, the tracking answer and the other store settings are in `docs/app-store-privacy.md`. The listing text is the Japanese listing of the app; screenshots are not in the repository.

## Accounts and production IDs

- [x] Enrol in the Apple Developer Program as the owner, and wait for Apple to approve the enrolment.
- [x] In App Store Connect, create the app (My Apps, New App) with the bundle ID `io.github.kishimin.zipnami`, the name Zipnami and the primary language Japanese. The bundle ID cannot be changed afterwards.
- [ ] The AdMob iOS app and its iOS banner unit exist, and the User Messaging Platform messages (Privacy and messaging in the AdMob console) are published for the iOS app, so the consent form can appear in the EEA, the UK and Switzerland.
- [x] In the EAS production environment, set ADMOB_IOS_APP_ID and EXPO_PUBLIC_AD_BANNER_UNIT_ID_IOS, for example `cd apps/mobile` then `bunx eas-cli env:create --environment production --name ADMOB_IOS_APP_ID --value <the ID> --visibility plaintext`, once for each of the two. The production profile refuses to build while any of the AdMob IDs is unset, and no other profile or CI workflow may hold them.
- [ ] `bunx eas-cli env:list --environment production` in `apps/mobile` shows ADMOB_IOS_APP_ID and EXPO_PUBLIC_AD_BANNER_UNIT_ID_IOS.

## Build and submit

- [x] In `apps/mobile`, run `eas build --platform ios --profile production` (as `bunx eas-cli build --platform ios --profile production` when EAS CLI is not installed). EAS signs in to the Apple Developer account, creates the distribution certificate and the provisioning profile, and builds in the cloud. Wait for the build to finish.
- [x] In `apps/mobile`, run `eas submit --platform ios --profile production`, which uploads the build to App Store Connect. The App Store Connect API key is kept on EAS, never in the repository. The `production` submit profile pins the app (`ascAppId`).
- [ ] Export compliance: the app uses no non-exempt encryption. Confirm that the uploaded build shows no export compliance warning in App Store Connect (`ITSAppUsesNonExemptEncryption` is `false` in `apps/mobile/app.json`).

## TestFlight

- [x] In App Store Connect, open TestFlight, add yourself as an internal tester, install the TestFlight app on the iPhone and install the build from it.
- [ ] Review the TestFlight feedback and crashes in App Store Connect from the test build, and fix or record every one before the release.

## Store images and listing

- [ ] Take iPhone screenshots of the production build on the iPhone itself: the start screen, a generated postal code with its addresses, and the history. Upload them to the listing in the sizes App Store Connect asks for. They are not in the repository.
- [ ] In App Store Connect, enter the listing in Japanese: the description, the keywords, the support URL and the subtitle, and choose the build.
- [x] Enter the privacy policy URL https://zipnami.pages.dev/privacy.
- [ ] Open https://zipnami.pages.dev/privacy in a browser that is not signed in, after the deploy that contains the iOS app's wording, and confirm that it answers 200 and names the iOS app, Google AdMob, the advertising identifier, the tracking permission, and the history, favorites, notes and prefecture collection kept on the device.

## Declarations

- [x] Fill App Privacy from `docs/app-store-privacy.md`, answering each data type as that file does, and publish the answers.
- [ ] App Tracking Transparency: the app asks for the permission (`expo-tracking-transparency`, `apps/mobile/app.config.ts`) because data is declared as used for tracking. Confirm on the iPhone that the prompt appears before any ad.
- [x] Answer the age rating questionnaire as `docs/app-store-privacy.md` says (4+), and choose the categories Utilities and Reference.
- [x] Set the price to Free and the availability to Japan only. Distribution in the EU needs Digital Services Act trader information, so it is not selected.
- [x] Answer the content rights question (the app shows postal codes and addresses from public data and no third-party content). The advertising identifier is answered under App Privacy (Device ID and Advertising Data), not as a separate submission question.
- [x] Enter the review contact: name, phone number and email. The app needs no sign-in, so no demo account is given.

## Release verification

Run these on the production build installed on the iPhone, from TestFlight and again from the App Store, with the network on unless a step says otherwise.

- [ ] The production build starts on the iPhone and shows the start screen with the Zipnami title and the generate button.
- [ ] API: pressing the generate button shows a postal code and every address of it, from the production API, and pressing it again shows another.
- [ ] History: each generated postal code is added to the history, newest first, the history keeps the 20 newest, it is still there after the app is closed and opened again, and the app does not send it anywhere.
- [ ] Favorites: a result can be added to the favorites and removed again, a note can be written, changed and cleared without the keyboard covering it, and the favorites and notes are still there after the app is closed and opened again.
- [ ] Area: with one prefecture chosen, every generated postal code has an address in it, and choosing all of Japan again draws from everywhere.
- [ ] Collection: a generated postal code marks every prefecture it has an address in as collected, and the count of 47 is still there after the app is closed and opened again.
- [ ] Header: on the start screen, the Zipnami について screen, and the favorites, area and collection screens, no text is hidden under the navigation header.
- [ ] VoiceOver: with VoiceOver on, the controls of the favorites, area and collection screens can be reached and are read out, and collected and uncollected prefectures are told apart.
- [ ] External maps: choosing an address opens Google Maps with that address, outside the app, and the app asks for no location permission.
- [ ] Ads: the 広告 region shows a banner from the production ad unit, and the banner does not cover the generate button or the result. Record the device's region.
- [ ] Consent: the App Tracking Transparency prompt appears before ads, and refusing it still leaves every feature of the app working. Where the UMP consent form appears (the EEA, the UK or Switzerland), refusing it shows only non-personalized or limited ads, or none. Skip the UMP part, and say so under Evidence, when no test device is in such a region.
- [ ] Offline: with airplane mode on, generating shows an error and keeps the last result and the history, and generating works again once the network is back.

## Review and release

- [x] Submit the build for review in App Store Connect (Add for Review, then Submit to App Review).
- [ ] Wait for Apple's approval. When the review is rejected, record the reason under Evidence, fix it and submit again.
- [ ] Resubmission after the Guideline 4.2 rejection of build 3: build and submit again from `main`, using the two commands under Build and submit. The new build has to contain the favorites, area and collection screens (Issue #191), which build 3 does not, and the header fix (PR #181).
- [ ] Install the new build from TestFlight and run the Release verification items on it before resubmitting.
- [ ] In App Store Connect, choose the new build for the version, and describe the three features in the listing's description and in the App Review notes, saying where each one is in the app. Then submit for review again and reply to the App Review message.
- [ ] After Apple approves it, release the app (manual release, or automatically when approved), with the release notes from `CHANGELOG.md`.
- [ ] After the release, install the app from the App Store on the iPhone and repeat the start screen check above once.

## Evidence

Recorded from the comments of Issue #159, and of Issue #191 where a line says so. A box above is ticked only for what these lines state. The App Store Connect app exists (Apple ID 6840972990, pinned in the EAS submit profile), which is why its box is ticked. A tick under Build and submit, TestFlight or Review and release is for builds 1 to 3; the resubmission has items of its own.

- 2026-11-30: Apple Developer Program enrolment approved.
- 2026-11-30: build 1 and build 2 made with EAS (`eas build --platform ios --profile production`).
- 2026-11-30: build 2 (version 1.0.0) installed on the iPhone through TestFlight; the owner reported it works (OK). The individual release verification items above were not itemised, so their boxes stay open.
- 2026-11-30: the owner entered the App Privacy answers in `docs/app-store-privacy.md` in App Store Connect and published them.
- 2026-11-30 (Issue #159 comment): `eas submit --platform ios --profile production` was run; it created the app in App Store Connect and uploaded the build.
- 2026-11-30 (Issue #159 comment): the production EAS build succeeded, which `assertProductionAdMobEnv` allows only when the production AdMob IDs are set, so the ADMOB_IOS_APP_ID and EXPO_PUBLIC_AD_BANNER_UNIT_ID_IOS box is ticked on that inference. `env:list` was not shown, so its box stays open. Whether the AdMob iOS app and the UMP messages are published was not stated, so that box stays open.
- 2026-11-30 (Issue #159 comment): Claude entered in App Store Connect the age rating (4+), the content rights answer, price Free, availability Japan only, the category, and the name and subtitle. The owner entered the review contact (name, phone number, email).
- 2026-11-30 (Issue #159 comment): the owner uploaded one iPhone screenshot (resized to 1179x2556). The box for the three screenshots stays open until the start screen, a result and the history are all uploaded. The description, keywords, support URL and chosen build were not stated, so the listing box stays open.
- 2026-11-30: the privacy policy URL box is ticked by inference: App Store Connect does not allow submission without it. Opening the page in a signed-out browser was not reported, so that box stays open. The export compliance box also stays open, because no comment shows the build's status.
- 2026-11-30: submitted for review; the status was Waiting for Review.
- 2026-11-30: banner ads did not show on build 1 and build 2. The cause is not verified (candidates: the production ad unit or the iOS app is not yet serving, or the ATT and consent flow). The Ads item above stays open until a banner is seen.
- 2026-12-17: the owner reported that App Review had asked for more information on build 2 (Guideline 2.1, Information Needed); the date of Apple's message was not checked. The owner recorded the app on the iPhone, the App Review notes were replaced with answers to its six questions, and the app was submitted again with build 3, because build 2 calls an API address that no longer answers.
- 2026-12-21 (Issue #191): App Review rejected build 3 under Guideline 4.2 (Minimum Functionality). It reported no bug. On 2026-12-30 the owner chose to add favorites with notes, generation by region or prefecture, and a prefecture collection, and to resubmit.
- 2026-12-30: the three features were merged (PR #192), and the production API answers requests that name an area. On 2026-12-31 PR #181 was merged. No build containing them has been recorded yet, so the resubmission boxes stay open.
