import { useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext.jsx";
import { useTheme } from "../contexts/ThemeContext.jsx";
import { useToast } from "../contexts/ToastContext.jsx";

export function ThemeIcon({ theme }) {
  if (theme === "dark") {
    return (
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2" />
        <path d="M12 20v2" />
        <path d="m4.93 4.93 1.41 1.41" />
        <path d="m17.66 17.66 1.41 1.41" />
        <path d="M2 12h2" />
        <path d="M20 12h2" />
        <path d="m6.34 17.66-1.41 1.41" />
        <path d="m19.07 4.93-1.41 1.41" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
    </svg>
  );
}

export function Footer() {
  const year = new Date().getFullYear();
  return (
    <footer className="site-footer">
      <div className="footer-inner">
        <p>ExamSetu &copy; {year} &middot; Indian Competitive Exam Preparation</p>
        <p className="footer-note">Verify exam subjects and syllabi against official exam notifications.</p>
      </div>
    </footer>
  );
}

export function Layout({ children }) {
  const { theme, toggleTheme } = useTheme();
  const { isAuthenticated, isAdmin, authEnabled, user, profile, signInWithGoogle, signOut } = useAuth();
  const { showToast } = useToast();
  const [menuOpen, setMenuOpen] = useState(false);
  const [busyAuth, setBusyAuth] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const displayName = profile?.full_name || user?.user_metadata?.full_name || user?.email || "Learner";
  const initial = displayName.trim().charAt(0).toUpperCase() || "L";
  const avatarUrl = profile?.avatar_url || user?.user_metadata?.avatar_url || "";

  const handleLogin = async () => {
    setBusyAuth(true);
    try {
      await signInWithGoogle(`${location.pathname}${location.search}`);
    } catch (err) {
      showToast(err.message || "Could not start Google login.", "error");
      setBusyAuth(false);
    }
  };

  const handleLogout = async () => {
    setBusyAuth(true);
    await signOut();
    setBusyAuth(false);
    navigate("/");
  };

  return (
    <div className="app-shell">
      <a href="#main" className="skip-link">
        Skip to main content
      </a>

      <header className="site-header">
        <div className="header-inner">
          <Link to="/exams" className="brand" aria-label="ExamSetu Home">
            <span className="brand-mark" aria-hidden="true">
              ES
            </span>
            <span className="brand-text">ExamSetu</span>
          </Link>

          <button
            type="button"
            className="icon-btn nav-menu-toggle"
            aria-expanded={menuOpen}
            aria-controls="site-nav-links"
            aria-label="Toggle navigation menu"
            onClick={() => setMenuOpen((prev) => !prev)}
          >
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M4 6h16" />
              <path d="M4 12h16" />
              <path d="M4 18h16" />
            </svg>
          </button>

          <nav id="site-nav-links" className={`nav-links ${menuOpen ? "open" : ""}`} aria-label="Primary navigation">
            <NavLink to="/exams" className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`} onClick={() => setMenuOpen(false)}>
              Exams
            </NavLink>

            {isAuthenticated ? (
              <>
                <NavLink to="/profile" className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`} onClick={() => setMenuOpen(false)}>
                  History
                </NavLink>
                {isAdmin && (
                  <NavLink to="/admin" className={({ isActive }) => `nav-link nav-admin ${isActive ? "active" : ""}`} onClick={() => setMenuOpen(false)}>
                    Admin Dashboard
                  </NavLink>
                )}
                <div className="user-chip" title={displayName}>
                  {avatarUrl ? (
                    <img src={avatarUrl} alt="" className="avatar-img" referrerPolicy="no-referrer" />
                  ) : (
                    <span className="avatar-fallback" aria-hidden="true">
                      {initial}
                    </span>
                  )}
                  <span className="user-name">{displayName.split(" ")[0]}</span>
                  {isAdmin && <span className="badge badge-success">Admin</span>}
                </div>
                <button type="button" className="btn btn-ghost btn-sm" onClick={handleLogout} disabled={busyAuth}>
                  Logout
                </button>
              </>
            ) : (
              <>
                <span className="badge badge-guest">Guest Mode</span>
                {authEnabled && (
                  <button type="button" className="btn btn-primary btn-sm" onClick={handleLogin} disabled={busyAuth}>
                    Login
                  </button>
                )}
              </>
            )}

            <button
              type="button"
              className="icon-btn"
              onClick={toggleTheme}
              aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              title="Toggle theme"
            >
              <ThemeIcon theme={theme} />
            </button>
          </nav>
        </div>
      </header>

      <main id="main" className="main-content">
        {children}
      </main>

      <Footer />
    </div>
  );
}
