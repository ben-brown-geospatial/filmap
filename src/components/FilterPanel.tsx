import type { MapRecord } from "@/data/records";
import type { FilterState, Group } from "@/lib/filters";
import { extent, fillTemplate, valuesOf } from "@/lib/records";
import type { FilterConfig, MapConfig } from "@/maps/schema";
import LayerPanel from "./LayerPanel";
import RangeFilter from "./RangeFilter";

const toggle = (list: string[], item: string) =>
  list.includes(item) ? list.filter((other) => other !== item) : [...list, item];

const plural = (count: number, one: string, many = `${one}s`) =>
  `${count} ${count === 1 ? one : many}`;

type FilterControlProps = {
  config: MapConfig;
  filter: FilterConfig;
  id: string;
  records: MapRecord[];
  value: FilterState[number] | undefined;
  onChange: (value: FilterState[number]) => void;
  onSearch: () => void;
};

function FilterControl({
  config,
  filter,
  id,
  records,
  value,
  onChange,
  onSearch,
}: FilterControlProps) {
  if (filter.type === "search") {
    return (
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          onSearch();
        }}
      >
        <label htmlFor={id} className="text-sm font-semibold">
          Search
        </label>
        <input
          id={id}
          type="search"
          value={(value as string) ?? ""}
          onChange={(e) => onChange(e.target.value)}
          placeholder={filter.placeholder}
          className="mt-1 w-full rounded-md border border-zinc-400 px-3 py-2 text-sm placeholder:text-zinc-500"
        />
      </form>
    );
  }

  if (filter.type === "range") {
    const limits = extent(records, filter.field);
    const { color } = config;
    return (
      <RangeFilter
        label={filter.label}
        lowLabel={filter.lowLabel}
        highLabel={filter.highLabel}
        limits={limits}
        value={(value as [number, number]) ?? limits}
        stops={
          color.type === "ramp" && color.field === filter.field ? color.stops : undefined
        }
        onChange={onChange}
      />
    );
  }

  const options = [
    ...new Set(records.flatMap((record) => valuesOf(record, filter.field, config))),
  ];

  if (filter.type === "select") {
    return (
      <div>
        <label htmlFor={id} className="text-sm font-semibold">
          {filter.label}
        </label>
        <select
          id={id}
          value={(value as string) ?? ""}
          onChange={(e) => onChange(e.target.value)}
          className="mt-1 w-full rounded-md border border-zinc-400 bg-white px-3 py-2 text-sm"
        >
          <option value="">{filter.allLabel}</option>
          {options.sort().map((option) => (
            <option key={option}>{option}</option>
          ))}
        </select>
      </div>
    );
  }

  const chosen = (value as string[]) ?? [];

  if (filter.type === "checkboxes") {
    return (
      <fieldset>
        <legend className="text-sm font-semibold">{filter.label}</legend>
        <div className="mt-1 space-y-1">
          {options.map((option) => (
            <label
              key={option}
              className="flex cursor-pointer items-center gap-2 text-sm"
            >
              <input
                type="checkbox"
                checked={chosen.includes(option)}
                onChange={() => onChange(toggle(chosen, option))}
                className="size-4 accent-zinc-800"
              />
              {option}
            </label>
          ))}
        </div>
      </fieldset>
    );
  }

  return (
    <fieldset>
      <legend className="text-sm font-semibold">{filter.label}</legend>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {options.sort().map((option) => (
          <label
            key={option}
            className="cursor-pointer rounded-full border border-zinc-400 px-2.5 py-1 text-xs has-checked:border-zinc-800 has-checked:bg-zinc-800 has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-offset-2"
          >
            <input
              type="checkbox"
              checked={chosen.includes(option)}
              onChange={() => onChange(toggle(chosen, option))}
              className="sr-only"
            />
            {option}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

type Props = {
  config: MapConfig;
  records: MapRecord[];
  state: FilterState;
  layersOn: string[];
  groups: Group[];
  matchCount: number;
  selected: string | null;
  onChange: (index: number, value: FilterState[number]) => void;
  onLayersChange: (ids: string[]) => void;
  onReset: () => void;
  onSearch: () => void;
  onSelect: (group: Group) => void;
};

export default function FilterPanel({
  config,
  records,
  state,
  layersOn,
  groups,
  matchCount,
  selected,
  onChange,
  onLayersChange,
  onReset,
  onSearch,
  onSelect,
}: Props) {
  const { list } = config;

  return (
    <aside
      aria-label="Filters"
      className="flex min-h-0 flex-1 flex-col overflow-y-auto bg-white text-zinc-900 md:w-88 md:flex-none"
    >
      <header className="border-b border-zinc-200 p-4">
        <h1 className="text-lg font-semibold">{config.title}</h1>
        <p className="mt-1 text-sm text-zinc-600">{config.intro}</p>
      </header>

      {config.filters.length > 0 && (
        <div className="space-y-5 border-b border-zinc-200 p-4">
          {config.filters.map((filter, i) => (
            <FilterControl
              key={i}
              id={`${config.slug}-filter-${i}`}
              config={config}
              filter={filter}
              records={records}
              value={state[i]}
              onChange={(value) => onChange(i, value)}
              onSearch={onSearch}
            />
          ))}
        </div>
      )}

      {list && (
        <div className="p-4">
          <div className="flex items-center justify-between">
            <p aria-live="polite" className="text-sm font-semibold">
              {plural(
                groups.filter((group) => !group.isOther).length,
                list.noun.one,
                list.noun.many,
              )}
              , {plural(matchCount, "location")}
            </p>
            <button
              type="button"
              onClick={onReset}
              className="cursor-pointer text-sm underline underline-offset-2"
            >
              Reset
            </button>
          </div>
          {groups.length === 0 && (
            <p className="mt-3 text-sm text-zinc-600">
              Nothing matches. Try removing a filter.
            </p>
          )}
          <ul className="mt-2">
            {groups.map((group) => (
              <li key={group.value}>
                <button
                  type="button"
                  aria-pressed={group.value === selected}
                  onClick={() => onSelect(group)}
                  className="flex w-full cursor-pointer items-start gap-2.5 rounded-md px-2 py-1.5 text-left hover:bg-zinc-100 aria-pressed:bg-zinc-200"
                >
                  <span
                    className="mt-1 size-3 shrink-0 rounded-full"
                    style={{ backgroundColor: group.color }}
                  />
                  <span className="min-w-0 flex-1 text-sm">
                    <span className="block">{group.value}</span>
                    <span className="block text-xs text-zinc-600">
                      {fillTemplate(list.details, group.records)}
                    </span>
                  </span>
                  <span className="text-xs tabular-nums text-zinc-600">
                    {plural(group.records.length, "pin")}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {config.layers.length > 0 && (
        <LayerPanel layers={config.layers} on={layersOn} onChange={onLayersChange} />
      )}
    </aside>
  );
}
