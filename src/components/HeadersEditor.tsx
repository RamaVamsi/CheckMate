import { HeaderRow } from "../types";

interface Props {
  headers: HeaderRow[];
  onChange: (headers: HeaderRow[]) => void;
}

export default function HeadersEditor({ headers, onChange }: Props) {
  function update(id: string, patch: Partial<HeaderRow>) {
    onChange(headers.map((h) => (h.id === id ? { ...h, ...patch } : h)));
  }

  function addRow() {
    onChange([...headers, { id: crypto.randomUUID(), key: "", value: "", enabled: true }]);
  }

  function removeRow(id: string) {
    onChange(headers.filter((h) => h.id !== id));
  }

  return (
    <div className="headers-editor">
      {headers.map((h) => (
        <div className="header-row" key={h.id}>
          <input
            type="checkbox"
            checked={h.enabled}
            onChange={(e) => update(h.id, { enabled: e.target.checked })}
          />
          <input
            className="header-key"
            placeholder="Header name"
            value={h.key}
            onChange={(e) => update(h.id, { key: e.target.value })}
          />
          <input
            className="header-value"
            placeholder="Header value"
            value={h.value}
            onChange={(e) => update(h.id, { value: e.target.value })}
          />
          <button className="icon-btn delete" onClick={() => removeRow(h.id)}>
            ×
          </button>
        </div>
      ))}
      <button className="add-header-btn" onClick={addRow}>
        + Add header
      </button>
    </div>
  );
}
