type Props = {
  label: string;
  lowLabel: string;
  highLabel: string;
  limits: [number, number];
  value: [number, number];
  // Set when the pins are colored by this field, so the track is their legend.
  stops?: string[];
  onChange: (value: [number, number]) => void;
};

export default function RangeFilter({
  label,
  lowLabel,
  highLabel,
  limits: [min, max],
  value: [from, to],
  stops,
  onChange,
}: Props) {
  const percent = (value: number) => ((value - min) / Math.max(1, max - min)) * 100;
  const slider = { type: "range", min, max, step: 1 } as const;

  return (
    <div>
      <div className="flex items-baseline justify-between">
        <h2 className="text-sm font-semibold">{label}</h2>
        <p className="text-sm tabular-nums">
          {from === to ? from : `${from} to ${to}`}
        </p>
      </div>
      <div className="range-filter relative mt-2 h-6">
        <div
          className="absolute inset-x-0 top-2 h-2 overflow-hidden rounded-full bg-zinc-600"
          style={
            stops && { background: `linear-gradient(to right, ${stops.join(", ")})` }
          }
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
          aria-label={`${label}, from`}
          value={from}
          onChange={(e) => onChange([Math.min(Number(e.target.value), to), to])}
          // Keep this thumb reachable when both sit at the highest value.
          style={{ zIndex: percent(from) > 50 ? 2 : 1 }}
        />
        <input
          {...slider}
          aria-label={`${label}, to`}
          value={to}
          onChange={(e) => onChange([from, Math.max(Number(e.target.value), from)])}
          style={{ zIndex: 1 }}
        />
      </div>
      <div className="flex justify-between text-xs text-zinc-600">
        <span>
          {min}, {lowLabel}
        </span>
        <span>
          {highLabel}, {max}
        </span>
      </div>
    </div>
  );
}
