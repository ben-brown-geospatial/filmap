import { DIRECTORS, FILMS, type Precision } from "./films";

// The shape every map works with: a point plus named fields. The map components
// know nothing about films, so another dataset only has to produce these.
export type FieldValue = string | number | string[];

export type MapRecord = {
  id: number;
  lng: number;
  lat: number;
  fields: Record<string, FieldValue | undefined>;
};

const PRECISION_LABEL: Record<Precision, string> = {
  exact: "Exact spot",
  approx: "Approximate spot",
  area: "Town or area only",
};

const filmLocations: MapRecord[] = FILMS.flatMap((film) =>
  film.filmingLocations.map((location) => ({ film, location })),
).map(({ film, location }, id) => ({
  id,
  lng: location.lng,
  lat: location.lat,
  fields: {
    film: film.title,
    year: film.year,
    director: DIRECTORS[film.director].name,
    genres: film.genres,
    place: location.name,
    country: location.country,
    storyPlace: location.storyPlace,
    note: location.note,
    precision: PRECISION_LABEL[location.precision],
    source: location.source,
  },
}));

export const DATASETS = {
  // No pins, for starting a new map.
  blank: [],
  "film-locations": filmLocations,
} satisfies Record<string, MapRecord[]>;
