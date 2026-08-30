export type HttpMethod =
  | "GET"
  | "POST"
  | "PUT"
  | "PATCH"
  | "DELETE"
  | "HEAD"
  | "OPTIONS";

// The set of payload types shown in the grid selector.
// Add new entries here and they will automatically show up in the UI grid.
export type PayloadType =
  | "none"
  | "json"
  | "xml"
  | "text"
  | "html"
  | "javascript"
  | "form-urlencoded"
  | "multipart"
  | "graphql"
  | "binary";

export interface PayloadTypeDefinition {
  id: PayloadType;
  label: string;
  contentType: string; // Content-Type header value sent with the request
  language: string; // hint for syntax highlighting / editor mode
}

export const PAYLOAD_TYPES: PayloadTypeDefinition[] = [
  { id: "none", label: "None", contentType: "", language: "text" },
  { id: "json", label: "JSON", contentType: "application/json", language: "json" },
  { id: "xml", label: "XML", contentType: "application/xml", language: "xml" },
  { id: "text", label: "Text", contentType: "text/plain", language: "text" },
  { id: "html", label: "HTML", contentType: "text/html", language: "html" },
  { id: "javascript", label: "JavaScript", contentType: "application/javascript", language: "javascript" },
  { id: "form-urlencoded", label: "Form URL Encoded", contentType: "application/x-www-form-urlencoded", language: "text" },
  { id: "multipart", label: "Multipart Form", contentType: "multipart/form-data", language: "text" },
  { id: "graphql", label: "GraphQL", contentType: "application/json", language: "graphql" },
  { id: "binary", label: "Binary", contentType: "application/octet-stream", language: "text" },
];

export interface HeaderRow {
  id: string;
  key: string;
  value: string;
  enabled: boolean;
}

export interface RequestConfig {
  id: string;
  name: string;
  method: HttpMethod;
  url: string;
  headers: HeaderRow[];
  activePayloadType: PayloadType;
  // Content is kept per payload-type so switching types in the grid
  // never destroys what the user typed for another type.
  payloadByType: Partial<Record<PayloadType, string>>;
  // Advanced/network settings — see AdvancedEditor.tsx
  insecureSkipVerify: boolean;
  proxyUrl: string;
  caCertPath: string;
}

export interface Collection {
  id: string;
  name: string;
  expanded: boolean;
  requests: RequestConfig[];
}

export function createEmptyCollection(name = "New Collection"): Collection {
  return {
    id: crypto.randomUUID(),
    name,
    expanded: true,
    requests: [createEmptyRequest()],
  };
}

export interface ResponseData {
  status: number;
  statusText: string;
  headers: Record<string, string>;
  body: string;
  timeMs: number;
  sizeBytes: number;
}

export function createEmptyRequest(): RequestConfig {
  return {
    id: crypto.randomUUID(),
    name: "New Request",
    method: "GET",
    url: "https://jsonplaceholder.typicode.com/posts/1",
    headers: [{ id: crypto.randomUUID(), key: "", value: "", enabled: true }],
    activePayloadType: "none",
    payloadByType: {},
    insecureSkipVerify: false,
    proxyUrl: "",
    caCertPath: "",
  };
}
