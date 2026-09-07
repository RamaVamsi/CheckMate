import { invoke } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-shell";
import { useState } from "react";
import CloseIcon from "@mui/icons-material/Close";
import { GITHUB_CLIENT_ID } from "../config";

interface DeviceStart {
  deviceCode: string;
  userCode: string;
  verificationUri: string;
  expiresIn: number;
  interval: number;
}

interface GithubUser {
  login: string;
  name: string | null;
  avatarUrl: string;
}

interface Props {
  user: GithubUser | null;
  onLogin: (user: GithubUser, token: string) => void;
  onLogout: () => void;
}

export default function GithubLoginButton({
  user,
  onLogin,
  onLogout,
}: Props) {
  const [device, setDevice] = useState<DeviceStart | null>(null);
  const [status, setStatus] = useState<"idle" | "waiting" | "error">("idle");
  const [errorMsg, setErrorMsg] = useState("");
  const [showErrorToast, setShowErrorToast] = useState(false);

  async function startLogin() {
    setStatus("waiting");
    setErrorMsg("");
    setShowErrorToast(false);

    try {
      const info = await invoke<DeviceStart>("github_device_start", {
        clientId: GITHUB_CLIENT_ID,
      });

      setDevice(info);

      open(info.verificationUri).catch(() => {
        /* if it can't auto-open, the modal still shows the URL to click */
      });

      const token = await invoke<string>("github_poll_token", {
        clientId: GITHUB_CLIENT_ID,
        deviceCode: info.deviceCode,
        interval: info.interval,
        expiresIn: info.expiresIn,
      });

      const fetchedUser = await invoke<GithubUser>("github_fetch_user", {
        token,
      });

      onLogin(fetchedUser, token);

      setStatus("idle");
      setDevice(null);
    } catch (e) {
      setErrorMsg(String(e));
      setStatus("error");
      setShowErrorToast(true);
      setDevice(null);
    }
  }

  if (user) {
    return (
      <div className="github-user-chip" title={user.name ?? user.login}>
        <img
          className="github-avatar"
          src={user.avatarUrl}
          alt=""
        />

        <span className="github-login-name">
          {user.login}
        </span>

        <button
          className="icon-btn"
          onClick={onLogout}
          title="Sign out"
        >
          ×
        </button>
      </div>
    );
  }

  return (
    <>
      <button
        className="github-login-btn"
        onClick={startLogin}
        disabled={status === "waiting"}
      >
        {status === "waiting"
          ? "Signing in…"
          : "Sign in with GitHub"}
      </button>

      {device && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <div className="modal-title">
              Sign in with GitHub
            </div>

            <p className="github-device-hint">
              A browser tab should have opened to GitHub's device page.
              If not, go to:
            </p>

            <a
              className="github-verification-link"
              href={device.verificationUri}
              onClick={(e) => {
                e.preventDefault();
                open(device.verificationUri);
              }}
            >
              {device.verificationUri}
            </a>

            <div className="github-user-code">
              {device.userCode}
            </div>

            <p className="github-device-hint">
              Enter that code on GitHub, then approve access. This window
              updates automatically once you do.
            </p>

            <div className="modal-actions">
              <button
                className="modal-btn-secondary"
                onClick={() => {
                  setDevice(null);
                  setStatus("idle");
                }}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {status === "error" && errorMsg && showErrorToast && (
        <div className="github-error-toast">
          <div className="github-error-message">
            {errorMsg}
          </div>

          <button
            className="github-error-close"
            onClick={() => setShowErrorToast(false)}
            aria-label="Close error"
            title="Close"
          >
            <CloseIcon fontSize="small" />
          </button>
        </div>
      )}
    </>
  );
}
