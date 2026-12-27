import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext.jsx";
import { useToast } from "../../contexts/ToastContext.jsx";
import { supabase } from "../../lib/supabaseClient.js";
import { formatDuration, optionLetter } from "../../lib/utils.js";
import { ConfirmModal } from "../ConfirmModal.jsx";
import { EmptyState, ErrorState, LoadingState } from "../States.jsx";

function BookmarkIcon({ filled }) {
  return (
    <svg viewBox="0 0 24 24" width="15" height="15" fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
    </svg>
  );
}

export function McqTab({ subject }) {
  const { isAuthenticated, user } = useAuth();
  const { showToast } = useToast();

  const [questions, setQuestions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [bookmarkedIds, setBookmarkedIds] = useState(() => new Set());

  const [phase, setPhase] = useState("setup");
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState({});
  const [timerEnabled, setTimerEnabled] = useState(false);
  const [timerMinutes, setTimerMinutes] = useState(10);
  const [remainingSeconds, setRemainingSeconds] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [resultData, setResultData] = useState(null);
  const [confirmSubmitOpen, setConfirmSubmitOpen] = useState(false);

  const answersRef = useRef(answers);
  answersRef.current = answers;

  const loadQuestions = useCallback(async () => {
    setLoading(true);
    setError("");
    const { data, error: queryError } = await supabase
      .from("questions")
      .select("id, question, options, sort_order")
      .eq("subject_id", subject.id)
      .eq("is_published", true)
      .order("sort_order", { ascending: true })
      .order("id", { ascending: true });

    if (queryError) {
      setError(queryError.message);
      setLoading(false);
      return;
    }

    const rows = data || [];
    setQuestions(rows);
    setTimerMinutes(Math.max(1, rows.length));

    if (isAuthenticated && user && rows.length > 0) {
      const { data: bookmarkRows } = await supabase
        .from("bookmarks")
        .select("question_id")
        .eq("user_id", user.id)
        .in(
          "question_id",
          rows.map((q) => q.id)
        );
      setBookmarkedIds(new Set((bookmarkRows || []).map((row) => row.question_id)));
    } else {
      setBookmarkedIds(new Set());
    }
    setLoading(false);
  }, [subject.id, isAuthenticated, user]);

  useEffect(() => {
    loadQuestions();
  }, [loadQuestions]);

  const executeSubmit = useCallback(async () => {
    if (submitting) {
      return;
    }
    setConfirmSubmitOpen(false);
    setSubmitting(true);

    const pAnswers = {};
    Object.entries(answersRef.current).forEach(([qId, optIdx]) => {
      if (Number.isInteger(optIdx) && optIdx >= 0) {
        pAnswers[qId] = optIdx;
      }
    });

    const { data, error: rpcError } = await supabase.rpc("submit_quiz", {
      p_subject_id: subject.id,
      p_answers: pAnswers
    });

    setSubmitting(false);
    if (rpcError) {
      showToast(rpcError.message || "Could not grade quiz.", "error");
      return;
    }
    setResultData(data);
    setPhase("results");
  }, [submitting, subject.id, showToast]);

  useEffect(() => {
    if (phase !== "quiz" || !timerEnabled) {
      return undefined;
    }
    const intervalId = window.setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          window.clearInterval(intervalId);
          showToast("Time is up! Submitting your quiz.", "info");
          executeSubmit();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(intervalId);
  }, [phase, timerEnabled, executeSubmit, showToast]);

  const toggleBookmark = async (questionId) => {
    if (!isAuthenticated || !user) {
      showToast("Log in with Google to bookmark questions.", "info");
      return;
    }
    const isSaved = bookmarkedIds.has(questionId);
    if (isSaved) {
      const { error: delError } = await supabase
        .from("bookmarks")
        .delete()
        .eq("user_id", user.id)
        .eq("question_id", questionId);
      if (delError) {
        showToast(delError.message || "Could not remove bookmark.", "error");
        return;
      }
      setBookmarkedIds((prev) => {
        const next = new Set(prev);
        next.delete(questionId);
        return next;
      });
      showToast("Bookmark removed.", "info");
    } else {
      const { error: insError } = await supabase
        .from("bookmarks")
        .insert({ user_id: user.id, question_id: questionId });
      if (insError) {
        showToast(insError.message || "Could not save bookmark.", "error");
        return;
      }
      setBookmarkedIds((prev) => {
        const next = new Set(prev);
        next.add(questionId);
        return next;
      });
      showToast("Question bookmarked.", "success");
    }
  };

  const resultsById = useMemo(() => {
    const list = Array.isArray(resultData?.results) ? resultData.results : [];
    return new Map(list.map((item) => [item.question_id, item]));
  }, [resultData]);

  if (loading) {
    return <LoadingState label="Loading MCQs..." />;
  }

  if (error) {
    return <ErrorState title="Could not load questions" message={error} onRetry={loadQuestions} />;
  }

  if (questions.length === 0) {
    return <EmptyState title="No MCQs available yet" message="Practice questions for this subject will appear here once published." />;
  }

  if (phase === "setup") {
    return (
      <div className="card mcq-card">
        <span className="badge">Practice Quiz</span>
        <h2 className="card-title" style={{ marginTop: "0.65rem", fontSize: "1.35rem" }}>
          {subject.name} &ndash; MCQs
        </h2>
        <p className="card-desc" style={{ marginTop: "0.35rem" }}>
          {questions.length} question{questions.length === 1 ? "" : "s"} &middot; One question at a time &middot; Instant score and explanations after submitting.
        </p>

        {isAuthenticated ? (
          <div className="notice notice-info" style={{ marginTop: "1rem" }}>
            Your score will be saved to your attempt history when you submit.
          </div>
        ) : (
          <div className="notice notice-warning" style={{ marginTop: "1rem" }}>
            Guest mode: you can practise freely, but scores and bookmarks are not saved.
          </div>
        )}

        <div
          className="form-grid"
          style={{
            marginTop: "1.25rem",
            padding: "1rem",
            border: "1px solid var(--border)",
            borderRadius: "var(--radius-sm)",
            background: "var(--surface-alt)"
          }}
        >
          <label className="checkbox-row">
            <input type="checkbox" checked={timerEnabled} onChange={(e) => setTimerEnabled(e.target.checked)} />
            Enable optional timer
          </label>
          {timerEnabled && (
            <div className="field">
              <label htmlFor="mcq-timer-minutes">Duration (minutes)</label>
              <input
                id="mcq-timer-minutes"
                type="number"
                className="input"
                min="1"
                max="180"
                style={{ maxWidth: "140px" }}
                value={timerMinutes}
                onChange={(e) => {
                  const val = Number.parseInt(e.target.value, 10);
                  setTimerMinutes(Number.isFinite(val) && val >= 1 ? Math.min(180, val) : 1);
                }}
              />
            </div>
          )}
        </div>

        <div className="inline-flex-row" style={{ marginTop: "1.25rem" }}>
          <button
            type="button"
            className="btn btn-primary btn-lg"
            onClick={() => {
              const safeMins = Number.isFinite(timerMinutes) && timerMinutes >= 1 ? Math.min(180, timerMinutes) : 1;
              setRemainingSeconds(safeMins * 60);
              setAnswers({});
              setCurrentIndex(0);
              setResultData(null);
              setPhase("quiz");
            }}
          >
            Start Quiz
          </button>
        </div>
      </div>
    );
  }

  if (phase === "quiz") {
    const q = questions[currentIndex];
    const options = Array.isArray(q.options) ? q.options : [];
    const selectedOpt = answers[q.id];
    const answeredCount = Object.keys(answers).length;
    const unansweredCount = questions.length - answeredCount;
    const progressPct = Math.round(((currentIndex + 1) / questions.length) * 100);
    const isSaved = bookmarkedIds.has(q.id);

    const handleRequestSubmit = () => {
      if (unansweredCount > 0) {
        setConfirmSubmitOpen(true);
      } else {
        executeSubmit();
      }
    };

    return (
      <>
        <div className="card mcq-card">
          <div className="mcq-topbar">
            <div>
              <span className="badge">
                Question {currentIndex + 1} of {questions.length}
              </span>
              <span className="badge badge-muted" style={{ marginLeft: "0.35rem" }}>
                Answered {answeredCount}/{questions.length}
              </span>
            </div>
            <div className="inline-flex-row">
              {timerEnabled && (
                <span className={`timer-pill ${remainingSeconds <= 60 ? "urgent" : ""}`} aria-live="off">
                  <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                    <circle cx="12" cy="12" r="9" />
                    <path d="M12 7v5l3 2" />
                  </svg>
                  <span>{formatDuration(remainingSeconds)}</span>
                </span>
              )}
              <button
                type="button"
                className={`bookmark-btn ${isSaved ? "active" : ""}`}
                aria-pressed={isSaved}
                title={isAuthenticated ? "Bookmark this question" : "Log in to bookmark"}
                onClick={() => toggleBookmark(q.id)}
              >
                <BookmarkIcon filled={isSaved} />
                <span>{isSaved ? "Saved" : "Save"}</span>
              </button>
            </div>
          </div>

          <div className="progress-track" aria-hidden="true">
            <div className="progress-fill" style={{ width: `${progressPct}%` }} />
          </div>

          <h2 className="mcq-question-text">{q.question}</h2>

          <div className="option-list" role="radiogroup" aria-label="Answer options">
            {options.map((opt, idx) => (
              <button
                key={idx}
                type="button"
                className={`option-btn ${selectedOpt === idx ? "selected" : ""}`}
                role="radio"
                aria-checked={selectedOpt === idx}
                onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: idx }))}
              >
                <span className="option-letter">{optionLetter(idx)}</span>
                <span>{opt}</span>
              </button>
            ))}
          </div>

          <div className="mcq-nav-row">
            <div className="inline-flex-row">
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={currentIndex === 0}
                onClick={() => setCurrentIndex((prev) => Math.max(0, prev - 1))}
              >
                &larr; Previous
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                disabled={selectedOpt === undefined}
                onClick={() =>
                  setAnswers((prev) => {
                    const next = { ...prev };
                    delete next[q.id];
                    return next;
                  })
                }
              >
                Clear
              </button>
            </div>
            <div className="inline-flex-row">
              {currentIndex < questions.length - 1 && (
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => setCurrentIndex((prev) => Math.min(questions.length - 1, prev + 1))}
                >
                  Next &rarr;
                </button>
              )}
              <button type="button" className="btn btn-primary btn-sm" disabled={submitting} onClick={handleRequestSubmit}>
                {submitting ? "Submitting..." : "Submit Quiz"}
              </button>
            </div>
          </div>

          <div className="mcq-dots" aria-label="Jump to question">
            {questions.map((item, idx) => {
              const classes = ["mcq-dot"];
              if (answers[item.id] !== undefined) {
                classes.push("answered");
              }
              if (idx === currentIndex) {
                classes.push("current");
              }
              return (
                <button
                  key={item.id}
                  type="button"
                  className={classes.join(" ")}
                  aria-label={`Question ${idx + 1}`}
                  onClick={() => setCurrentIndex(idx)}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>
        </div>

        <ConfirmModal
          open={confirmSubmitOpen}
          title="Submit quiz?"
          message={`You have ${unansweredCount} unanswered question${unansweredCount === 1 ? "" : "s"}. Do you want to submit now?`}
          confirmLabel="Submit quiz"
          cancelLabel="Keep practising"
          danger={false}
          busy={submitting}
          onConfirm={executeSubmit}
          onCancel={() => setConfirmSubmitOpen(false)}
        />
      </>
    );
  }

  const score = Number(resultData?.score ?? 0);
  const total = Number(resultData?.total ?? 0);
  const percentage = total > 0 ? Math.round((score / total) * 100) : 0;

  let wrongCount = 0;
  let unansweredCount = 0;
  questions.forEach((q) => {
    const key = resultsById.get(q.id);
    if (!key) {
      return;
    }
    const chosen = answers[q.id];
    if (chosen === undefined) {
      unansweredCount += 1;
    } else if (chosen !== key.correct_index) {
      wrongCount += 1;
    }
  });

  return (
    <div className="mcq-card">
      <div className="card" style={{ marginBottom: "1.5rem" }}>
        <span className="badge badge-success">Quiz Completed</span>
        <h2 className="card-title" style={{ marginTop: "0.6rem", fontSize: "1.45rem" }}>
          Your Result: {score} / {total} ({percentage}%)
        </h2>
        <p className="card-desc" style={{ marginTop: "0.3rem" }}>
          {isAuthenticated
            ? "This attempt has been saved to your history."
            : "Guest mode: this score was not saved. Log in with Google to track attempts."}
        </p>

        <div className="result-summary">
          <div className="stat-tile">
            <div className="stat-value" style={{ color: "var(--success)" }}>
              {score}
            </div>
            <div className="stat-label">Correct</div>
          </div>
          <div className="stat-tile">
            <div className="stat-value" style={{ color: "var(--danger)" }}>
              {wrongCount}
            </div>
            <div className="stat-label">Wrong</div>
          </div>
          <div className="stat-tile">
            <div className="stat-value" style={{ color: "var(--accent)" }}>
              {unansweredCount}
            </div>
            <div className="stat-label">Unanswered</div>
          </div>
          <div className="stat-tile">
            <div className="stat-value">{percentage}%</div>
            <div className="stat-label">Accuracy</div>
          </div>
        </div>

        <div className="inline-flex-row">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              setPhase("setup");
              setAnswers({});
              setCurrentIndex(0);
              setResultData(null);
            }}
          >
            Retake Quiz
          </button>
          {isAuthenticated && (
            <Link to="/profile" className="btn btn-secondary">
              View Attempt History
            </Link>
          )}
        </div>
      </div>

      <h3 style={{ margin: "0 0 0.85rem" }}>Answer Review &amp; Explanations</h3>
      {questions.map((q, idx) => {
        const key = resultsById.get(q.id);
        const options = Array.isArray(q.options) ? q.options : [];
        const chosen = answers[q.id];
        const isSaved = bookmarkedIds.has(q.id);

        let statusClass = "unanswered";
        let statusBadge = <span className="badge badge-guest">Unanswered</span>;
        if (!key) {
          statusClass = "unanswered";
          statusBadge = <span className="badge badge-muted">No answer key</span>;
        } else if (chosen !== undefined && chosen === key.correct_index) {
          statusClass = "correct";
          statusBadge = <span className="badge badge-success">Correct</span>;
        } else if (chosen !== undefined) {
          statusClass = "wrong";
          statusBadge = <span className="badge badge-danger">Wrong</span>;
        }

        return (
          <article key={q.id} className={`review-item ${statusClass}`}>
            <div className="inline-flex-row" style={{ justifyContent: "space-between", marginBottom: "0.6rem" }}>
              <div className="inline-flex-row">
                <span className="badge badge-muted">Q{idx + 1}</span>
                {statusBadge}
              </div>
              <button
                type="button"
                className={`bookmark-btn ${isSaved ? "active" : ""}`}
                aria-pressed={isSaved}
                onClick={() => toggleBookmark(q.id)}
              >
                <BookmarkIcon filled={isSaved} />
                <span>{isSaved ? "Saved" : "Save"}</span>
              </button>
            </div>
            <p className="mcq-question-text" style={{ fontSize: "1rem", marginBottom: "0.65rem" }}>
              {q.question}
            </p>
            <div style={{ fontSize: "0.9rem", display: "flex", flexDirection: "column", gap: "0.25rem" }}>
              {chosen !== undefined ? (
                <div>
                  <strong>Your answer:</strong> {optionLetter(chosen)}. {options[chosen] ?? ""}
                </div>
              ) : (
                <div>
                  <strong>Your answer:</strong> Not answered
                </div>
              )}
              {key && (
                <div style={{ color: "var(--success)" }}>
                  <strong>Correct answer:</strong> {optionLetter(key.correct_index)}. {options[key.correct_index] ?? ""}
                </div>
              )}
            </div>
            {key?.explanation && (
              <div className="review-explanation">
                <strong>Explanation:</strong> {key.explanation}
              </div>
            )}
          </article>
        );
      })}
    </div>
  );
}
