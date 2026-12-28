import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { supabase } from "../lib/supabaseClient.js";
import { Breadcrumbs } from "../components/Breadcrumbs.jsx";
import { Layout } from "../components/Layout.jsx";
import { ConfigNotice, EmptyState, ErrorState, LoadingState } from "../components/States.jsx";

export function ExamPage() {
  const { examId } = useParams();
  const [exam, setExam] = useState(null);
  const [subjects, setSubjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadData = useCallback(async () => {
    if (!supabase || !examId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");

    const { data: examData, error: examError } = await supabase
      .from("exams")
      .select("id, name, category, description, is_published")
      .eq("id", examId)
      .eq("is_published", true)
      .maybeSingle();

    if (examError) {
      setError(examError.message);
      setLoading(false);
      return;
    }

    if (!examData) {
      setExam(null);
      setSubjects([]);
      setLoading(false);
      return;
    }

    setExam(examData);
    document.title = `${examData.name} – ExamSetu`;

    const { data: subjectsData, error: subjectsError } = await supabase
      .from("subjects")
      .select("id, exam_id, name, sort_order, is_published")
      .eq("exam_id", examData.id)
      .eq("is_published", true)
      .order("sort_order", { ascending: true })
      .order("name", { ascending: true });

    if (subjectsError) {
      setError(subjectsError.message);
    } else {
      setSubjects(subjectsData || []);
    }
    setLoading(false);
  }, [examId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  return (
    <Layout>
      <Breadcrumbs
        items={[
          { label: "Exams", to: "/exams" },
          { label: exam ? exam.name : loading ? "Loading..." : "Unavailable" }
        ]}
      />

      {exam && (
        <div className="page-header">
          <span className="badge" style={{ marginBottom: "0.6rem" }}>
            {exam.category}
          </span>
          <h1>{exam.name}</h1>
          <p className="page-subtitle">
            {exam.description || "Select a subject below to explore videos, MCQs, and downloadable PDF notes."}
          </p>
        </div>
      )}

      <section aria-live="polite">
        {!supabase ? (
          <ConfigNotice />
        ) : loading ? (
          <LoadingState label="Loading subjects..." />
        ) : error ? (
          <ErrorState title="Could not load exam" message={error} onRetry={loadData} />
        ) : !exam ? (
          <EmptyState
            title="Exam not found"
            message="This exam may be unpublished or removed."
            action={
              <Link to="/exams" className="btn btn-secondary btn-sm">
                Back to exams
              </Link>
            }
          />
        ) : subjects.length === 0 ? (
          <EmptyState
            title="No subjects published yet"
            message="Subjects for this exam will appear here once published."
            action={
              <Link to="/exams" className="btn btn-secondary btn-sm">
                Browse other exams
              </Link>
            }
          />
        ) : (
          <div className="list-stack">
            {subjects.map((subject, idx) => (
              <Link key={subject.id} to={`/subject/${encodeURIComponent(subject.id)}`} className="list-row">
                <div className="list-row-main">
                  <div className="list-row-icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" />
                    </svg>
                  </div>
                  <div className="list-row-body">
                    <h2 className="list-row-title">{subject.name}</h2>
                    <p className="list-row-desc">Subject {idx + 1} &middot; Videos &middot; MCQs &middot; Notes / PDF</p>
                  </div>
                </div>
                <div className="list-row-actions">
                  <span className="pill-cta">
                    Open subject <span aria-hidden="true">&rarr;</span>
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
