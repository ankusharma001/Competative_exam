import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext.jsx";
import { useTheme } from "../contexts/ThemeContext.jsx";
import { Footer, ThemeIcon } from "../components/Layout.jsx";

export function LandingPage() {
  const { theme, toggleTheme } = useTheme();
  const { configured, loading, isAuthenticated, authEnabled, signInWithGoogle, signInWithPassword, enterAsGuest } = useAuth();
  const [errorMsg, setErrorMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [showAdminForm, setShowAdminForm] = useState(false);
  const [adminEmail, setAdminEmail] = useState("");
  const [adminPassword, setAdminPassword] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    if (!loading && isAuthenticated) {
      navigate("/exams", { replace: true });
    }
  }, [loading, isAuthenticated, navigate]);

  const handleGoogleLogin = async (redirectPath = "/exams") => {
    setErrorMsg("");
    setBusy(true);
    try {
      await signInWithGoogle(redirectPath);
    } catch (err) {
      setErrorMsg(err.message || "Google sign-in failed. Please try again.");
      setBusy(false);
    }
  };

  const handleAdminSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg("");
    setBusy(true);
    try {
      await signInWithPassword(adminEmail, adminPassword);
      navigate("/admin", { replace: true });
    } catch (err) {
      setErrorMsg(err.message || "Invalid admin credentials.");
      setBusy(false);
    }
  };

  const handleGuest = () => {
    enterAsGuest();
    navigate("/exams");
  };

  return (
    <div className="landing-shell">
      <a href="#main" className="skip-link">
        Skip to main content
      </a>

      <header className="landing-header">
        <Link to="/" className="brand" aria-label="ExamSetu Home">
          <span className="brand-mark" aria-hidden="true">
            ES
          </span>
          <span className="brand-text">ExamSetu</span>
        </Link>
        <button
          type="button"
          className="icon-btn"
          onClick={toggleTheme}
          aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
          title="Toggle theme"
        >
          <ThemeIcon theme={theme} />
        </button>
      </header>

      <main id="main" className="landing-main">
        <section aria-labelledby="hero-heading">
          <span className="hero-eyebrow">Built for Indian Aspirants</span>
          <h1 id="hero-heading" className="hero-title">
            Prepare smarter for every competitive exam.
          </h1>
          <p className="hero-copy">
            Structured subject videos, timed MCQ practice with instant explanations, and downloadable PDF notes for JEE, NEET, UPSC, SSC, Banking, Railways, Defence, Law, and more.
          </p>

          {!configured && (
            <div className="notice notice-warning">
              Add <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_PUBLISHABLE_KEY</code> in your <code>.env</code> file before signing in.
            </div>
          )}

          {errorMsg && (
            <div className="notice notice-danger" role="alert">
              {errorMsg}
            </div>
          )}

          <div className="hero-actions">
            {authEnabled && (
              <button type="button" className="btn btn-primary btn-lg" onClick={() => handleGoogleLogin("/exams")} disabled={busy}>
                <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="currentColor">
                  <path d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81Z" />
                </svg>
                {busy ? "Redirecting..." : "Login with Google"}
              </button>
            )}
            <button type="button" className={`btn ${authEnabled ? "btn-secondary" : "btn-primary"} btn-lg`} onClick={handleGuest} disabled={busy}>
              Enter as Guest
            </button>
            <button type="button" className="btn btn-secondary btn-lg" onClick={() => setShowAdminForm((prev) => !prev)} disabled={busy}>
              Login as Admin
            </button>
          </div>

          {showAdminForm && (
            <form className="card form-grid" style={{ marginTop: "1rem", maxWidth: "420px" }} onSubmit={handleAdminSubmit}>
              <h2 className="card-title">Admin Login</h2>
              <div className="field">
                <label htmlFor="admin-email">Admin Email</label>
                <input
                  id="admin-email"
                  type="email"
                  className="input"
                  required
                  autoComplete="email"
                  value={adminEmail}
                  onChange={(e) => setAdminEmail(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="admin-password">Password</label>
                <input
                  id="admin-password"
                  type="password"
                  className="input"
                  required
                  autoComplete="current-password"
                  value={adminPassword}
                  onChange={(e) => setAdminPassword(e.target.value)}
                />
              </div>
              <div className="inline-flex-row">
                <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>
                  {busy ? "Verifying..." : "Sign In to Admin"}
                </button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowAdminForm(false)} disabled={busy}>
                  Cancel
                </button>
              </div>
            </form>
          )}

          <p className="hero-note">
            {authEnabled
              ? "Sign in to save quiz scores, view attempt history, and bookmark questions. Guests can browse and practise freely without saving progress."
              : "Sign in / sign up is currently disabled by the admin. You can continue as a guest."}
          </p>
        </section>

        <aside className="hero-panel" aria-label="Platform highlights">
          <div className="feature-item">
            <div className="feature-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polygon points="6 3 20 12 6 21 6 3" />
              </svg>
            </div>
            <div>
              <h3>Curated Subject Videos</h3>
              <p>Watch organised lectures exam-by-exam with an embedded player.</p>
            </div>
          </div>

          <div className="feature-item">
            <div className="feature-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="9" />
                <path d="M9 12l2 2 4-4" />
              </svg>
            </div>
            <div>
              <h3>Server-Graded MCQ Engine</h3>
              <p>One question at a time with optional timer, correct keys, and explanations.</p>
            </div>
          </div>

          <div className="feature-item">
            <div className="feature-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" />
                <path d="M14 2v6h6" />
                <path d="M8 13h8" />
                <path d="M8 17h5" />
              </svg>
            </div>
            <div>
              <h3>Private PDF Notes</h3>
              <p>Preview and download study PDFs securely via short-lived signed links.</p>
            </div>
          </div>
        </aside>
      </main>

      <Footer />
    </div>
  );
}
