import dune from "./dune.json";
import films from "./films.json";
import { loadMap } from "./schema";
import template from "./template.json";

// Every published map. The first one is the home page; the rest are at /<slug>.
export const MAPS = [
  loadMap("template.json", template),
  loadMap("films.json", films),
  loadMap("dune.json", dune),
];

export const HOME_SLUG = MAPS[0].config.slug;
