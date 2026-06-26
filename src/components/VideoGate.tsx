import { useAuth } from '../auth/AuthContext';
import { VideoPlayer } from '../player/VideoPlayer';

/**
 * The access-control boundary. Logged-out users never get the player in their
 * tree at all — we render a prompt instead of hiding the video with CSS, so the
 * embed (and any future signed playback URL) is never mounted for them.
 *
 * NOTE: client-side gating like this is a UX affordance, not security. In
 * production the stream URL would be short-lived and server-signed against the
 * session, so the embed is worthless without a valid token. See the README.
 */
export function VideoGate() {
  const { isLoggedIn, login } = useAuth();

  if (!isLoggedIn) {
    return (
      <div className="gate-message" role="status">
        <p>🔒 Please log in to watch the livestream.</p>
        <button type="button" className="gate-message__action" onClick={login}>
          Log in to watch
        </button>
      </div>
    );
  }

  return <VideoPlayer />;
}
