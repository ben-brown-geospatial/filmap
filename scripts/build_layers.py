"""Builds the climate and species layers in public/layers from open data.

    pip install numpy rasterio "shapely>=2.1"
    python scripts/build_layers.py

Sources
- Climate zones: Koeppen-Geiger map by Rubel et al. (2017), as packaged in kgcpy
- Plant ranges: Little's Atlas of United States Trees (public domain)
- Mammal ranges: PHYLACINE 1.2 (CC0), in squares of roughly 100 km
"""

import json
import urllib.request
from pathlib import Path

import numpy as np
import rasterio
import shapely
from rasterio.features import shapes
from rasterio.warp import transform_geom
from shapely.geometry import mapping, shape

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "layers"
CACHE = ROOT / "scripts" / ".cache"

GITHUB = "https://raw.githubusercontent.com"
CLIMATE = f"{GITHUB}/cwru-sdle/kgcpy/main/kgcpy/kmz_int_reshape.png"
ATLAS = f"{GITHUB}/wpetry/USTreeAtlas/main/geojson"
MAMMALS = f"{GITHUB}/MegaPast2Future/PHYLACINE_1.2/master/Data/Ranges/Current"

# The map's pixel values 1 to 31, in order. 32 is ocean.
ZONES = (
    "Af Am As Aw BSh BSk BWh BWk Cfa Cfb Cfc Csa Csb Csc Cwa Cwb Cwc "
    "Dfa Dfb Dfc Dfd Dsa Dsb Dsc Dsd Dwa Dwb Dwc Dwd EF ET"
).split()

# Atlas file names use the plants' older Latin names.
PLANTS = {"saguaro": "ceregiga", "creosote-bush": "larrdiva", "smoke-tree": "dalespin"}
ANIMALS = {
    "kit-fox": ["Vulpes_macrotis"],
    "kangaroo-mouse": ["Microdipodops_megacephalus", "Microdipodops_pallidus"],
}
# The book's hot desert species. Kangaroo mice live further north.
TOGETHER = ["saguaro", "creosote-bush", "smoke-tree", "kit-fox"]


def fetch(url):
    CACHE.mkdir(exist_ok=True)
    path = CACHE / url.rsplit("/", 1)[1]
    if not path.exists():
        urllib.request.urlretrieve(url, path)
    return path


def climate_polygons(block):
    """Merges the grid into larger cells, each taking its most common zone."""
    with rasterio.open(fetch(CLIMATE)) as source:
        grid = source.read(1)
    rows, cols = grid.shape[0] // block, grid.shape[1] // block
    cells = grid.reshape(rows, block, cols, block).swapaxes(1, 2).reshape(rows, cols, -1)
    counts = np.stack([(cells == value).sum(-1) for value in range(1, 33)])
    merged = (counts.argmax(0) + 1).astype("uint8")
    transform = rasterio.transform.from_bounds(-180, -90, 180, 90, cols, rows)
    parts = {}
    for geometry, value in shapes(merged, mask=merged != 32, transform=transform):
        parts.setdefault(ZONES[int(value) - 1], []).append(shape(geometry))
    # Simplify all the shapes together so that neighbors still share edges.
    names = [name for name, items in parts.items() for _ in items]
    flat = shapely.coverage_simplify([p for items in parts.values() for p in items], 360 / cols)
    zones = {}
    for name, polygon in zip(names, flat):
        zones.setdefault(name, []).append(polygon)
    return {name: shapely.MultiPolygon(zones[name]) for name in sorted(zones)}


def plant_range(name):
    data = json.loads(fetch(f"{ATLAS}/{name}.geojson").read_text())
    # CODE 1 is the range itself; 0 marks gaps inside it.
    return shapely.union_all(
        [
            shapely.make_valid(shape(feature["geometry"]))
            for feature in data["features"]
            if feature["properties"].get("CODE", 1) == 1
        ]
    )


def mammal_range(names):
    parts = []
    for name in names:
        with rasterio.open(fetch(f"{MAMMALS}/{name}.tif")) as source:
            present = (source.read(1) == 1).astype("uint8")
            for geometry, _ in shapes(present, mask=present == 1, transform=source.transform):
                parts.append(shape(transform_geom(source.crs, "EPSG:4326", geometry)))
    return shapely.union_all(parts)


def write(name, features):
    """Writes GeoJSON with coordinates rounded to about 100 m."""

    def rounded(value):
        if isinstance(value, (list, tuple)):
            return [rounded(item) for item in value]
        return round(value, 3)

    collection = {
        "type": "FeatureCollection",
        "features": [
            {
                "type": "Feature",
                "properties": properties,
                "geometry": {
                    "type": geometry.geom_type,
                    "coordinates": rounded(mapping(geometry)["coordinates"]),
                },
            }
            for properties, geometry in features
        ],
    }
    path = OUT / f"{name}.geojson"
    path.write_text(json.dumps(collection, separators=(",", ":")))
    print(f"{path.name}: {path.stat().st_size / 1000:.0f} kB")
    values = {}
    for properties, _ in features:
        for key, value in properties.items():
            values.setdefault(key, []).append(value)
    return values


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    # What each file holds, so that map settings can be checked against it.
    contents = {}

    zones = climate_polygons(4)
    for name, zone in {"hot-desert": "BWh", "oceanic": "Cfb", "subpolar-oceanic": "Cfc"}.items():
        contents[name] = write(name, [({"zone": zone}, zones[zone])])

    ranges = {name: plant_range(code) for name, code in PLANTS.items()}
    ranges |= {name: mammal_range(species) for name, species in ANIMALS.items()}
    ranges["dune-species-together"] = shapely.intersection_all([ranges[n] for n in TOGETHER])
    for name, area in ranges.items():
        contents[name] = write(name, [({}, shapely.simplify(area, 0.02))])

    contents["oregon-dunes"] = write("oregon-dunes", [({}, shapely.Point(-124.1, 43.9))])
    index = ROOT / "src" / "data" / "layer-files.json"
    index.write_text(json.dumps(contents, indent=2) + "\n")


if __name__ == "__main__":
    main()
