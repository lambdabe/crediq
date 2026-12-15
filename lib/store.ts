import { readFileSync, writeFileSync, mkdirSync, existsSync } from "fs";
import * as path from "path";

// JSON-file store. Interface is async so the backend can be swapped for a
// real database without touching callers. On serverless (Vercel) the file
// system is ephemeral — deploy with VERCEL_STORE=1 notice or upgrade to
// Postgres; the store interface stays identical.
const DIR =
  process.env.STORE_DIR ||
  (process.env.VERCEL ? "/tmp/crediq-data" : path.join(process.cwd(), "data"));

type DB = { predictions: unknown[]; users: Record<string, unknown> };

let mem: DB | null = null;

function file(): string {
  mkdirSync(DIR, { recursive: true });
  return path.join(DIR, "db.json");
}

function load(): DB {
  if (mem) return mem;
  const f = file();
  if (existsSync(f)) {
    try {
      mem = JSON.parse(readFileSync(f, "utf8")) as DB;
      return mem;
    } catch {
      /* corrupted file — start clean */
    }
  }
  mem = { predictions: [], users: {} };
  return mem;
}

function persist(): void {
  if (mem) writeFileSync(file(), JSON.stringify(mem, null, 1));
}

export async function dbGet(): Promise<DB> {
  return load();
}

export async function dbSave(): Promise<void> {
  persist();
}

export function isVercel(): boolean {
  return !!process.env.VERCEL;
}
