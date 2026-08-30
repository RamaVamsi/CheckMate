import { HttpMethod, RequestConfig } from "../types";

const METHODS: HttpMethod[] = ["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"];

interface Props {
  request: RequestConfig;
  loading: boolean;
  onChange: (patch: Partial<RequestConfig>) => void;
  onSend: () => void;
}

export default function RequestBar({ request, loading, onChange, onSend }: Props) {
  return (
    <div className="request-bar">
      <select
        className="method-select"
        value={request.method}
        onChange={(e) => onChange({ method: e.target.value as HttpMethod })}
      >
        {METHODS.map((m) => (
          <option key={m} value={m}>
            {m}
          </option>
        ))}
      </select>
      <input
        className="url-input"
        placeholder="https://api.example.com/endpoint"
        value={request.url}
        onChange={(e) => onChange({ url: e.target.value })}
        onKeyDown={(e) => {
          if (e.key === "Enter") onSend();
        }}
      />
      <button className="send-btn" onClick={onSend} disabled={loading || !request.url}>
        {loading ? "Sending…" : "Send"}
      </button>
    </div>
  );
}
