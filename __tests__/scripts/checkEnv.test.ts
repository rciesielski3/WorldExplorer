import { spawnSync } from "child_process";
import path from "path";

/* eslint-disable @typescript-eslint/no-require-imports */
const { evaluate, REQUIRED, FIREBASE } = require("../../scripts/release/check-env.js");
/* eslint-enable @typescript-eslint/no-require-imports */
const script = path.resolve(__dirname, "../../scripts/release/check-env.js");

// Clearly fake values; none of these is a real key or id.
const DUMMY_BANNER = "ca-app-pub-0000000000000000/0000000000";
const LEAK_PROBE = "fake-probe-value-1";

const full = (): Record<string, string> => ({
  EXPO_PUBLIC_PREMIUM_ENABLED: "true",
  EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY: `goog_${LEAK_PROBE}`,
  EXPO_PUBLIC_REVENUECAT_ENTITLEMENT_ID: "WorldExplorer Pro",
  EXPO_PUBLIC_REVENUECAT_PREMIUM_PRODUCT_ID: "lifetime",
  ADMOB_BANNER_ID: DUMMY_BANNER,
  EXPO_PUBLIC_FIREBASE_API_KEY: `fb_${LEAK_PROBE}`,
  EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN: "x.firebaseapp.com",
  EXPO_PUBLIC_FIREBASE_PROJECT_ID: "x",
  EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET: "x.appspot.com",
  EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: "1",
  EXPO_PUBLIC_FIREBASE_APP_ID: "1:1:android:1",
});

const cli = (env: Record<string, string>) => {
  const r = spawnSync("node", [script], {
    // Minimal env: only PATH plus the vars under test.
    env: { PATH: process.env.PATH ?? "", ...env } as unknown as NodeJS.ProcessEnv,
    encoding: "utf8",
  });
  return { code: r.status, out: `${r.stdout}${r.stderr}` };
};

describe("check-env evaluate()", () => {
  it("passes with every variable present on a real publish", () => {
    const r = evaluate(full(), { dryRun: false });
    expect(r.failures).toEqual([]);
    expect(r.warnings).toEqual([]);
  });

  it.each(REQUIRED as string[])("real publish fails when %s is missing", (name) => {
    const env = full();
    delete env[name];
    const r = evaluate(env, { dryRun: false });
    expect(r.failures.join("\n")).toContain(name);
    expect(r.failures).toHaveLength(1);
  });

  it("treats an empty or whitespace value as missing", () => {
    const env = { ...full(), ADMOB_BANNER_ID: "   " };
    expect(evaluate(env, { dryRun: false }).failures.join("\n")).toContain("ADMOB_BANNER_ID");
  });

  it("fails when premium is not exactly 'true'", () => {
    const env = { ...full(), EXPO_PUBLIC_PREMIUM_ENABLED: "false" };
    expect(evaluate(env, { dryRun: false }).failures.join("\n")).toContain(
      "EXPO_PUBLIC_PREMIUM_ENABLED",
    );
  });

  it("rejects Google test banner ids on a real publish", () => {
    const env = { ...full(), ADMOB_BANNER_ID: "ca-app-pub-3940256099942544/6300978111" };
    const r = evaluate(env, { dryRun: false });
    expect(r.failures.join("\n")).toMatch(/ADMOB_BANNER_ID.*test/i);
  });

  it.each([
    "ca-app-pub-/456",
    "ca-app-pub-1234567890123456~1234567890",
    "banner",
    "ca-app-pub-1234567890123456/abc",
  ])("rejects malformed banner id %s on a real publish", (bad) => {
    const r = evaluate({ ...full(), ADMOB_BANNER_ID: bad }, { dryRun: false });
    expect(r.failures.join("\n")).toMatch(/ADMOB_BANNER_ID.*format/i);
    expect(r.failures.join("\n")).not.toContain(bad);
  });

  it("accepts a realistic banner id", () => {
    const env = { ...full(), ADMOB_BANNER_ID: "ca-app-pub-1111222233334444/5555666677" };
    expect(evaluate(env, { dryRun: false }).failures).toEqual([]);
  });

  it("only warns for missing Firebase variables, even on a real publish", () => {
    for (const name of FIREBASE as string[]) {
      const env = full();
      delete env[name];
      const r = evaluate(env, { dryRun: false });
      expect(r.failures).toEqual([]);
      expect(r.warnings.join("\n")).toContain(name);
    }
  });

  it.each(REQUIRED as string[])(
    "real publish fails when %s has leading or trailing whitespace",
    (name) => {
      for (const padded of [` ${full()[name]}`, `${full()[name]}\n`]) {
        const r = evaluate({ ...full(), [name]: padded }, { dryRun: false });
        expect(r.failures.join("\n")).toMatch(new RegExp(`${name}.*whitespace`, "i"));
        expect(r.failures.join("\n")).not.toContain(LEAK_PROBE);
      }
    },
  );

  it("dry run only warns about whitespace", () => {
    const env = { ...full(), EXPO_PUBLIC_REVENUECAT_ENTITLEMENT_ID: "WorldExplorer Pro " };
    const r = evaluate(env, { dryRun: true });
    expect(r.failures).toEqual([]);
    expect(r.warnings.join("\n")).toMatch(/ENTITLEMENT_ID.*whitespace/i);
  });

  it("allows interior whitespace in the entitlement id", () => {
    expect(evaluate(full(), { dryRun: false }).failures).toEqual([]);
  });

  it.each(["test_abc", "sk_abc", "appl_abc", "GOOG_abc", "abc"])(
    "real publish rejects RevenueCat key %s without the goog_ prefix, without echoing it",
    (bad) => {
      const env = { ...full(), EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY: bad };
      const r = evaluate(env, { dryRun: false });
      const text = r.failures.join("\n");
      expect(text).toMatch(/EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY.*goog_/);
      expect(text).not.toContain(bad);
    },
  );

  it("dry run only warns about a bad RevenueCat key prefix", () => {
    const env = { ...full(), EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY: "test_abc" };
    const r = evaluate(env, { dryRun: true });
    expect(r.failures).toEqual([]);
    expect(r.warnings.join("\n")).toMatch(/REVENUECAT_ANDROID_API_KEY.*goog_/);
  });

  it("dry run with everything missing warns and never fails", () => {
    const r = evaluate({}, { dryRun: true });
    expect(r.failures).toEqual([]);
    for (const name of REQUIRED as string[]) expect(r.warnings.join("\n")).toContain(name);
  });
});

describe("check-env CLI", () => {
  it("DRY_RUN=false with missing vars exits 1 listing names only", () => {
    const env = full();
    delete env.ADMOB_BANNER_ID;
    delete env.EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY;
    const { code, out } = cli({ ...env, DRY_RUN: "false" });
    expect(code).toBe(1);
    expect(out).toContain("ADMOB_BANNER_ID");
    expect(out).toContain("EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY");
  });

  it("DRY_RUN=false with nothing set exits 1", () => {
    expect(cli({ DRY_RUN: "false" }).code).toBe(1);
  });

  it.each(["FALSE", " false "])(
    "normalizes DRY_RUN=%j like the deploy guard (real publish)",
    (v) => {
      expect(cli({ DRY_RUN: v }).code).toBe(1);
    },
  );

  it.each(["true", "", "0", "no"])("DRY_RUN=%j with missing vars exits 0 with a warning", (v) => {
    const { code, out } = cli({ DRY_RUN: v });
    expect(code).toBe(0);
    expect(out).toContain("WARNING");
    expect(out).toContain("ADMOB_BANNER_ID");
  });

  it("unset DRY_RUN is a dry run", () => {
    expect(cli({}).code).toBe(0);
  });

  it("all present exits 0", () => {
    expect(cli({ ...full(), DRY_RUN: "false" }).code).toBe(0);
  });

  it("whitespace and bad key prefix fail the CLI without printing the values", () => {
    const ws = cli({ ...full(), ADMOB_BANNER_ID: ` ${DUMMY_BANNER}`, DRY_RUN: "false" });
    expect(ws.code).toBe(1);
    expect(ws.out).toContain("ADMOB_BANNER_ID");
    expect(ws.out).not.toContain(DUMMY_BANNER);
    const key = cli({
      ...full(),
      EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY: "test_secretprobe",
      DRY_RUN: "false",
    });
    expect(key.code).toBe(1);
    expect(key.out).not.toContain("secretprobe");
    expect(cli({ ...full(), ADMOB_BANNER_ID: ` ${DUMMY_BANNER}`, DRY_RUN: "true" }).code).toBe(0);
  });

  it("never prints values, on success or failure", () => {
    const ok = cli({ ...full(), DRY_RUN: "false" });
    expect(ok.out).not.toContain(LEAK_PROBE);
    expect(ok.out).not.toContain(DUMMY_BANNER);
    const bad = cli({
      ...full(),
      ADMOB_BANNER_ID: "ca-app-pub-3940256099942544/1",
      DRY_RUN: "false",
    });
    expect(bad.code).toBe(1);
    expect(bad.out).not.toContain("3940256099942544");
    expect(bad.out).not.toContain(LEAK_PROBE);
    const dry = cli({ ...full(), ADMOB_BANNER_ID: "oops-value", DRY_RUN: "true" });
    expect(dry.out).not.toContain("oops-value");
  });
});
