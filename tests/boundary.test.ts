import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

const root = path.resolve(import.meta.dirname, "..");

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}
const source = (dir: string) => walk(path.join(root, dir)).filter((f) => /\.(ts|tsx)$/.test(f));
const read = (f: string) => readFileSync(f, "utf8");
const rel = (f: string) => path.relative(root, f).replaceAll("\\", "/");

/** What a frontend designer may import from the backend: types, the form's rules, the event reader. */
const PUBLIC_BACKEND = new Set(["@/backend/state", "@/backend/state-server", "@/backend/payload"]);

const frontendFiles = [...source("frontend"), path.join(root, "app/page.tsx"), path.join(root, "app/layout.tsx")];

describe("frontend / backend boundary", () => {
  it("finds the files it is supposed to police", () => {
    expect(source("frontend").length).toBeGreaterThan(3);
    expect(source("backend").length).toBeGreaterThan(3);
  });

  it("lets the frontend import only the backend's public modules", () => {
    for (const file of frontendFiles) {
      const imports = [...read(file).matchAll(/(?:from|import)\s+["'](@\/backend\/[^"']+)["']/g)].map((m) => m[1]);
      for (const spec of imports) expect(PUBLIC_BACKEND.has(spec), `${rel(file)} imports ${spec}`).toBe(true);
    }
  });

  it("keeps secrets out of the frontend: no server environment variables", () => {
    for (const file of frontendFiles) {
      const names = [...read(file).matchAll(/process\.env\.([A-Z0-9_]+)/g)].map((m) => m[1]);
      for (const name of names) {
        expect(["NODE_ENV"].includes(name) || name.startsWith("NEXT_PUBLIC_"), `${rel(file)} reads ${name}`).toBe(true);
      }
    }
  });

  it("never lets the frontend call the main site directly", () => {
    for (const file of frontendFiles) {
      const text = read(file);
      expect(text, rel(file)).not.toMatch(/QUANTUM_API_BASE|EVENT_API_KEY|sqev_|\/external\/registrations/);
      // The only network call a browser makes is to this site's own /api/register.
      for (const m of text.matchAll(/fetch\(\s*["'`]([^"'`]+)["'`]/g)) expect(m[1], rel(file)).toBe("/api/register");
    }
  });

  it("does not let the backend depend on the frontend", () => {
    for (const file of [...source("backend"), ...source("app/api")]) {
      expect(read(file), rel(file)).not.toMatch(/(?:from|import)\s+["']@\/(frontend|app)\//);
    }
  });
});
