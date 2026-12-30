import { FILMS } from "./films";

// One pin per filming location. A pin's id is its index in this list.
export const PINS = FILMS.flatMap((film) =>
  film.filmingLocations.map((location) => ({ film, location })),
).map((pin, id) => ({ id, ...pin }));

export type Pin = (typeof PINS)[number];

const years = FILMS.map((film) => film.year);
export const MIN_YEAR = Math.min(...years);
export const MAX_YEAR = Math.max(...years);

// Oldest to newest: the Inferno colormap without its near-black and pale yellow
// ends. The scale spans the whole collection rather than the
// current filter, so a film keeps its color while you filter.
export const YEAR_RAMP = ["#420a68", "#932667", "#dd513a", "#fca50a"];

export function yearColor(year: number) {
  const span = Math.max(1, MAX_YEAR - MIN_YEAR);
  const position = ((year - MIN_YEAR) / span) * (YEAR_RAMP.length - 1);
  const step = Math.min(Math.floor(position), YEAR_RAMP.length - 2);
  const channel = (hex: string, i: number) =>
    parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
  const mix = [0, 1, 2].map((i) => {
    const from = channel(YEAR_RAMP[step], i);
    const to = channel(YEAR_RAMP[step + 1], i);
    return Math.round(from + (to - from) * (position - step));
  });
  return `rgb(${mix.join(", ")})`;
}
