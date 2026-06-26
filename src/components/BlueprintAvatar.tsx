/**
 * A deterministic "blueprint" avatar (identicon) derived from the session
 * fingerprint id. Same id → same symmetric 5×5 pattern and colour. No
 * dependencies — just a hash turned into SVG cells.
 */
function hashNumber(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

const GRID = 5;

export function BlueprintAvatar({
  id,
  size = 36,
}: {
  id: string;
  size?: number;
}) {
  const hash = hashNumber(id);
  const hue = hash % 360;
  const cell = size / GRID;

  // Decide the left half + centre column, then mirror for a symmetric pattern.
  const filled: Array<{ x: number; y: number }> = [];
  for (let col = 0; col < Math.ceil(GRID / 2); col++) {
    for (let row = 0; row < GRID; row++) {
      const bit = (hash >>> (col * GRID + row)) & 1;
      if (!bit) continue;
      filled.push({ x: col, y: row });
      const mirror = GRID - 1 - col;
      if (mirror !== col) filled.push({ x: mirror, y: row });
    }
  }

  return (
    <svg
      className="blueprint-avatar"
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      role="img"
      aria-label={`Avatar for user ${id}`}
    >
      <title>{`User ${id}`}</title>
      <rect width={size} height={size} rx={8} fill={`hsl(${hue} 32% 16%)`} />
      {filled.map(({ x, y }) => (
        <rect
          key={`${x}-${y}`}
          x={x * cell}
          y={y * cell}
          width={cell}
          height={cell}
          fill={`hsl(${hue} 70% 62%)`}
        />
      ))}
    </svg>
  );
}
