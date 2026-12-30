"use client";

import { useMemo, useState } from "react";
import type { MapRecord } from "@/data/records";
import {
  filterRecords,
  groupRecords,
  type FilterState,
  type Group,
} from "@/lib/filters";
import { makeColorOf } from "@/lib/records";
import type { LoadedMap, View } from "@/maps/schema";
import FilterPanel from "./FilterPanel";
import MapCanvas from "./MapCanvas";

export default function MapExplorer({ config, records }: LoadedMap) {
  const [state, setState] = useState<FilterState>({});
  const [selected, setSelected] = useState<string | null>(null);
  const defaultLayers = config.layers.filter((layer) => layer.on).map(({ id }) => id);
  const [layersOn, setLayersOn] = useState(defaultLayers);
  const [focus, setFocus] = useState<MapRecord[] | View | null>(null);

  const colorOf = useMemo(() => makeColorOf(config, records), [config, records]);
  const matches = useMemo(
    () => filterRecords(config, records, state),
    [config, records, state],
  );
  const groups = useMemo(
    () => groupRecords(config, matches, colorOf),
    [config, matches, colorOf],
  );
  const visible = useMemo(
    () => groups.find((group) => group.value === selected)?.records ?? matches,
    [groups, matches, selected],
  );

  function change(index: number, value: FilterState[number]) {
    const next = { ...state, [index]: value };
    setState(next);
    setSelected(null);
    if (config.filters[index].type === "select")
      setFocus(value ? filterRecords(config, records, next) : { ...config.view });
  }

  function changeLayers(ids: string[]) {
    const added = config.layers.find(({ id }) => ids.includes(id) && !layersOn.includes(id));
    setLayersOn(ids);
    if (added?.view) setFocus({ ...added.view });
  }

  function select(group: Group) {
    if (group.value === selected) {
      setSelected(null);
      return;
    }
    setSelected(group.value);
    setFocus(group.records);
  }

  return (
    <main className="flex h-dvh w-full flex-col md:flex-row">
      <div className="space h-[50dvh] shrink-0 md:h-full md:min-w-0 md:flex-1 md:shrink">
        <MapCanvas
          config={config}
          records={visible}
          colorOf={colorOf}
          layersOn={layersOn}
          focus={focus}
        />
      </div>
      <FilterPanel
        config={config}
        records={records}
        state={state}
        layersOn={layersOn}
        groups={groups}
        matchCount={matches.length}
        selected={selected}
        onChange={change}
        onLayersChange={changeLayers}
        onReset={() => {
          setState({});
          setSelected(null);
          setLayersOn(defaultLayers);
          setFocus({ ...config.view });
        }}
        onSearch={() => setFocus([...visible])}
        onSelect={select}
      />
    </main>
  );
}
