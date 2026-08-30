import { RequestConfig } from "../types";

interface Props {
  request: RequestConfig;
  onChange: (patch: Partial<RequestConfig>) => void;
}

export default function AdvancedEditor({ request, onChange }: Props) {
  return (
    <div className="advanced-editor">
      <label className="advanced-toggle-row">
        <input
          type="checkbox"
          checked={request.insecureSkipVerify}
          onChange={(e) => onChange({ insecureSkipVerify: e.target.checked })}
        />
        <div>
          <div className="advanced-label">Allow invalid / self-signed certificates</div>
          <div className="advanced-hint">
            Skips TLS certificate validation for this request only. Use this for local dev
            servers (e.g. <code>https://localhost</code>) with self-signed certs. Leave this
            off for anything else — it removes protection against man-in-the-middle attacks.
          </div>
        </div>
      </label>

      <div className="advanced-field">
        <label className="advanced-label" htmlFor="proxy-url">
          Proxy URL
        </label>
        <input
          id="proxy-url"
          className="advanced-input"
          placeholder="http://proxy.company.com:8080 (leave blank to use system/env proxy settings)"
          value={request.proxyUrl}
          onChange={(e) => onChange({ proxyUrl: e.target.value })}
        />
        <div className="advanced-hint">
          If your network sits behind a corporate proxy, set it here. When blank, the app
          falls back to the standard <code>HTTP_PROXY</code>/<code>HTTPS_PROXY</code>{" "}
          environment variables if present.
        </div>
      </div>

      <div className="advanced-field">
        <label className="advanced-label" htmlFor="ca-cert-path">
          Custom CA certificate path
        </label>
        <input
          id="ca-cert-path"
          className="advanced-input"
          placeholder="C:\path\to\corporate-root-ca.pem"
          value={request.caCertPath}
          onChange={(e) => onChange({ caCertPath: e.target.value })}
        />
        <div className="advanced-hint">
          For corporate networks doing TLS inspection with a custom root CA, point this at
          the CA's <code>.pem</code> file so requests are trusted instead of failing
          validation. Ask your IT/security team for this file if you don't have it.
        </div>
      </div>
    </div>
  );
}
