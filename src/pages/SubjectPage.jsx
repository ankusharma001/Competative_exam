import { useCallback, useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { supabase } from "../lib/supabaseClient.js";
import { Breadcrumbs } from "../components/Breadcrumbs.jsx";
import { Layout } from "../components/Layout.jsx";
import { ConfigNotice, EmptyState, ErrorState, LoadingState } from "../components/States.jsx";
import { VideosTab } from "../components/subject/VideosTab.jsx";
import { McqTab } from "../components/subject/McqTab.jsx";
import { NotesTab } from "../components/subject/NotesTab.jsx";

const VALID_TABS = ["videos", "mcqs", "notes"];

export function SubjectPage() {
  const { subjectId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const paramTab = searchParams.get("tab");
  const activeTab = VALID_TABS.includes(paramTab) ? paramTab : "videos";

  const [subject, setSubject] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadSubject = useCallback(async () => {
    if (!supabase || !subjectId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");

    const { data, error: queryError } = await supabase
      .from("subjects")
      .select("id, name, exam_id, exams(id, name, category)")
      .eq("id", subjectId)
      .eq("is_published", true)
      .maybeSingle();

    if (queryError) {
      setError(queryError.message);
    } else if (data) {
      setSubject(data);
      const examName = data.exams?.name || "Exam";
      document.title = `${data.name} – ${examName} – ExamSetu`;
    } else {
      setSubject(null);
    }
    setLoading(false);
  }, [subjectId]);

  useEffect(() => {
    loadSubject();
  }, [loadSubject]);

  const setTab = (tab) => {
    setSearchParams({ tab }, { replace: true });
  };

  const examName = subject?.exams?.name || "Exam";
  const examId = subject?.exams?.id || subject?.exam_id;

  return (
    <Layout>
      <Breadcrumbs
        items={
          subject
            ? [
                { label: "Exams", to: "/exams" },
                { label: examName, to: `/exam/${encodeURIComponent(examId)}` },
                { label: subject.name }
              ]
            : [
                { label: "Exams", to: "/exams" },
                { label: loading ? "Loading..." : "Unavailable" }
              ]
        }
      />

      {subject && (
        <div className="page-header">
          <span className="badge" style={{ marginBottom: "0.6rem" }}>
            {examName}
          </span>
          <h1>{subject.name}</h1>
          <p className="page-subtitle">Switch between Videos, MCQs, and downloadable PDF notes.</p>
        </div>
      )}

      {!supabase ? (
        <ConfigNotice />
      ) : loading ? (
        <LoadingState label="Loading subject..." />
      ) : error ? (
        <ErrorState title="Could not load subject" message={error} onRetry={loadSubject} />
      ) : !subject ? (
        <EmptyState
          title="Subject not found"
          message="This subject may be unpublished or removed."
          action={
            <Link to="/exams" className="btn btn-secondary btn-sm">
              Back to exams
            </Link>
          }
        />
      ) : (
        <>
          <div className="tabs" role="tablist" aria-label="Study material type">
            <button
              type="button"
              className="tab-btn"
              role="tab"
              aria-selected={activeTab === "videos"}
              onClick={() => setTab("videos")}
            >
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <polygon points="6 3 20 12 6 21 6 3" />
              </svg>
              Videos
            </button>
            <button
              type="button"
              className="tab-btn"
              role="tab"
              aria-selected={activeTab === "mcqs"}
              onClick={() => setTab("mcqs")}
            >
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="9" />
                <path d="M9 12l2 2 4-4" />
              </svg>
              MCQs
            </button>
            <button
              type="button"
              className="tab-btn"
              role="tab"
              aria-selected={activeTab === "notes"}
              onClick={() => setTab("notes")}
            >
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" />
                <path d="M14 2v6h6" />
              </svg>
              Notes / PDF
            </button>
          </div>

          <section role="tabpanel" aria-live="polite">
            {activeTab === "videos" && <VideosTab subjectId={subject.id} />}
            {activeTab === "mcqs" && <McqTab subject={subject} />}
            {activeTab === "notes" && <NotesTab subjectId={subject.id} />}
          </section>
        </>
      )}
    </Layout>
  );
}
