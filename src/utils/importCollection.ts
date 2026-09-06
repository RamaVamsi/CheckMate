import {
  Collection,
  createDefaultAuth,
  createEmptyRequest,
  HttpMethod,
  PayloadType,
  RequestConfig,
} from "../types";

function newRequest(): RequestConfig {
  return createEmptyRequest();
}

// ---------- Postman v2.1 ----------

function extractPostmanUrl(url: any): string {
  if (typeof url === "string") return url;
  if (url?.raw) return url.raw;
  return "";
}

function postmanBodyToPayload(body: any): {
  activePayloadType: PayloadType;
  payloadByType: Partial<Record<PayloadType, string>>;
} {
  if (!body || !body.mode) return { activePayloadType: "none", payloadByType: {} };

  switch (body.mode) {
    case "raw": {
      const lang = body.options?.raw?.language;
      const type: PayloadType =
        lang === "json" ? "json" : lang === "xml" ? "xml" : lang === "html" ? "html" : "text";
      return { activePayloadType: type, payloadByType: { [type]: body.raw ?? "" } };
    }
    case "urlencoded": {
      const pairs = (body.urlencoded ?? [])
        .filter((p: any) => !p.disabled)
        .map((p: any) => `${p.key}=${p.value}`)
        .join("&");
      return { activePayloadType: "form-urlencoded", payloadByType: { "form-urlencoded": pairs } };
    }
    case "formdata": {
      const lines = (body.formdata ?? [])
        .filter((p: any) => !p.disabled)
        .map((p: any) => `${p.key}=${p.value}`)
        .join("\n");
      return { activePayloadType: "multipart", payloadByType: { multipart: lines } };
    }
    case "graphql": {
      const content = JSON.stringify(
        { query: body.graphql?.query ?? "", variables: safeParseJson(body.graphql?.variables) },
        null,
        2
      );
      return { activePayloadType: "graphql", payloadByType: { graphql: content } };
    }
    default:
      return { activePayloadType: "none", payloadByType: {} };
  }
}

function safeParseJson(text: string | undefined) {
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    return {};
  }
}

function postmanItemToRequest(item: any, namePrefix: string): RequestConfig {
  const req = newRequest();
  req.name = namePrefix ? `${namePrefix} / ${item.name}` : item.name;

  const r = item.request ?? {};
  req.method = (typeof r.method === "string" ? r.method.toUpperCase() : "GET") as HttpMethod;
  req.url = extractPostmanUrl(r.url);

  req.headers = (r.header ?? []).map((h: any) => ({
    id: crypto.randomUUID(),
    key: h.key ?? "",
    value: h.value ?? "",
    enabled: !h.disabled,
  }));
  if (req.headers.length === 0) {
    req.headers = [{ id: crypto.randomUUID(), key: "", value: "", enabled: true }];
  }

  const { activePayloadType, payloadByType } = postmanBodyToPayload(r.body);
  req.activePayloadType = activePayloadType;
  req.payloadByType = payloadByType;

  // Postman's "bearer" auth type maps directly onto our Auth tab.
  req.auth = createDefaultAuth();
  if (r.auth?.type === "bearer") {
    const tokenEntry = (r.auth.bearer ?? []).find((e: any) => e.key === "token");
    req.auth.type = "bearer";
    req.auth.bearerToken = tokenEntry?.value ?? "";
  } else if (r.auth?.type === "basic") {
    const user = (r.auth.basic ?? []).find((e: any) => e.key === "username");
    const pass = (r.auth.basic ?? []).find((e: any) => e.key === "password");
    req.auth.type = "basic";
    req.auth.basicUsername = user?.value ?? "";
    req.auth.basicPassword = pass?.value ?? "";
  } else if (r.auth?.type === "apikey") {
    const key = (r.auth.apikey ?? []).find((e: any) => e.key === "key");
    const value = (r.auth.apikey ?? []).find((e: any) => e.key === "value");
    const inLoc = (r.auth.apikey ?? []).find((e: any) => e.key === "in");
    req.auth.type = "apiKey";
    req.auth.apiKeyName = key?.value ?? "";
    req.auth.apiKeyValue = value?.value ?? "";
    req.auth.apiKeyLocation = inLoc?.value === "query" ? "query" : "header";
  }

  return req;
}

/** Postman folders can nest arbitrarily; flatten them into one collection, prefixing names with the folder path. */
function flattenPostmanItems(items: any[], prefix = ""): RequestConfig[] {
  const out: RequestConfig[] = [];
  for (const item of items ?? []) {
    if (item.item) {
      out.push(...flattenPostmanItems(item.item, prefix ? `${prefix} / ${item.name}` : item.name));
    } else if (item.request) {
      out.push(postmanItemToRequest(item, prefix));
    }
  }
  return out;
}

function parsePostmanCollection(json: any): Collection {
  const requests = flattenPostmanItems(json.item ?? []);
  return {
    id: crypto.randomUUID(),
    name: json.info?.name ?? "Imported Collection",
    expanded: true,
    requests: requests.length ? requests : [newRequest()],
  };
}

// ---------- Bruno .bru ----------
// .bru is a lightweight block-based text format, not JSON. This handles the
// common blocks (meta, method verbs, headers, body:json/text, params:query,
// auth) — enough for typical exported collections. Complex scripts,
// pre/post-request hooks, and Bruno's runtime variables aren't converted.

function parseBruBlocks(text: string): Record<string, string> {
  const blocks: Record<string, string> = {};
  const regex = /(\w[\w:-]*)\s*\{([^}]*)\}/g;
  let match;
  while ((match = regex.exec(text)) !== null) {
    blocks[match[1]] = match[2].trim();
  }
  return blocks;
}

function parseBruKeyValueLines(block: string): { key: string; value: string }[] {
  return block
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("~") && l.includes(":"))
    .map((l) => {
      const idx = l.indexOf(":");
      return { key: l.slice(0, idx).trim(), value: l.slice(idx + 1).trim() };
    });
}

const BRU_METHODS = ["get", "post", "put", "patch", "delete", "head", "options"];

function parseBruFile(text: string, fileName: string): RequestConfig {
  const blocks = parseBruBlocks(text);
  const req = newRequest();

  const metaLines = blocks.meta ? parseBruKeyValueLines(blocks.meta) : [];
  req.name = metaLines.find((l) => l.key === "name")?.value || fileName.replace(/\.bru$/, "");

  const methodKey = BRU_METHODS.find((m) => blocks[m] !== undefined);
  if (methodKey) {
    req.method = methodKey.toUpperCase() as HttpMethod;
    const lines = parseBruKeyValueLines(blocks[methodKey]);
    req.url = lines.find((l) => l.key === "url")?.value ?? "";
  }

  if (blocks.headers) {
    const lines = parseBruKeyValueLines(blocks.headers);
    if (lines.length) {
      req.headers = lines.map((l) => ({
        id: crypto.randomUUID(),
        key: l.key,
        value: l.value,
        enabled: true,
      }));
    }
  }

  if (blocks["params:query"]) {
    const lines = parseBruKeyValueLines(blocks["params:query"]);
    if (lines.length && req.url) {
      const query = lines.map((l) => `${l.key}=${l.value}`).join("&");
      req.url += (req.url.includes("?") ? "&" : "?") + query;
    }
  }

  if (blocks["body:json"]) {
    req.activePayloadType = "json";
    req.payloadByType.json = blocks["body:json"].trim();
  } else if (blocks["body:text"]) {
    req.activePayloadType = "text";
    req.payloadByType.text = blocks["body:text"].trim();
  } else if (blocks["body:xml"]) {
    req.activePayloadType = "xml";
    req.payloadByType.xml = blocks["body:xml"].trim();
  } else if (blocks["body:form-urlencoded"]) {
    const lines = parseBruKeyValueLines(blocks["body:form-urlencoded"]);
    req.activePayloadType = "form-urlencoded";
    req.payloadByType["form-urlencoded"] = lines.map((l) => `${l.key}=${l.value}`).join("&");
  }

  if (blocks["auth:bearer"]) {
    const lines = parseBruKeyValueLines(blocks["auth:bearer"]);
    req.auth.type = "bearer";
    req.auth.bearerToken = lines.find((l) => l.key === "token")?.value ?? "";
  } else if (blocks["auth:basic"]) {
    const lines = parseBruKeyValueLines(blocks["auth:basic"]);
    req.auth.type = "basic";
    req.auth.basicUsername = lines.find((l) => l.key === "username")?.value ?? "";
    req.auth.basicPassword = lines.find((l) => l.key === "password")?.value ?? "";
  }

  return req;
}

// ---------- Generic / own JSON export ----------

function looksLikeOwnExport(json: any): boolean {
  return json && typeof json.name === "string" && Array.isArray(json.requests);
}

function parseOwnExport(json: any): Collection {
  return {
    id: crypto.randomUUID(),
    name: json.name || "Imported Collection",
    expanded: true,
    requests: (json.requests ?? []).map((r: any) => ({
      ...newRequest(),
      ...r,
      id: crypto.randomUUID(),
      headers: (r.headers ?? []).map((h: any) => ({ ...h, id: crypto.randomUUID() })),
      auth: { ...createDefaultAuth(), ...(r.auth ?? {}) },
    })),
  };
}

// ---------- Public entry point ----------

export function parseImportedFile(fileName: string, text: string): Collection {
  if (fileName.toLowerCase().endsWith(".bru")) {
    return {
      id: crypto.randomUUID(),
      name: fileName.replace(/\.bru$/i, ""),
      expanded: true,
      requests: [parseBruFile(text, fileName)],
    };
  }

  let json: any;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error("Couldn't parse this file as JSON or .bru — check the file is valid.");
  }

  if (json.info && json.item) {
    return parsePostmanCollection(json);
  }
  if (looksLikeOwnExport(json)) {
    return parseOwnExport(json);
  }

  throw new Error(
    "Recognized JSON but not a known collection format (Postman v2.1 or CheckMate export)."
  );
}
