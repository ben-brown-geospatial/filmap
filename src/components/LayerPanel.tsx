import type { LayerConfig } from "@/maps/schema";

type Props = {
  layers: LayerConfig[];
  on: string[];
  onChange: (ids: string[]) => void;
};

// A small sample of how the layer looks on the map.
function Swatch({ style }: { style: LayerConfig["style"] }) {
  if (style.type === "point")
    return (
      <span
        className="mt-1 size-3 shrink-0 rounded-full border-3 bg-white"
        style={{ borderColor: style.color }}
      />
    );
  const background =
    style.type === "area"
      ? `${style.color}66`
      : `linear-gradient(to right, ${Object.values(style.values)
          .map((item) => item.color)
          .join(", ")})`;
  return (
    <span
      className="mt-1 h-3 w-5 shrink-0 rounded-sm border"
      style={{ background, borderColor: style.type === "area" ? style.color : "#a1a1aa" }}
    />
  );
}

export default function LayerPanel({ layers, on, onChange }: Props) {
  const groups = [...new Set(layers.map((layer) => layer.group))];

  return (
    <div className="space-y-5 border-t border-zinc-200 p-4">
      {groups.map((group) => (
        <fieldset key={group}>
          <legend className="text-sm font-semibold">{group}</legend>
          <div className="mt-2 space-y-2.5">
            {layers
              .filter((layer) => layer.group === group)
              .map((layer) => {
                const { id, label, about, style, evidence } = layer;
                const isOn = on.includes(id);
                return (
                  <div key={id}>
                    <label className="flex cursor-pointer items-start gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={isOn}
                        onChange={() =>
                          onChange(isOn ? on.filter((other) => other !== id) : [...on, id])
                        }
                        className="mt-0.5 size-4 shrink-0 accent-zinc-800"
                      />
                      <Swatch style={style} />
                      {label}
                    </label>
                    {isOn && (
                      <div className="mt-1 pl-6 text-xs text-zinc-600">
                        <p>
                          {about}{" "}
                          {evidence && (
                            <a
                              href={evidence.url}
                              target="_blank"
                              rel="noreferrer"
                              className="text-blue-700 underline"
                            >
                              {evidence.label}
                            </a>
                          )}
                        </p>
                        {style.type === "areaByValue" && (
                          <ul className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1">
                            {Object.entries(style.values).map(([value, item]) => (
                              <li key={value} className="flex items-start gap-1.5">
                                <span
                                  className="mt-0.5 size-3 shrink-0 rounded-sm border border-zinc-400"
                                  style={{ backgroundColor: item.color }}
                                />
                                {item.label}
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
          </div>
        </fieldset>
      ))}
    </div>
  );
}
