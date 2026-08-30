use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::fs;
use std::time::Instant;

/// Mirrors the `RustRequestPayload` shape sent from src/App.tsx.
#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RequestPayload {
    pub method: String,
    pub url: String,
    pub headers: Vec<(String, String)>,
    pub body: String,
    pub content_type: String,
    /// Skip TLS certificate validation — for self-signed local dev certs.
    #[serde(default)]
    pub insecure_skip_verify: bool,
    /// Explicit proxy URL, e.g. "http://proxy.company.com:8080".
    /// When None, falls back to HTTP_PROXY/HTTPS_PROXY env vars (reqwest's default).
    #[serde(default)]
    pub proxy_url: Option<String>,
    /// Path to a PEM-encoded custom root CA certificate to trust
    /// (for corporate networks doing TLS inspection).
    #[serde(default)]
    pub ca_cert_path: Option<String>,
}

/// Mirrors the `ResponseData` interface in src/types.ts.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ResponseData {
    pub status: u16,
    pub status_text: String,
    pub headers: HashMap<String, String>,
    pub body: String,
    pub time_ms: u128,
    pub size_bytes: usize,
}

#[tauri::command]
pub async fn execute_request(payload: RequestPayload) -> Result<ResponseData, String> {
    let mut client_builder = reqwest::Client::builder()
        .danger_accept_invalid_certs(payload.insecure_skip_verify);

    // Custom root CA (e.g. a corporate TLS-inspection proxy's CA).
    if let Some(ca_path) = &payload.ca_cert_path {
        if !ca_path.trim().is_empty() {
            let pem_bytes = fs::read(ca_path)
                .map_err(|e| format!("Failed to read CA cert at '{}': {}", ca_path, e))?;
            let cert = reqwest::Certificate::from_pem(&pem_bytes)
                .map_err(|e| format!("Invalid PEM CA certificate: {}", e))?;
            client_builder = client_builder.add_root_certificate(cert);
        }
    }

    // Explicit proxy. If not set, reqwest already respects HTTP_PROXY /
    // HTTPS_PROXY / NO_PROXY environment variables by default.
    if let Some(proxy_url) = &payload.proxy_url {
        if !proxy_url.trim().is_empty() {
            let proxy = reqwest::Proxy::all(proxy_url)
                .map_err(|e| format!("Invalid proxy URL '{}': {}", proxy_url, e))?;
            client_builder = client_builder.proxy(proxy);
        }
    }

    let client = client_builder.build().map_err(|e| e.to_string())?;

    let method = payload
        .method
        .parse::<reqwest::Method>()
        .map_err(|e| format!("Invalid HTTP method '{}': {}", payload.method, e))?;

    let mut builder = client.request(method, &payload.url);

    for (key, value) in &payload.headers {
        if !key.trim().is_empty() {
            builder = builder.header(key.trim(), value);
        }
    }

    // Body handling per payload type. JSON/XML/text/html/js/graphql/binary
    // are all sent as a raw string body — the Content-Type header (set on
    // the frontend from the selected grid tile) tells the server how to
    // interpret it. `form-urlencoded` and `multipart` get special framing.
    if !payload.body.is_empty() {
        builder = match payload.content_type.as_str() {
            "application/x-www-form-urlencoded" => {
                let pairs = parse_key_value_lines(&payload.body, '&', '=');
                builder.form(&pairs)
            }
            "multipart/form-data" => {
                let mut form = reqwest::multipart::Form::new();
                for (k, v) in parse_key_value_lines(&payload.body, '\n', '=') {
                    form = form.text(k, v);
                }
                builder.multipart(form)
            }
            _ => builder.body(payload.body.clone()),
        };
    }

    let started = Instant::now();
    let response = builder.send().await.map_err(|e| e.to_string())?;
    let elapsed = started.elapsed().as_millis();

    let status = response.status();
    let mut headers = HashMap::new();
    for (name, value) in response.headers().iter() {
        headers.insert(
            name.to_string(),
            value.to_str().unwrap_or("<binary>").to_string(),
        );
    }

    let body_bytes = response.bytes().await.map_err(|e| e.to_string())?;
    let size_bytes = body_bytes.len();
    let body = String::from_utf8_lossy(&body_bytes).to_string();

    Ok(ResponseData {
        status: status.as_u16(),
        status_text: status.canonical_reason().unwrap_or("").to_string(),
        headers,
        body,
        time_ms: elapsed,
        size_bytes,
    })
}

/// Parses lines like `key=value` (form-urlencoded uses `&` as the pair
/// separator on one line; multipart uses newline-separated pairs).
fn parse_key_value_lines(input: &str, pair_sep: char, kv_sep: char) -> Vec<(String, String)> {
    input
        .split(pair_sep)
        .filter_map(|pair| {
            let mut parts = pair.splitn(2, kv_sep);
            let key = parts.next()?.trim();
            let value = parts.next().unwrap_or("").trim();
            if key.is_empty() {
                None
            } else {
                Some((key.to_string(), value.to_string()))
            }
        })
        .collect()
}
