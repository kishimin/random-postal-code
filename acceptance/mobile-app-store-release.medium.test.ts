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
 * Tightened with the owner's approval on Issue #182 (ADR-0080): each step is
 * found within an item of its own, each release check within the Release
 * verification section; the declaration's table holds exactly the seven
 * types; the history and tracking answers are read within their own
 * sections; and the checklist names no Mac-only tool.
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
 *   item asks for Xcode, a Mac, the iOS simulator or another Mac-only tool,
 *   which the Issue puts out of scope, and that the checklist says the steps
 *   run from Windows or the iPhone.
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
 * The checkbox items of a checklist, ticked or not.
 * @param markdown - The checklist's Markdown, or one section of it.
 * @returns One entry per item line.
 */
const checklistItems = (markdown: string): string[] =>
  markdown
    .split(/\r?\n/)
    .filter((line) => /^\s*[-*+]\s+\[[ xX]\]\s+/.test(line));

/**
 * The level of a Markdown heading line.
 * @param line - A line of the document.
 * @returns The number of leading hashes, or 0 when the line is no heading.
 */
const headingLevel = (line: string): number =>
  /^(#{1,6})\s/.exec(line)?.[1].length ?? 0;

/**
 * One section of a Markdown document: its heading line and every line up to
 * the next heading of the same or a higher level.
 * @param markdown - The document.
 * @param heading - The heading's text, without the leading hashes.
 * @returns The section, or an empty string when there is no such heading.
 */
const sectionOf = (markdown: string, heading: string): string => {
  const lines = markdown.split(/\r?\n/);
  const start = lines.findIndex(
    (line) =>
      headingLevel(line) > 0 && line.replace(/^#+\s+/, "").trim() === heading,
  );
  if (start === -1) {
    return "";
  }
  const level = headingLevel(lines[start]);
  const end = lines.findIndex(
    (line, index) =>
      index > start && headingLevel(line) > 0 && headingLevel(line) <= level,
  );
  return lines.slice(start, end === -1 ? undefined : end).join("\n");
};

type Step = { name: string; pattern: RegExp };

/**
 * The steps that cannot each be given an item of their own.
 *
 * Several release checks share words ("Offline" also mentions the history,
 * "Consent" also mentions ads), so a check found only in another check's
 * item is not listed. Each step is paired with a distinct item that matches
 * it, by augmenting paths (bipartite matching).
 * @param steps - The steps, each with the pattern its item has to match.
 * @param items - The checklist items to pair them with.
 * @returns The names of the steps no distinct item is left for.
 */
const stepsWithoutAnItemOfTheirOwn = (
  steps: readonly Step[],
  items: readonly string[],
): string[] => {
  const stepOfItem = new Map<number, number>();
  const assign = (step: number, visited: Set<number>): boolean =>
    items.some((item, index) => {
      if (visited.has(index) || !steps[step].pattern.test(item)) {
        return false;
      }
      visited.add(index);
      const holder = stepOfItem.get(index);
      if (holder === undefined || assign(holder, visited)) {
        stepOfItem.set(index, step);
        return true;
      }
      return false;
    });
  return steps
    .filter((_, step) => !assign(step, new Set()))
    .map(({ name }) => name);
};

/*
 * Every owner step from enrolment to the approved release, each with the
 * words a checklist would name it by. The wording around them is the
 * checklist's own. Each step has to be found within one item.
 */
const ownerSteps: readonly Step[] = [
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
];

/*
 * The checks run on the production build on the iPhone. Each needs an item of
 * its own within the checklist's Release verification section, so deleting
 * one is not hidden by another item that uses the same word.
 */
const releaseChecks: readonly Step[] = [
  { name: "start screen", pattern: /start screen/i },
  { name: "API", pattern: /\bAPI\b/ },
  { name: "history", pattern: /history/i },
  { name: "external maps", pattern: /map/i },
  { name: "ads", pattern: /\bads?\b|banner/i },
  { name: "consent", pattern: /consent/i },
  { name: "offline", pattern: /offline/i },
];

/*
 * Tools that only run on a Mac. A checklist step that needs one cannot be
 * run from a Windows PC or an iPhone.
 */
const macOnlyTools =
  /\bXcode\b|\bmacOS\b|\bMac\b|simulator|\bTransporter\b|Keychain Access|\bxcrun\b|\baltool\b|Apple Configurator/i;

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

/**
 * The table rows of a Markdown text, without the separator rows.
 * @param markdown - The text to read.
 * @returns The cells of each row, trimmed.
 */
const tableRows = (markdown: string): string[][] =>
  markdown
    .split(/\r?\n/)
    .filter((line) => /^\s*\|/.test(line))
    .map((line) =>
      line
        .trim()
        .replace(/^\||\|$/g, "")
        .split("|")
        .map((cell) => cell.trim()),
    )
    .filter((cells) => !cells.every((cell) => /^:?-+:?$/.test(cell)));

describe("Issue #159: the iOS app is prepared for App Store release from Windows", () => {
  test("AC-2 the release checklist lists every owner step from enrolment to the approved release", () => {
    const checklist = readOrEmpty(checklistPath);
    expect(checklist).not.toBe("");
    const items = checklistItems(checklist);

    for (const { name, pattern } of ownerSteps) {
      expect({
        step: name,
        listed: items.some((item) => pattern.test(item)),
      }).toEqual({ step: name, listed: true });
    }
  });

  test("AC-2 the Release verification section has an item of its own for each check on the iPhone", () => {
    const items = checklistItems(
      sectionOf(readOrEmpty(checklistPath), "Release verification"),
    );
    expect(items).not.toEqual([]);

    expect(stepsWithoutAnItemOfTheirOwn(releaseChecks, items)).toEqual([]);
  });

  test("AC-2 the checklist answers App Privacy from the declaration file and has an Evidence section", () => {
    const checklist = readOrEmpty(checklistPath);

    expect(checklist).toContain(declarationFile);
    expect(checklist).toMatch(/^#{1,6}\s+Evidence\s*$/m);
  });

  test("AC-2 the steps run from a Windows PC or an iPhone, and none asks for a Mac-only tool or the simulator", () => {
    const checklist = readOrEmpty(checklistPath);
    const items = checklistItems(checklist);
    expect(items).not.toEqual([]);

    expect(checklist).toMatch(/Windows/);
    expect(checklist).toMatch(/iPhone/);
    // Numbered steps are read too, so a Mac-only step cannot hide outside a
    // checkbox. Prose may still say that no Mac is needed.
    const numberedSteps = checklist
      .split(/\r?\n/)
      .filter((line) => /^\s*\d+[.)]\s/.test(line));
    expect(
      [...items, ...numberedSteps].filter((step) => macOnlyTools.test(step)),
    ).toEqual([]);
  });

  test("AC-3 the App Privacy declaration records exactly the declared data types, each with its purposes, linkage and tracking", () => {
    const declaration = readOrEmpty(declarationPath);
    expect(declaration).not.toBe("");
    const lines = declaration.split(/\r?\n/);

    // The answers table names the seven types and no other, so a type added
    // to the store answers has to be added here and on the page too.
    const [header, ...rows] = tableRows(
      sectionOf(declaration, "App Privacy answers"),
    );
    expect(header?.[0]).toBe("Data type");
    expect(rows.map(([dataType]) => dataType).sort()).toEqual(
      declaredDataTypes.map(({ name }) => name).sort(),
    );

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

    // The history never leaves the device, so it is declared as not
    // collected, and no answer row declares it as collected.
    expect(sectionOf(declaration, "Declared as not collected")).toMatch(
      /history[^\n]*not collected/i,
    );
    expect(
      tableRows(sectionOf(declaration, "App Privacy answers")).filter((cells) =>
        cells.some((cell) => /history/i.test(cell)),
      ),
    ).toEqual([]);
    // Data used for tracking may be tracked only after the App Tracking
    // Transparency permission, so a sentence of the Tracking section says
    // the app asks for it, without "not" or "never".
    const trackingSentences = sectionOf(declaration, "Tracking").split(
      /(?<=\.)\s+/,
    );
    expect(
      trackingSentences.filter(
        (sentence) =>
          /App Tracking Transparency/.test(sentence) &&
          /\b(?:asks?|requests?|prompts?)\b/i.test(sentence) &&
          !/\b(?:not|never)\b|n't/i.test(sentence),
      ),
    ).not.toEqual([]);
  });
});
