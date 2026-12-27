import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext.jsx";
import { useToast } from "../contexts/ToastContext.jsx";
import { STORAGE_BUCKET } from "../lib/config.js";
import { parseMcqCsv, SAMPLE_MCQ_CSV } from "../lib/csv.js";
import { supabase } from "../lib/supabaseClient.js";
import { extractYouTubeId, formatDate, optionLetter } from "../lib/utils.js";
import { Breadcrumbs } from "../components/Breadcrumbs.jsx";
import { ConfirmModal } from "../components/ConfirmModal.jsx";
import { Layout } from "../components/Layout.jsx";
import { ConfigNotice, EmptyState, ErrorState, LoadingState } from "../components/States.jsx";

const ADMIN_TABS = [
  { id: "stats", label: "Usage Stats" },
  { id: "exams", label: "Exams" },
  { id: "subjects", label: "Subjects" },
  { id: "videos", label: "Videos" },
  { id: "questions", label: "MCQs" },
  { id: "csv", label: "Bulk CSV MCQs" },
  { id: "notes", label: "Notes / PDFs" }
];

export function AdminPage() {
  const { loading: authLoading, isAuthenticated, isAdmin, user, profile, authEnabled, setAuthEnabled } = useAuth();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState("stats");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [exams, setExams] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [videos, setVideos] = useState([]);
  const [questions, setQuestions] = useState([]);
  const [notes, setNotes] = useState([]);
  const [attempts, setAttempts] = useState([]);

  const [confirmState, setConfirmState] = useState({ open: false, title: "", message: "", onConfirm: null });
  const [confirmBusy, setConfirmBusy] = useState(false);

  const [examForm, setExamForm] = useState({ id: null, name: "", category: "", description: "", sort_order: 0, is_published: true });
  const [subjectForm, setSubjectForm] = useState({ id: null, exam_id: "", name: "", sort_order: 0, is_published: true });
  const [subjectFilterExam, setSubjectFilterExam] = useState("");

  const [videoForm, setVideoForm] = useState({ id: null, subject_id: "", title: "", youtube_id: "", sort_order: 0, is_published: true });
  const [videoFilterSubject, setVideoFilterSubject] = useState("");

  const [questionForm, setQuestionForm] = useState({
    id: null,
    subject_id: "",
    question: "",
    options: ["", "", "", ""],
    correct_index: 0,
    explanation: "",
    sort_order: 0,
    is_published: true
  });
  const [questionFilterSubject, setQuestionFilterSubject] = useState("");

  const [csvSubjectId, setCsvSubjectId] = useState("");
  const [csvPreview, setCsvPreview] = useState({ validRows: [], errors: [], fileName: "" });
  const [csvImporting, setCsvImporting] = useState(false);

  const [noteForm, setNoteForm] = useState({ id: null, subject_id: "", title: "", file_path: "", sort_order: 0, is_published: true });
  const [noteFile, setNoteFile] = useState(null);
  const [noteFilterSubject, setNoteFilterSubject] = useState("");

  const [saving, setSaving] = useState(false);

  const loadAllAdminData = useCallback(async () => {
    if (!supabase || !isAdmin) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");

    const [examsRes, subjectsRes, videosRes, questionsRes, notesRes, attemptsRes] = await Promise.all([
      supabase.from("exams").select("*").order("sort_order", { ascending: true }).order("name", { ascending: true }),
      supabase.from("subjects").select("*, exams(name)").order("sort_order", { ascending: true }).order("name", { ascending: true }),
      supabase.from("videos").select("*, subjects(name, exams(name))").order("sort_order", { ascending: true }).order("title", { ascending: true }),
      supabase
        .from("questions")
        .select("*, question_keys(correct_index, explanation), subjects(name, exams(name))")
        .order("sort_order", { ascending: true })
        .order("id", { ascending: true }),
      supabase.from("notes").select("*, subjects(name, exams(name))").order("sort_order", { ascending: true }).order("title", { ascending: true }),
      supabase
        .from("attempts")
        .select("id, user_id, subject_id, score, total, created_at, profiles(full_name), subjects(name, exams(name))")
        .order("created_at", { ascending: false })
        .limit(200)
    ]);

    const firstError =
      examsRes.error || subjectsRes.error || videosRes.error || questionsRes.error || notesRes.error || attemptsRes.error;
    if (firstError) {
      setError(firstError.message);
      setLoading(false);
      return;
    }

    const loadedExams = examsRes.data || [];
    const loadedSubjects = subjectsRes.data || [];

    setExams(loadedExams);
    setSubjects(loadedSubjects);
    setVideos(videosRes.data || []);
    setQuestions(questionsRes.data || []);
    setNotes(notesRes.data || []);
    setAttempts(attemptsRes.data || []);

    if (loadedExams.length > 0) {
      setSubjectForm((prev) => (prev.exam_id ? prev : { ...prev, exam_id: loadedExams[0].id }));
    }
    if (loadedSubjects.length > 0) {
      const firstSub = loadedSubjects[0].id;
      setVideoForm((prev) => (prev.subject_id ? prev : { ...prev, subject_id: firstSub }));
      setQuestionForm((prev) => (prev.subject_id ? prev : { ...prev, subject_id: firstSub }));
      setNoteForm((prev) => (prev.subject_id ? prev : { ...prev, subject_id: firstSub }));
      setCsvSubjectId((prev) => prev || firstSub);
    }

    setLoading(false);
  }, [isAdmin]);

  useEffect(() => {
    document.title = "Admin Dashboard – ExamSetu";
    if (!authLoading && isAdmin) {
      loadAllAdminData();
    } else if (!authLoading) {
      setLoading(false);
    }
  }, [authLoading, isAdmin, loadAllAdminData]);

  const askDelete = (title, message, action) => {
    setConfirmState({
      open: true,
      title,
      message,
      onConfirm: async () => {
        setConfirmBusy(true);
        try {
          await action();
        } finally {
          setConfirmBusy(false);
          setConfirmState({ open: false, title: "", message: "", onConfirm: null });
        }
      }
    });
  };

  const togglePublish = async (table, row) => {
    const { error: updError } = await supabase
      .from(table)
      .update({ is_published: !row.is_published })
      .eq("id", row.id);
    if (updError) {
      showToast(updError.message, "error");
      return;
    }
    showToast(row.is_published ? "Hidden from learners." : "Published.", "info");
    loadAllAdminData();
  };

  const swapSortOrder = async (table, list, index, direction) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= list.length) {
      return;
    }
    const a = list[index];
    const b = list[targetIdx];
    const orderA = a.sort_order === b.sort_order ? index : a.sort_order;
    const orderB = a.sort_order === b.sort_order ? targetIdx : b.sort_order;

    const [resA, resB] = await Promise.all([
      supabase.from(table).update({ sort_order: orderB }).eq("id", a.id),
      supabase.from(table).update({ sort_order: orderA }).eq("id", b.id)
    ]);
    if (resA.error || resB.error) {
      showToast((resA.error || resB.error).message, "error");
      return;
    }
    loadAllAdminData();
  };

  const handleSaveExam = async (e) => {
    e.preventDefault();
    setSaving(true);
    const payload = {
      name: examForm.name.trim(),
      category: examForm.category.trim(),
      description: examForm.description.trim() || null,
      sort_order: Number(examForm.sort_order) || 0,
      is_published: examForm.is_published
    };
    const res = examForm.id
      ? await supabase.from("exams").update(payload).eq("id", examForm.id)
      : await supabase.from("exams").insert(payload);
    setSaving(false);
    if (res.error) {
      showToast(res.error.message, "error");
      return;
    }
    showToast(examForm.id ? "Exam updated." : "Exam added.", "success");
    setExamForm({ id: null, name: "", category: "", description: "", sort_order: exams.length + 1, is_published: true });
    loadAllAdminData();
  };

  const handleSaveSubject = async (e) => {
    e.preventDefault();
    setSaving(true);
    const payload = {
      exam_id: subjectForm.exam_id,
      name: subjectForm.name.trim(),
      sort_order: Number(subjectForm.sort_order) || 0,
      is_published: subjectForm.is_published
    };
    const res = subjectForm.id
      ? await supabase.from("subjects").update(payload).eq("id", subjectForm.id)
      : await supabase.from("subjects").insert(payload);
    setSaving(false);
    if (res.error) {
      showToast(res.error.message, "error");
      return;
    }
    showToast(subjectForm.id ? "Subject updated." : "Subject added.", "success");
    setSubjectForm((prev) => ({ id: null, exam_id: prev.exam_id, name: "", sort_order: 0, is_published: true }));
    loadAllAdminData();
  };

  const handleSaveVideo = async (e) => {
    e.preventDefault();
    const cleanYt = extractYouTubeId(videoForm.youtube_id);
    if (!cleanYt) {
      showToast("Enter a valid YouTube URL or 11-character video ID.", "error");
      return;
    }
    setSaving(true);
    const payload = {
      subject_id: videoForm.subject_id,
      title: videoForm.title.trim(),
      youtube_id: cleanYt,
      sort_order: Number(videoForm.sort_order) || 0,
      is_published: videoForm.is_published
    };
    const res = videoForm.id
      ? await supabase.from("videos").update(payload).eq("id", videoForm.id)
      : await supabase.from("videos").insert(payload);
    setSaving(false);
    if (res.error) {
      showToast(res.error.message, "error");
      return;
    }
    showToast(videoForm.id ? "Video updated." : "Video added.", "success");
    setVideoForm((prev) => ({ id: null, subject_id: prev.subject_id, title: "", youtube_id: "", sort_order: 0, is_published: true }));
    loadAllAdminData();
  };

  const handleSaveQuestion = async (e) => {
    e.preventDefault();
    const cleanOptions = questionForm.options.map((opt) => opt.trim()).filter(Boolean);
    if (cleanOptions.length < 2) {
      showToast("Provide at least 2 non-empty options.", "error");
      return;
    }
    const correctIdx = Math.min(Math.max(0, Number(questionForm.correct_index) || 0), cleanOptions.length - 1);

    setSaving(true);
    const qPayload = {
      subject_id: questionForm.subject_id,
      question: questionForm.question.trim(),
      options: cleanOptions,
      sort_order: Number(questionForm.sort_order) || 0,
      is_published: questionForm.is_published
    };

    let targetId = questionForm.id;
    if (targetId) {
      const { error: updErr } = await supabase.from("questions").update(qPayload).eq("id", targetId);
      if (updErr) {
        setSaving(false);
        showToast(updErr.message, "error");
        return;
      }
    } else {
      const { data: inserted, error: insErr } = await supabase.from("questions").insert(qPayload).select("id").single();
      if (insErr) {
        setSaving(false);
        showToast(insErr.message, "error");
        return;
      }
      targetId = inserted.id;
    }

    const { error: keyErr } = await supabase.from("question_keys").upsert({
      question_id: targetId,
      correct_index: correctIdx,
      explanation: questionForm.explanation.trim() || null
    });

    setSaving(false);
    if (keyErr) {
      showToast(keyErr.message, "error");
      return;
    }
    showToast(questionForm.id ? "Question updated." : "Question added.", "success");
    setQuestionForm((prev) => ({
      id: null,
      subject_id: prev.subject_id,
      question: "",
      options: ["", "", "", ""],
      correct_index: 0,
      explanation: "",
      sort_order: 0,
      is_published: true
    }));
    loadAllAdminData();
  };

  const handleCsvFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) {
      return;
    }
    const text = await file.text();
    const parsed = parseMcqCsv(text);
    setCsvPreview({ ...parsed, fileName: file.name });
  };

  const handleDownloadSampleCsv = () => {
    const blob = new Blob([SAMPLE_MCQ_CSV], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "mcq_template.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleImportCsv = async () => {
    if (!csvSubjectId || csvPreview.validRows.length === 0) {
      return;
    }
    setCsvImporting(true);
    const questionPayloads = csvPreview.validRows.map((row) => ({
      subject_id: csvSubjectId,
      question: row.question,
      options: row.options,
      sort_order: row.sort_order,
      is_published: row.is_published
    }));

    const { data: insertedQuestions, error: qError } = await supabase
      .from("questions")
      .insert(questionPayloads)
      .select("id");

    if (qError) {
      setCsvImporting(false);
      showToast(qError.message, "error");
      return;
    }

    const keyPayloads = insertedQuestions.map((qRow, idx) => ({
      question_id: qRow.id,
      correct_index: csvPreview.validRows[idx].correct_index,
      explanation: csvPreview.validRows[idx].explanation
    }));

    const { error: kError } = await supabase.from("question_keys").insert(keyPayloads);
    setCsvImporting(false);

    if (kError) {
      showToast(`Questions created, but answer keys failed: ${kError.message}`, "error");
      loadAllAdminData();
      return;
    }

    showToast(`Imported ${insertedQuestions.length} MCQs.`, "success");
    setCsvPreview({ validRows: [], errors: [], fileName: "" });
    loadAllAdminData();
  };

  const handleSaveNote = async (e) => {
    e.preventDefault();
    if (!noteForm.id && !noteFile) {
      showToast("Please select a PDF file to upload.", "error");
      return;
    }
    setSaving(true);
    let filePath = noteForm.file_path;

    if (noteFile) {
      const cleanName = noteFile.name.replace(/[^a-zA-Z0-9._-]+/g, "_");
      const newPath = `${noteForm.subject_id}/${Date.now()}-${cleanName}`;
      const { error: uploadError } = await supabase.storage
        .from(STORAGE_BUCKET)
        .upload(newPath, noteFile, { contentType: noteFile.type || "application/pdf", upsert: false });

      if (uploadError) {
        setSaving(false);
        showToast(uploadError.message, "error");
        return;
      }

      if (noteForm.id && filePath && filePath !== newPath) {
        await supabase.storage.from(STORAGE_BUCKET).remove([filePath]);
      }
      filePath = newPath;
    }

    const payload = {
      subject_id: noteForm.subject_id,
      title: noteForm.title.trim(),
      file_path: filePath,
      sort_order: Number(noteForm.sort_order) || 0,
      is_published: noteForm.is_published
    };

    const res = noteForm.id
      ? await supabase.from("notes").update(payload).eq("id", noteForm.id)
      : await supabase.from("notes").insert(payload);

    setSaving(false);
    if (res.error) {
      showToast(res.error.message, "error");
      return;
    }
    showToast(noteForm.id ? "PDF note updated." : "PDF note uploaded.", "success");
    setNoteForm((prev) => ({ id: null, subject_id: prev.subject_id, title: "", file_path: "", sort_order: 0, is_published: true }));
    setNoteFile(null);
    loadAllAdminData();
  };

  const handlePreviewNote = async (filePath) => {
    const { data, error: signErr } = await supabase.storage.from(STORAGE_BUCKET).createSignedUrl(filePath, 3600);
    if (signErr) {
      showToast(signErr.message, "error");
      return;
    }
    window.open(data.signedUrl, "_blank", "noopener,noreferrer");
  };

  const stats = useMemo(() => {
    const uniqueLearners = new Set(attempts.map((a) => a.user_id)).size;
    const avgPct = attempts.length
      ? Math.round(attempts.reduce((sum, a) => sum + (a.total > 0 ? (a.score / a.total) * 100 : 0), 0) / attempts.length)
      : 0;

    const bySubjectMap = new Map();
    attempts.forEach((a) => {
      const label = `${a.subjects?.exams?.name || "Exam"} · ${a.subjects?.name || "Subject"}`;
      const prev = bySubjectMap.get(label) || { label, count: 0, pctSum: 0 };
      prev.count += 1;
      prev.pctSum += a.total > 0 ? (a.score / a.total) * 100 : 0;
      bySubjectMap.set(label, prev);
    });

    const subjectBreakdown = Array.from(bySubjectMap.values()).sort((a, b) => b.count - a.count);
    return { uniqueLearners, avgPct, subjectBreakdown };
  }, [attempts]);

  const filteredSubjects = subjectFilterExam ? subjects.filter((s) => s.exam_id === subjectFilterExam) : subjects;
  const filteredVideos = videoFilterSubject ? videos.filter((v) => v.subject_id === videoFilterSubject) : videos;
  const filteredQuestions = questionFilterSubject ? questions.filter((q) => q.subject_id === questionFilterSubject) : questions;
  const filteredNotes = noteFilterSubject ? notes.filter((n) => n.subject_id === noteFilterSubject) : notes;

  return (
    <Layout>
      <Breadcrumbs items={[{ label: "Exams", to: "/exams" }, { label: "Admin Dashboard" }]} />

      <div className="page-header">
        <h1>Admin Dashboard</h1>
        <p className="page-subtitle">Manage exams, subjects, videos, MCQs, private PDF notes, and view usage stats.</p>
      </div>

      {!supabase ? (
        <ConfigNotice />
      ) : authLoading ? (
        <LoadingState label="Checking admin access..." />
      ) : !isAuthenticated || !isAdmin ? (
        <EmptyState
          title="Access Denied"
          message="This page is restricted to users with profiles.role set to 'admin'."
          action={
            <Link to="/exams" className="btn btn-secondary btn-sm">
              Return to Exams
            </Link>
          }
        />
      ) : loading ? (
        <LoadingState label="Loading admin data..." />
      ) : error ? (
        <ErrorState title="Could not load admin dashboard" message={error} onRetry={loadAllAdminData} />
      ) : (
        <>
          <div className="notice notice-info" style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "0.5rem" }}>
            <div>
              <strong>Logged in as Admin</strong> &middot; {profile?.full_name || user?.email || "Admin"}
            </div>
            <span className="badge badge-success">Admin Active</span>
          </div>

          <div className="card" style={{ marginBottom: "1.25rem", display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "0.75rem" }}>
            <div>
              <strong>Google Sign-In / Sign-Up</strong>
              <div style={{ fontSize: "0.86rem", color: "var(--text-muted)" }}>
                {authEnabled ? "Enabled: users can sign in or sign up with Google." : "Disabled: only Guest mode is shown to users."}
              </div>
            </div>
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={authEnabled}
                onChange={(e) => {
                  setAuthEnabled(e.target.checked);
                  showToast(e.target.checked ? "Google Sign-In / Sign-Up enabled." : "Google Sign-In / Sign-Up disabled.", "info");
                }}
              />
              {authEnabled ? "Enabled" : "Disabled"}
            </label>
          </div>

          <div className="admin-tabs" role="tablist" aria-label="Admin sections">
            {ADMIN_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.id}
                className={`chip ${activeTab === tab.id ? "active" : ""}`}
                onClick={() => setActiveTab(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {activeTab === "stats" && (
            <div>
              <div className="result-summary" style={{ marginTop: 0 }}>
                <div className="stat-tile">
                  <div className="stat-value">{attempts.length}</div>
                  <div className="stat-label">Total Attempts</div>
                </div>
                <div className="stat-tile">
                  <div className="stat-value">{stats.uniqueLearners}</div>
                  <div className="stat-label">Unique Learners</div>
                </div>
                <div className="stat-tile">
                  <div className="stat-value">{stats.avgPct}%</div>
                  <div className="stat-label">Avg Score</div>
                </div>
                <div className="stat-tile">
                  <div className="stat-value">{exams.length} / {subjects.length}</div>
                  <div className="stat-label">Exams / Subjects</div>
                </div>
                <div className="stat-tile">
                  <div className="stat-value">{questions.length}</div>
                  <div className="stat-label">Total MCQs</div>
                </div>
                <div className="stat-tile">
                  <div className="stat-value">{videos.length} / {notes.length}</div>
                  <div className="stat-label">Videos / PDFs</div>
                </div>
              </div>

              {stats.subjectBreakdown.length > 0 && (
                <section style={{ marginTop: "1.5rem" }}>
                  <h2 style={{ margin: "0 0 0.75rem" }}>Attempts by Subject</h2>
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Exam &middot; Subject</th>
                          <th>Attempts</th>
                          <th>Avg Accuracy</th>
                        </tr>
                      </thead>
                      <tbody>
                        {stats.subjectBreakdown.map((item) => (
                          <tr key={item.label}>
                            <td>{item.label}</td>
                            <td>{item.count}</td>
                            <td>{Math.round(item.pctSum / item.count)}%</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              )}

              <section style={{ marginTop: "1.5rem" }}>
                <h2 style={{ margin: "0 0 0.75rem" }}>Recent Attempts</h2>
                {attempts.length === 0 ? (
                  <EmptyState title="No attempts recorded yet" message="Attempts from logged-in learners will appear here." />
                ) : (
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Learner</th>
                          <th>Subject</th>
                          <th>Score</th>
                          <th>Date</th>
                        </tr>
                      </thead>
                      <tbody>
                        {attempts.slice(0, 30).map((row) => (
                          <tr key={row.id}>
                            <td>{row.profiles?.full_name || row.user_id.slice(0, 8)}</td>
                            <td>
                              {row.subjects?.exams?.name || "—"} &middot; {row.subjects?.name || "—"}
                            </td>
                            <td>
                              {row.score} / {row.total}
                            </td>
                            <td>{formatDate(row.created_at)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </div>
          )}

          {activeTab === "exams" && (
            <div className="admin-split">
              <form className="card form-grid" onSubmit={handleSaveExam}>
                <h2 className="card-title">{examForm.id ? "Edit Exam" : "Add Exam"}</h2>
                <div className="field">
                  <label htmlFor="exam-name">Exam Name</label>
                  <input id="exam-name" className="input" required value={examForm.name} onChange={(e) => setExamForm((p) => ({ ...p, name: e.target.value }))} />
                </div>
                <div className="field">
                  <label htmlFor="exam-cat">Category</label>
                  <input id="exam-cat" className="input" required value={examForm.category} onChange={(e) => setExamForm((p) => ({ ...p, category: e.target.value }))} />
                </div>
                <div className="field">
                  <label htmlFor="exam-desc">Description</label>
                  <textarea id="exam-desc" className="textarea" value={examForm.description} onChange={(e) => setExamForm((p) => ({ ...p, description: e.target.value }))} />
                </div>
                <div className="field">
                  <label htmlFor="exam-order">Sort Order</label>
                  <input id="exam-order" type="number" className="input" value={examForm.sort_order} onChange={(e) => setExamForm((p) => ({ ...p, sort_order: e.target.value }))} />
                </div>
                <label className="checkbox-row">
                  <input type="checkbox" checked={examForm.is_published} onChange={(e) => setExamForm((p) => ({ ...p, is_published: e.target.checked }))} />
                  Published
                </label>
                <div className="inline-flex-row">
                  <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>
                    {saving ? "Saving..." : examForm.id ? "Update Exam" : "Add Exam"}
                  </button>
                  {examForm.id && (
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => setExamForm({ id: null, name: "", category: "", description: "", sort_order: 0, is_published: true })}>
                      Cancel
                    </button>
                  )}
                </div>
              </form>

              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Order</th>
                      <th>Exam</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {exams.map((row, idx) => (
                      <tr key={row.id}>
                        <td>
                          <div className="inline-flex-row">
                            <span>{row.sort_order}</span>
                            <button type="button" className="btn btn-ghost btn-sm" aria-label="Move up" disabled={idx === 0} onClick={() => swapSortOrder("exams", exams, idx, -1)}>&uarr;</button>
                            <button type="button" className="btn btn-ghost btn-sm" aria-label="Move down" disabled={idx === exams.length - 1} onClick={() => swapSortOrder("exams", exams, idx, 1)}>&darr;</button>
                          </div>
                        </td>
                        <td>
                          <strong>{row.name}</strong>
                          <div style={{ fontSize: "0.82rem", color: "var(--text-muted)" }}>{row.category}</div>
                        </td>
                        <td>
                          <span className={`badge ${row.is_published ? "badge-success" : "badge-muted"}`}>{row.is_published ? "Visible" : "Hidden"}</span>
                        </td>
                        <td>
                          <div className="inline-flex-row">
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() =>
                                setExamForm({
                                  id: row.id,
                                  name: row.name,
                                  category: row.category,
                                  description: row.description || "",
                                  sort_order: row.sort_order,
                                  is_published: row.is_published
                                })
                              }
                            >
                              Edit
                            </button>
                            <button type="button" className="btn btn-ghost btn-sm" onClick={() => togglePublish("exams", row)}>
                              {row.is_published ? "Hide" : "Show"}
                            </button>
                            <button
                              type="button"
                              className="btn btn-danger btn-sm"
                              onClick={() =>
                                askDelete("Delete exam?", `Deleting "${row.name}" will also delete all its subjects, videos, MCQs, and notes.`, async () => {
                                  const { error: delErr } = await supabase.from("exams").delete().eq("id", row.id);
                                  if (delErr) {
                                    showToast(delErr.message, "error");
                                    return;
                                  }
                                  showToast("Exam deleted.", "info");
                                  loadAllAdminData();
                                })
                              }
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === "subjects" && (
            <div className="admin-split">
              <form className="card form-grid" onSubmit={handleSaveSubject}>
                <h2 className="card-title">{subjectForm.id ? "Edit Subject" : "Add Subject"}</h2>
                <div className="field">
                  <label htmlFor="sub-exam">Exam</label>
                  <select id="sub-exam" className="select" required value={subjectForm.exam_id} onChange={(e) => setSubjectForm((p) => ({ ...p, exam_id: e.target.value }))}>
                    {exams.map((ex) => (
                      <option key={ex.id} value={ex.id}>{ex.name}</option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="sub-name">Subject Name</label>
                  <input id="sub-name" className="input" required value={subjectForm.name} onChange={(e) => setSubjectForm((p) => ({ ...p, name: e.target.value }))} />
                </div>
                <div className="field">
                  <label htmlFor="sub-order">Sort Order</label>
                  <input id="sub-order" type="number" className="input" value={subjectForm.sort_order} onChange={(e) => setSubjectForm((p) => ({ ...p, sort_order: e.target.value }))} />
                </div>
                <label className="checkbox-row">
                  <input type="checkbox" checked={subjectForm.is_published} onChange={(e) => setSubjectForm((p) => ({ ...p, is_published: e.target.checked }))} />
                  Published
                </label>
                <div className="inline-flex-row">
                  <button type="submit" className="btn btn-primary btn-sm" disabled={saving || exams.length === 0}>
                    {saving ? "Saving..." : subjectForm.id ? "Update Subject" : "Add Subject"}
                  </button>
                  {subjectForm.id && (
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSubjectForm((p) => ({ id: null, exam_id: p.exam_id, name: "", sort_order: 0, is_published: true }))}>
                      Cancel
                    </button>
                  )}
                </div>
              </form>

              <div>
                <div className="field" style={{ marginBottom: "0.85rem", maxWidth: "280px" }}>
                  <label htmlFor="sub-filter">Filter by Exam</label>
                  <select id="sub-filter" className="select" value={subjectFilterExam} onChange={(e) => setSubjectFilterExam(e.target.value)}>
                    <option value="">All Exams</option>
                    {exams.map((ex) => (
                      <option key={ex.id} value={ex.id}>{ex.name}</option>
                    ))}
                  </select>
                </div>
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Order</th>
                        <th>Subject</th>
                        <th>Status</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredSubjects.map((row, idx) => (
                        <tr key={row.id}>
                          <td>
                            <div className="inline-flex-row">
                              <span>{row.sort_order}</span>
                              <button type="button" className="btn btn-ghost btn-sm" disabled={idx === 0} onClick={() => swapSortOrder("subjects", filteredSubjects, idx, -1)}>&uarr;</button>
                              <button type="button" className="btn btn-ghost btn-sm" disabled={idx === filteredSubjects.length - 1} onClick={() => swapSortOrder("subjects", filteredSubjects, idx, 1)}>&darr;</button>
                            </div>
                          </td>
                          <td>
                            <strong>{row.name}</strong>
                            <div style={{ fontSize: "0.82rem", color: "var(--text-muted)" }}>{row.exams?.name}</div>
                          </td>
                          <td>
                            <span className={`badge ${row.is_published ? "badge-success" : "badge-muted"}`}>{row.is_published ? "Visible" : "Hidden"}</span>
                          </td>
                          <td>
                            <div className="inline-flex-row">
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                onClick={() => setSubjectForm({ id: row.id, exam_id: row.exam_id, name: row.name, sort_order: row.sort_order, is_published: row.is_published })}
                              >
                                Edit
                              </button>
                              <button type="button" className="btn btn-ghost btn-sm" onClick={() => togglePublish("subjects", row)}>
                                {row.is_published ? "Hide" : "Show"}
                              </button>
                              <button
                                type="button"
                                className="btn btn-danger btn-sm"
                                onClick={() =>
                                  askDelete("Delete subject?", `Delete "${row.name}" and all its videos, MCQs, and notes?`, async () => {
                                    const { error: delErr } = await supabase.from("subjects").delete().eq("id", row.id);
                                    if (delErr) {
                                      showToast(delErr.message, "error");
                                      return;
                                    }
                                    showToast("Subject deleted.", "info");
                                    loadAllAdminData();
                                  })
                                }
                              >
                                Delete
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {activeTab === "videos" && (
            <div className="admin-split">
              <form className="card form-grid" onSubmit={handleSaveVideo}>
                <h2 className="card-title">{videoForm.id ? "Edit Video" : "Add Video"}</h2>
                <div className="field">
                  <label htmlFor="vid-sub">Subject</label>
                  <select id="vid-sub" className="select" required value={videoForm.subject_id} onChange={(e) => setVideoForm((p) => ({ ...p, subject_id: e.target.value }))}>
                    {subjects.map((sub) => (
                      <option key={sub.id} value={sub.id}>{sub.exams?.name} &middot; {sub.name}</option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="vid-title">Title</label>
                  <input id="vid-title" className="input" required value={videoForm.title} onChange={(e) => setVideoForm((p) => ({ ...p, title: e.target.value }))} />
                </div>
                <div className="field">
                  <label htmlFor="vid-yt">YouTube URL or Video ID</label>
                  <input id="vid-yt" className="input" required placeholder="e.g. dQw4w9WgXcQ or https://youtu.be/..." value={videoForm.youtube_id} onChange={(e) => setVideoForm((p) => ({ ...p, youtube_id: e.target.value }))} />
                </div>
                <div className="field">
                  <label htmlFor="vid-order">Sort Order</label>
                  <input id="vid-order" type="number" className="input" value={videoForm.sort_order} onChange={(e) => setVideoForm((p) => ({ ...p, sort_order: e.target.value }))} />
                </div>
                <label className="checkbox-row">
                  <input type="checkbox" checked={videoForm.is_published} onChange={(e) => setVideoForm((p) => ({ ...p, is_published: e.target.checked }))} />
                  Published
                </label>
                <div className="inline-flex-row">
                  <button type="submit" className="btn btn-primary btn-sm" disabled={saving || subjects.length === 0}>
                    {saving ? "Saving..." : videoForm.id ? "Update Video" : "Add Video"}
                  </button>
                  {videoForm.id && (
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => setVideoForm((p) => ({ id: null, subject_id: p.subject_id, title: "", youtube_id: "", sort_order: 0, is_published: true }))}>
                      Cancel
                    </button>
                  )}
                </div>
              </form>

              <div>
                <div className="field" style={{ marginBottom: "0.85rem", maxWidth: "320px" }}>
                  <label htmlFor="vid-filter">Filter by Subject</label>
                  <select id="vid-filter" className="select" value={videoFilterSubject} onChange={(e) => setVideoFilterSubject(e.target.value)}>
                    <option value="">All Subjects</option>
                    {subjects.map((sub) => (
                      <option key={sub.id} value={sub.id}>{sub.exams?.name} &middot; {sub.name}</option>
                    ))}
                  </select>
                </div>
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Order</th>
                        <th>Video</th>
                        <th>Status</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredVideos.map((row, idx) => (
                        <tr key={row.id}>
                          <td>
                            <div className="inline-flex-row">
                              <span>{row.sort_order}</span>
                              <button type="button" className="btn btn-ghost btn-sm" disabled={idx === 0} onClick={() => swapSortOrder("videos", filteredVideos, idx, -1)}>&uarr;</button>
                              <button type="button" className="btn btn-ghost btn-sm" disabled={idx === filteredVideos.length - 1} onClick={() => swapSortOrder("videos", filteredVideos, idx, 1)}>&darr;</button>
                            </div>
                          </td>
                          <td>
                            <strong>{row.title}</strong>
                            <div style={{ fontSize: "0.82rem", color: "var(--text-muted)" }}>
                              {row.subjects?.exams?.name} &middot; {row.subjects?.name} &middot; <code>{row.youtube_id}</code>
                            </div>
                          </td>
                          <td>
                            <span className={`badge ${row.is_published ? "badge-success" : "badge-muted"}`}>{row.is_published ? "Visible" : "Hidden"}</span>
                          </td>
                          <td>
                            <div className="inline-flex-row">
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                onClick={() => setVideoForm({ id: row.id, subject_id: row.subject_id, title: row.title, youtube_id: row.youtube_id, sort_order: row.sort_order, is_published: row.is_published })}
                              >
                                Edit
                              </button>
                              <button type="button" className="btn btn-ghost btn-sm" onClick={() => togglePublish("videos", row)}>
                                {row.is_published ? "Hide" : "Show"}
                              </button>
                              <button
                                type="button"
                                className="btn btn-danger btn-sm"
                                onClick={() =>
                                  askDelete("Delete video?", `Remove "${row.title}"?`, async () => {
                                    const { error: delErr } = await supabase.from("videos").delete().eq("id", row.id);
                                    if (delErr) {
                                      showToast(delErr.message, "error");
                                      return;
                                    }
                                    showToast("Video deleted.", "info");
                                    loadAllAdminData();
                                  })
                                }
                              >
                                Delete
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {activeTab === "questions" && (
            <div className="admin-split">
              <form className="card form-grid" onSubmit={handleSaveQuestion}>
                <h2 className="card-title">{questionForm.id ? "Edit MCQ" : "Add MCQ"}</h2>
                <div className="field">
                  <label htmlFor="q-sub">Subject</label>
                  <select id="q-sub" className="select" required value={questionForm.subject_id} onChange={(e) => setQuestionForm((p) => ({ ...p, subject_id: e.target.value }))}>
                    {subjects.map((sub) => (
                      <option key={sub.id} value={sub.id}>{sub.exams?.name} &middot; {sub.name}</option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="q-text">Question</label>
                  <textarea id="q-text" className="textarea" required value={questionForm.question} onChange={(e) => setQuestionForm((p) => ({ ...p, question: e.target.value }))} />
                </div>

                {questionForm.options.map((opt, idx) => (
                  <div className="field" key={idx}>
                    <label htmlFor={`q-opt-${idx}`}>Option {optionLetter(idx)}</label>
                    <div className="inline-flex-row">
                      <input
                        id={`q-opt-${idx}`}
                        className="input"
                        style={{ flex: 1 }}
                        value={opt}
                        onChange={(e) =>
                          setQuestionForm((p) => {
                            const next = [...p.options];
                            next[idx] = e.target.value;
                            return { ...p, options: next };
                          })
                        }
                      />
                      {questionForm.options.length > 2 && (
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() =>
                            setQuestionForm((p) => ({
                              ...p,
                              options: p.options.filter((_, i) => i !== idx),
                              correct_index: p.correct_index >= p.options.length - 1 ? 0 : p.correct_index
                            }))
                          }
                        >
                          &times;
                        </button>
                      )}
                    </div>
                  </div>
                ))}

                {questionForm.options.length < 6 && (
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => setQuestionForm((p) => ({ ...p, options: [...p.options, ""] }))}>
                    + Add Option
                  </button>
                )}

                <div className="field">
                  <label htmlFor="q-correct">Correct Option (0-indexed)</label>
                  <select id="q-correct" className="select" value={questionForm.correct_index} onChange={(e) => setQuestionForm((p) => ({ ...p, correct_index: Number(e.target.value) }))}>
                    {questionForm.options.map((_, idx) => (
                      <option key={idx} value={idx}>
                        {optionLetter(idx)} (index {idx})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="field">
                  <label htmlFor="q-exp">Explanation (optional)</label>
                  <textarea id="q-exp" className="textarea" value={questionForm.explanation} onChange={(e) => setQuestionForm((p) => ({ ...p, explanation: e.target.value }))} />
                </div>

                <div className="field">
                  <label htmlFor="q-order">Sort Order</label>
                  <input id="q-order" type="number" className="input" value={questionForm.sort_order} onChange={(e) => setQuestionForm((p) => ({ ...p, sort_order: e.target.value }))} />
                </div>

                <label className="checkbox-row">
                  <input type="checkbox" checked={questionForm.is_published} onChange={(e) => setQuestionForm((p) => ({ ...p, is_published: e.target.checked }))} />
                  Published
                </label>

                <div className="inline-flex-row">
                  <button type="submit" className="btn btn-primary btn-sm" disabled={saving || subjects.length === 0}>
                    {saving ? "Saving..." : questionForm.id ? "Update MCQ" : "Add MCQ"}
                  </button>
                  {questionForm.id && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() =>
                        setQuestionForm((p) => ({
                          id: null,
                          subject_id: p.subject_id,
                          question: "",
                          options: ["", "", "", ""],
                          correct_index: 0,
                          explanation: "",
                          sort_order: 0,
                          is_published: true
                        }))
                      }
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </form>

              <div>
                <div className="field" style={{ marginBottom: "0.85rem", maxWidth: "320px" }}>
                  <label htmlFor="q-filter">Filter by Subject</label>
                  <select id="q-filter" className="select" value={questionFilterSubject} onChange={(e) => setQuestionFilterSubject(e.target.value)}>
                    <option value="">All Subjects</option>
                    {subjects.map((sub) => (
                      <option key={sub.id} value={sub.id}>{sub.exams?.name} &middot; {sub.name}</option>
                    ))}
                  </select>
                </div>
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Order</th>
                        <th>Question</th>
                        <th>Answer</th>
                        <th>Status</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredQuestions.map((row, idx) => {
                        const keyRow = Array.isArray(row.question_keys) ? row.question_keys[0] : row.question_keys;
                        const cIdx = keyRow?.correct_index;
                        return (
                          <tr key={row.id}>
                            <td>
                              <div className="inline-flex-row">
                                <span>{row.sort_order}</span>
                                <button type="button" className="btn btn-ghost btn-sm" disabled={idx === 0} onClick={() => swapSortOrder("questions", filteredQuestions, idx, -1)}>&uarr;</button>
                                <button type="button" className="btn btn-ghost btn-sm" disabled={idx === filteredQuestions.length - 1} onClick={() => swapSortOrder("questions", filteredQuestions, idx, 1)}>&darr;</button>
                              </div>
                            </td>
                            <td>
                              <div style={{ fontWeight: 600 }}>{row.question.slice(0, 120)}{row.question.length > 120 ? "..." : ""}</div>
                              <div style={{ fontSize: "0.82rem", color: "var(--text-muted)" }}>{row.subjects?.exams?.name} &middot; {row.subjects?.name}</div>
                            </td>
                            <td>{cIdx !== undefined ? optionLetter(cIdx) : "—"}</td>
                            <td>
                              <span className={`badge ${row.is_published ? "badge-success" : "badge-muted"}`}>{row.is_published ? "Visible" : "Hidden"}</span>
                            </td>
                            <td>
                              <div className="inline-flex-row">
                                <button
                                  type="button"
                                  className="btn btn-secondary btn-sm"
                                  onClick={() =>
                                    setQuestionForm({
                                      id: row.id,
                                      subject_id: row.subject_id,
                                      question: row.question,
                                      options: Array.isArray(row.options) ? [...row.options] : ["", ""],
                                      correct_index: cIdx ?? 0,
                                      explanation: keyRow?.explanation || "",
                                      sort_order: row.sort_order,
                                      is_published: row.is_published
                                    })
                                  }
                                >
                                  Edit
                                </button>
                                <button type="button" className="btn btn-ghost btn-sm" onClick={() => togglePublish("questions", row)}>
                                  {row.is_published ? "Hide" : "Show"}
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-danger btn-sm"
                                  onClick={() =>
                                    askDelete("Delete MCQ?", "This will permanently delete the question and its answer key.", async () => {
                                      const { error: delErr } = await supabase.from("questions").delete().eq("id", row.id);
                                      if (delErr) {
                                        showToast(delErr.message, "error");
                                        return;
                                      }
                                      showToast("Question deleted.", "info");
                                      loadAllAdminData();
                                    })
                                  }
                                >
                                  Delete
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {activeTab === "csv" && (
            <div className="card form-grid">
              <div className="inline-flex-row" style={{ justifyContent: "space-between" }}>
                <div>
                  <h2 className="card-title">Bulk Upload MCQs from CSV</h2>
                  <p className="card-desc">
                    Required columns: <code>question</code>, <code>option_a</code>, <code>option_b</code> (up to <code>option_f</code>), and 0-indexed <code>correct_index</code>. Optional: <code>explanation</code>, <code>sort_order</code>, <code>is_published</code>.
                  </p>
                </div>
                <button type="button" className="btn btn-secondary btn-sm" onClick={handleDownloadSampleCsv}>
                  Download CSV Template
                </button>
              </div>

              <div className="form-grid form-grid-2">
                <div className="field">
                  <label htmlFor="csv-subject">Target Subject</label>
                  <select id="csv-subject" className="select" value={csvSubjectId} onChange={(e) => setCsvSubjectId(e.target.value)}>
                    {subjects.map((sub) => (
                      <option key={sub.id} value={sub.id}>{sub.exams?.name} &middot; {sub.name}</option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="csv-file">Select CSV File</label>
                  <input id="csv-file" type="file" accept=".csv,text/csv" className="input" onChange={handleCsvFileChange} />
                </div>
              </div>

              {csvPreview.errors.length > 0 && (
                <div className="notice notice-danger">
                  <strong>Validation warnings:</strong>
                  <ul style={{ margin: "0.4rem 0 0", paddingLeft: "1.2rem" }}>
                    {csvPreview.errors.map((err, i) => (
                      <li key={i}>{err}</li>
                    ))}
                  </ul>
                </div>
              )}

              {csvPreview.validRows.length > 0 && (
                <>
                  <div className="inline-flex-row" style={{ justifyContent: "space-between" }}>
                    <span className="badge badge-success">{csvPreview.validRows.length} valid MCQs ready to import</span>
                    <button type="button" className="btn btn-primary btn-sm" disabled={csvImporting || !csvSubjectId} onClick={handleImportCsv}>
                      {csvImporting ? "Importing..." : `Import ${csvPreview.validRows.length} MCQs`}
                    </button>
                  </div>
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>#</th>
                          <th>Question</th>
                          <th>Options</th>
                          <th>Correct</th>
                        </tr>
                      </thead>
                      <tbody>
                        {csvPreview.validRows.slice(0, 20).map((row, idx) => (
                          <tr key={idx}>
                            <td>{row.sort_order}</td>
                            <td>{row.question}</td>
                            <td>{row.options.length}</td>
                            <td>{optionLetter(row.correct_index)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          )}

          {activeTab === "notes" && (
            <div className="admin-split">
              <form className="card form-grid" onSubmit={handleSaveNote}>
                <h2 className="card-title">{noteForm.id ? "Edit PDF Note" : "Upload PDF Note"}</h2>
                <div className="field">
                  <label htmlFor="note-sub">Subject</label>
                  <select id="note-sub" className="select" required value={noteForm.subject_id} onChange={(e) => setNoteForm((p) => ({ ...p, subject_id: e.target.value }))}>
                    {subjects.map((sub) => (
                      <option key={sub.id} value={sub.id}>{sub.exams?.name} &middot; {sub.name}</option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="note-title">Note Title</label>
                  <input id="note-title" className="input" required value={noteForm.title} onChange={(e) => setNoteForm((p) => ({ ...p, title: e.target.value }))} />
                </div>
                <div className="field">
                  <label htmlFor="note-file">{noteForm.id ? "Replace PDF (optional)" : "PDF File"}</label>
                  <input id="note-file" type="file" accept="application/pdf,.pdf" className="input" onChange={(e) => setNoteFile(e.target.files?.[0] || null)} />
                </div>
                <div className="field">
                  <label htmlFor="note-order">Sort Order</label>
                  <input id="note-order" type="number" className="input" value={noteForm.sort_order} onChange={(e) => setNoteForm((p) => ({ ...p, sort_order: e.target.value }))} />
                </div>
                <label className="checkbox-row">
                  <input type="checkbox" checked={noteForm.is_published} onChange={(e) => setNoteForm((p) => ({ ...p, is_published: e.target.checked }))} />
                  Published
                </label>
                <div className="inline-flex-row">
                  <button type="submit" className="btn btn-primary btn-sm" disabled={saving || subjects.length === 0}>
                    {saving ? "Uploading..." : noteForm.id ? "Update Note" : "Upload PDF"}
                  </button>
                  {noteForm.id && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => {
                        setNoteForm((p) => ({ id: null, subject_id: p.subject_id, title: "", file_path: "", sort_order: 0, is_published: true }));
                        setNoteFile(null);
                      }}
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </form>

              <div>
                <div className="field" style={{ marginBottom: "0.85rem", maxWidth: "320px" }}>
                  <label htmlFor="note-filter">Filter by Subject</label>
                  <select id="note-filter" className="select" value={noteFilterSubject} onChange={(e) => setNoteFilterSubject(e.target.value)}>
                    <option value="">All Subjects</option>
                    {subjects.map((sub) => (
                      <option key={sub.id} value={sub.id}>{sub.exams?.name} &middot; {sub.name}</option>
                    ))}
                  </select>
                </div>
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Order</th>
                        <th>Title</th>
                        <th>Status</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredNotes.map((row, idx) => (
                        <tr key={row.id}>
                          <td>
                            <div className="inline-flex-row">
                              <span>{row.sort_order}</span>
                              <button type="button" className="btn btn-ghost btn-sm" disabled={idx === 0} onClick={() => swapSortOrder("notes", filteredNotes, idx, -1)}>&uarr;</button>
                              <button type="button" className="btn btn-ghost btn-sm" disabled={idx === filteredNotes.length - 1} onClick={() => swapSortOrder("notes", filteredNotes, idx, 1)}>&darr;</button>
                            </div>
                          </td>
                          <td>
                            <strong>{row.title}</strong>
                            <div style={{ fontSize: "0.82rem", color: "var(--text-muted)" }}>{row.subjects?.exams?.name} &middot; {row.subjects?.name}</div>
                          </td>
                          <td>
                            <span className={`badge ${row.is_published ? "badge-success" : "badge-muted"}`}>{row.is_published ? "Visible" : "Hidden"}</span>
                          </td>
                          <td>
                            <div className="inline-flex-row">
                              <button type="button" className="btn btn-secondary btn-sm" onClick={() => handlePreviewNote(row.file_path)}>
                                Open
                              </button>
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                onClick={() => {
                                  setNoteForm({ id: row.id, subject_id: row.subject_id, title: row.title, file_path: row.file_path, sort_order: row.sort_order, is_published: row.is_published });
                                  setNoteFile(null);
                                }}
                              >
                                Edit
                              </button>
                              <button type="button" className="btn btn-ghost btn-sm" onClick={() => togglePublish("notes", row)}>
                                {row.is_published ? "Hide" : "Show"}
                              </button>
                              <button
                                type="button"
                                className="btn btn-danger btn-sm"
                                onClick={() =>
                                  askDelete("Delete PDF note?", `Delete "${row.title}" and remove its PDF from storage?`, async () => {
                                    const { error: delErr } = await supabase.from("notes").delete().eq("id", row.id);
                                    if (delErr) {
                                      showToast(delErr.message, "error");
                                      return;
                                    }
                                    await supabase.storage.from(STORAGE_BUCKET).remove([row.file_path]);
                                    showToast("PDF note deleted.", "info");
                                    loadAllAdminData();
                                  })
                                }
                              >
                                Delete
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      <ConfirmModal
        open={confirmState.open}
        title={confirmState.title}
        message={confirmState.message}
        busy={confirmBusy}
        onConfirm={confirmState.onConfirm}
        onCancel={() => setConfirmState({ open: false, title: "", message: "", onConfirm: null })}
      />
    </Layout>
  );
}
