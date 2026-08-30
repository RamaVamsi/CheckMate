# CheckMate

A Postman/Bruno-style HTTP client built with **Tauri 2 + React + TypeScript**,
with a Rust backend doing the actual network calls (fast, no CORS issues,
tiny installer).

## Collections

Requests are organized into named **collections**, shown in the sidebar as
an accordion (`src/components/Sidebar.tsx`):
- Click a collection name to expand/collapse it and see its requests.
- **Double-click** a collection's name to rename it inline.
- The `+` on a collection row adds a new request inside that collection;
  the `+` in the sidebar header adds a whole new collection.
- Each collection tracks its own `expanded` state and its own array of
  `RequestConfig` (see `Collection` in `src/types.ts`).

## Advanced tab: proxy, self-signed certs, custom CA

Each request has an **Advanced** tab (`src/components/AdvancedEditor.tsx`)
alongside Payload/Headers, with three network-related settings passed
straight through to the Rust backend (`http_client.rs`):

- **Allow invalid/self-signed certificates** — a per-request toggle
  (`insecureSkipVerify`) that calls `danger_accept_invalid_certs()` on the
  `reqwest` client. Use this for local dev servers on `https://localhost`
  with self-signed certs. Leave off otherwise.
- **Proxy URL** — set an explicit corporate proxy
  (`http://proxy.company.com:8080`). When left blank, `reqwest` still
  respects the standard `HTTP_PROXY`/`HTTPS_PROXY` environment variables
  automatically, so many corporate setups need no configuration at all.
- **Custom CA certificate path** — for networks doing TLS inspection with
  their own root CA, point this at the CA's `.pem` file and the Rust side
  will load and trust it via `reqwest::Certificate::from_pem`.

None of these are global — they're stored per-request, so you can mix
strict and relaxed requests in the same collection.

## Standout feature: the payload-type grid

Instead of one dropdown for body type, the payload editor shows every type
(JSON, XML, Text, HTML, JavaScript, Form URL Encoded, Multipart, GraphQL,
Binary) as tiles in a grid (`src/components/PayloadTypeGrid.tsx`). Content
for every type you've typed into is kept in memory per-type
(`payloadByType` in `src/types.ts`), so switching from JSON to XML and back
never loses what you wrote. A green dot marks tiles that have content.

Add a new payload type by adding one entry to `PAYLOAD_TYPES` in
`src/types.ts` — it will automatically appear in the grid.

## Project layout

```
CheckMate/
├── src/                      # React frontend
│   ├── components/
│   │   ├── Sidebar.tsx           # saved requests list
│   │   ├── RequestBar.tsx        # method + URL + send
│   │   ├── PayloadTypeGrid.tsx   # <-- the grid feature
│   │   ├── PayloadEditor.tsx     # textarea bound to active type
│   │   ├── HeadersEditor.tsx     # key/value header rows
│   │   └── ResponseViewer.tsx    # status/time/headers/body
│   ├── types.ts               # shared types + PAYLOAD_TYPES registry
│   ├── App.tsx                 # state + invoke() into Rust
│   └── styles.css
└── src-tauri/                 # Rust backend
    ├── src/
    │   ├── main.rs             # registers the Tauri command
    │   └── http_client.rs      # builds + sends the HTTP request (reqwest)
    ├── Cargo.toml
    ├── tauri.conf.json         # window + Windows bundle (nsis/msi) config
    └── capabilities/default.json
```

## Prerequisites (Windows)

1. **Node.js** 18+ — https://nodejs.org
2. **Rust** — https://rustup.rs (installs `cargo`)
3. **Microsoft C++ Build Tools** — required by Tauri on Windows.
   Install via `winget install Microsoft.VisualStudio.2022.BuildTools`
   or the Visual Studio installer, with the "Desktop development with C++"
   workload.
4. **WebView2** — already preinstalled on Windows 10/11; if missing,
   Tauri's installer will prompt for it.

## Run in development

```bash
npm install
npm install -g @tauri-apps/cli   # or use `npx tauri`
npm run tauri dev
```

This launches the app in a native window with hot reload for the React
side and auto-rebuild for Rust changes.

## Build the Windows installer (.exe)

```bash
npm run tauri build
```

Output lands in `src-tauri/target/release/bundle/`:
- `nsis/CheckMate_0.1.0_x64-setup.exe` — installer `.exe`
- `msi/CheckMate_0.1.0_x64_en-US.msi` — MSI installer

Both are silent-install capable and create a Start Menu entry.

## Build the macOS app (.dmg)

Must be built **on a Mac** (or a macOS CI runner — Apple doesn't support
cross-compiling a signed/bundled `.app` from Windows/Linux). On the Mac:

```bash
xcode-select --install     # if not already installed
npm install
npm run tauri build
```

Output lands in `src-tauri/target/release/bundle/`:
- `dmg/CheckMate_0.1.0_x64.dmg` — disk-image installer
- `macos/CheckMate.app` — the raw app bundle

`tauri.conf.json`'s `bundle.targets` already includes `"dmg"` and `"app"`,
so no config changes are needed — just run the build from a Mac.

Unsigned `.dmg` files trigger Gatekeeper's "unidentified developer"
warning on first open (right-click → Open bypasses it). For smooth
distribution to others, you'd need an Apple Developer account ($99/yr) to
code-sign and notarize the build — not required just to run it yourself.

## Icon

A placeholder icon set is already included in `src-tauri/icons/`
(`icon.ico`, `icon.icns`, and PNG variants) so builds won't fail on a
missing icon. Swap in your own logo any time with:

```bash
npx @tauri-apps/cli icon path/to/your-logo.png
```

This regenerates every platform's icon file in `src-tauri/icons/`
automatically, overwriting the placeholders.

## Extending it

- **Collections/persistence**: requests currently live only in React state.
  Wire up `@tauri-apps/plugin-store` or a local SQLite file (via
  `tauri-plugin-sql`) to save collections to disk.
- **Environment variables** (`{{baseUrl}}` style templating): add a
  variables panel and a simple `{{var}}` substitution pass over `url`,
  headers, and body before sending.
- **Syntax highlighting**: swap the plain `<textarea>` in
  `PayloadEditor.tsx` for CodeMirror 6 (`@codemirror/lang-json`,
  `@codemirror/lang-xml`, etc.) — each `PayloadTypeDefinition.language`
  field is already there to drive the mode.
- **Multipart file uploads**: `http_client.rs`'s multipart branch only
  handles text fields today; extend it to read a file path with
  `reqwest::multipart::Part::file(...)`.
