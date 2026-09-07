import { Component, ErrorInfo, ReactNode } from "react";

interface Props {
  children: ReactNode;
}
interface State {
  error: Error | null;
  info: ErrorInfo | null;
}

/**
 * Renders any render-time crash as a readable on-screen message instead of a
 * blank white window. A blank window with no visible error is the hardest
 * failure mode to debug, especially inside a Tauri webview where the Vite
 * dev-server overlay doesn't always surface — this guarantees *something*
 * shows up describing what broke.
 */
export default class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null, info: null };

  static getDerivedStateFromError(error: Error) {
    return { error, info: null };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    this.setState({ error, info });
    // Also log to the devtools console for the full stack trace.
    console.error("CheckMate crashed:", error, info);
  }

  render() {
    if (this.state.error) {
      return (
        <div
          style={{
            fontFamily: "monospace",
            padding: 24,
            color: "#f5f5f5",
            background: "#1a1a1a",
            height: "100vh",
            overflow: "auto",
            whiteSpace: "pre-wrap",
          }}
        >
          <h2 style={{ color: "#ff6b6b", marginTop: 0 }}>CheckMate failed to render</h2>
          <p>{this.state.error.message}</p>
          <details open style={{ marginTop: 16 }}>
            <summary style={{ cursor: "pointer" }}>Stack trace</summary>
            <pre style={{ fontSize: 12, lineHeight: 1.5 }}>{this.state.error.stack}</pre>
            {this.state.info?.componentStack && (
              <pre style={{ fontSize: 12, lineHeight: 1.5, opacity: 0.8 }}>
                {this.state.info.componentStack}
              </pre>
            )}
          </details>
        </div>
      );
    }
    return this.props.children;
  }
}
