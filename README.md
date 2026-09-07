# CheckMate

A Postman/Bruno-style HTTP client built with **Tauri 2 + React + TypeScript**,
with a Rust backend doing the actual network calls (fast, no CORS issues,
tiny installer).

## GitHub login (Device Flow)

The sidebar has a "Sign in with GitHub" button (`src/components/GithubLoginButton.tsx`).
This uses **GitHub's Device Flow**, not the standard OAuth redirect flow — a
desktop app can't safely hold a client secret (anything bundled into a
distributed binary can be extracted), and Device Flow needs only a public
Client ID.

**Setup required before this works:**
1. Create an OAuth App at https://github.com/settings/developers
2. Open its settings and check **"Enable Device Flow"**
3. Copy its Client ID into `src/config.ts` (`GITHUB_CLIENT_ID`)

**How it flows:** click the button → Rust asks GitHub for a device code and
opens the user's default browser to GitHub's device page → a modal shows
the short code to type in → Rust polls GitHub in the background
(`github_poll_token` in `src-tauri/src/github_auth.rs`) until the user
approves → the app fetches their GitHub profile and shows their avatar in
the sidebar.

The access token is currently kept only in React state (`githubToken` in
`App.tsx`) — it's lost on app restart. To persist it, store it via
`@tauri-apps/plugin-store` (writes to an encrypted-at-rest file) rather
than anywhere in plain text.

## Saving requests to a collection

The "Save in Collection" button next to the URL bar opens a modal
(`src/components/SaveToCollectionModal.tsx`) listing every existing
collection plus a "Create new collection" option. Confirming copies the
currently open request (URL, method, headers, payload, advanced settings)
into the chosen collection as a new entry with a fresh ID — the original
stays where it was.

## Environments ({{variables}})

Click **"Manage environments"** near the top to create named environments
(e.g. Local, Staging, Prod) with key-value variables — the classic one
being `baseUrl`. Reference any variable anywhere — the URL, headers, body,
or Auth tab fields — as `{{key}}`. Pick the active environment from the
dropdown next to it.

Substitution happens **only at send time** (`src/App.tsx::sendRequest`),
not in the UI — so the URL bar keeps showing `{{baseUrl}}/users` literally,
and a small preview line beneath it shows exactly what will actually be
sent, highlighting in red any variable that has no value in the active
environment. This makes it obvious when something is unresolved instead of
silently sending a broken URL.

## Light / dark theme

Toggle button in the top bar. Preference is saved to `localStorage` and
restored on next launch. Implemented via CSS custom properties
(`src/styles.css`, `:root` for dark, `[data-theme="light"]` for the
overrides) — if you want to add a third theme or tweak colors, that's the
one place to edit; every component already references the variables, not
hardcoded colors.

## Syncing collections via OneDrive (or Dropbox, Google Drive, etc.)

This doesn't talk to any cloud API or require signing into Microsoft —
CheckMate writes one file, `checkmate-collections.json`, into a **dedicated
subfolder** (named `CheckMate` by default, renameable) inside a folder you
choose. Point that folder at somewhere inside your OneDrive (or Dropbox,
Google Drive Desktop, etc.), and that service's own background sync carries
the `CheckMate` subfolder to your other machines the same way it syncs any
other file. Keeping CheckMate's data in its own named subfolder — rather
than dropping the JSON straight into the folder root — means it doesn't get
mixed in with whatever else is already syncing there, and you can tell at a
glance in OneDrive/Explorer/Finder which folder is CheckMate's. This is why
it works with literally any sync provider, not just OneDrive.

Open it via **"Set up sync"** in the top bar:

1. **Choose folder** — opens a native folder picker. If OneDrive is
   installed on Windows, it tries to suggest your OneDrive root as the
   default location automatically (`src-tauri/src/onedrive.rs` reads the
   `OneDrive`/`OneDriveConsumer`/`OneDriveCommercial` environment variables
   OneDrive itself sets). You can browse anywhere instead.
2. **Subfolder name** — the folder CheckMate creates inside the location
   above (default `CheckMate`). Rename it to whatever's clearest for you —
   e.g. `Work/CheckMate` conventions aren't supported directly, but any
   single folder name is. Changing this doesn't move existing files; it
   just changes where the next Save/Load looks.
3. **Save to folder** — writes all current collections into that file
   inside the subfolder, overwriting whatever was there.
4. **Load from folder** — reads that file and replaces your current
   collections with it (asks for confirmation first, since it's
   destructive). If nothing exists yet at the new subfolder path, it falls
   back to checking the chosen folder's root, so upgrading from an older
   CheckMate version that synced without a subfolder still loads fine.
5. **"Load automatically next time the app starts"** — an opt-in checkbox
   so opening the app on a second machine picks up whatever the first
   machine last saved, with no manual step.

**Important limitation, stated plainly:** this is manual, one-file,
**last-write-wins** syncing — not a real sync engine. There's no merge and
no conflict detection. If you change collections on two machines before
running Save/Load on either, whichever one you sync last simply overwrites
the other. For a single person moving between a couple of machines this is
plenty; for a team sharing collections, real merge logic (or moving
collections into git alongside the code) is a better fit.

**One config note:** the app's filesystem permission
(`src-tauri/capabilities/default.json`) is scoped to `$HOME/**`, which
covers OneDrive's default install location on Windows. If your OneDrive
folder (or whichever folder you pick) lives outside your user profile —
e.g. a redirected folder on another drive in some corporate setups — widen
that scope path to cover it, or the folder picker will work but reads/
writes will fail with a permission error.

## Importing collections

The ⇪ icon in the sidebar header opens a file picker accepting `.json` or
`.bru`. `src/utils/importCollection.ts` detects and converts:
- **Postman v2.1** collections (`.json` exported from Postman) — including
  nested folders (flattened into one collection, names prefixed with their
  folder path), raw/urlencoded/formdata/graphql bodies, and bearer/basic/
  API-key auth.
- **Bruno `.bru`** files — a lightweight custom text format, not JSON.
  Common blocks are supported (`meta`, method blocks, `headers`,
  `params:query`, `body:json`/`text`/`xml`/`form-urlencoded`,
  `auth:bearer`/`basic`). Bruno's scripts, pre/post-request hooks, and
  runtime variables aren't converted — only the request shape itself.
- **CheckMate's own export shape** (`{ name, requests: [...] }`) for
  round-tripping between installs.

Anything else throws a clear error rather than importing something wrong
silently.

## Authorization tab — fixing the Bearer-token confusion

Previously, sending a bearer token meant manually adding a header named
`Authorization` with value `Bearer <token>` — easy to get wrong (forgetting
the word "Bearer", the space, etc.). The **Auth tab**
(`src/components/AuthEditor.tsx`) removes that entirely:

- **Bearer Token** — paste just the raw token. The app builds
  `Authorization: Bearer <token>` for you.
- **Basic Auth** — enter username/password. The app base64-encodes
  `username:password` and builds the header.
- **API Key** — enter a key name and value, and choose whether it goes in
  a header or as a query parameter (handled automatically either way).

The Auth tab always wins over a manually-typed `Authorization` header
(unless Auth type is "No Auth", in which case a manual header is
respected). All three types also resolve `{{environment variables}}`, so a
token can itself be `{{authToken}}`.

## Params tab — fixing the query-parameter confusion

The **Params tab** (`src/components/ParamsEditor.tsx`) is a structured
key/value view over the URL's query string — there's no separate storage
for it, so there's no way for it to get out of sync with the URL bar:
editing a param rewrites the URL, and pasting a URL with `?a=1&b=2` shows
those same rows in Params automatically.

**Putting it together — your example scenario** (token auth + query
params): set the URL to `https://api.example.com/endpoint` with
`?userId=123` either typed directly or added via the Params tab, switch to
the Auth tab, pick **Bearer Token**, paste the token, hit Send. The request
goes out with both the query string and the `Authorization` header — no
manual header construction needed anywhere.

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
checkmate/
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
