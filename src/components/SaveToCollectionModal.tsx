import { useState } from "react";
import { Collection } from "../types";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";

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
          <label className="auth-label" htmlFor="save-target-collection">
            Collection
          </label>
          <Select value={selected} onValueChange={setSelected}>
            <SelectTrigger id="save-target-collection">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {collections.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.name} ({c.requests.length})
                </SelectItem>
              ))}
              <SelectItem value={NEW_COLLECTION_VALUE}>Create new collection</SelectItem>
            </SelectContent>
          </Select>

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
