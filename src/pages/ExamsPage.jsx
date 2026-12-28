import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext.jsx";
import { supabase } from "../lib/supabaseClient.js";
import { Breadcrumbs } from "../components/Breadcrumbs.jsx";
import { Layout } from "../components/Layout.jsx";
import { ConfigNotice, EmptyState, ErrorState, LoadingState } from "../components/States.jsx";

export function ExamsPage() {
  const { isAuthenticated } = useAuth();
  const [exams, setExams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState("All");

  const loadExams = useCallback(async () => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    const { data, error: queryError } = await supabase
      .from("exams")
      .select("id, name, category, description, sort_order, is_published")
      .eq("is_published", true)
      .order("sort_order", { ascending: true })
      .order("name", { ascending: true });

    if (queryError) {
      setError(queryError.message);
    } else {
      setExams(data || []);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    document.title = "Exams – ExamSetu";
    loadExams();
  }, [loadExams]);

  const categories = useMemo(() => {
    return ["All", ...new Set(exams.map((exam) => exam.category).filter(Boolean))];
  }, [exams]);

  const filteredExams = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return exams.filter((exam) => {
      const matchesCat = activeCategory === "All" || exam.category === activeCategory;
      const matchesQuery =
        !q ||
        exam.name.toLowerCase().includes(q) ||
        (exam.category || "").toLowerCase().includes(q) ||
        (exam.description || "").toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });
  }, [exams, searchQuery, activeCategory]);

  return (
    <Layout>
      <Breadcrumbs items={[{ label: "Home", to: "/exams" }, { label: "Exams" }]} />

      <div className="page-header">
        <h1>Explore Exams</h1>
        <p className="page-subtitle">Search or filter by category to choose an exam and view its subjects.</p>
      </div>

      {!isAuthenticated && (
        <div className="notice notice-info">
          You are browsing as a guest. You can watch videos, read notes, and practise MCQs, but scores and bookmarks will not be saved until you log in with Google.
        </div>
      )}

      <section className="toolbar" aria-label="Search and filter exams">
        <div className="search-box">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.3-4.3" />
          </svg>
          <label htmlFor="exam-search" className="sr-only">
            Search exams
          </label>
          <input
            id="exam-search"
            type="search"
            className="input"
            placeholder="Search exams by name, category, or description..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </section>

      {categories.length > 1 && (
        <div className="chip-row" style={{ marginBottom: "1.25rem" }} role="group" aria-label="Exam category filters">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              className={`chip ${cat === activeCategory ? "active" : ""}`}
              aria-pressed={cat === activeCategory}
              onClick={() => setActiveCategory(cat)}
            >
              {cat}
            </button>
          ))}
        </div>
      )}

      <section aria-live="polite">
        {!supabase ? (
          <ConfigNotice />
        ) : loading ? (
          <LoadingState label="Loading exams..." />
        ) : error ? (
          <ErrorState title="Could not load exams" message={error} onRetry={loadExams} />
        ) : exams.length === 0 ? (
          <EmptyState title="No exams published yet" message="Check back once exams are published in Supabase." />
        ) : filteredExams.length === 0 ? (
          <EmptyState
            title="No matching exams"
            message="Try a different search term or reset the category filter."
            action={
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  setActiveCategory("All");
                  setSearchQuery("");
                }}
              >
                Clear filters
              </button>
            }
          />
        ) : (
          <div className="list-stack">
            {filteredExams.map((exam) => (
              <Link key={exam.id} to={`/exam/${encodeURIComponent(exam.id)}`} className="list-row">
                <div className="list-row-main">
                  <div className="list-row-icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
                      <path d="M6 12v5c3 3 9 3 12 0v-5" />
                    </svg>
                  </div>
                  <div className="list-row-body">
                    <h2 className="list-row-title">{exam.name}</h2>
                    <p className="list-row-desc">
                      {exam.category} &middot; {exam.description || "View subjects, videos, MCQ practice, and PDF notes."}
                    </p>
                  </div>
                </div>
                <div className="list-row-actions">
                  <span className="pill-cta">
                    View subjects <span aria-hidden="true">&rarr;</span>
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </Layout>
  );
}
