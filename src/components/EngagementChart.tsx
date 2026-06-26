import { useAnalytics } from '../analytics/AnalyticsContext';

/**
 * A YouTube-style "most played" graph for the current session: a blue area chart
 * over the video timeline (X = position 0→duration) whose height is how much
 * each segment was watched/replayed (Y), accumulated from the playback poll.
 *
 * Hand-rolled inline SVG — no charting library, to keep things lightweight.
 * Renders nothing until there's data, which also hides it for live streams
 * (no finite duration → no buckets recorded).
 */
export function EngagementChart() {
  const { coverage } = useAnalytics();

  const max = Math.max(...coverage);
  if (max <= 0) return null;

  const n = coverage.length;
  const points = coverage.map((value, i) => {
    const x = (i / (n - 1)) * 100;
    // 4% padding top and bottom so peaks/baseline aren't flush to the edges.
    const y = 96 - (value / max) * 92;
    return `${x.toFixed(2)} ${y.toFixed(2)}`;
  });
  const line = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p}`).join(' ');
  const area = `${line} L 100 100 L 0 100 Z`;

  return (
    <section className="engagement" aria-label="Most played">
      <h2 className="engagement__title">Most played</h2>
      <svg
        className="engagement__chart"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        role="img"
        aria-label="Most played parts of the video this session"
      >
        <path className="engagement__area" d={area} />
        <path className="engagement__line" d={line} fill="none" />
      </svg>
    </section>
  );
}
