import { useCallback, useEffect, useState } from "react";
import { STORAGE_BUCKET } from "../../lib/config.js";
import { supabase } from "../../lib/supabaseClient.js";
import { useToast } from "../../contexts/ToastContext.jsx";
import { EmptyState, ErrorState, LoadingState } from "../States.jsx";

export function NotesTab({ subjectId }) {
  const { showToast } = useToast();
  const [notes, setNotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");
  const [viewer, setViewer] = useState(null);
  const [viewerError, setViewerError] = useState("");

  const loadNotes = useCallback(async () => {
    setLoading(true);
    setError("");
    const { data, error: queryError } = await supabase
      .from("notes")
      .select("id, title, file_path, sort_order")
      .eq("subject_id", subjectId)
      .eq("is_published", true)
      .order("sort_order", { ascending: true })
      .order("title", { ascending: true });

    if (queryError) {
      setError(queryError.message);
    } else {
      setNotes(data || []);
    }
    setLoading(false);
  }, [subjectId]);

  useEffect(() => {
    loadNotes();
  }, [loadNotes]);

  const getSignedUrl = async (filePath, downloadName = null) => {
    const options = downloadName ? { download: downloadName } : undefined;
    const { data, error: signError } = await supabase.storage
      .from(STORAGE_BUCKET)
      .createSignedUrl(filePath, 3600, options);
    if (signError) {
      throw signError;
    }
    return data.signedUrl;
  };

  const handleView = async (note) => {
    setBusyId(note.id);
    setViewerError("");
    try {
      const signedUrl = await getSignedUrl(note.file_path);
      setViewer({ title: note.title, url: signedUrl });
    } catch (err) {
      setViewer(null);
      setViewerError(err.message || "Check storage policies for this file.");
    } finally {
      setBusyId("");
    }
  };

  const handleDownload = async (note) => {
    setBusyId(note.id);
    try {
      const safeName = `${note.title.replace(/[^a-zA-Z0-9._-]+/g, "_").replace(/^_+|_+$/g, "") || "notes"}.pdf`;
      const signedUrl = await getSignedUrl(note.file_path, safeName);
      const link = document.createElement("a");
      link.href = signedUrl;
      link.download = safeName;
      link.rel = "noopener noreferrer";
      document.body.appendChild(link);
      link.click();
      link.remove();
      showToast("Download started.", "success");
    } catch (err) {
      showToast(err.message || "Could not download PDF.", "error");
    } finally {
      setBusyId("");
    }
  };

  if (loading) {
    return <LoadingState label="Loading notes..." />;
  }

  if (error) {
    return <ErrorState title="Could not load notes" message={error} onRetry={loadNotes} />;
  }

  if (notes.length === 0) {
    return <EmptyState title="No PDF notes available yet" message="Notes for this subject will appear here once published." />;
  }

  return (
    <div>
      <div className="list-stack">
        {notes.map((note, idx) => (
          <div key={note.id} className="list-row">
            <div className="list-row-main">
              <div className="list-row-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" />
                  <path d="M14 2v6h6" />
                  <path d="M8 13h8" />
                  <path d="M8 17h5" />
                </svg>
              </div>
              <div className="list-row-body">
                <h2 className="list-row-title">{note.title}</h2>
                <p className="list-row-desc">PDF Document {idx + 1}</p>
              </div>
            </div>
            <div className="list-row-actions">
              <button
                type="button"
                className="pill-cta"
                disabled={busyId === note.id}
                onClick={() => handleView(note)}
              >
                View PDF
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={busyId === note.id}
                onClick={() => handleDownload(note)}
              >
                Download
              </button>
            </div>
          </div>
        ))}
      </div>

      {viewerError && (
        <div className="pdf-viewer-card">
          <ErrorState title="Could not open PDF" message={viewerError} />
        </div>
      )}

      {viewer && (
        <div className="card pdf-viewer-card">
          <div className="inline-flex-row" style={{ justifyContent: "space-between", marginBottom: "0.75rem" }}>
            <h3 className="card-title">{viewer.title}</h3>
            <div className="inline-flex-row">
              <a href={viewer.url} target="_blank" rel="noopener noreferrer" className="btn btn-secondary btn-sm">
                Open in new tab
              </a>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setViewer(null)}>
                Close
              </button>
            </div>
          </div>
          <iframe className="pdf-frame" src={viewer.url} title={viewer.title} />
        </div>
      )}
    </div>
  );
}
