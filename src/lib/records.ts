import type { MapRecord } from "@/data/records";
import type { MapConfig } from "@/maps/schema";

// A record's values for a field, as text. Records with no value for the color
// field count as the "other" category, so they can still be listed and filtered.
export function valuesOf(record: MapRecord, field: string, config: MapConfig) {
  const value = record.fields[field];
  if (value !== undefined) return Array.isArray(value) ? value : [String(value)];
  const { color } = config;
  return color.type === "categories" && color.field === field ? [color.other.label] : [];
}

export const numberOf = (record: MapRecord, field: string) =>
  record.fields[field] as number;

export function extent(records: MapRecord[], field: string): [number, number] {
  const numbers = records.map((record) => numberOf(record, field));
  return [Math.min(...numbers), Math.max(...numbers)];
}

// Fills "{field}" placeholders from one or more records, listing each distinct
// value once. Returns null when a field is empty.
export function fillTemplate(text: string, records: MapRecord[]) {
  let complete = true;
  const filled = text.replace(/\{(\w+)\}/g, (_, field: string) => {
    const values = new Set(records.flatMap((record) => record.fields[field] ?? []));
    if (values.size === 0) complete = false;
    return [...values].join(", ");
  });
  return complete ? filled : null;
}

function mixRamp(stops: string[], position: number) {
  const scaled = position * (stops.length - 1);
  const step = Math.min(Math.floor(scaled), stops.length - 2);
  const channel = (hex: string, i: number) =>
    parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
  const mix = [0, 1, 2].map((i) => {
    const from = channel(stops[step], i);
    const to = channel(stops[step + 1], i);
    return Math.round(from + (to - from) * (scaled - step));
  });
  return `rgb(${mix.join(", ")})`;
}

// Ramps span all of a map's records rather than the current filter, so a pin
// keeps its color while you filter.
export function makeColorOf(config: MapConfig, records: MapRecord[]) {
  const { color } = config;
  if (color.type === "single") return () => color.color;
  if (color.type === "categories") {
    return (record: MapRecord) =>
      color.values[valuesOf(record, color.field, config)[0]] ?? color.other.color;
  }
  const [low, high] = extent(records, color.field);
  return (record: MapRecord) =>
    mixRamp(color.stops, (numberOf(record, color.field) - low) / Math.max(1, high - low));
}
