import { useState } from "react";
import { Collection } from "../types";

interface Props {
  collections: Collection[];
  activeRequestId: string;
  onSelectRequest: (collectionId: string, requestId: string) => void;
  onToggleCollection: (collectionId: string) => void;
  onAddCollection: () => void;
  onRenameCollection: (collectionId: string, name: string) => void;
  onDeleteCollection: (collectionId: string) => void;
  onAddRequest: (collectionId: string) => void;
  onDeleteRequest: (collectionId: string, requestId: string) => void;
}

const methodColor: Record<string, string> = {
  GET: "#4caf50",
  POST: "#ffa726",
  PUT: "#42a5f5",
  PATCH: "#ab47bc",
  DELETE: "#ef5350",
  HEAD: "#8d6e63",
  OPTIONS: "#78909c",
};

export default function Sidebar({
  collections,
  activeRequestId,
  onSelectRequest,
  onToggleCollection,
  onAddCollection,
  onRenameCollection,
  onDeleteCollection,
  onAddRequest,
  onDeleteRequest,
}: Props) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState("");

  function startRename(c: Collection) {
    setEditingId(c.id);
    setDraftName(c.name);
  }

  function commitRename(collectionId: string) {
    const name = draftName.trim();
    if (name) onRenameCollection(collectionId, name);
    setEditingId(null);
  }

  return (
    <div className="sidebar">
      <div className="sidebar-header">
        <span>Collections</span>
        <button className="icon-btn" onClick={onAddCollection} title="New collection">
          +
        </button>
      </div>
      <div className="sidebar-list">
        {collections.map((c) => (
          <div key={c.id} className="collection-block">
            <div className="collection-header" onClick={() => onToggleCollection(c.id)}>
              <span className={`chevron ${c.expanded ? "expanded" : ""}`}>›</span>
              {editingId === c.id ? (
                <input
                  className="collection-name-input"
                  autoFocus
                  value={draftName}
                  onClick={(e) => e.stopPropagation()}
                  onChange={(e) => setDraftName(e.target.value)}
                  onBlur={() => commitRename(c.id)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") commitRename(c.id);
                    if (e.key === "Escape") setEditingId(null);
                  }}
                />
              ) : (
                <span
                  className="collection-name"
                  onDoubleClick={(e) => {
                    e.stopPropagation();
                    startRename(c);
                  }}
                  title="Double-click to rename"
                >
                  {c.name}
                </span>
              )}
              <span className="collection-count">{c.requests.length}</span>
              <button
                className="icon-btn"
                title="Add request to this collection"
                onClick={(e) => {
                  e.stopPropagation();
                  onAddRequest(c.id);
                }}
              >
                +
              </button>
              <button
                className="icon-btn delete"
                title="Delete collection"
                onClick={(e) => {
                  e.stopPropagation();
                  onDeleteCollection(c.id);
                }}
              >
                ×
              </button>
            </div>

            {c.expanded && (
              <div className="collection-body">
                {c.requests.length === 0 && (
                  <div className="collection-empty">No requests yet</div>
                )}
                {c.requests.map((r) => (
                  <div
                    key={r.id}
                    className={`sidebar-item ${r.id === activeRequestId ? "active" : ""}`}
                    onClick={() => onSelectRequest(c.id, r.id)}
                  >
                    <span
                      className="method-badge"
                      style={{ color: methodColor[r.method] ?? "#999" }}
                    >
                      {r.method}
                    </span>
                    <span className="request-name">{r.name}</span>
                    <button
                      className="icon-btn delete"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteRequest(c.id, r.id);
                      }}
                      title="Delete"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
