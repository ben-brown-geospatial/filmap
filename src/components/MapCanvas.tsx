"use client";

import { useEffect, useRef } from "react";
import {
  GlobeControl,
  LngLatBounds,
  Map,
  NavigationControl,
  Popup,
  setWorkerUrl,
  type ExpressionSpecification,
  type GeoJSONSource,
} from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import type { MapRecord } from "@/data/records";
import { fillTemplate, numberOf } from "@/lib/records";
import type { LayerConfig, MapConfig, View } from "@/maps/schema";

// MapLibre 6 ships its worker as a separate file that the bundler must emit.
setWorkerUrl(
  new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url).toString(),
);

// Free OpenStreetMap-based tiles, no API key.
const STYLE_URL = "https://tiles.openfreemap.org/styles/liberty";
const LAYER = "records";
const overlayId = (id: string) => `overlay-${id}`;

type Props = {
  config: MapConfig;
  records: MapRecord[];
  colorOf: (record: MapRecord) => string;
  // Ids of the background layers that are switched on.
  layersOn: string[];
  // Records or a view to move to. Pass a new array or object to move again.
  focus: MapRecord[] | View | null;
};

// Pins with a higher number draw on top. With a color ramp that is the higher
// value; with categories, records that have no category go underneath.
const orderOf = ({ color }: MapConfig, record: MapRecord) =>
  color.type === "ramp"
    ? numberOf(record, color.field)
    : Number(color.type === "categories" && record.fields[color.field] !== undefined);

const pinData = ({
  config,
  records,
  colorOf,
}: Pick<Props, "config" | "records" | "colorOf">): GeoJSON.FeatureCollection => ({
  type: "FeatureCollection",
  features: records.map((record) => ({
    type: "Feature",
    geometry: { type: "Point", coordinates: [record.lng, record.lat] },
    properties: {
      id: record.id,
      color: colorOf(record),
      order: orderOf(config, record),
    },
  })),
});

// Adds a background layer the first time it is switched on, so its file loads only
// if someone looks at it.
function addOverlay(map: Map, { id, file, style, credit }: LayerConfig) {
  const name = overlayId(id);
  map.addSource(name, {
    type: "geojson",
    data: `/layers/${file}.geojson`,
    attribution: credit,
  });
  if (style.type === "point") {
    map.addLayer({
      id: name,
      type: "circle",
      source: name,
      paint: {
        "circle-color": "#ffffff",
        "circle-radius": 7,
        "circle-stroke-color": style.color,
        "circle-stroke-width": 4,
      },
    });
    return;
  }
  const color =
    style.type === "area"
      ? style.color
      : ([
          "match",
          ["get", style.field],
          ...Object.entries(style.values).flatMap(([value, item]) => [value, item.color]),
          "#a1a1aa",
        ] as unknown as ExpressionSpecification);
  // Areas go under the pins and under the place names of the background map.
  const above = map.getStyle().layers.find((l) => l.type === "symbol")?.id ?? LAYER;
  map.addLayer(
    {
      id: name,
      type: "fill",
      source: name,
      paint: {
        "fill-color": color,
        "fill-opacity": style.type === "area" ? 0.4 : 0.6,
      },
    },
    above,
  );
  if (style.type === "area") {
    map.addLayer(
      {
        id: `${name}-outline`,
        type: "line",
        source: name,
        paint: { "line-color": style.color, "line-width": 1 },
      },
      above,
    );
  }
}

function showOverlays(map: Map, layers: LayerConfig[], on: string[]) {
  for (const layer of layers) {
    const name = overlayId(layer.id);
    const show = on.includes(layer.id);
    if (show && !map.getLayer(name)) addOverlay(map, layer);
    for (const id of [name, `${name}-outline`])
      if (map.getLayer(id))
        map.setLayoutProperty(id, "visibility", show ? "visible" : "none");
  }
}

function overlayPopup(items: { layer: LayerConfig; value?: string }[]) {
  const root = document.createElement("div");
  root.className = "max-h-56 space-y-3 overflow-y-auto text-sm text-zinc-900";
  for (const { layer, value } of items) {
    const item = document.createElement("div");
    const title = document.createElement("p");
    title.className = "font-semibold";
    title.textContent = value ?? layer.label;
    const about = document.createElement("p");
    about.className = "text-zinc-600";
    about.textContent = value ? layer.label : layer.about;
    item.append(title, about);
    root.append(item);
  }
  return root;
}

function popupContent(popup: NonNullable<MapConfig["popup"]>, records: MapRecord[]) {
  const root = document.createElement("div");
  root.className = "max-h-56 space-y-3 overflow-y-auto text-sm text-zinc-900";
  for (const record of records) {
    const item = document.createElement("div");
    const line = (text: string | null, className: string) => {
      if (!text) return;
      const p = document.createElement("p");
      p.className = className;
      p.textContent = text;
      item.append(p);
    };
    line(fillTemplate(popup.title, [record]), "font-semibold");
    popup.lines.forEach((text, i) =>
      line(fillTemplate(text, [record]), i === 0 ? "" : "text-zinc-600"),
    );
    if (popup.link) {
      const url = record.fields[popup.link.field];
      if (url) {
        const link = document.createElement("a");
        link.href = String(url);
        link.target = "_blank";
        link.rel = "noreferrer";
        link.className = "text-xs text-blue-700 underline";
        link.textContent = popup.link.label;
        item.append(link);
      } else {
        line(popup.link.missing, "text-xs text-zinc-500");
      }
    }
    root.append(item);
  }
  return root;
}

export default function MapCanvas({ config, records, colorOf, layersOn, focus }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<Map | null>(null);
  const popupRef = useRef<Popup | null>(null);
  const latest = useRef({ config, records, colorOf, layersOn });

  useEffect(() => {
    if (!container.current) return;
    const map = new Map({
      container: container.current,
      style: STYLE_URL,
      ...config.view,
    });
    mapRef.current = map;
    map.addControl(new NavigationControl(), "top-right");
    map.addControl(new GlobeControl(), "top-right");

    map.on("load", () => {
      map.setProjection({ type: "globe" });
      map.addSource(LAYER, { type: "geojson", data: pinData(latest.current) });
      map.addLayer({
        id: LAYER,
        type: "circle",
        source: LAYER,
        layout: { "circle-sort-key": ["get", "order"] },
        paint: {
          "circle-color": ["get", "color"],
          "circle-radius": ["interpolate", ["linear"], ["zoom"], 1, 5, 12, 9],
          "circle-stroke-color": "#ffffff",
          "circle-stroke-width": 1.5,
        },
      });
      showOverlays(map, config.layers, latest.current.layersOn);
    });

    // Pins can overlap, so the popup lists every record under the click.
    // Away from the pins, it describes the background layers under the click.
    map.on("click", (event) => {
      if (!map.getLayer(LAYER)) return;
      const ids = new Set(
        map
          .queryRenderedFeatures(event.point, { layers: [LAYER] })
          .map((f) => f.properties.id as number),
      );
      const clicked = latest.current.records
        .filter((record) => ids.has(record.id))
        .sort((a, b) => orderOf(config, a) - orderOf(config, b));
      const overlays = config.layers.flatMap((layer) => {
        const name = overlayId(layer.id);
        if (!map.getLayer(name)) return [];
        const [hit] = map.queryRenderedFeatures(event.point, { layers: [name] });
        if (!hit) return [];
        const { style } = layer;
        return style.type === "areaByValue"
          ? [{ layer, value: style.values[hit.properties[style.field]].label }]
          : [{ layer }];
      });
      const content =
        clicked.length && config.popup
          ? popupContent(config.popup, clicked)
          : overlays.length
            ? overlayPopup(overlays)
            : null;
      if (!content) return;
      popupRef.current?.remove();
      popupRef.current = new Popup({ maxWidth: "260px", offset: 10 })
        .setLngLat(event.lngLat)
        .setDOMContent(content)
        .addTo(map);
    });
    map.on("mouseenter", LAYER, () => {
      map.getCanvas().style.cursor = "pointer";
    });
    map.on("mouseleave", LAYER, () => {
      map.getCanvas().style.cursor = "";
    });

    return () => {
      mapRef.current = null;
      map.remove();
    };
  }, [config]);

  useEffect(() => {
    latest.current = { ...latest.current, config, records, colorOf };
    popupRef.current?.remove();
    mapRef.current?.getSource<GeoJSONSource>(LAYER)?.setData(pinData(latest.current));
  }, [config, records, colorOf]);

  useEffect(() => {
    latest.current = { ...latest.current, layersOn };
    popupRef.current?.remove();
    const map = mapRef.current;
    if (map?.getLayer(LAYER)) showOverlays(map, config.layers, layersOn);
  }, [config, layersOn]);

  useEffect(() => {
    if (!focus) return;
    if (!Array.isArray(focus)) {
      mapRef.current?.flyTo(focus);
      return;
    }
    if (focus.length === 0) return;
    const bounds = new LngLatBounds();
    for (const { lng, lat } of focus) bounds.extend([lng, lat]);
    mapRef.current?.fitBounds(bounds, { padding: 80, maxZoom: 9 });
  }, [focus]);

  return <div ref={container} className="h-full w-full" />;
}
