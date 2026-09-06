// Create a GitHub OAuth App at https://github.com/settings/developers,
// then open its settings and check "Enable Device Flow" — this app uses
// the Device Flow, which needs only a public Client ID (no client secret,
// since a secret bundled into a distributed desktop app can't stay secret).
export const GITHUB_CLIENT_ID = "REPLACE_WITH_YOUR_GITHUB_OAUTH_CLIENT_ID";
