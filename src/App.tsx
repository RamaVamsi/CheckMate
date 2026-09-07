import { useEffect, useMemo, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import Sidebar from "./components/Sidebar";
import SignInPage from "./components/SignInPage";
import RequestBar from "./components/RequestBar";
import PayloadTypeGrid from "./components/PayloadTypeGrid";
import PayloadEditor from "./components/PayloadEditor";
import HeadersEditor from "./components/HeadersEditor";
import AuthEditor from "./components/AuthEditor";
import ParamsEditor from "./components/ParamsEditor";
import AdvancedEditor from "./components/AdvancedEditor";
import SaveToCollectionModal from "./components/SaveToCollectionModal";
import EnvironmentModal from "./components/EnvironmentModal";
import SyncModal from "./components/SyncModal";
import ResponseViewer from "./components/ResponseViewer";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./components/ui/tabs";
import { resolveTemplate, findUnresolvedVariables } from "./utils/templating";
import {
  pushCollectionsToFolder,
  pullCollectionsFromFolder,
  DEFAULT_SYNC_SUBFOLDER,
} from "./utils/folderSync";
import {
  Collection,
  createEmptyCollection,
  createEmptyRequest,
  createEmptyEnvironment,
  Environment,
  PAYLOAD_TYPES,
  PayloadType,
  RequestConfig,
  ResponseData,
} from "./types";

// Shape sent to the Rust `execute_request` command — keep in sync with
// src-tauri/src/http_client.rs::RequestPayload
interface RustRequestPayload {
  method: string;
  url: string;
  headers: [string, string][];
  body: string;
  contentType: string;
  insecureSkipVerify: boolean;
  proxyUrl: string | null;
  caCertPath: string | null;
}

interface GithubUser {
  login: string;
  name: string | null;
  avatarUrl: string;
}

type Theme = "dark" | "light";
type BottomTab = "params" | "auth" | "headers" | "payload" | "advanced";

const THEME_STORAGE_KEY = "checkmate-theme";
const SYNC_FOLDER_KEY = "checkmate-sync-folder";
const SYNC_SUBFOLDER_KEY = "checkmate-sync-subfolder";
const SYNC_AUTOLOAD_KEY = "checkmate-sync-autoload";
const SYNC_LAST_SYNCED_KEY = "checkmate-sync-last-synced";

export default function App() {
  const [collections, setCollections] = useState<Collection[]>([createEmptyCollection("My Collection")]);
  const [activeCollectionId, setActiveCollectionId] = useState(collections[0].id);
  const [activeRequestId, setActiveRequestId] = useState(collections[0].requests[0].id);
  const [loading, setLoading] = useState(false);
  const [response, setResponse] = useState<ResponseData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [bottomTab, setBottomTab] = useState<BottomTab>("payload");
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [githubUser, setGithubUser] = useState<GithubUser | null>(null);
  const [githubToken, setGithubToken] = useState<string | null>(null);
  // Shown once on launch. Signing in or clicking "Skip this time" both
  // dismiss it for the rest of this session — it isn't persisted, so it's
  // shown again the next time the app is opened, same as the GitHub session
  // itself (which also isn't persisted).
  const [showSignIn, setShowSignIn] = useState(true);

  const [theme, setTheme] = useState<Theme>(() => {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    return saved === "light" || saved === "dark" ? saved : "dark";
  });

  const [environments, setEnvironments] = useState<Environment[]>([]);
  const [activeEnvironmentId, setActiveEnvironmentId] = useState<string | null>(null);
  const [showEnvironmentModal, setShowEnvironmentModal] = useState(false);

  const [showSyncModal, setShowSyncModal] = useState(false);
  const [syncFolder, setSyncFolder] = useState<string | null>(() =>
    localStorage.getItem(SYNC_FOLDER_KEY)
  );
  // The named subfolder CheckMate creates inside `syncFolder` — keeps its
  // sync file differentiated from anything else already living in that
  // OneDrive/Dropbox/etc. folder, and the user can rename it freely.
  const [syncSubfolder, setSyncSubfolder] = useState<string>(
    () => localStorage.getItem(SYNC_SUBFOLDER_KEY) || DEFAULT_SYNC_SUBFOLDER
  );
  const [syncAutoLoad, setSyncAutoLoad] = useState<boolean>(
    () => localStorage.getItem(SYNC_AUTOLOAD_KEY) === "true"
  );
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(() =>
    localStorage.getItem(SYNC_LAST_SYNCED_KEY)
  );

  // On first mount only: if a sync folder is configured and auto-load is on,
  // pull collections from it before the user does anything else.
  useEffect(() => {
    if (!syncFolder || !syncAutoLoad) return;
    pullCollectionsFromFolder(syncFolder, syncSubfolder)
      .then((loaded) => {
        if (loaded && loaded.length) {
          setCollections(loaded);
          setActiveCollectionId(loaded[0].id);
          setActiveRequestId(loaded[0].requests[0]?.id ?? "");
        }
      })
      .catch(() => {
        /* silent on startup — the Sync modal surfaces errors on manual use */
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  }, [theme]);

  const activeCollection = useMemo(
    () => collections.find((c) => c.id === activeCollectionId) ?? collections[0],
    [collections, activeCollectionId]
  );
  const active = useMemo(
    () =>
      activeCollection?.requests.find((r) => r.id === activeRequestId) ??
      activeCollection?.requests[0],
    [activeCollection, activeRequestId]
  );
  const activeEnvironment = useMemo(
    () => environments.find((e) => e.id === activeEnvironmentId) ?? null,
    [environments, activeEnvironmentId]
  );

  function patchActive(patch: Partial<RequestConfig>) {
    if (!active || !activeCollection) return;
    setCollections((prev) =>
      prev.map((c) =>
        c.id !== activeCollection.id
          ? c
          : {
              ...c,
              requests: c.requests.map((r) => (r.id === active.id ? { ...r, ...patch } : r)),
            }
      )
    );
  }

  function setPayloadType(type: PayloadType) {
    patchActive({ activePayloadType: type });
  }

  function setPayloadContent(content: string) {
    if (!active) return;
    patchActive({
      payloadByType: { ...active.payloadByType, [active.activePayloadType]: content },
    });
  }

  // --- Collection management ---

  function addCollection() {
    const c = createEmptyCollection();
    setCollections((prev) => [...prev, c]);
    setActiveCollectionId(c.id);
    setActiveRequestId(c.requests[0].id);
  }

  function renameCollection(collectionId: string, name: string) {
    setCollections((prev) => prev.map((c) => (c.id === collectionId ? { ...c, name } : c)));
  }

  function toggleCollection(collectionId: string) {
    setCollections((prev) =>
      prev.map((c) => (c.id === collectionId ? { ...c, expanded: !c.expanded } : c))
    );
  }

  function deleteCollection(collectionId: string) {
    setCollections((prev) => {
      const next = prev.filter((c) => c.id !== collectionId);
      return next.length ? next : [createEmptyCollection()];
    });
  }

  function importCollection(collection: Collection) {
    setCollections((prev) => [...prev, collection]);
    setActiveCollectionId(collection.id);
    if (collection.requests[0]) setActiveRequestId(collection.requests[0].id);
  }

  // --- Request management ---

  function addRequest(collectionId: string) {
    const r = createEmptyRequest();
    setCollections((prev) =>
      prev.map((c) =>
        c.id === collectionId
          ? { ...c, expanded: true, requests: [...c.requests, r] }
          : c
      )
    );
    setActiveCollectionId(collectionId);
    setActiveRequestId(r.id);
  }

  function deleteRequest(collectionId: string, requestId: string) {
    setCollections((prev) =>
      prev.map((c) =>
        c.id === collectionId
          ? { ...c, requests: c.requests.filter((r) => r.id !== requestId) }
          : c
      )
    );
  }

  function selectRequest(collectionId: string, requestId: string) {
    setActiveCollectionId(collectionId);
    setActiveRequestId(requestId);
  }

  // --- Environments ---

  function addEnvironment() {
    const e = createEmptyEnvironment();
    setEnvironments((prev) => [...prev, e]);
    setActiveEnvironmentId(e.id);
  }

  function deleteEnvironment(id: string) {
    setEnvironments((prev) => prev.filter((e) => e.id !== id));
    if (activeEnvironmentId === id) setActiveEnvironmentId(null);
  }

  // --- Sending ---
  // Auth tab settings and {{variables}} are resolved here, right before the
  // request goes out — the UI keeps showing the raw {{var}} / auth fields
  // so it's always clear what's templated vs literal.

  async function sendRequest() {
    if (!active) return;
    setLoading(true);
    setError(null);
    setResponse(null);

    const def = PAYLOAD_TYPES.find((p) => p.id === active.activePayloadType)!;
    const rawBody = active.payloadByType[active.activePayloadType] ?? "";
    const body = active.activePayloadType === "none" ? "" : resolveTemplate(rawBody, activeEnvironment);

    let resolvedUrl = resolveTemplate(active.url, activeEnvironment);

    const auth = active.auth;
    const headers: [string, string][] = active.headers
      .filter((h) => h.enabled && h.key.trim())
      .filter((h) => auth.type === "none" || h.key.trim().toLowerCase() !== "authorization")
      .map((h) => [resolveTemplate(h.key.trim(), activeEnvironment), resolveTemplate(h.value, activeEnvironment)]);

    // Auth tab takes priority over any manually-typed Authorization header
    // (only when a type other than "None" is selected there).
    if (auth.type === "bearer" && auth.bearerToken.trim()) {
      headers.push(["Authorization", `Bearer ${resolveTemplate(auth.bearerToken.trim(), activeEnvironment)}`]);
    } else if (auth.type === "basic" && (auth.basicUsername || auth.basicPassword)) {
      const user = resolveTemplate(auth.basicUsername, activeEnvironment);
      const pass = resolveTemplate(auth.basicPassword, activeEnvironment);
      headers.push(["Authorization", `Basic ${btoa(`${user}:${pass}`)}`]);
    } else if (auth.type === "apiKey" && auth.apiKeyName.trim()) {
      const key = resolveTemplate(auth.apiKeyName.trim(), activeEnvironment);
      const value = resolveTemplate(auth.apiKeyValue, activeEnvironment);
      if (auth.apiKeyLocation === "header") {
        headers.push([key, value]);
      } else {
        resolvedUrl += (resolvedUrl.includes("?") ? "&" : "?") + `${encodeURIComponent(key)}=${encodeURIComponent(value)}`;
      }
    }

    // If the user hasn't explicitly set a Content-Type header, use the one
    // implied by the selected payload type in the grid.
    if (def.contentType && !headers.some(([k]) => k.toLowerCase() === "content-type")) {
      headers.push(["Content-Type", def.contentType]);
    }

    const payload: RustRequestPayload = {
      method: active.method,
      url: resolvedUrl,
      headers,
      body,
      contentType: def.contentType,
      insecureSkipVerify: active.insecureSkipVerify,
      proxyUrl: resolveTemplate(active.proxyUrl, activeEnvironment).trim() || null,
      caCertPath: active.caCertPath.trim() || null,
    };

    try {
      const result = await invoke<ResponseData>("execute_request", { payload });
      setResponse(result);
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  }

  function clearResponse() {
    setResponse(null);
    setError(null);
  }

  function saveActiveRequestToCollection(targetCollectionId: string, newCollectionName?: string) {
    if (!active) return;
    const copy: RequestConfig = {
      ...active,
      id: crypto.randomUUID(),
      headers: active.headers.map((h) => ({ ...h, id: crypto.randomUUID() })),
      payloadByType: { ...active.payloadByType },
      auth: { ...active.auth },
    };

    if (targetCollectionId === "__new__" && newCollectionName) {
      const newCollection: Collection = {
        id: crypto.randomUUID(),
        name: newCollectionName,
        expanded: true,
        requests: [copy],
      };
      setCollections((prev) => [...prev, newCollection]);
    } else {
      setCollections((prev) =>
        prev.map((c) =>
          c.id === targetCollectionId
            ? { ...c, expanded: true, requests: [...c.requests, copy] }
            : c
        )
      );
    }
    setShowSaveModal(false);
  }

  function handleGithubLogin(user: GithubUser, token: string) {
    setGithubUser(user);
    setGithubToken(token);
    setShowSignIn(false);
  }

  function handleGithubLogout() {
    setGithubUser(null);
    setGithubToken(null);
  }

  function handleSkipSignIn() {
    setShowSignIn(false);
  }

  function chooseSyncFolder(folder: string) {
    setSyncFolder(folder);
    localStorage.setItem(SYNC_FOLDER_KEY, folder);
  }

  function changeSyncSubfolder(subfolder: string) {
    setSyncSubfolder(subfolder);
    localStorage.setItem(SYNC_SUBFOLDER_KEY, subfolder);
  }

  function toggleSyncAutoLoad(enabled: boolean) {
    setSyncAutoLoad(enabled);
    localStorage.setItem(SYNC_AUTOLOAD_KEY, String(enabled));
  }

  function markSynced() {
    const now = new Date().toISOString();
    setLastSyncedAt(now);
    localStorage.setItem(SYNC_LAST_SYNCED_KEY, now);
  }

  async function pushToSyncFolder() {
    if (!syncFolder) return;
    await pushCollectionsToFolder(syncFolder, collections, syncSubfolder);
    markSynced();
  }

  async function pullFromSyncFolder() {
    if (!syncFolder) return;
    const loaded = await pullCollectionsFromFolder(syncFolder, syncSubfolder);
    if (!loaded || loaded.length === 0) {
      throw new Error("No synced collections found in that folder yet — try 'Save to folder' first.");
    }
    setCollections(loaded);
    setActiveCollectionId(loaded[0].id);
    setActiveRequestId(loaded[0].requests[0]?.id ?? "");
    markSynced();
  }

  if (showSignIn) {
    return <SignInPage onLogin={handleGithubLogin} onSkip={handleSkipSignIn} />;
  }

  if (!active || !activeCollection) {
    return null;
  }

  const filledTypes = new Set(
    (Object.keys(active.payloadByType) as PayloadType[]).filter(
      (k) => (active.payloadByType[k] ?? "").trim().length > 0
    )
  );

  const showUrlPreview = active.url.includes("{{");
  const unresolvedVars = showUrlPreview ? findUnresolvedVariables(active.url, activeEnvironment) : [];
  const resolvedPreviewUrl = showUrlPreview ? resolveTemplate(active.url, activeEnvironment) : "";

  return (
    <div className="app">
      <Sidebar
        collections={collections}
        activeRequestId={activeRequestId}
        onSelectRequest={selectRequest}
        onToggleCollection={toggleCollection}
        onAddCollection={addCollection}
        onRenameCollection={renameCollection}
        onDeleteCollection={deleteCollection}
        onAddRequest={addRequest}
        onDeleteRequest={deleteRequest}
        onImportCollection={importCollection}
        githubUser={githubUser}
        onGithubLogin={handleGithubLogin}
        onGithubLogout={handleGithubLogout}
      />
      <div className="main-panel">
        <div className="top-bar">
          <div className="env-selector-row">
            <Select
              value={activeEnvironmentId ?? "__none__"}
              onValueChange={(v) => setActiveEnvironmentId(v === "__none__" ? null : v)}
            >
              <SelectTrigger className="env-select !w-[200px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__none__">No environment</SelectItem>
                {environments.map((e) => (
                  <SelectItem key={e.id} value={e.id}>
                    {e.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <button className="env-manage-btn" onClick={() => setShowEnvironmentModal(true)}>
              Manage environments
            </button>
          </div>
          <div className="top-bar-right">
            <button className="env-manage-btn" onClick={() => setShowSyncModal(true)}>
              {syncFolder ? "Sync" : "Set up sync"}
            </button>
            <button
              className="theme-toggle-btn"
              onClick={() => setTheme((t) => (t === "dark" ? "light" : "dark"))}
              title="Toggle light/dark theme"
            >
              {theme === "dark" ? "🌙 Dark" : "☀️ Light"}
            </button>
          </div>
        </div>

        <input
          className="request-name-input"
          value={active.name}
          onChange={(e) => patchActive({ name: e.target.value })}
        />
        <div className="request-bar-row">
          <RequestBar
            request={active}
            loading={loading}
            onChange={patchActive}
            onSend={sendRequest}
          />
          <button className="save-to-collection-btn" onClick={() => setShowSaveModal(true)}>
            Save in Collection
          </button>
        </div>

        {showUrlPreview && (
          <div className="url-preview">
            Will send: <span className={unresolvedVars.length ? "unresolved" : "resolved"}>{resolvedPreviewUrl}</span>
            {unresolvedVars.length > 0 && (
              <> — no value set for: {unresolvedVars.map((v) => `{{${v}}}`).join(", ")}</>
            )}
          </div>
        )}

        <Tabs value={bottomTab} onValueChange={(v) => setBottomTab(v as BottomTab)} className="bottom-tabs-wrap">
          <TabsList className="bottom-tabs">
            <TabsTrigger value="params">Params</TabsTrigger>
            <TabsTrigger value="auth">Auth{active.auth.type !== "none" ? " •" : ""}</TabsTrigger>
            <TabsTrigger value="headers">
              Headers ({active.headers.filter((h) => h.enabled && h.key).length})
            </TabsTrigger>
            <TabsTrigger value="payload">Body</TabsTrigger>
            <TabsTrigger value="advanced">Advanced</TabsTrigger>
          </TabsList>
        </Tabs>

        <div className="editor-response-split">
          <div className="editor-pane">
            {bottomTab === "params" && (
              <ParamsEditor url={active.url} onUrlChange={(url) => patchActive({ url })} />
            )}
            {bottomTab === "auth" && <AuthEditor request={active} onChange={patchActive} />}
            {bottomTab === "headers" && (
              <HeadersEditor
                headers={active.headers}
                onChange={(headers) => patchActive({ headers })}
              />
            )}
            {bottomTab === "payload" && (
              <>
                <div className="payload-tab-hint">
                  This is the request <strong>body</strong> — data sent inside the request.
                  Sending a token? Use the <strong>Auth</strong> tab. Sending data in the URL?
                  Use the <strong>Params</strong> tab.
                </div>
                <PayloadTypeGrid
                  active={active.activePayloadType}
                  filled={filledTypes}
                  onSelect={setPayloadType}
                />
                <PayloadEditor
                  activeType={active.activePayloadType}
                  value={active.payloadByType[active.activePayloadType] ?? ""}
                  onChange={setPayloadContent}
                />
              </>
            )}
            {bottomTab === "advanced" && (
              <AdvancedEditor request={active} onChange={patchActive} />
            )}
          </div>
          <div className="response-pane">
            <ResponseViewer response={response} error={error} onClear={clearResponse} />
          </div>
        </div>
      </div>

      {showSaveModal && (
        <SaveToCollectionModal
          collections={collections}
          requestName={active.name}
          onCancel={() => setShowSaveModal(false)}
          onConfirm={saveActiveRequestToCollection}
        />
      )}

      {showEnvironmentModal && (
        <EnvironmentModal
          environments={environments}
          activeId={activeEnvironmentId}
          onClose={() => setShowEnvironmentModal(false)}
          onChange={setEnvironments}
          onAddEnvironment={addEnvironment}
          onDeleteEnvironment={deleteEnvironment}
          onSelectActive={setActiveEnvironmentId}
        />
      )}

      {showSyncModal && (
        <SyncModal
          folder={syncFolder}
          subfolder={syncSubfolder}
          autoLoadOnStart={syncAutoLoad}
          lastSyncedAt={lastSyncedAt}
          onClose={() => setShowSyncModal(false)}
          onChooseFolder={chooseSyncFolder}
          onSubfolderChange={changeSyncSubfolder}
          onToggleAutoLoad={toggleSyncAutoLoad}
          onPush={pushToSyncFolder}
          onPull={pullFromSyncFolder}
        />
      )}
    </div>
  );
}
