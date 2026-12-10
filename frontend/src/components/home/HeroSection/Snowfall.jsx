import './Snowfall.css';

// Winter only: from 1 December to 7 January. Outside that window nothing is rendered, so it needs no cleanup.
const isWinter = (date = new Date()) => date.getMonth() === 11 || (date.getMonth() === 0 && date.getDate() <= 7);

// Fixed pseudo-random layout (same on every render and every visit), so the component stays pure.
const seeded = (seed) => () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};
const random = seeded(2026);
const FLAKES = Array.from({ length: 34 }, (_, i) => {
  const depth = random(); // 0 = far (small, faint, slow), 1 = near (big, bright, faster)
  return {
    id: i,
    shape: i % 3,
    left: random() * 100,
    size: 12 + depth * 30,
    opacity: 0.28 + depth * 0.5,
    fall: 22 - depth * 10 + random() * 6,
    sway: 4 + random() * 4,
    delay: -random() * 28,
    blur: depth < 0.25 ? 1 : 0,
  };
});

// One arm of each flake design; six copies, 60° apart, make the flake.
const ARMS = [
  // Branched dendrite, like the flakes on the winter logo.
  'M0 0V-44 M0-16L-10-26 M0-16L10-26 M0-29L-8-37 M0-29L8-37',
  // Plate with a chevron near the tip.
  'M0-8V-44 M-8-30L0-38L8-30 M-7-8L0-14L7-8',
  // Simple star with forked tips.
  'M0 0V-40 M0-30L-7-40 M0-30L7-40',
];

const Snowfall = () => {
  if (!isWinter()) return null;

  return (
    <div className="snowfall" aria-hidden="true">
      <svg width="0" height="0" className="snowfall-defs">
        <defs>
          {ARMS.map((d, i) => (
            <symbol key={i} id={`snowflake-${i}`} viewBox="-50 -50 100 100">
              {[0, 60, 120, 180, 240, 300].map((angle) => (
                <path key={angle} d={d} transform={`rotate(${angle})`} />
              ))}
            </symbol>
          ))}
        </defs>
      </svg>

      {FLAKES.map((f) => (
        <span
          key={f.id}
          className="snowflake"
          style={{
            left: `${f.left}%`,
            '--size': `${f.size}px`,
            '--fall': `${f.fall}s`,
            '--sway': `${f.sway}s`,
            '--delay': `${f.delay}s`,
            opacity: f.opacity,
            filter: f.blur ? 'blur(1px)' : undefined,
          }}
        >
          <svg viewBox="0 0 100 100" className="snowflake-svg">
            <use href={`#snowflake-${f.shape}`} />
          </svg>
        </span>
      ))}
    </div>
  );
};

export default Snowfall;
