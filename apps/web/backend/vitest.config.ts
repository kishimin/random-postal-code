import { cloudflarePool } from "@cloudflare/vitest-pool-workers";
import { coverageConfigDefaults, defineConfig } from "vitest/config";

// Tests run inside workerd rather than Node, so a behavior that depends on the
// Workers runtime — available APIs, request handling, bindings — fails here
// instead of only in production. The pool reads wrangler.jsonc so the test
// environment and the deployed Worker are configured from one file.
//
// The pool applies to every test in this package, which reads wrangler.jsonc
// from disk and runs the Worker in a second process. Both put any test here
// past what a small test may use, so this package has no .small.test.ts and
// should not gain one: the size filter reads the name, not the runtime, and a
// mis-named file would run on push where ADR-0043 puts medium tests later.
export default defineConfig({
  test: {
    // The acceptance tests for Issue #4 and Issue #11 live outside every
    // package (ADR-0062 isolates acceptance/ from implementation code) and
    // are not Playwright tests, so neither matches a testMatch entry in
    // playwright.config.ts. This package is the one both tests exercise —
    // they import app.ts and index.ts directly — so its own Vitest run is
    // the one that includes them, alongside the package's own
    // small/medium/large test files. ADR-0069 requires each acceptance test
    // to be bound to exactly one runner by an explicit file name listed in
    // that runner's config, rather than by a directory glob, which is why
    // both entries are spelled out here instead of matched by pattern.
    //
    // Removing or renaming an entry breaks nothing that CI checks today:
    // the only automated guard is ADR-0067's diff check over the
    // acceptance/ directory itself, and this file sits outside that path.
    // Do not treat a passing CI run as proof either entry is still wired up.
    include: [
      "**/*.{test,spec}.ts",
      "../../../acceptance/random-postal-code-api.medium.test.ts",
      "../../../acceptance/random-postal-code-area.medium.test.ts",
      "../../../acceptance/cors-and-secret-boundaries.medium.test.ts",
      "../../../acceptance/csp-report-endpoint.medium.test.ts",
      "../../../acceptance/full-postal-dataset-runtime.medium.test.ts",
    ],
    pool: cloudflarePool({
      wrangler: { configPath: "./wrangler.jsonc" },
    }),
    reporters: process.env.GITHUB_ACTIONS
      ? ["dot", "github-actions", "json"]
      : ["dot"],
    outputFile: "test-result.json",
    coverage: {
      // istanbul rather than the v8 provider the other packages use: v8
      // coverage needs a node:inspector Session, which workerd does not
      // implement, so it reports nothing from inside the Workers runtime.
      provider: "istanbul",
      include: ["src/**/*.ts"],
      reporter: ["text", "html", "lcov", "json-summary"],
      reportsDirectory: "./coverage",
      thresholds: process.env.COVERAGE_THRESHOLD
        ? {
            lines: Number(process.env.COVERAGE_THRESHOLD),
            statements: Number(process.env.COVERAGE_THRESHOLD),
            functions: Number(process.env.COVERAGE_THRESHOLD),
            branches: Number(process.env.COVERAGE_THRESHOLD),
          }
        : undefined,
      exclude: [
        ...coverageConfigDefaults.exclude,
        // The Worker entry point, excluded for the same reason the frontend
        // excludes src/main.tsx: it composes, it does not decide. Excluded from
        // behavior coverage, not from testing — worker.medium.test.ts runs it
        // to show the runtime starts, which is a different claim. app.ts is no
        // longer listed here: Issue #4 gave it routing and error-mapping
        // behavior, so app.medium.test.ts and the acceptance test now measure
        // it like any other src/ file.
        "src/index.ts",
      ],
    },
  },
});
