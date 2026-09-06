import { useState } from "react";
import { Collection } from "../types";

interface Props {
  collections: Collection[];
  requestName: string;
  onCancel: () => void;
  onConfirm: (targetCollectionId: string, newCollectionName?: string) => void;
}

const NEW_COLLECTION_VALUE = "__new__";

export default function SaveToCollectionModal({
  collections,
  requestName,
  onCancel,
  onConfirm,
}: Props) {
  const [selected, setSelected] = useState(collections[0]?.id ?? NEW_COLLECTION_VALUE);
  const [newName, setNewName] = useState("New Collection");

  function handleSave() {
    if (selected === NEW_COLLECTION_VALUE) {
      const name = newName.trim();
      if (!name) return;
      onConfirm(NEW_COLLECTION_VALUE, name);
    } else {
      onConfirm(selected);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onCancel}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-title">Save "{requestName}" to a collection</div>

        <div className="modal-collection-list">
          {collections.map((c) => (
            <label key={c.id} className="modal-radio-row">
              <input
                type="radio"
                name="target-collection"
                checked={selected === c.id}
                onChange={() => setSelected(c.id)}
              />
              <span>{c.name}</span>
              <span className="modal-request-count">{c.requests.length}</span>
            </label>
          ))}

          <label className="modal-radio-row">
            <input
              type="radio"
              name="target-collection"
              checked={selected === NEW_COLLECTION_VALUE}
              onChange={() => setSelected(NEW_COLLECTION_VALUE)}
            />
            <span>Create new collection</span>
          </label>

          {selected === NEW_COLLECTION_VALUE && (
            <input
              className="modal-new-collection-input"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Collection name"
              autoFocus
            />
          )}
        </div>

        <div className="modal-actions">
          <button className="modal-btn-secondary" onClick={onCancel}>
            Cancel
          </button>
          <button className="modal-btn-primary" onClick={handleSave}>
            Save
          </button>
        </div>
      </div>
    </div>
  );
}
