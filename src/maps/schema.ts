import { z } from "zod";
import layerFiles from "@/data/layer-files.json";
import { DATASETS, type MapRecord } from "@/data/records";

const hex = z.string().regex(/^#[0-9a-f]{6}$/i, "Use a color like #1f6fd1");
const field = z.string().min(1);

// Text with field names in braces, such as "{film} ({year})". Where a field is
// empty for a record, that whole line is left out.
const template = z.string().min(1);

const filter = z.discriminatedUnion("type", [
  z.strictObject({
    type: z.literal("search"),
    fields: z.array(field).min(1),
    placeholder: z.string(),
  }),
  z.strictObject({
    type: z.literal("range"),
    field,
    label: z.string(),
    lowLabel: z.string(),
    highLabel: z.string(),
  }),
  // Checkboxes list values in data order; chips and select sort them A to Z.
  z.strictObject({ type: z.literal("checkboxes"), field, label: z.string() }),
  z.strictObject({ type: z.literal("chips"), field, label: z.string() }),
  z.strictObject({
    type: z.literal("select"),
    field,
    label: z.string(),
    allLabel: z.string(),
  }),
]);

const color = z.discriminatedUnion("type", [
  // The same color for every pin.
  z.strictObject({ type: z.literal("single"), color: hex }),
  // Low to high values of a number field.
  z.strictObject({
    type: z.literal("ramp"),
    field,
    stops: z.array(hex).min(2),
  }),
  // One color per value. "other" covers records where the field is empty.
  z.strictObject({
    type: z.literal("categories"),
    field,
    values: z.record(z.string(), hex),
    other: z.strictObject({ label: z.string(), color: hex }),
  }),
]);

const view = z.strictObject({
  center: z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]),
  zoom: z.number().min(0).max(22),
});

// Background layers the reader can switch on, drawn under the pins.
const layer = z.strictObject({
  id: z.string().regex(/^[a-z0-9-]+$/, "Use lowercase letters, numbers and dashes"),
  // Layers with the same group are listed together, under this heading.
  group: z.string().min(1),
  label: z.string().min(1),
  about: z.string().min(1),
  // A file in public/layers, without ".geojson".
  file: z.string(),
  style: z.discriminatedUnion("type", [
    z.strictObject({ type: z.literal("area"), color: hex }),
    z.strictObject({ type: z.literal("point"), color: hex }),
    // One color per value of a field, with a legend.
    z.strictObject({
      type: z.literal("areaByValue"),
      field,
      values: z.record(z.string(), z.strictObject({ label: z.string(), color: hex })),
    }),
  ]),
  evidence: z.strictObject({ label: z.string(), url: z.url() }).optional(),
  credit: z.string().min(1).optional(),
  // Where to fly when the reader switches it on, if it covers only one region.
  view: view.optional(),
  // Whether it is on when the map opens.
  on: z.boolean().default(false),
});

export const mapSchema = z.strictObject({
  slug: z.string().regex(/^[a-z0-9-]+$/, "Use lowercase letters, numbers and dashes"),
  title: z.string().min(1),
  intro: z.string().min(1),
  data: z.strictObject({
    dataset: z.enum(Object.keys(DATASETS) as (keyof typeof DATASETS)[]),
    // Keep only records whose field has one of these values.
    where: z.record(field, z.array(z.union([z.string(), z.number()])).min(1)).optional(),
  }),
  view,
  color: color.default({ type: "single", color: "#1f6fd1" }),
  layers: z.array(layer).default([]),
  filters: z.array(filter).default([]),
  // The results list under the filters: one row per value of "groupBy".
  list: z
    .strictObject({
      groupBy: field,
      noun: z.strictObject({ one: z.string(), many: z.string() }),
      details: template,
      sort: z.union([
        z.literal("mostPins"),
        z.strictObject({ field, order: z.enum(["asc", "desc"]) }),
      ]),
    })
    .optional(),
  popup: z
    .strictObject({
      title: template,
      lines: z.array(template),
      link: z.strictObject({ field, label: z.string(), missing: z.string() }).optional(),
    })
    .optional(),
});

export type MapConfig = z.infer<typeof mapSchema>;
export type FilterConfig = MapConfig["filters"][number];
export type View = MapConfig["view"];
export type LayerConfig = MapConfig["layers"][number];

export type LoadedMap = { config: MapConfig; records: MapRecord[] };

const templateFields = (text: string) =>
  [...text.matchAll(/\{(\w+)\}/g)].map((match) => match[1]);

const asList = (value: MapRecord["fields"][string]) =>
  value === undefined ? [] : Array.isArray(value) ? value : [value];

// Checks the file's shape, then checks it against the data, and reports every
// problem at once so that whoever wrote the file can fix them in one go.
export function loadMap(name: string, input: unknown): LoadedMap {
  const fail = (problems: string[]): never => {
    throw new Error(`Map "${name}" has problems:\n- ${problems.join("\n- ")}`);
  };

  const parsed = mapSchema.safeParse(input);
  if (!parsed.success) {
    return fail(
      parsed.error.issues.map((i) => `${i.path.join(".") || "file"}: ${i.message}`),
    );
  }
  const config = parsed.data;
  const all = DATASETS[config.data.dataset];
  const known = new Set(all.flatMap((record) => Object.keys(record.fields)));
  const problems: string[] = [];
  const checkField = (path: string, name: string) => {
    if (!known.has(name))
      problems.push(
        `${path}: no field "${name}". The data has: ${[...known].join(", ")}`,
      );
  };

  const where = Object.entries(config.data.where ?? {});
  for (const [name, values] of where) {
    checkField("data.where", name);
    for (const value of values) {
      if (!all.some((record) => asList(record.fields[name]).some((v) => v === value)))
        problems.push(`data.where.${name}: nothing in the data matches "${value}"`);
    }
  }
  const records = all.filter((record) =>
    where.every(([name, values]) =>
      asList(record.fields[name]).some((value) => values.includes(value)),
    ),
  );

  const checkNumber = (path: string, name: string) => {
    checkField(path, name);
    if (records.some((record) => typeof record.fields[name] !== "number"))
      problems.push(`${path}: "${name}" must be a number on every record`);
  };

  if (config.color.type === "ramp") checkNumber("color", config.color.field);
  else if (config.color.type === "categories") {
    const { field: name, values } = config.color;
    checkField("color", name);
    const used = new Set(records.flatMap((r) => asList(r.fields[name]).map(String)));
    for (const value of used)
      if (!(value in values)) problems.push(`color.values: no color for "${value}"`);
    for (const value of Object.keys(values))
      if (!used.has(value))
        problems.push(`color.values: "${value}" is not in this map's data`);
  }

  config.filters.forEach((item, i) => {
    const path = `filters.${i}`;
    if (item.type === "search") item.fields.forEach((name) => checkField(path, name));
    else if (item.type === "range") checkNumber(path, item.field);
    else checkField(path, item.field);
  });

  const files: Record<string, Record<string, string[]>> = layerFiles;
  config.layers.forEach(({ id, file, style }, i) => {
    const path = `layers.${i}`;
    if (config.layers.findIndex((other) => other.id === id) !== i)
      problems.push(`${path}: the id "${id}" is used twice`);
    if (!(file in files)) {
      problems.push(
        `${path}: no layer file "${file}". There are: ${Object.keys(files).join(", ")}`,
      );
    } else if (style.type === "areaByValue") {
      for (const value of files[file][style.field] ?? [])
        if (!(value in style.values))
          problems.push(`${path}: no color for ${style.field} "${value}"`);
      if (!files[file][style.field])
        problems.push(`${path}: "${file}" has no field "${style.field}"`);
    }
  });

  const { list, popup } = config;
  const templates: string[] = [];
  if (list) {
    checkField("list.groupBy", list.groupBy);
    if (list.sort !== "mostPins") checkNumber("list.sort", list.sort.field);
    templates.push(list.details);
  }
  if (popup) {
    templates.push(popup.title, ...popup.lines);
    if (popup.link) checkField("popup.link", popup.link.field);
  }
  for (const text of templates)
    templateFields(text).forEach((name) => checkField(`"${text}"`, name));

  if (problems.length) return fail(problems);
  return { config, records };
}
