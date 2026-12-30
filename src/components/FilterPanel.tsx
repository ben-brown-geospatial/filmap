import { DIRECTORS, GENRES, type DirectorId, type Film } from "@/data/films";
import { PINS, yearColor } from "@/data/pins";
import type { Filters } from "@/lib/filters";
import YearRange from "./YearRange";

const DIRECTOR_IDS = Object.keys(DIRECTORS) as DirectorId[];
const COUNTRIES = [...new Set(PINS.map((pin) => pin.location.country))].sort();

const toggle = <T,>(list: T[], item: T) =>
  list.includes(item) ? list.filter((other) => other !== item) : [...list, item];

const plural = (count: number, word: string) =>
  `${count} ${word}${count === 1 ? "" : "s"}`;

type Props = {
  filters: Filters;
  films: { film: Film; pinCount: number }[];
  selectedFilm: Film | null;
  onChange: (change: Partial<Filters>) => void;
  onReset: () => void;
  onSearch: () => void;
  onSelectFilm: (film: Film) => void;
};

export default function FilterPanel({
  filters,
  films,
  selectedFilm,
  onChange,
  onReset,
  onSearch,
  onSelectFilm,
}: Props) {
  const pinCount = films.reduce((sum, item) => sum + item.pinCount, 0);

  return (
    <aside
      aria-label="Filters"
      className="flex min-h-0 flex-1 flex-col overflow-y-auto bg-white text-zinc-900 md:w-88 md:flex-none"
    >
      <div className="space-y-5 border-b border-zinc-200 p-4">
        <form
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            onSearch();
          }}
        >
          <label htmlFor="search" className="text-sm font-semibold">
            Search
          </label>
          <input
            id="search"
            type="search"
            value={filters.query}
            onChange={(e) => onChange({ query: e.target.value })}
            placeholder="Film, director, country or place"
            className="mt-1 w-full rounded-md border border-zinc-400 px-3 py-2 text-sm placeholder:text-zinc-500"
          />
        </form>

        <YearRange
          from={filters.from}
          to={filters.to}
          onChange={(from, to) => onChange({ from, to })}
        />

        <fieldset>
          <legend className="text-sm font-semibold">Director</legend>
          <div className="mt-1 space-y-1">
            {DIRECTOR_IDS.map((id) => (
              <label key={id} className="flex cursor-pointer items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={filters.directors.includes(id)}
                  onChange={() => onChange({ directors: toggle(filters.directors, id) })}
                  className="size-4 accent-zinc-800"
                />
                {DIRECTORS[id].name}
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend className="text-sm font-semibold">Genre</legend>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {GENRES.map((genre) => (
              <label
                key={genre}
                className="cursor-pointer rounded-full border border-zinc-400 px-2.5 py-1 text-xs has-checked:border-zinc-800 has-checked:bg-zinc-800 has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-offset-2"
              >
                <input
                  type="checkbox"
                  checked={filters.genres.includes(genre)}
                  onChange={() => onChange({ genres: toggle(filters.genres, genre) })}
                  className="sr-only"
                />
                {genre}
              </label>
            ))}
          </div>
        </fieldset>

        <div>
          <label htmlFor="country" className="text-sm font-semibold">
            Filmed in
          </label>
          <select
            id="country"
            value={filters.country}
            onChange={(e) => onChange({ country: e.target.value })}
            className="mt-1 w-full rounded-md border border-zinc-400 bg-white px-3 py-2 text-sm"
          >
            <option value="">All countries</option>
            {COUNTRIES.map((country) => (
              <option key={country}>{country}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="p-4">
        <div className="flex items-center justify-between">
          <p aria-live="polite" className="text-sm font-semibold">
            {plural(films.length, "film")}, {plural(pinCount, "location")}
          </p>
          <button
            type="button"
            onClick={onReset}
            className="cursor-pointer text-sm underline underline-offset-2"
          >
            Reset
          </button>
        </div>
        {films.length === 0 && (
          <p className="mt-3 text-sm text-zinc-600">
            No films match. Try removing a filter or widening the years.
          </p>
        )}
        <ul className="mt-2">
          {films.map(({ film, pinCount }) => (
            <li key={`${film.title} ${film.year}`}>
              <button
                type="button"
                aria-pressed={film === selectedFilm}
                onClick={() => onSelectFilm(film)}
                className="flex w-full cursor-pointer items-start gap-2.5 rounded-md px-2 py-1.5 text-left hover:bg-zinc-100 aria-pressed:bg-zinc-200"
              >
                <span
                  className="mt-1 size-3 shrink-0 rounded-full"
                  style={{ backgroundColor: yearColor(film.year) }}
                />
                <span className="min-w-0 flex-1 text-sm">
                  <span className="block">{film.title}</span>
                  <span className="block text-xs text-zinc-600">
                    {film.year}, {DIRECTORS[film.director].name}
                  </span>
                </span>
                <span className="text-xs tabular-nums text-zinc-600">
                  {plural(pinCount, "pin")}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </aside>
  );
}
