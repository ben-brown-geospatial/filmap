import type { MapRecord } from "@/data/records";
import type { MapConfig } from "@/maps/schema";
import { makeColorOf, numberOf, valuesOf } from "./records";

// What the reader has chosen, by the filter's position in the settings file.
// A filter with no entry is not in use.
export type FilterState = Record<number, string | string[] | [number, number]>;

// Ignore case and accents, so "gorlitz" finds "Görlitz".
const normalize = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();

export function filterRecords(
  config: MapConfig,
  records: MapRecord[],
  state: FilterState,
) {
  return records.filter((record) =>
    config.filters.every((filter, i) => {
      const chosen = state[i];
      if (chosen === undefined || chosen.length === 0) return true;
      switch (filter.type) {
        case "search": {
          const query = normalize(chosen as string);
          return filter.fields.some((field) =>
            valuesOf(record, field, config).some((v) => normalize(v).includes(query)),
          );
        }
        case "range": {
          const [from, to] = chosen as [number, number];
          const value = numberOf(record, filter.field);
          return value >= from && value <= to;
        }
        case "select":
          return valuesOf(record, filter.field, config).includes(chosen as string);
        default:
          // Several choices in one filter mean "any of these".
          return valuesOf(record, filter.field, config).some((value) =>
            (chosen as string[]).includes(value),
          );
      }
    }),
  );
}

export type Group = {
  value: string;
  records: MapRecord[];
  color: string;
  // The records with no value of their own, always listed last.
  isOther: boolean;
};

export function groupRecords(
  config: MapConfig,
  records: MapRecord[],
  colorOf: ReturnType<typeof makeColorOf>,
): Group[] {
  const { list } = config;
  if (!list) return [];
  const groups = new Map<string, MapRecord[]>();
  for (const record of records)
    for (const value of valuesOf(record, list.groupBy, config))
      groups.set(value, [...(groups.get(value) ?? []), record]);

  const { sort } = list;
  const other = config.color.type === "categories" ? config.color.other.label : null;
  const rank = (group: Group) =>
    sort === "mostPins"
      ? -group.records.length
      : numberOf(group.records[0], sort.field) * (sort.order === "asc" ? 1 : -1);

  return [...groups]
    .map(([value, members]) => ({
      value,
      records: members,
      color: colorOf(members[0]),
      isOther: value === other,
    }))
    .sort((a, b) => Number(a.isOther) - Number(b.isOther) || rank(a) - rank(b));
}
