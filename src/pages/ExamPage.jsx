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
          <div className="grid grid-3">
            {subjects.map((subject, idx) => (
              <Link key={subject.id} to={`/subject/${encodeURIComponent(subject.id)}`} className="card card-interactive">
                <span className="badge badge-muted">Subject {idx + 1}</span>
                <h2 className="card-title">{subject.name}</h2>
                <p className="card-desc">Videos &middot; MCQs &middot; Notes / PDF</p>
                <div className="card-footer-meta">
                  <span>Open subject</span>
                  <span aria-hidden="true">&rarr;</span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </Layout>
  );
}
