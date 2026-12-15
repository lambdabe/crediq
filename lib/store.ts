import { readFileSync, writeFileSync, mkdirSync, existsSync } from "fs";
import * as path from "path";

// Store abstraction.
// Backend A (default on Vercel): GitHub Gist — persistent across serverless
// instances. Requires GITHUB_TOKEN + GIST_ID env vars.
// Backend B (local dev / fallback): JSON file on disk.
//
// Interface is async so the backend can be swapped for Postgres later
// without touching callers.
type DB = { predictions: unknown[]; users: Record<string, unknown> };

const DIR =
  process.env.STORE_DIR ||
  (process.env.VERCEL ? "/tmp/crediq-data" : path.join(process.cwd(), "data"));

let mem: { db: DB; at: number } | null = null;
const MEM_TTL = 3000;

function gistCfg(): { id: string; token: string } | null {
  const id = process.env.GIST_ID;
  const token = process.env.GITHUB_TOKEN;
  return id && token ? { id, token } : null;
}

function file(): string {
  mkdirSync(DIR, { recursive: true });
  return path.join(DIR, "db.json");
}

async function gistGet(): Promise<DB> {
  const cfg = gistCfg()!;
  const res = await fetch(`https://api.github.com/gists/${cfg.id}`, {
    headers: {
      Authorization: `token ${cfg.token}`,
      Accept: "application/vnd.github+json",
    },
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`gist read http ${res.status}`);
  const j = (await res.json()) as { files: Record<string, { content: string }> };
  const content = j.files?.["db.json"]?.content;
  if (!content) return { predictions: [], users: {} };
  return JSON.parse(content) as DB;
}

async function gistPut(db: DB): Promise<void> {
  const cfg = gistCfg()!;
  const res = await fetch(`https://api.github.com/gists/${cfg.id}`, {
    method: "PATCH",
    headers: {
      Authorization: `token ${cfg.token}`,
      Accept: "application/vnd.github+json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ files: { "db.json": { content: JSON.stringify(db) } } }),
  });
  if (!res.ok) throw new Error(`gist write http ${res.status}`);
}

export async function dbGet(): Promise<DB> {
  if (mem && Date.now() - mem.at < MEM_TTL) return mem.db;
  if (gistCfg()) {
    const db = await gistGet();
    mem = { db, at: Date.now() };
    return db;
  }
  const f = file();
  if (existsSync(f)) {
    try {
      const db = JSON.parse(readFileSync(f, "utf8")) as DB;
      mem = { db, at: Date.now() };
      return db;
    } catch {
      /* corrupted file — start clean */
    }
  }
  const db = { predictions: [], users: {} };
  mem = { db, at: Date.now() };
  return db;
}

export async function dbSave(): Promise<void> {
  if (!mem) return;
  mem.at = Date.now();
  if (gistCfg()) {
    await gistPut(mem.db);
    return;
  }
  writeFileSync(file(), JSON.stringify(mem.db, null, 1));
}

export function isVercel(): boolean {
  return !!process.env.VERCEL;
}
