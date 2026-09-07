use serde::{Deserialize, Serialize};
use std::time::{Duration, Instant};

const DEVICE_CODE_URL: &str = "https://github.com/login/device/code";
const TOKEN_URL: &str = "https://github.com/login/oauth/access_token";
const USER_URL: &str = "https://api.github.com/user";

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DeviceStart {
    pub device_code: String,
    pub user_code: String,
    pub verification_uri: String,
    pub expires_in: u64,
    pub interval: u64,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GithubUser {
    pub login: String,
    pub name: Option<String>,
    pub avatar_url: String,
}

/// Step 1: ask GitHub for a device code + the short user-facing code.
/// The user will type `user_code` at `verification_uri` in their own browser.
#[tauri::command]
pub async fn github_device_start(client_id: String) -> Result<DeviceStart, String> {
    let client = reqwest::Client::new();
    let resp = client
        .post(DEVICE_CODE_URL)
        .header("Accept", "application/json")
        .form(&[("client_id", client_id.as_str()), ("scope", "read:user")])
        .send()
        .await
        .map_err(|e| e.to_string())?;

    let json: serde_json::Value = resp.json().await.map_err(|e| e.to_string())?;

    if let Some(err) = json.get("error").and_then(|v| v.as_str()) {
        return Err(format!("GitHub error: {}", err));
    }

    Ok(DeviceStart {
        device_code: field(&json, "device_code")?,
        user_code: field(&json, "user_code")?,
        verification_uri: field(&json, "verification_uri")?,
        expires_in: json.get("expires_in").and_then(|v| v.as_u64()).unwrap_or(900),
        interval: json.get("interval").and_then(|v| v.as_u64()).unwrap_or(5),
    })
}

/// Step 2: poll GitHub until the user approves the code (or it expires).
/// This command blocks (async) until it resolves — the frontend just awaits it.
#[tauri::command]
pub async fn github_poll_token(
    client_id: String,
    device_code: String,
    interval: u64,
    expires_in: u64,
) -> Result<String, String> {
    let client = reqwest::Client::new();
    let started = Instant::now();
    let mut wait_secs = interval.max(1);

    loop {
        tokio::time::sleep(Duration::from_secs(wait_secs)).await;

        if started.elapsed().as_secs() > expires_in {
            return Err("Login code expired — please try again.".to_string());
        }

        let resp = client
            .post(TOKEN_URL)
            .header("Accept", "application/json")
            .form(&[
                ("client_id", client_id.as_str()),
                ("device_code", device_code.as_str()),
                ("grant_type", "urn:ietf:params:oauth:grant-type:device_code"),
            ])
            .send()
            .await
            .map_err(|e| e.to_string())?;

        let json: serde_json::Value = resp.json().await.map_err(|e| e.to_string())?;

        if let Some(token) = json.get("access_token").and_then(|v| v.as_str()) {
            return Ok(token.to_string());
        }

        match json.get("error").and_then(|v| v.as_str()) {
            Some("authorization_pending") => continue, // user hasn't approved yet — keep polling
            Some("slow_down") => {
                wait_secs += 5; // GitHub asked us to back off
                continue;
            }
            Some("expired_token") => return Err("Login code expired — please try again.".to_string()),
            Some("access_denied") => return Err("Login was cancelled.".to_string()),
            Some(other) => return Err(format!("GitHub error: {}", other)),
            None => return Err("Unexpected response from GitHub.".to_string()),
        }
    }
}

/// Step 3: once we have a token, fetch basic profile info to show in the UI.
#[tauri::command]
pub async fn github_fetch_user(token: String) -> Result<GithubUser, String> {
    let client = reqwest::Client::new();
    let resp = client
        .get(USER_URL)
        .header("Authorization", format!("Bearer {}", token))
        .header("User-Agent", "api-tester-app") // required by GitHub's API
        .send()
        .await
        .map_err(|e| e.to_string())?;

    if !resp.status().is_success() {
        return Err(format!("GitHub returned {} fetching user profile", resp.status()));
    }

    let json: serde_json::Value = resp.json().await.map_err(|e| e.to_string())?;

    Ok(GithubUser {
        login: field(&json, "login")?,
        name: json.get("name").and_then(|v| v.as_str()).map(|s| s.to_string()),
        avatar_url: field(&json, "avatar_url")?,
    })
}

fn field(json: &serde_json::Value, key: &str) -> Result<String, String> {
    json.get(key)
        .and_then(|v| v.as_str())
        .map(|s| s.to_string())
        .ok_or_else(|| format!("Missing '{}' in GitHub response", key))
}
