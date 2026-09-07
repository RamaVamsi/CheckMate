import { readTextFile, writeTextFile, exists, mkdir } from "@tauri-apps/plugin-fs";
import { Collection, createDefaultAuth, createEmptyRequest } from "../types";

export const SYNC_FILE_NAME = "checkmate-collections.json";

/** Default name of the subfolder CheckMate creates inside whatever folder
 * the user points it at (e.g. their OneDrive root). Keeping CheckMate's
 * file in its own named subfolder — rather than dropping it straight into
 * the chosen folder — means it doesn't get mixed in with the rest of
 * whatever else is already syncing there, and the user can rename it to
 * whatever they'd like to see in OneDrive/Explorer/Finder. */
export const DEFAULT_SYNC_SUBFOLDER = "CheckMate";

interface SyncFileShape {
  checkmateVersion: 1;
  exportedAt: string;
  collections: { name: string; requests: any[] }[];
}

function joinPath(...parts: string[]): string {
  const sep = parts.some((p) => p.includes("\\")) ? "\\" : "/";
  return parts
    .filter(Boolean)
    .map((p) => p.replace(/[\\/]+$/, ""))
    .join(sep);
}

function resolveTargetFolder(folder: string, subfolder: string): string {
  const name = subfolder.trim() || DEFAULT_SYNC_SUBFOLDER;
  return joinPath(folder, name);
}

/** Overwrites the sync file inside `folder/subfolder` with the current
 * collections. Creates the subfolder (and the parent, if needed) the first
 * time. Last-write-wins — no merge. */
export async function pushCollectionsToFolder(
  folder: string,
  collections: Collection[],
  subfolder: string = DEFAULT_SYNC_SUBFOLDER
): Promise<void> {
  const targetFolder = resolveTargetFolder(folder, subfolder);
  if (!(await exists(targetFolder))) {
    await mkdir(targetFolder, { recursive: true });
  }
  const payload: SyncFileShape = {
    checkmateVersion: 1,
    exportedAt: new Date().toISOString(),
    collections: collections.map((c) => ({ name: c.name, requests: c.requests })),
  };
  await writeTextFile(joinPath(targetFolder, SYNC_FILE_NAME), JSON.stringify(payload, null, 2));
}

/** Returns null if the sync file doesn't exist yet in that folder/subfolder
 * (e.g. first-time setup). Also checks the chosen folder's root, so
 * collections synced by a version of CheckMate from before the dedicated
 * subfolder existed still load correctly. */
export async function pullCollectionsFromFolder(
  folder: string,
  subfolder: string = DEFAULT_SYNC_SUBFOLDER
): Promise<Collection[] | null> {
  const targetFolder = resolveTargetFolder(folder, subfolder);
  let path = joinPath(targetFolder, SYNC_FILE_NAME);

  if (!(await exists(path))) {
    // Fall back to the old (pre-subfolder) location for anyone upgrading.
    const legacyPath = joinPath(folder, SYNC_FILE_NAME);
    if (!(await exists(legacyPath))) return null;
    path = legacyPath;
  }

  const text = await readTextFile(path);
  const json: SyncFileShape = JSON.parse(text);

  if (!Array.isArray(json.collections)) {
    throw new Error(`${SYNC_FILE_NAME} doesn't look like a CheckMate sync file.`);
  }

  return json.collections.map((c) => ({
    id: crypto.randomUUID(),
    name: c.name || "Synced Collection",
    expanded: true,
    requests: (c.requests ?? []).map((r: any) => ({
      ...createEmptyRequest(),
      ...r,
      id: crypto.randomUUID(),
      headers: (r.headers ?? []).map((h: any) => ({ ...h, id: crypto.randomUUID() })),
      auth: { ...createDefaultAuth(), ...(r.auth ?? {}) },
    })),
  }));
}
