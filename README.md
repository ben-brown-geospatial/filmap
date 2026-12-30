# Film Map

The idea is to see the acting credits of the locations themselves: where films
were really shot, and what those places pretended to be.

One app draws several maps. Each map is a settings file, not a new page of code.

## Run it

    npm install
    npm run dev

Then open http://localhost:3000 for the blank template, /films or /dune.

## Add a map

1. Copy `src/maps/template.json`, the blank map on the home page, to a new file
   such as `src/maps/bond.json`.
2. Set the `slug` (the address), `title`, `intro` and `data`. Then add any colors,
   filters, results list, popup and layers. `src/maps/dune.json` uses all of them.
3. Add it to the list in `src/maps/index.ts`.
4. Run `npm run build`. If the file has a mistake, or names a field or value that
   isn't in the data, the build stops and lists every problem.

Maps can also have background `layers`, such as climate zones or species ranges.
Their files are in `public/layers`. `scripts/build_layers.py` builds them from
open data and lists the sources.

`src/maps/schema.ts` defines every setting. The data is in `src/data/films.ts`,
and `src/data/records.ts` turns it into the plain records that the maps use.

## Stack

- Next.js, TypeScript, Tailwind
- MapLibre GL with OpenFreeMap tiles (no API key)
- Supabase with PostGIS, for later: the client is installed, but no project is connected yet
