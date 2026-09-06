import { AuthType, RequestConfig } from "../types";

interface Props {
  request: RequestConfig;
  onChange: (patch: Partial<RequestConfig>) => void;
}

const AUTH_TYPES: { id: AuthType; label: string }[] = [
  { id: "none", label: "No Auth" },
  { id: "bearer", label: "Bearer Token" },
  { id: "basic", label: "Basic Auth" },
  { id: "apiKey", label: "API Key" },
];

export default function AuthEditor({ request, onChange }: Props) {
  const auth = request.auth;

  function patchAuth(patch: Partial<RequestConfig["auth"]>) {
    onChange({ auth: { ...auth, ...patch } });
  }

  return (
    <div className="auth-editor">
      <div className="auth-type-row">
        {AUTH_TYPES.map((t) => (
          <button
            key={t.id}
            className={`auth-type-btn ${auth.type === t.id ? "active" : ""}`}
            onClick={() => patchAuth({ type: t.id })}
          >
            {t.label}
          </button>
        ))}
      </div>

      {auth.type === "none" && (
        <div className="auth-empty">
          This request sends no authorization. Pick a type above if the endpoint needs one.
        </div>
      )}

      {auth.type === "bearer" && (
        <div className="auth-fields">
          <label className="auth-label" htmlFor="bearer-token">
            Token
          </label>
          <input
            id="bearer-token"
            className="auth-input"
            placeholder="Paste just the token — no need to type Bearer yourself"
            value={auth.bearerToken}
            onChange={(e) => patchAuth({ bearerToken: e.target.value })}
          />
          <div className="auth-hint">
            Sent as a header automatically:{" "}
            <code>Authorization: Bearer {auth.bearerToken || "<token>"}</code>
          </div>
        </div>
      )}

      {auth.type === "basic" && (
        <div className="auth-fields">
          <label className="auth-label" htmlFor="basic-user">
            Username
          </label>
          <input
            id="basic-user"
            className="auth-input"
            value={auth.basicUsername}
            onChange={(e) => patchAuth({ basicUsername: e.target.value })}
          />
          <label className="auth-label" htmlFor="basic-pass">
            Password
          </label>
          <input
            id="basic-pass"
            type="password"
            className="auth-input"
            value={auth.basicPassword}
            onChange={(e) => patchAuth({ basicPassword: e.target.value })}
          />
          <div className="auth-hint">
            Sent as <code>Authorization: Basic &lt;base64(username:password)&gt;</code> —
            encoding is handled for you.
          </div>
        </div>
      )}

      {auth.type === "apiKey" && (
        <div className="auth-fields">
          <label className="auth-label" htmlFor="apikey-name">
            Key name
          </label>
          <input
            id="apikey-name"
            className="auth-input"
            placeholder="e.g. x-api-key or api_key"
            value={auth.apiKeyName}
            onChange={(e) => patchAuth({ apiKeyName: e.target.value })}
          />
          <label className="auth-label" htmlFor="apikey-value">
            Value
          </label>
          <input
            id="apikey-value"
            className="auth-input"
            value={auth.apiKeyValue}
            onChange={(e) => patchAuth({ apiKeyValue: e.target.value })}
          />
          <label className="auth-label">Add to</label>
          <div className="auth-radio-row">
            <label>
              <input
                type="radio"
                checked={auth.apiKeyLocation === "header"}
                onChange={() => patchAuth({ apiKeyLocation: "header" })}
              />
              Header
            </label>
            <label>
              <input
                type="radio"
                checked={auth.apiKeyLocation === "query"}
                onChange={() => patchAuth({ apiKeyLocation: "query" })}
              />
              Query parameter
            </label>
          </div>
          <div className="auth-hint">
            {auth.apiKeyLocation === "header"
              ? "Sent as a request header with the name and value above."
              : "Appended to the request URL as a query parameter — you'll see it reflected in the Params tab."}
          </div>
        </div>
      )}
    </div>
  );
}
