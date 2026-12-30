import { DIRECTORS, type DirectorId, type Film, type Genre } from "@/data/films";
import { MAX_YEAR, MIN_YEAR, PINS, type Pin } from "@/data/pins";

export type Filters = {
  query: string;
  directors: DirectorId[]; // empty means all
  genres: Genre[]; // empty means all; otherwise a film needs any one of them
  country: string; // "" means all
  from: number;
  to: number;
};

export const NO_FILTERS: Filters = {
  query: "",
  directors: [],
  genres: [],
  country: "",
  from: MIN_YEAR,
  to: MAX_YEAR,
};

// Ignore case and accents, so "gorlitz" finds "Görlitz".
const normalize = (text: string) =>
  text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();

export function filterPins(filters: Filters): Pin[] {
  const query = normalize(filters.query);
  return PINS.filter(({ film, location }) => {
    if (film.year < filters.from || film.year > filters.to) return false;
    if (filters.directors.length && !filters.directors.includes(film.director))
      return false;
    if (filters.genres.length && !film.genres.some((g) => filters.genres.includes(g)))
      return false;
    if (filters.country && location.country !== filters.country) return false;
    return (
      !query ||
      [film.title, DIRECTORS[film.director].name, location.name, location.country].some(
        (text) => normalize(text).includes(query),
      )
    );
  });
}

export function filmsFromPins(pins: Pin[]) {
  const counts = new Map<Film, number>();
  for (const { film } of pins) counts.set(film, (counts.get(film) ?? 0) + 1);
  return [...counts]
    .map(([film, pinCount]) => ({ film, pinCount }))
    .sort((a, b) => b.film.year - a.film.year);
}
