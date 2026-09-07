import GithubLoginButton from "./GithubLoginButton";

interface GithubUser {
  login: string;
  name: string | null;
  avatarUrl: string;
}

interface Props {
  onLogin: (user: GithubUser, token: string) => void;
  onSkip: () => void;
}

/**
 * First screen shown on launch. Signing in with GitHub is optional — it's
 * only used to fetch/import your collections from a repo (see Sidebar's
 * import flow) and to know who's syncing. "Skip this time" drops straight
 * into the main app with no account attached; nothing about the workspace
 * (collections, sync folder, etc.) depends on being signed in.
 */
export default function SignInPage({ onLogin, onSkip }: Props) {
  return (
    <div className="signin-page">
      <div className="signin-card">
        <div className="signin-logo">CheckMate</div>
        <div className="signin-subtitle">Sign in to pick up your collections and sync setup.</div>

        <div className="signin-github-btn-wrap">
          <GithubLoginButton user={null} onLogin={onLogin} onLogout={() => {}} />
        </div>

        <a
          className="signin-skip-link"
          href="#"
          onClick={(e) => {
            e.preventDefault();
            onSkip();
          }}
        >
          Skip this time
        </a>
      </div>
    </div>
  );
}
