# Film Map

A map of where films were shot and where they're set.

## Run it

    npm install
    npm run dev

Then open http://localhost:3000.

## Stack

- Next.js, TypeScript, Tailwind
- MapLibre GL with OpenFreeMap tiles (no API key)
- Supabase with PostGIS, for later: the client is installed, but no project is connected yet

## Build order

1. Map only: films in a data file, with pins, film cards and a filmed/set toggle
2. Letterboxd import
3. Wikidata location import
4. Friends: logins, added locations, overlapping maps
