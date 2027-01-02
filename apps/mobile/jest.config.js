/*
 * Screen tests render React Native, which Vitest cannot (Issue #13, option
 * A): Jest with the jest-expo presets runs them, and Vitest keeps the logic
 * tests and the export-based acceptance tests. Each screen test runs twice,
 * once as iOS and once as Android, because every mobile Issue holds for both
 * platforms (docs/design.md section 6.3). jest-expo/universal is not used:
 * it adds a Web project, and the app does not ship to Web.
 */

/** @type {import('jest').Config} */
const shared = {
  rootDir: __dirname,
  // The acceptance tests sit outside every package (ADR-0062).
  roots: ["<rootDir>/src", "<rootDir>/../../acceptance"],
  // An acceptance test resolves packages from acceptance/, and bun links
  // this package's dependencies only under apps/mobile/node_modules.
  modulePaths: ["<rootDir>/node_modules"],
  // modulePaths is only a fallback: a `react` found in an ancestor directory
  // of acceptance/ wins over it. A second copy of React has no hook
  // dispatcher, so a fake component an acceptance test defines with
  // `require("react")` would throw as soon as it uses a hook. One copy,
  // this package's, is the one every module gets.
  moduleNameMapper: {
    "^react$": "<rootDir>/node_modules/react/index.js",
  },
  // Globs rather than <rootDir> paths: Jest does not normalise the `..` of
  // a <rootDir>-relative pattern, so the acceptance directory never matched.
  testMatch: [
    "**/apps/mobile/src/**/*.medium.test.tsx",
    "**/acceptance/mobile-random-postal-code.medium.test.tsx",
    "**/acceptance/mobile-generation-history.medium.test.tsx",
    "**/acceptance/mobile-admob-banner.medium.test.tsx",
    "**/acceptance/mobile-ad-privacy-options.medium.test.tsx",
    "**/acceptance/mobile-map-link-affordance.medium.test.tsx",
    "**/acceptance/mobile-info-screen.medium.test.tsx",
    "**/acceptance/mobile-place-collecting.medium.test.tsx",
    "**/acceptance/mobile-share-on-x.medium.test.tsx",
  ],
  // The app persists the history in AsyncStorage (Issue #14), whose native
  // module does not exist under Jest. The library's own mock stands in for
  // every screen test, including ones that never mention storage.
  setupFiles: ["<rootDir>/jest.setup.js"],
  // React Native's Linking is already a jest.fn in jest-expo's setup, so a
  // test's spyOn on it is not a spy that jest.restoreAllMocks() undoes, and
  // the calls of one test stay visible to the next. Clearing them before
  // each test keeps a test seeing only its own presses.
  clearMocks: true,
  // jest-expo's own pattern, plus bun's isolated layout. bun keeps each
  // package at node_modules/.bun/<name>@<version>/node_modules/<name>, so the
  // first node_modules is followed by `.bun/`, which jest-expo's allowlist
  // does not name, and React Native's untranspiled sources were never
  // transformed. Letting `.bun/` through hands the decision to the second,
  // inner node_modules, where the allowlist applies as usual.
  // standard-navigation is Expo Router's ESM-only navigation core.
  transformIgnorePatterns: [
    "/node_modules/(?!\\.bun/|((jest-)?react-native|@react-native(-community)?)|expo(nent)?|@expo(nent)?/.*|@expo-google-fonts/.*|react-navigation|@react-navigation/.*|@testing-library/.*|test-renderer|standard-navigation)",
  ],
};

/** @type {import('jest').Config} */
module.exports = {
  // The first test of a file pays for loading Expo Router and React Native
  // (its beforeEach renders the app), which takes more than Jest's default
  // 5 seconds when coverage instrumentation and parallel workers compete
  // for the CPU. The limit also covers hooks. Jest reads it only at the top
  // level when the configuration has projects.
  testTimeout: 120_000,
  // What Vitest's coverage cannot reach because it needs React Native to
  // run; src/lib and src/config stay measured by Vitest. Jest reads this
  // only at the top level when the configuration has projects.
  collectCoverageFrom: ["src/components/**/*.tsx", "src/hooks/**/*.ts"],
  // Inside the ignored coverage/ directory, but in its own folder so Jest's
  // report never overwrites Vitest's. test:medium runs Vitest first, and
  // Vitest empties coverage/ before it writes.
  coverageDirectory: "<rootDir>/coverage/jest",
  coverageReporters: ["text", "lcov", "json-summary"],
  // The same bar as the Vitest coverage gate (COVERAGE_THRESHOLD=80).
  coverageThreshold: {
    global: { lines: 80, statements: 80, functions: 80, branches: 80 },
  },
  projects: [
    { ...shared, displayName: "ios", preset: "jest-expo/ios" },
    { ...shared, displayName: "android", preset: "jest-expo/android" },
  ],
};
