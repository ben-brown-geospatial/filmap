import { MAX_YEAR, MIN_YEAR, YEAR_RAMP } from "@/data/pins";

type Props = {
  from: number;
  to: number;
  onChange: (from: number, to: number) => void;
};

// The track doubles as the color legend for the pins.
export default function YearRange({ from, to, onChange }: Props) {
  const percent = (year: number) =>
    ((year - MIN_YEAR) / Math.max(1, MAX_YEAR - MIN_YEAR)) * 100;
  const slider = { type: "range", min: MIN_YEAR, max: MAX_YEAR, step: 1 } as const;

  return (
    <div>
      <div className="flex items-baseline justify-between">
        <h2 className="text-sm font-semibold">Year</h2>
        <p className="text-sm tabular-nums">
          {from === to ? from : `${from} to ${to}`}
        </p>
      </div>
      <div className="year-range relative mt-2 h-6">
        <div
          className="absolute inset-x-0 top-2 h-2 overflow-hidden rounded-full"
          style={{ background: `linear-gradient(to right, ${YEAR_RAMP.join(", ")})` }}
        >
          <div
            className="absolute inset-y-0 left-0 bg-zinc-200"
            style={{ width: `${percent(from)}%` }}
          />
          <div
            className="absolute inset-y-0 right-0 bg-zinc-200"
            style={{ width: `${100 - percent(to)}%` }}
          />
        </div>
        <input
          {...slider}
          aria-label="From year"
          value={from}
          onChange={(e) => onChange(Math.min(Number(e.target.value), to), to)}
          // Keep this thumb reachable when both sit at the newest year.
          style={{ zIndex: percent(from) > 50 ? 2 : 1 }}
        />
        <input
          {...slider}
          aria-label="To year"
          value={to}
          onChange={(e) => onChange(from, Math.max(Number(e.target.value), from))}
          style={{ zIndex: 1 }}
        />
      </div>
      <div className="flex justify-between text-xs text-zinc-600">
        <span>{MIN_YEAR}, older</span>
        <span>newer, {MAX_YEAR}</span>
      </div>
    </div>
  );
}
