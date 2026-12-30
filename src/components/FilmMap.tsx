"use client";

import { useEffect, useRef } from "react";
import {
  GlobeControl,
  LngLatBounds,
  Map,
  NavigationControl,
  Popup,
  setWorkerUrl,
  type GeoJSONSource,
} from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import type { Precision } from "@/data/films";
import { PINS, yearColor, type Pin } from "@/data/pins";

// MapLibre 6 ships its worker as a separate file that the bundler must emit.
setWorkerUrl(
  new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url).toString(),
);

// Free OpenStreetMap-based tiles, no API key.
const STYLE_URL = "https://tiles.openfreemap.org/styles/liberty";
const LAYER = "filming-locations";
const HOME = { center: [-30, 35] as [number, number], zoom: 1.5 };

const PRECISION_LABEL: Record<Precision, string> = {
  exact: "Exact spot",
  approx: "Approximate spot",
  area: "Town or area only",
};

const pinData = (pins: Pin[]): GeoJSON.FeatureCollection => ({
  type: "FeatureCollection",
  features: pins.map(({ id, film, location }) => ({
    type: "Feature",
    geometry: { type: "Point", coordinates: [location.lng, location.lat] },
    properties: { id, year: film.year, color: yearColor(film.year) },
  })),
});

function popupContent(ids: number[]) {
  const root = document.createElement("div");
  root.className = "max-h-56 space-y-3 overflow-y-auto text-sm text-zinc-900";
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
    if (location.source) {
      const link = document.createElement("a");
      link.href = location.source;
      link.target = "_blank";
      link.rel = "noreferrer";
      link.className = "text-xs text-blue-700 underline";
      link.textContent = "Source";
      item.append(link);
    } else {
      line("No source yet", "text-xs text-zinc-500");
    }
    root.append(item);
  }
  return root;
}

type Props = {
  pins: Pin[];
  // Pins to bring into view, or an empty array for the whole globe. Pass a new
  // array to move the map again.
  focus: Pin[] | null;
};

export default function FilmMap({ pins, focus }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<Map | null>(null);
  const popupRef = useRef<Popup | null>(null);
  const pinsRef = useRef(pins);

  useEffect(() => {
    if (!container.current) return;
    const map = new Map({
      container: container.current,
      style: STYLE_URL,
      ...HOME,
    });
    mapRef.current = map;
    map.addControl(new NavigationControl(), "top-right");
    map.addControl(new GlobeControl(), "top-right");

    map.on("load", () => {
      map.setProjection({ type: "globe" });
      map.addSource(LAYER, { type: "geojson", data: pinData(pinsRef.current) });
      map.addLayer({
        id: LAYER,
        type: "circle",
        source: LAYER,
        layout: { "circle-sort-key": ["get", "year"] },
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
      ].sort((a, b) => PINS[a].film.year - PINS[b].film.year);
      popupRef.current?.remove();
      popupRef.current = new Popup({ maxWidth: "260px", offset: 10 })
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

  useEffect(() => {
    pinsRef.current = pins;
    popupRef.current?.remove();
    mapRef.current?.getSource<GeoJSONSource>(LAYER)?.setData(pinData(pins));
  }, [pins]);

  useEffect(() => {
    if (!focus) return;
    if (focus.length === 0) {
      mapRef.current?.flyTo(HOME);
      return;
    }
    const bounds = new LngLatBounds();
    for (const { location } of focus) bounds.extend([location.lng, location.lat]);
    mapRef.current?.fitBounds(bounds, { padding: 80, maxZoom: 9 });
  }, [focus]);

  return <div ref={container} className="h-full w-full" />;
}
