import { useState } from "react";
import { HttpMethod, RequestConfig } from "../types";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import BorderBeamField from "./ui/border-beam-field";
import ThinkingLoader from "./ui/thinking-loader";

const METHODS: HttpMethod[] = ["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"];

interface Props {
  request: RequestConfig;
  loading: boolean;
  onChange: (patch: Partial<RequestConfig>) => void;
  onSend: () => void;
}

export default function RequestBar({ request, loading, onChange, onSend }: Props) {
  const [urlFocused, setUrlFocused] = useState(false);

  return (
    <div className="request-bar">
      <Select value={request.method} onValueChange={(value) => onChange({ method: value as HttpMethod })}>
        <SelectTrigger className="method-select !w-[110px] shrink-0">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {METHODS.map((m) => (
            <SelectItem key={m} value={m}>
              {m}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {/* Animated beam plays while the URL field is focused or a request is
          in flight — feedback, not permanent decoration. */}
      <div className="url-input-wrap">
        <BorderBeamField active={urlFocused || loading} size="line" colorVariant="mono">
          <input
            className="url-input"
            placeholder="https://api.example.com/endpoint"
            value={request.url}
            onFocus={() => setUrlFocused(true)}
            onBlur={() => setUrlFocused(false)}
            onChange={(e) => onChange({ url: e.target.value })}
            onKeyDown={(e) => {
              if (e.key === "Enter") onSend();
            }}
          />
        </BorderBeamField>
      </div>

      <button className="send-btn" onClick={onSend} disabled={loading || !request.url}>
        {loading ? <ThinkingLoader state="working" size={20} label="Sending…" /> : "Send"}
      </button>
    </div>
  );
}
