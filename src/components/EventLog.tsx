import { useEffect, useRef } from 'react';
import { useAnalytics } from '../analytics/AnalyticsContext';

/** Treat the user as "pinned" if they're within this many px of the bottom. */
const PIN_THRESHOLD_PX = 8;

/** Format a position in seconds as `m:ss` (e.g. 31.8 → "0:31"). */
function formatTime(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function EventLog() {
  const { events, clear } = useAnalytics();

  const listRef = useRef<HTMLOListElement>(null);
  // Whether new events should auto-scroll into view. False while the user has
  // scrolled up to read history; true again once they return to the bottom.
  const pinnedRef = useRef(true);

  const handleScroll = () => {
    const el = listRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    pinnedRef.current = distanceFromBottom <= PIN_THRESHOLD_PX;
  };

  // Auto-scroll to the newest event — but only if the user hasn't scrolled away.
  useEffect(() => {
    const el = listRef.current;
    if (el && pinnedRef.current) {
      el.scrollTop = el.scrollHeight;
    }
  }, [events.length]);

  return (
    <section className="event-log" aria-label="Tracked video events">
      <header className="event-log__header">
        <h2>Tracked events ({events.length})</h2>
        {events.length > 0 && (
          <button type="button" className="event-log__clear" onClick={clear}>
            Clear
          </button>
        )}
      </header>

      {events.length === 0 ? (
        <p className="event-log__empty">
          No events yet — play, pause or seek the video.
        </p>
      ) : (
        <ol className="event-log__list" ref={listRef} onScroll={handleScroll}>
          {events.map((event, index) => (
            <li key={index} className="event-log__item">
              <span className={`badge badge--${event.type}`}>{event.type}</span>
              <span className="event-log__detail">
                {formatTime(event.position)}
                {event.type === 'seek' &&
                  event.from !== undefined &&
                  ` from ${formatTime(event.from)}`}
              </span>
              <time className="event-log__time">
                {new Date(event.timestamp).toLocaleTimeString()}
              </time>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
