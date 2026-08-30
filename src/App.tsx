import { useMemo, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import Sidebar from "./components/Sidebar";
import RequestBar from "./components/RequestBar";
import PayloadTypeGrid from "./components/PayloadTypeGrid";
import PayloadEditor from "./components/PayloadEditor";
import HeadersEditor from "./components/HeadersEditor";
import AdvancedEditor from "./components/AdvancedEditor";
import ResponseViewer from "./components/ResponseViewer";
import {
  Collection,
  createEmptyCollection,
  createEmptyRequest,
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

export default function App() {
  const [collections, setCollections] = useState<Collection[]>([createEmptyCollection("My Collection")]);
  const [activeCollectionId, setActiveCollectionId] = useState(collections[0].id);
  const [activeRequestId, setActiveRequestId] = useState(collections[0].requests[0].id);
  const [loading, setLoading] = useState(false);
  const [response, setResponse] = useState<ResponseData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [bottomTab, setBottomTab] = useState<"payload" | "headers" | "advanced">("payload");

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

  // --- Sending ---

  async function sendRequest() {
    if (!active) return;
    setLoading(true);
    setError(null);
    setResponse(null);

    const def = PAYLOAD_TYPES.find((p) => p.id === active.activePayloadType)!;
    const body = active.payloadByType[active.activePayloadType] ?? "";

    const headers: [string, string][] = active.headers
      .filter((h) => h.enabled && h.key.trim())
      .map((h) => [h.key.trim(), h.value]);

    // If the user hasn't explicitly set a Content-Type header, use the one
    // implied by the selected payload type in the grid.
    if (def.contentType && !headers.some(([k]) => k.toLowerCase() === "content-type")) {
      headers.push(["Content-Type", def.contentType]);
    }

    const payload: RustRequestPayload = {
      method: active.method,
      url: active.url,
      headers,
      body: active.activePayloadType === "none" ? "" : body,
      contentType: def.contentType,
      insecureSkipVerify: active.insecureSkipVerify,
      proxyUrl: active.proxyUrl.trim() || null,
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

  if (!active || !activeCollection) {
    return null;
  }

  const filledTypes = new Set(
    (Object.keys(active.payloadByType) as PayloadType[]).filter(
      (k) => (active.payloadByType[k] ?? "").trim().length > 0
    )
  );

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
      />
      <div className="main-panel">
        <input
          className="request-name-input"
          value={active.name}
          onChange={(e) => patchActive({ name: e.target.value })}
        />
        <RequestBar
          request={active}
          loading={loading}
          onChange={patchActive}
          onSend={sendRequest}
        />

        <div className="bottom-tabs">
          <button
            className={bottomTab === "payload" ? "active" : ""}
            onClick={() => setBottomTab("payload")}
          >
            Payload
          </button>
          <button
            className={bottomTab === "headers" ? "active" : ""}
            onClick={() => setBottomTab("headers")}
          >
            Headers ({active.headers.filter((h) => h.enabled && h.key).length})
          </button>
          <button
            className={bottomTab === "advanced" ? "active" : ""}
            onClick={() => setBottomTab("advanced")}
          >
            Advanced
          </button>
        </div>

        <div className="editor-response-split">
          <div className="editor-pane">
            {bottomTab === "payload" && (
              <>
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
            {bottomTab === "headers" && (
              <HeadersEditor
                headers={active.headers}
                onChange={(headers) => patchActive({ headers })}
              />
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
    </div>
  );
}
