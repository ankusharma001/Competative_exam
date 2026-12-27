import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext.jsx";
import { useToast } from "../contexts/ToastContext.jsx";
import { supabase } from "../lib/supabaseClient.js";
import { formatDate } from "../lib/utils.js";
import { Breadcrumbs } from "../components/Breadcrumbs.jsx";
import { Layout } from "../components/Layout.jsx";
import { ConfigNotice, EmptyState, ErrorState, LoadingState } from "../components/States.jsx";

export function ProfilePage() {
  const { isAuthenticated, user, signInWithGoogle } = useAuth();
  const { showToast } = useToast();
  const [attempts, setAttempts] = useState([]);
  const [bookmarks, setBookmarks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [removingId, setRemovingId] = useState("");

  const loadData = useCallback(async () => {
    if (!supabase || !isAuthenticated || !user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");

    const [attemptsRes, bookmarksRes] = await Promise.all([
      supabase
        .from("attempts")
        .select("id, score, total, created_at, subject_id, subjects(id, name, exams(name))")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(100),
      supabase
        .from("bookmarks")
        .select("question_id, created_at, questions(id, question, options, subject_id, subjects(name, exams(name)))")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(100)
    ]);

    if (attemptsRes.error) {
      setError(attemptsRes.error.message);
      setLoading(false);
      return;
    }
    if (bookmarksRes.error) {
      setError(bookmarksRes.error.message);
      setLoading(false);
      return;
    }

    setAttempts(attemptsRes.data || []);
    setBookmarks((bookmarksRes.data || []).filter((item) => item.questions));
    setLoading(false);
  }, [isAuthenticated, user]);

  useEffect(() => {
    document.title = "My Progress – ExamSetu";
    loadData();
  }, [loadData]);

  const avgPct = useMemo(() => {
    if (attempts.length === 0) {
      return 0;
    }
    const sum = attempts.reduce((acc, a) => acc + (a.total > 0 ? (a.score / a.total) * 100 : 0), 0);
    return Math.round(sum / attempts.length);
  }, [attempts]);

  const handleRemoveBookmark = async (questionId) => {
    setRemovingId(questionId);
    const { error: delError } = await supabase
      .from("bookmarks")
      .delete()
      .eq("user_id", user.id)
      .eq("question_id", questionId);
    setRemovingId("");
    if (delError) {
      showToast(delError.message || "Could not remove bookmark.", "error");
      return;
    }
    setBookmarks((prev) => prev.filter((item) => item.question_id !== questionId));
    showToast("Bookmark removed.", "info");
  };

  return (
    <Layout>
      <Breadcrumbs items={[{ label: "Exams", to: "/exams" }, { label: "My Progress" }]} />

      <div className="page-header">
        <h1>My Progress</h1>
        <p className="page-subtitle">Review your saved quiz attempts and bookmarked questions.</p>
      </div>

      {!supabase ? (
        <ConfigNotice />
      ) : !isAuthenticated ? (
        <div className="state-box">
          <p className="state-title">Sign in to view saved progress</p>
          <p className="state-message">Attempt history and bookmarked questions are saved for Google-authenticated accounts.</p>
          <div className="state-actions inline-flex-row">
            <button
              type="button"
              className="btn btn-primary"
              onClick={async () => {
                try {
                  await signInWithGoogle("/profile");
                } catch (err) {
                  showToast(err.message || "Could not start Google login.", "error");
                }
              }}
            >
              Login with Google
            </button>
            <Link to="/exams" className="btn btn-secondary">
              Browse Exams
            </Link>
          </div>
        </div>
      ) : loading ? (
        <LoadingState label="Loading your history and bookmarks..." />
      ) : error ? (
        <ErrorState title="Could not load progress" message={error} onRetry={loadData} />
      ) : (
        <>
          <div className="result-summary" style={{ marginTop: 0 }}>
            <div className="stat-tile">
              <div className="stat-value">{attempts.length}</div>
              <div className="stat-label">Saved Attempts</div>
            </div>
            <div className="stat-tile">
              <div className="stat-value">{avgPct}%</div>
              <div className="stat-label">Average Score</div>
            </div>
            <div className="stat-tile">
              <div className="stat-value">{bookmarks.length}</div>
              <div className="stat-label">Bookmarked MCQs</div>
            </div>
          </div>

          <section style={{ marginTop: "1.75rem" }}>
            <h2 style={{ margin: "0 0 0.85rem" }}>Attempt History</h2>
            {attempts.length === 0 ? (
              <EmptyState
                title="No quiz attempts yet"
                message="Complete an MCQ quiz on any subject to see your saved score here."
                action={
                  <Link to="/exams" className="btn btn-primary btn-sm">
                    Explore Exams
                  </Link>
                }
              />
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Exam</th>
                      <th>Subject</th>
                      <th>Score</th>
                      <th>Accuracy</th>
                      <th>Date</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {attempts.map((row) => {
                      const pct = row.total > 0 ? Math.round((row.score / row.total) * 100) : 0;
                      const badgeClass = pct >= 70 ? "badge-success" : pct >= 40 ? "badge-guest" : "badge-danger";
                      return (
                        <tr key={row.id}>
                          <td>{row.subjects?.exams?.name || "—"}</td>
                          <td>{row.subjects?.name || "—"}</td>
                          <td>
                            <strong>
                              {row.score} / {row.total}
                            </strong>
                          </td>
                          <td>
                            <span className={`badge ${badgeClass}`}>{pct}%</span>
                          </td>
                          <td>{formatDate(row.created_at)}</td>
                          <td>
                            <Link to={`/subject/${encodeURIComponent(row.subject_id)}?tab=mcqs`} className="btn btn-secondary btn-sm">
                              Practise
                            </Link>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section style={{ marginTop: "2rem" }}>
            <h2 style={{ margin: "0 0 0.85rem" }}>Bookmarked Questions</h2>
            {bookmarks.length === 0 ? (
              <EmptyState
                title="No bookmarked questions yet"
                message="Click the Save button on any MCQ to bookmark it for revision."
              />
            ) : (
              bookmarks.map((item) => {
                const q = item.questions;
                const options = Array.isArray(q.options) ? q.options : [];
                return (
                  <article key={item.question_id} className="card" style={{ marginBottom: "0.85rem" }}>
                    <div className="inline-flex-row" style={{ justifyContent: "space-between", marginBottom: "0.5rem" }}>
                      <span className="badge badge-muted">
                        {q.subjects?.exams?.name || "Exam"} &middot; {q.subjects?.name || "Subject"}
                      </span>
                      <div className="inline-flex-row">
                        <Link to={`/subject/${encodeURIComponent(q.subject_id)}?tab=mcqs`} className="btn btn-secondary btn-sm">
                          Open Quiz
                        </Link>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          disabled={removingId === item.question_id}
                          onClick={() => handleRemoveBookmark(item.question_id)}
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                    <p className="mcq-question-text" style={{ fontSize: "1rem", marginBottom: "0.5rem" }}>
                      {q.question}
                    </p>
                    <ul style={{ margin: 0, paddingLeft: "1.25rem", color: "var(--text-muted)", fontSize: "0.9rem" }}>
                      {options.map((opt, idx) => (
                        <li key={idx}>{opt}</li>
                      ))}
                    </ul>
                  </article>
                );
              })
            )}
          </section>
        </>
      )}
    </Layout>
  );
}
