import { PAYLOAD_TYPES, PayloadType } from "../types";

interface Props {
  activeType: PayloadType;
  value: string;
  onChange: (value: string) => void;
}

export default function PayloadEditor({ activeType, value, onChange }: Props) {
  const def = PAYLOAD_TYPES.find((p) => p.id === activeType)!;

  if (activeType === "none") {
    return <div className="payload-empty">This request has no body.</div>;
  }

  if (activeType === "multipart") {
    return (
      <div className="payload-empty">
        Multipart form fields go here in a future version — for now, describe
        fields as <code>key=value</code> pairs, one per line, and the Rust
        backend will build the multipart body.
        <textarea
          className="payload-textarea"
          spellCheck={false}
          placeholder={"file=/path/to/file.png\nname=John Doe"}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      </div>
    );
  }

  return (
    <div className="payload-editor">
      <div className="payload-editor-hint">
        Content-Type: <code>{def.contentType}</code>
      </div>
      <textarea
        className="payload-textarea"
        spellCheck={false}
        placeholder={placeholderFor(activeType)}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}

function placeholderFor(type: PayloadType): string {
  switch (type) {
    case "json":
      return '{\n  "key": "value"\n}';
    case "xml":
      return "<root>\n  <key>value</key>\n</root>";
    case "graphql":
      return '{\n  "query": "{ __typename }",\n  "variables": {}\n}';
    case "form-urlencoded":
      return "key1=value1&key2=value2";
    case "html":
      return "<html>\n  <body></body>\n</html>";
    case "javascript":
      return "console.log('hello');";
    default:
      return "";
  }
}
