import { join } from "node:path";
import { homedir } from "node:os";
import { mkdir } from "node:fs/promises";
import { Low } from "lowdb";
import { JSONFile } from "lowdb/node";
import type { SeenPostsDb } from "../types/index.js";

const DATA_DIR = join(
  homedir(),
  ".openclaw",
  "plugin-data",
  "ai-news-plugin"
);
const DB_PATH = join(DATA_DIR, "seen-posts.json");

let db: Low<SeenPostsDb> | null = null;

async function getDb(): Promise<Low<SeenPostsDb>> {
  if (db) return db;

  await mkdir(DATA_DIR, { recursive: true });

  const adapter = new JSONFile<SeenPostsDb>(DB_PATH);
  db = new Low<SeenPostsDb>(adapter, { seenIds: [] });
  await db.read();

  // Ensure default shape if file was empty
  db.data ??= { seenIds: [] };
  db.data.seenIds ??= [];

  return db;
}

/** Returns true if this post ID has already been seen */
export async function hasBeenSeen(id: string): Promise<boolean> {
  const store = await getDb();
  return store.data.seenIds.includes(id);
}

/** Persists an ID as seen */
export async function markAsSeen(id: string): Promise<void> {
  const store = await getDb();
  if (!store.data.seenIds.includes(id)) {
    store.data.seenIds.push(id);
    await store.write();
  }
}

/** Persists multiple IDs at once (single write) */
export async function markAllAsSeen(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  const store = await getDb();
  let changed = false;
  for (const id of ids) {
    if (!store.data.seenIds.includes(id)) {
      store.data.seenIds.push(id);
      changed = true;
    }
  }
  if (changed) await store.write();
}

/** Clears the entire seen-posts store */
export async function clearAllSeen(): Promise<void> {
  const store = await getDb();
  store.data.seenIds = [];
  await store.write();
}

/** Returns the number of seen post IDs */
export async function getSeenCount(): Promise<number> {
  const store = await getDb();
  return store.data.seenIds.length;
}
