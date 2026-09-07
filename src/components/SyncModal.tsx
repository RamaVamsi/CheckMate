import { useState } from "react";
import { open } from "@tauri-apps/plugin-dialog";
import { invoke } from "@tauri-apps/api/core";
import { SYNC_FILE_NAME, DEFAULT_SYNC_SUBFOLDER } from "../utils/folderSync";
import ThinkingLoader from "./ui/thinking-loader";

interface Props {
  folder: string | null;
  subfolder: string;
  autoLoadOnStart: boolean;
  lastSyncedAt: string | null;
  onClose: () => void;
  onChooseFolder: (folder: string) => void;
  onSubfolderChange: (subfolder: string) => void;
  onToggleAutoLoad: (enabled: boolean) => void;
  onPush: () => Promise<void>;
  onPull: () => Promise<void>;
}

export default function SyncModal({
  folder,
  subfolder,
  autoLoadOnStart,
  lastSyncedAt,
  onClose,
  onChooseFolder,
  onSubfolderChange,
  onToggleAutoLoad,
  onPush,
  onPull,
}: Props) {
  const [busy, setBusy] = useState<"push" | "pull" | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function handleChooseFolder() {
    let defaultPath: string | undefined;
    try {
      defaultPath = (await invoke<string | null>("detect_onedrive_path")) ?? undefined;
    } catch {
      /* detection is best-effort only */
    }
    const selected = await open({ directory: true, defaultPath });
    if (typeof selected === "string") {
      onChooseFolder(selected);
      setMessage(null);
    }
  }

  async function handlePush() {
    setBusy("push");
    setMessage(null);
    try {
      await onPush();
      setMessage(`Saved to ${subfolder || DEFAULT_SYNC_SUBFOLDER}/${SYNC_FILE_NAME} in that folder.`);
    } catch (e) {
      setMessage(`Failed to save: ${String(e)}`);
    } finally {
      setBusy(null);
    }
  }

  async function handlePull() {
    if (!confirm("This replaces your current collections with what's in the synced file. Continue?")) {
      return;
    }
    setBusy("pull");
    setMessage(null);
    try {
      await onPull();
      setMessage("Loaded collections from the synced file.");
    } catch (e) {
      setMessage(`Failed to load: ${String(e)}`);
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card sync-modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-title">Sync collections (OneDrive or any folder)</div>

        <div className="sync-explainer">
          CheckMate creates its own <code>{subfolder || DEFAULT_SYNC_SUBFOLDER}</code> folder
          inside the location you choose below, and writes one file,{" "}
          <code>{SYNC_FILE_NAME}</code>, into it — so it's kept separate from anything else
          you're already syncing there. Point the folder picker at your OneDrive (or Dropbox,
          Google Drive, etc.) and that service's own background sync carries the CheckMate
          subfolder to your other machines — CheckMate itself doesn't talk to any cloud
          account.
        </div>

        <div className="sync-folder-row">
          <input className="advanced-input sync-folder-path" readOnly value={folder ?? "No folder chosen"} />
          <button className="modal-btn-secondary" onClick={handleChooseFolder}>
            Choose folder…
          </button>
        </div>

        {folder && (
          <>
            <label className="auth-label" htmlFor="sync-subfolder-name">
              Subfolder name (created inside the folder above)
            </label>
            <input
              id="sync-subfolder-name"
              className="advanced-input"
              value={subfolder}
              placeholder={DEFAULT_SYNC_SUBFOLDER}
              onChange={(e) => onSubfolderChange(e.target.value)}
            />
            <div className="sync-hint">
              Files land in <code>{folder}/{subfolder || DEFAULT_SYNC_SUBFOLDER}</code> — rename
              this any time to whatever's easiest to spot in OneDrive.
            </div>

            <div className="sync-actions">
              <button className="modal-btn-primary" onClick={handlePush} disabled={busy !== null}>
                {busy === "push" ? <ThinkingLoader state="composing" size={20} label="Saving…" /> : "Save to folder"}
              </button>
              <button className="modal-btn-secondary" onClick={handlePull} disabled={busy !== null}>
                {busy === "pull" ? <ThinkingLoader state="connecting" size={20} label="Loading…" /> : "Load from folder"}
              </button>
            </div>

            <label className="sync-autoload-row">
              <input
                type="checkbox"
                checked={autoLoadOnStart}
                onChange={(e) => onToggleAutoLoad(e.target.checked)}
              />
              Load automatically next time the app starts
            </label>

            {message && <div className="sync-message">{message}</div>}
            {lastSyncedAt && (
              <div className="sync-last-synced">Last synced: {new Date(lastSyncedAt).toLocaleString()}</div>
            )}

            <div className="sync-warning">
              "Save" overwrites the file with what's in CheckMate right now. "Load" overwrites
              what's in CheckMate with the file. There's no merge — if you and another machine
              both change things before syncing, whichever you do last wins.
            </div>
          </>
        )}

        <div className="modal-actions">
          <button className="modal-btn-primary" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
