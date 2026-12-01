import { execFileSync, spawnSync } from "child_process";
import fs from "fs";
import os from "os";
import path from "path";
import { cleanEnv } from "./helpers";

const REAL_ROOT = path.resolve(__dirname, "../..");

// Env for the nested jest: no inherited GIT_* or JEST_* (worker id etc.), so the run is hermetic.
const hermeticEnv = (): NodeJS.ProcessEnv =>
  Object.fromEntries(
    Object.entries(cleanEnv()).filter(([k]) => !k.toUpperCase().startsWith("JEST_")),
  ) as NodeJS.ProcessEnv;

// Plain git invocation that deliberately bypasses the helpers, used only to observe state.
const observe = (cwd: string, ...args: string[]): string =>
  execFileSync("git", args, { cwd, encoding: "utf8", env: cleanEnv() });

describe("git environment isolation", () => {
  let clone = "";

  beforeAll(() => {
    // Throwaway clone: the leaked GIT_* variables point here, never at the real repo.
    clone = fs.mkdtempSync(path.join(os.tmpdir(), "gitenv-clone-"));
    execFileSync("git", ["clone", "-q", "--no-hardlinks", REAL_ROOT, clone], {
      stdio: "pipe",
      env: cleanEnv(),
      timeout: 60000,
    });
  }, 120000);

  afterAll(() => {
    fs.rmSync(clone, { recursive: true, force: true });
  }, 60000);

  it("cleanEnv strips every GIT_* variable and keeps the rest", () => {
    const env = cleanEnv({ GIT_DIR: "/x", GIT_AUTHOR_NAME: "a", PATH: "/bin", HOME: "/h" });
    expect(Object.keys(env).filter((k) => k.startsWith("GIT_"))).toEqual([]);
    expect(env.PATH).toBe("/bin");
    expect(env.HOME).toBe("/h");
  });

  // jest's sandboxed process.env does not reach child processes, so reproduce the hook
  // faithfully: run the real suites in a child jest whose real environment has leaked GIT_*.
  it.each(["versionCheck", "deployGuard", "bump"])(
    "%s suite leaves the repo named by leaked GIT_* variables untouched",
    (suite) => {
      const headBefore = observe(clone, "rev-parse", "HEAD");
      const statusBefore = observe(clone, "status", "--porcelain");
      const countBefore = observe(clone, "rev-list", "--count", "HEAD");

      const r = spawnSync(
        process.execPath,
        [
          path.join(REAL_ROOT, "node_modules/jest/bin/jest.js"),
          `__tests__/scripts/${suite}.test.ts`,
          "--ci",
        ],
        {
          cwd: REAL_ROOT,
          encoding: "utf8",
          env: {
            ...hermeticEnv(),
            GIT_DIR: path.join(clone, ".git"),
            GIT_WORK_TREE: clone,
            GIT_INDEX_FILE: path.join(clone, ".git", "index"),
          },
        },
      );

      expect(observe(clone, "rev-parse", "HEAD")).toBe(headBefore);
      expect(observe(clone, "status", "--porcelain")).toBe(statusBefore);
      expect(observe(clone, "rev-list", "--count", "HEAD")).toBe(countBefore);
      expect(`${r.stdout}${r.stderr}`).toMatch(/Tests:\s+\d+ passed/);
      expect(r.status).toBe(0);
    },
    120000,
  );
});
