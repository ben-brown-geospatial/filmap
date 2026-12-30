"use client";

import { useEffect, useRef, useState } from "react";
import {
  Map,
  NavigationControl,
  Popup,
  setWorkerUrl,
  type FilterSpecification,
} from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { DIRECTORS, FILMS, type DirectorId, type Precision } from "@/data/films";

// MapLibre 6 ships its worker as a separate file that the bundler must emit.
setWorkerUrl(
  new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url).toString(),
);

// Free OpenStreetMap-based tiles, no API key.
const STYLE_URL = "https://tiles.openfreemap.org/styles/liberty";
const LAYER = "filming-locations";
const DIRECTOR_IDS = Object.keys(DIRECTORS) as DirectorId[];

const PRECISION_LABEL: Record<Precision, string> = {
  exact: "Exact spot",
  approx: "Approximate spot",
  area: "Town or area only",
};

const PINS = FILMS.flatMap((film) =>
  film.filmingLocations.map((location) => ({ film, location })),
);

const PIN_DATA: GeoJSON.FeatureCollection = {
  type: "FeatureCollection",
  features: PINS.map(({ film, location }, id) => ({
    type: "Feature",
    geometry: { type: "Point", coordinates: [location.lng, location.lat] },
    properties: {
      id,
      director: film.director,
      color: DIRECTORS[film.director].color,
    },
  })),
};

function popupContent(ids: number[]) {
  const root = document.createElement("div");
  root.className = "max-h-64 space-y-3 overflow-y-auto pr-4 text-sm text-zinc-900";
  for (const id of ids) {
    const { film, location } = PINS[id];
    const item = document.createElement("div");
    const line = (text: string, className: string) => {
      const p = document.createElement("p");
      p.className = className;
      p.textContent = text;
      item.append(p);
    };
    line(`${film.title} (${film.year})`, "font-semibold");
    line(location.name, "");
    if (location.note) line(location.note, "text-zinc-600");
    line(PRECISION_LABEL[location.precision], "text-xs text-zinc-500");
    const link = document.createElement("a");
    link.href = location.source;
    link.target = "_blank";
    link.rel = "noreferrer";
    link.className = "text-xs text-blue-700 underline";
    link.textContent = "Source";
    item.append(link);
    root.append(item);
  }
  return root;
}

const directorFilter = (shown: DirectorId[]): FilterSpecification => [
  "in",
  ["get", "director"],
  ["literal", shown],
];

export default function FilmMap() {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<Map | null>(null);
  const popupRef = useRef<Popup | null>(null);
  const shownRef = useRef<DirectorId[]>(DIRECTOR_IDS);
  const [shown, setShown] = useState<DirectorId[]>(DIRECTOR_IDS);

  useEffect(() => {
    if (!container.current) return;
    const map = new Map({
      container: container.current,
      style: STYLE_URL,
      center: [-30, 35],
      zoom: 1.5,
    });
    mapRef.current = map;
    map.addControl(new NavigationControl(), "top-right");

    map.on("load", () => {
      map.addSource(LAYER, { type: "geojson", data: PIN_DATA });
      map.addLayer({
        id: LAYER,
        type: "circle",
        source: LAYER,
        filter: directorFilter(shownRef.current),
        paint: {
          "circle-color": ["get", "color"],
          "circle-radius": ["interpolate", ["linear"], ["zoom"], 1, 5, 12, 9],
          "circle-stroke-color": "#ffffff",
          "circle-stroke-width": 1.5,
        },
      });
    });

    // Pins can overlap, so the popup lists every film under the click.
    map.on("click", LAYER, (event) => {
      const ids = [
        ...new Set(event.features?.map((f) => f.properties.id as number)),
      ].sort((a, b) => a - b);
      popupRef.current?.remove();
      popupRef.current = new Popup({ maxWidth: "280px" })
        .setLngLat(event.lngLat)
        .setDOMContent(popupContent(ids))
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
  }, []);

  function toggle(id: DirectorId) {
    const next = shown.includes(id)
      ? shown.filter((d) => d !== id)
      : [...shown, id];
    shownRef.current = next;
    setShown(next);
    popupRef.current?.remove();
    const map = mapRef.current;
    if (map?.getLayer(LAYER)) map.setFilter(LAYER, directorFilter(next));
  }

  return (
    <div className="relative h-full w-full">
      <div ref={container} className="h-full w-full" />
      <fieldset className="absolute left-3 top-3 space-y-1 rounded-lg bg-white/95 p-3 text-sm text-zinc-900 shadow">
        <legend className="sr-only">Show directors</legend>
        {DIRECTOR_IDS.map((id) => (
          <label key={id} className="flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={shown.includes(id)}
              onChange={() => toggle(id)}
              style={{ accentColor: DIRECTORS[id].color }}
            />
            {DIRECTORS[id].name}
          </label>
        ))}
      </fieldset>
    </div>
  );
}
