import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "bun:test";

/*
 * Acceptance test for Issue #182, TR-008: every Playwright acceptance test
 * under acceptance/ is listed in the `testMatch` of the Playwright config
 * that runs it.
 *
 * The Playwright configs list the acceptance tests one by one, outside
 * acceptance/. Removing an entry stops that test from running, and the check
 * that no acceptance test was modified cannot see it, because nothing under
 * acceptance/ changed. Issue #18's check ("every acceptance test is
 * registered with a runner CI executes") accepts a name found in any runner's
 * config, package.json or workflow, so a Playwright test named only in a
 * workflow or a Vitest config would still pass it. This test asks for the
 * Playwright config itself.
 *
 * A test counts as a Playwright test when it imports `@playwright/test`,
 * directly or through the relative modules it imports (the shared fixtures).
 * Large tests run under playwright.large.config.ts (Issue #21), the others
 * under playwright.config.ts.
 *
 * It reads committed files only, so it runs under `bun test` (ADR-0077) and
 * is Medium because it touches the file system (ADR-0004).
 */

const repositoryRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
const acceptanceDirectory = path.join(repositoryRoot, "acceptance");
const frontendDirectory = path.join(repositoryRoot, "apps", "web", "frontend");

/*
 * The shared test support under acceptance/. Its files are imported by the
 * tests and are not tests themselves.
 */
const supportDirectories = new Set(["fixtures", "pages", "selectors"]);

/**
 * The test files under acceptance/, in subdirectories too, so a Playwright
 * test placed in a folder is not missed.
 * @param directory - The directory to list, relative to acceptance/.
 * @returns The test files, relative to acceptance/ with forward slashes.
 */
const acceptanceTestFiles = (directory = ""): string[] =>
  readdirSync(path.join(acceptanceDirectory, directory), {
    withFileTypes: true,
  }).flatMap((entry) => {
    const relative =
      directory === "" ? entry.name : `${directory}/${entry.name}`;
    if (entry.isDirectory()) {
      return directory === "" && supportDirectories.has(entry.name)
        ? []
        : acceptanceTestFiles(relative);
    }
    return /\.test\.tsx?$/.test(entry.name) ? [relative] : [];
  });

/**
 * The module specifiers a TypeScript file imports or re-exports for their
 * values. Type-only imports are left out: they load nothing at run time, so
 * a `bun test` file that borrows a Page Object's type is not a Playwright
 * test.
 * @param source - The file's text.
 * @returns The specifiers, in order.
 */
const importedSpecifiers = (source: string): string[] =>
  [
    ...source.matchAll(
      /\b(?:import|export)\b(?!\s+type\b)[^"';]*?\bfrom\s*["']([^"']+)["']/g,
    ),
  ].map((match) => match[1]);

/**
 * The file a relative specifier names, trying the extensions and index files
 * TypeScript would.
 * @param from - The importing file.
 * @param specifier - The relative specifier.
 * @returns The file, or undefined when none exists.
 */
const resolveRelative = (
  from: string,
  specifier: string,
): string | undefined => {
  const base = path.resolve(path.dirname(from), specifier);
  return [
    base,
    `${base}.ts`,
    `${base}.tsx`,
    path.join(base, "index.ts"),
    path.join(base, "index.tsx"),
  ].find((candidate) => existsSync(candidate) && statSync(candidate).isFile());
};

/**
 * Whether a file imports `@playwright/test`, directly or through the
 * relative modules it imports.
 * @param file - The file to read.
 * @param visited - The files already read, so an import cycle ends.
 * @returns True when Playwright is reached.
 */
const reachesPlaywright = (
  file: string,
  visited = new Set<string>(),
): boolean => {
  if (visited.has(file)) {
    return false;
  }
  visited.add(file);
  return importedSpecifiers(readFileSync(file, "utf8")).some((specifier) => {
    if (specifier === "@playwright/test") {
      return true;
    }
    if (!specifier.startsWith(".")) {
      return false;
    }
    const target = resolveRelative(file, specifier);
    return target !== undefined && reachesPlaywright(target, visited);
  });
};

/**
 * A config's text without comments, so a commented-out entry does not count.
 * A comment has to start the line or follow whitespace, so `//` in a URL and
 * `/**` in a glob inside a string are kept.
 * @param source - The config's text.
 * @returns The text with block and line comments removed.
 */
const withoutComments = (source: string): string =>
  source
    .replace(/(^|\s)\/\*[\s\S]*?\*\//g, "$1")
    .replace(/(^|\s)\/\/.*$/gm, "$1");

/**
 * The string entries of a Playwright config's `testMatch`.
 * @param configFile - The config's file name under apps/web/frontend.
 * @returns The patterns listed, or an empty list when there is none.
 */
const testMatchOf = (configFile: string): string[] => {
  const source = withoutComments(
    readFileSync(path.join(frontendDirectory, configFile), "utf8"),
  );
  const value = /\btestMatch\s*:\s*(\[[^\]]*\]|"[^"]*"|'[^']*')/.exec(
    source,
  )?.[1];
  return value === undefined
    ? []
    : [...value.matchAll(/["']([^"']+)["']/g)].map((match) => match[1]);
};

const playwrightAcceptanceTests = acceptanceTestFiles().filter((name) =>
  reachesPlaywright(path.join(acceptanceDirectory, name)),
);

describe("Issue #182: every Playwright acceptance test is run by its Playwright config", () => {
  test("TR-008 the Playwright acceptance tests are found", () => {
    // The import check is what this test rests on; finding none would make
    // the next test pass on nothing.
    expect(playwrightAcceptanceTests).toContain(
      "mobile-app-store-privacy-policy.medium.test.ts",
    );
    expect(playwrightAcceptanceTests).not.toContain(
      "mobile-app-store-release.medium.test.ts",
    );
  });

  test("TR-008 each Playwright acceptance test is listed in the testMatch of the config that runs it", () => {
    const mediumMatch = testMatchOf("playwright.config.ts");
    const largeMatch = testMatchOf("playwright.large.config.ts");

    for (const name of playwrightAcceptanceTests) {
      const config = name.includes(".large.")
        ? "playwright.large.config.ts"
        : "playwright.config.ts";
      const listed = (
        config === "playwright.config.ts" ? mediumMatch : largeMatch
      ).includes(`acceptance/${name}`);
      expect({ name, config, listed }).toEqual({ name, config, listed: true });
    }
  });
});
