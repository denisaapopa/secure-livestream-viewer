import { useAnalytics } from '../analytics/AnalyticsContext';
import { useYouTubePlayer } from './useYouTubePlayer';

/**
 * Stable, always-embeddable sample from YouTube's own IFrame API docs. The
 * component is video-agnostic — pass any `videoId` (including a live one) via
 * props; tracking behaves identically for VOD and livestreams.
 */
const DEFAULT_VIDEO_ID = 'ADlGkXAz1D0';

/** Resolve the video id: explicit prop → `?v=` query override → default. */
function resolveVideoId(explicit?: string): string {
  if (explicit) return explicit;
  if (typeof window !== 'undefined') {
    const fromQuery = new URLSearchParams(window.location.search).get('v');
    if (fromQuery) return fromQuery;
  }
  return DEFAULT_VIDEO_ID;
}

export function VideoPlayer({ videoId }: { videoId?: string }) {
  const { track, recordTick } = useAnalytics();

  const { containerRef, ready, error } = useYouTubePlayer(resolveVideoId(videoId), {
    onPlay: (position) =>
      track({ type: 'play', position, timestamp: Date.now() }),
    onPause: (position) =>
      track({ type: 'pause', position, timestamp: Date.now() }),
    onSeek: (from, to) =>
      track({ type: 'seek', from, position: to, timestamp: Date.now() }),
    onProgress: (position, duration) => recordTick(position, duration),
  });

  return (
    <div className="video-player" data-testid="video-player">
      <div className="video-player__frame">
        {/* YouTube replaces this inner node with its <iframe>, so the 16:9 box
            lives on the wrapper above and survives. */}
        <div ref={containerRef} />
      </div>
      {!ready && !error && (
        <p className="video-player__status" role="status">
          Loading player…
        </p>
      )}
      {error && (
        <div className="video-player__error" role="alert">
          ⚠️ {error}
        </div>
      )}
    </div>
  );
}
