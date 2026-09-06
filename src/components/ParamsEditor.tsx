interface Props {
  url: string;
  onUrlChange: (url: string) => void;
}

interface ParsedParam {
  key: string;
  value: string;
}

/** Splits a URL into its base (no query string) and an ordered list of query params. */
function parseUrl(url: string): { base: string; params: ParsedParam[] } {
  const qIndex = url.indexOf("?");
  if (qIndex === -1) return { base: url, params: [] };

  const base = url.slice(0, qIndex);
  const query = url.slice(qIndex + 1);
  if (!query) return { base, params: [] };

  const params = query.split("&").map((pair) => {
    const eqIndex = pair.indexOf("=");
    if (eqIndex === -1) return { key: decodeURIComponent(pair), value: "" };
    return {
      key: decodeURIComponent(pair.slice(0, eqIndex)),
      value: decodeURIComponent(pair.slice(eqIndex + 1)),
    };
  });
  return { base, params };
}

function buildUrl(base: string, params: ParsedParam[]): string {
  const nonEmpty = params.filter((p) => p.key.trim());
  if (nonEmpty.length === 0) return base;
  const query = nonEmpty
    .map((p) => `${encodeURIComponent(p.key)}=${encodeURIComponent(p.value)}`)
    .join("&");
  return `${base}?${query}`;
}

export default function ParamsEditor({ url, onUrlChange }: Props) {
  const { base, params } = parseUrl(url);

  function updateParam(index: number, patch: Partial<ParsedParam>) {
    const next = params.map((p, i) => (i === index ? { ...p, ...patch } : p));
    onUrlChange(buildUrl(base, next));
  }

  function addParam() {
    onUrlChange(buildUrl(base, [...params, { key: "", value: "" }]));
  }

  function removeParam(index: number) {
    onUrlChange(buildUrl(base, params.filter((_, i) => i !== index)));
  }

  return (
    <div className="params-editor">
      <div className="params-hint">
        Query parameters — the part of the URL after <code>?</code>, e.g.{" "}
        <code>?page=2&amp;limit=10</code>. Editing here updates the URL bar, and vice versa —
        both stay in sync automatically.
      </div>
      {params.length === 0 && (
        <div className="params-empty">No query parameters yet.</div>
      )}
      {params.map((p, i) => (
        <div className="header-row" key={i}>
          <input
            className="header-key"
            placeholder="key"
            value={p.key}
            onChange={(e) => updateParam(i, { key: e.target.value })}
          />
          <input
            className="header-value"
            placeholder="value"
            value={p.value}
            onChange={(e) => updateParam(i, { value: e.target.value })}
          />
          <button className="icon-btn delete" onClick={() => removeParam(i)}>
            ×
          </button>
        </div>
      ))}
      <button className="add-header-btn" onClick={addParam}>
        + Add param
      </button>
    </div>
  );
}
