import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "bun:test";

/*
 * Acceptance test for Issue #159: prepare the iOS app for App Store release
 * from Windows, the part that can be checked from the repository.
 *
 * Each test name starts with the criterion it holds, numbered in the Issue's
 * order.
 *
 * What is held here
 * -----------------
 * - AC-2 as a written release checklist, docs/app-store-release-checklist.md:
 *   every step only the owner can run, from Apple Developer Program enrolment
 *   to the approved release, each runnable from a Windows PC or an iPhone.
 *   Running them needs the owner's Apple, App Store Connect, Expo and AdMob
 *   accounts and an iPhone, so the checklist is what is held, as the Google
 *   Play checklist is for Issue #20.
 * - AC-3, the declaration half: the answers given to App Store Connect's App
 *   Privacy questions are recorded in docs/app-store-privacy.md, so the page
 *   (held by mobile-app-store-privacy-policy.medium.test.ts) and the store
 *   answers are compared against one written source. The seven data types
 *   are the ones the owner declared for the AdMob SDK on 2026-11-30 (Issue
 *   #159 comments); the history never leaves the device and is declared as
 *   not collected.
 *
 * What is deliberately not held
 * -----------------------------
 * - AC-1 (the EAS iOS production build and submit profiles, with no
 *   credential in eas.json). The owner's own pull request #181
 *   (feat/ios-testflight-submit) adds the submit profile; a test for it here
 *   would be Red on main until that pull request merges and would fail CI for
 *   every other change in the meantime. AC-1 is left to be held once #181 is
 *   merged.
 * - That Apple's tools really need no Mac. What is held is that no checklist
 *   item asks for Xcode, a Mac or the iOS simulator, which the Issue puts out
 *   of scope, and that the checklist says the steps run from Windows or the
 *   iPhone.
 * - Whether the App Store Connect answers were really submitted as recorded,
 *   and whether the review passed: only App Store Connect can show that, so
 *   they are items of the checklist and recorded under its Evidence.
 *
 * Reading committed files needs no browser, no device and no package, so this
 * runs under `bun test` from the repository root (ADR-0077). It touches the
 * file system, which is what makes it Medium rather than Small (ADR-0004).
 */

const repositoryRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
const checklistPath = path.join(
  repositoryRoot,
  "docs",
  "app-store-release-checklist.md",
);
const declarationFile = "docs/app-store-privacy.md";
const declarationPath = path.join(repositoryRoot, declarationFile);

const readOrEmpty = (file: string): string =>
  existsSync(file) ? readFileSync(file, "utf8") : "";

/**
 * The checklist's checkbox items, ticked or not, as one text.
 * @param checklist - The checklist's Markdown.
 * @returns The item lines joined by newlines.
 */
const checklistItems = (checklist: string): string =>
  checklist
    .split(/\r?\n/)
    .filter((line) => /^\s*[-*+]\s+\[[ xX]\]\s+/.test(line))
    .join("\n");

/*
 * Every owner step from enrolment to the approved release, each with the
 * words a checklist would name it by. The wording around them is the
 * checklist's own.
 */
const ownerSteps: readonly { name: string; pattern: RegExp }[] = [
  {
    name: "Apple Developer Program enrolment",
    pattern: /Apple Developer Program/i,
  },
  { name: "App Store Connect app", pattern: /App Store Connect/i },
  { name: "bundle ID", pattern: /io\.github\.kishimin\.zipnami/ },
  { name: "production iOS AdMob app ID in EAS", pattern: /ADMOB_IOS_APP_ID/ },
  {
    name: "production iOS banner unit ID in EAS",
    pattern: /EXPO_PUBLIC_AD_BANNER_UNIT_ID_IOS/,
  },
  {
    name: "EAS iOS production build",
    pattern: /eas build[^\n]*--platform ios[^\n]*production/i,
  },
  {
    name: "EAS iOS submit",
    pattern: /eas submit[^\n]*--platform ios[^\n]*production/i,
  },
  { name: "TestFlight", pattern: /TestFlight/ },
  {
    name: "iPhone screenshots",
    pattern: /screenshot[^\n]*iPhone|iPhone[^\n]*screenshot/i,
  },
  { name: "App Privacy answers", pattern: /App Privacy/i },
  {
    name: "tracking and App Tracking Transparency",
    pattern: /App Tracking Transparency|\bATT\b/,
  },
  { name: "age rating", pattern: /age rating/i },
  { name: "pricing", pattern: /pric/i },
  { name: "availability", pattern: /availability/i },
  { name: "export compliance", pattern: /encryption|export compliance/i },
  { name: "submit for review", pattern: /submit[^\n]*review/i },
  {
    name: "approval and release",
    pattern: /approv[^\n]*release|release[^\n]*approv/i,
  },
  { name: "installed from the App Store", pattern: /from the App Store/i },
  { name: "start screen", pattern: /start screen/i },
  { name: "API", pattern: /\bAPI\b/ },
  { name: "history", pattern: /history/i },
  { name: "external maps", pattern: /map/i },
  { name: "ads", pattern: /\bads?\b|banner/i },
  { name: "consent", pattern: /consent/i },
  { name: "offline", pattern: /offline/i },
];

type Purpose = "Third-Party Advertising" | "Analytics" | "App Functionality";

type DataTypeAnswer = {
  name: string;
  purposes: readonly Purpose[];
  linked: boolean;
  tracking: boolean;
};

const purposes: readonly Purpose[] = [
  "Third-Party Advertising",
  "Analytics",
  "App Functionality",
];

/*
 * The App Privacy answers the owner gave for the AdMob SDK (Issue #159,
 * 2026-11-30), by App Store Connect's own data type and purpose names.
 */
const declaredDataTypes: readonly DataTypeAnswer[] = [
  {
    name: "Coarse Location",
    purposes: ["Third-Party Advertising", "Analytics"],
    linked: true,
    tracking: true,
  },
  {
    name: "Device ID",
    purposes: ["Third-Party Advertising", "Analytics"],
    linked: true,
    tracking: true,
  },
  {
    name: "Product Interaction",
    purposes: ["Third-Party Advertising", "Analytics"],
    linked: true,
    tracking: true,
  },
  {
    name: "Advertising Data",
    purposes: ["Third-Party Advertising", "Analytics"],
    linked: true,
    tracking: true,
  },
  {
    name: "Performance Data",
    purposes: ["Third-Party Advertising", "Analytics"],
    linked: true,
    tracking: false,
  },
  {
    name: "Crash Data",
    purposes: ["Analytics", "App Functionality"],
    linked: false,
    tracking: false,
  },
  {
    name: "Other Diagnostic Data",
    purposes: ["Third-Party Advertising", "Analytics"],
    linked: false,
    tracking: false,
  },
];

/**
 * What a declaration line says about one data type.
 *
 * "Not linked" and "not used for tracking" are the negative answers; the
 * positive ones are the same words without "not". Both are read, so a line
 * that says neither, or both, does not pass as either answer.
 * @param line - The line naming the data type.
 * @returns The purposes, linkage and tracking the line states.
 */
const answersOn = (line: string) => ({
  purposes: purposes.filter((purpose) => line.includes(purpose)),
  linked: /(?<!not )\blinked\b/i.test(line),
  notLinked: /\bnot linked\b/i.test(line),
  tracking: /(?<!not )\bused for tracking\b/i.test(line),
  notTracking: /\bnot used for tracking\b/i.test(line),
});

/**
 * The line of the declaration that answers for one data type.
 *
 * The answers are read from the line that names the type and states a
 * linkage, so prose that only mentions the type is skipped, and an answer
 * written next to another type does not count.
 * @param lines - The declaration's lines.
 * @param name - App Store Connect's name for the data type.
 * @returns The line, or an empty string when there is none.
 */
const answerLineFor = (lines: readonly string[], name: string): string =>
  lines.find(
    (line) =>
      new RegExp(`(^|[^A-Za-z])${name}([^A-Za-z]|$)`).test(line) &&
      /\blinked\b/i.test(line),
  ) ?? "";

describe("Issue #159: the iOS app is prepared for App Store release from Windows", () => {
  test("AC-2 the release checklist lists every owner step from enrolment to the approved release", () => {
    const checklist = readOrEmpty(checklistPath);
    expect(checklist).not.toBe("");
    const items = checklistItems(checklist);

    for (const { name, pattern } of ownerSteps) {
      expect({ step: name, listed: pattern.test(items) }).toEqual({
        step: name,
        listed: true,
      });
    }
  });

  test("AC-2 the checklist answers App Privacy from the declaration file and has an Evidence section", () => {
    const checklist = readOrEmpty(checklistPath);

    expect(checklist).toContain(declarationFile);
    expect(checklist).toMatch(/^#{1,6}\s+Evidence\s*$/m);
  });

  test("AC-2 the steps run from a Windows PC or an iPhone, and none asks for a Mac, Xcode or the simulator", () => {
    const checklist = readOrEmpty(checklistPath);
    const items = checklistItems(checklist);
    expect(items).not.toBe("");

    expect(checklist).toMatch(/Windows/);
    expect(checklist).toMatch(/iPhone/);
    expect(
      items
        .split("\n")
        .filter((item) => /\bXcode\b|\bmacOS\b|\bMac\b|simulator/i.test(item)),
    ).toEqual([]);
  });

  test("AC-3 the App Privacy declaration records each data type with its purposes, linkage and tracking", () => {
    const declaration = readOrEmpty(declarationPath);
    expect(declaration).not.toBe("");
    const lines = declaration.split(/\r?\n/);

    for (const expected of declaredDataTypes) {
      const answers = answersOn(answerLineFor(lines, expected.name));

      expect({ dataType: expected.name, ...answers }).toEqual({
        dataType: expected.name,
        purposes: [...expected.purposes],
        linked: expected.linked,
        notLinked: !expected.linked,
        tracking: expected.tracking,
        notTracking: !expected.tracking,
      });
    }
  });

  test("AC-3 the declaration records the history as not collected and the tracking permission the app asks for", () => {
    const declaration = readOrEmpty(declarationPath);

    // The history never leaves the device, so it is declared as not collected.
    expect(declaration).toMatch(/history[^\n]*(not collected|on the device)/i);
    // Data used for tracking may be tracked only after the App Tracking
    // Transparency permission, so the declaration says the app asks for it.
    expect(declaration).toMatch(/App Tracking Transparency/);
  });
});
