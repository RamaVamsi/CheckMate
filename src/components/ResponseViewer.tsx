import { useState } from "react";
import { ResponseData } from "../types";

interface Props {
  response: ResponseData | null;
  error: string | null;
  onClear: () => void;
}

function statusColor(status: number): string {
  if (status >= 200 && status < 300) return "#4caf50";
  if (status >= 300 && status < 400) return "#ffa726";
  if (status >= 400) return "#ef5350";
  return "#999";
}

export default function ResponseViewer({ response, error, onClear }: Props) {
  const [tab, setTab] = useState<"body" | "headers">("body");

  if (error) {
    return (
      <div className="response-error-wrap">
        <button className="clear-response-btn" onClick={onClear} title="Clear">
          Clear
        </button>
        <div className="response-error">Request failed: {error}</div>
      </div>
    );
  }

  if (!response) {
    return <div className="response-empty">Send a request to see the response here.</div>;
  }

  return (
    <div className="response-viewer">
      <div className="response-meta">
        <span className="response-status" style={{ color: statusColor(response.status) }}>
          {response.status} {response.statusText}
        </span>
        <span className="response-time">{response.timeMs} ms</span>
        <span className="response-size">{formatBytes(response.sizeBytes)}</span>
        <button className="clear-response-btn" onClick={onClear} title="Clear response">
          Clear
        </button>
      </div>
      <div className="response-tabs">
        <button className={tab === "body" ? "active" : ""} onClick={() => setTab("body")}>
          Body
        </button>
        <button className={tab === "headers" ? "active" : ""} onClick={() => setTab("headers")}>
          Headers ({Object.keys(response.headers).length})
        </button>
      </div>
      {tab === "body" ? (
        <pre className="response-body">{formatBody(response)}</pre>
      ) : (
        <div className="response-headers">
          {Object.entries(response.headers).map(([k, v]) => (
            <div className="response-header-row" key={k}>
              <span className="response-header-key">{k}</span>
              <span className="response-header-value">{v}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function formatBody(response: ResponseData): string {
  const contentType = response.headers["content-type"] || response.headers["Content-Type"] || "";
  if (contentType.includes("json")) {
    try {
      return JSON.stringify(JSON.parse(response.body), null, 2);
    } catch {
      return response.body;
    }
  }
  return response.body;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
