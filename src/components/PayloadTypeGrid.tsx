import { PAYLOAD_TYPES, PayloadType } from "../types";

interface Props {
  active: PayloadType;
  // which types currently have unsaved/non-empty content, shown as a dot
  filled: Set<PayloadType>;
  onSelect: (type: PayloadType) => void;
}

/**
 * Renders every available payload type as a tile in a grid.
 * The user picks one type at a time to edit/send, but content for every
 * type they've touched is preserved (see payloadByType in types.ts) so they
 * can flip between JSON / XML / form-data / etc. without losing work.
 */
export default function PayloadTypeGrid({ active, filled, onSelect }: Props) {
  return (
    <div className="payload-grid">
      {PAYLOAD_TYPES.map((pt) => (
        <button
          key={pt.id}
          className={`payload-tile ${active === pt.id ? "active" : ""}`}
          onClick={() => onSelect(pt.id)}
          title={pt.contentType || "No body"}
        >
          <span className="payload-tile-label">{pt.label}</span>
          {filled.has(pt.id) && pt.id !== "none" && <span className="payload-tile-dot" />}
        </button>
      ))}
    </div>
  );
}
