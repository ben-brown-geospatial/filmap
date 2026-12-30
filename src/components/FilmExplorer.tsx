"use client";

import { useMemo, useState } from "react";
import type { Film } from "@/data/films";
import type { Pin } from "@/data/pins";
import { filmsFromPins, filterPins, NO_FILTERS, type Filters } from "@/lib/filters";
import FilmMap from "./FilmMap";
import FilterPanel from "./FilterPanel";

export default function FilmExplorer() {
  const [filters, setFilters] = useState(NO_FILTERS);
  const [selectedFilm, setSelectedFilm] = useState<Film | null>(null);
  const [focus, setFocus] = useState<Pin[] | null>(null);

  const matches = useMemo(() => filterPins(filters), [filters]);
  const films = useMemo(() => filmsFromPins(matches), [matches]);
  const pins = useMemo(
    () => (selectedFilm ? matches.filter((pin) => pin.film === selectedFilm) : matches),
    [matches, selectedFilm],
  );

  function change(update: Partial<Filters>) {
    const next = { ...filters, ...update };
    setFilters(next);
    setSelectedFilm(null);
    if (update.country !== undefined) {
      setFocus(update.country ? filterPins(next) : []);
    }
  }

  function selectFilm(film: Film) {
    if (film === selectedFilm) {
      setSelectedFilm(null);
      return;
    }
    setSelectedFilm(film);
    setFocus(matches.filter((pin) => pin.film === film));
  }

  return (
    <main className="flex h-dvh w-full flex-col md:flex-row">
      <div className="space h-[50dvh] shrink-0 md:h-full md:min-w-0 md:flex-1 md:shrink">
        <FilmMap pins={pins} focus={focus} />
      </div>
      <FilterPanel
        filters={filters}
        films={films}
        selectedFilm={selectedFilm}
        onChange={change}
        onReset={() => {
          setFilters(NO_FILTERS);
          setSelectedFilm(null);
          setFocus([]);
        }}
        onSearch={() => setFocus([...pins])}
        onSelectFilm={selectFilm}
      />
    </main>
  );
}
