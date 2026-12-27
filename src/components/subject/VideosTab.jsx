import { useCallback, useEffect, useState } from "react";
import { supabase } from "../../lib/supabaseClient.js";
import { extractYouTubeId } from "../../lib/utils.js";
import { EmptyState, ErrorState, LoadingState } from "../States.jsx";

export function VideosTab({ subjectId }) {
  const [videos, setVideos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);

  const loadVideos = useCallback(async () => {
    setLoading(true);
    setError("");
    const { data, error: queryError } = await supabase
      .from("videos")
      .select("id, title, youtube_id, sort_order")
      .eq("subject_id", subjectId)
      .eq("is_published", true)
      .order("sort_order", { ascending: true })
      .order("title", { ascending: true });

    if (queryError) {
      setError(queryError.message);
    } else {
      setVideos(data || []);
      setActiveIndex(0);
    }
    setLoading(false);
  }, [subjectId]);

  useEffect(() => {
    loadVideos();
  }, [loadVideos]);

  if (loading) {
    return <LoadingState label="Loading videos..." />;
  }

  if (error) {
    return <ErrorState title="Could not load videos" message={error} onRetry={loadVideos} />;
  }

  if (videos.length === 0) {
    return <EmptyState title="No videos available yet" message="Videos for this subject will appear here once published." />;
  }

  const currentVideo = videos[activeIndex] || videos[0];
  const cleanId = extractYouTubeId(currentVideo.youtube_id);

  return (
    <div className="video-layout">
      <div>
        <div className="video-player-wrap">
          {cleanId ? (
            <iframe
              src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(cleanId)}?rel=0`}
              title={currentVideo.title}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              referrerPolicy="strict-origin-when-cross-origin"
              allowFullScreen
            />
          ) : (
            <div className="state-box" style={{ height: "100%", border: "none", borderRadius: 0 }}>
              <p className="state-title">Invalid YouTube video ID</p>
              <p className="state-message">{currentVideo.youtube_id}</p>
            </div>
          )}
        </div>
        <div className="card" style={{ marginTop: "0.9rem" }}>
          <span className="badge badge-muted">
            Video {activeIndex + 1} of {videos.length}
          </span>
          <h2 className="card-title" style={{ marginTop: "0.5rem" }}>
            {currentVideo.title}
          </h2>
        </div>
      </div>

      <div className="video-list" role="list" aria-label="Video playlist">
        {videos.map((video, idx) => (
          <button
            key={video.id}
            type="button"
            className={`video-item ${idx === activeIndex ? "active" : ""}`}
            aria-current={idx === activeIndex ? "true" : "false"}
            onClick={() => setActiveIndex(idx)}
          >
            <span className="video-index">{idx + 1}</span>
            <span>{video.title}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
