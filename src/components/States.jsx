export function LoadingState({ label = "Loading..." }) {
  return (
    <div className="state-box" role="status" aria-live="polite">
      <div className="spinner" aria-hidden="true" />
      <p className="state-title">{label}</p>
    </div>
  );
}

export function EmptyState({ title, message, action = null }) {
  return (
    <div className="state-box state-empty">
      <div className="state-icon" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M21 8v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8" />
          <path d="M3 8l2-4h14l2 4" />
          <path d="M10 12h4" />
        </svg>
      </div>
      <p className="state-title">{title}</p>
      {message && <p className="state-message">{message}</p>}
      {action && <div className="state-actions">{action}</div>}
    </div>
  );
}

export function ErrorState({ title, message, onRetry = null }) {
  return (
    <div className="state-box state-error" role="alert">
      <div className="state-icon" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="9" />
          <path d="M12 8v5" />
          <path d="M12 16h.01" />
        </svg>
      </div>
      <p className="state-title">{title}</p>
      {message && <p className="state-message">{message}</p>}
      {onRetry && (
        <div className="state-actions">
          <button type="button" className="btn btn-secondary" onClick={onRetry}>
            Try again
          </button>
        </div>
      )}
    </div>
  );
}

export function ConfigNotice() {
  return (
    <div className="state-box state-error" role="alert">
      <p className="state-title">Supabase configuration required</p>
      <p className="state-message">
        Add <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_PUBLISHABLE_KEY</code> in your <code>.env</code> file to load exams, sign in, and save progress.
      </p>
    </div>
  );
}
