import { useEffect, useRef, useState } from "react";
import { BUILDINGS, type Appearance, type BuildingId } from "./scene";
import { VillageRenderer } from "./renderer";
import type { NarrativeState } from "../narrative";

export function VillageView({
  restored = [],
  celebrated = false,
  narrative,
}: {
  restored?: readonly BuildingId[];
  celebrated?: boolean;
  narrative?: NarrativeState;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const renderer = useRef<VillageRenderer | undefined>(undefined);
  const [selected, setSelected] = useState<BuildingId | null>("cottage");
  const [appearance, setAppearance] = useState<Appearance | "current">(
    "current",
  );
  const [reduced, setReduced] = useState(false);
  const [systemReduced, setSystemReduced] = useState(
    () => matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    const change = () => setSystemReduced(media.matches);
    media.addEventListener("change", change);
    return () => media.removeEventListener("change", change);
  }, []);
  useEffect(() => {
    let current: VillageRenderer | undefined,
      active = true;
    setError("");
    setReady(false);
    try {
      current = new VillageRenderer(canvas.current!, {
        appearance,
        restored,
        celebrated,
        narrative,
        reduced: reduced || systemReduced,
        selected,
        onSelect: setSelected,
        onError: (message) => {
          if (active) {
            setReady(false);
            setError(message);
          }
        },
      });
      renderer.current = current;
      void current.ready.then((ok) => {
        if (active) setReady(ok);
      });
    } catch {
      setError(
        "The illustrated view is unavailable. Use the place list below to explore.",
      );
    }
    return () => {
      active = false;
      current?.dispose();
      renderer.current = undefined;
    };
    // Lifetime depends only on an explicit retry. Presentation changes update
    // the existing renderer without reopening textures/listeners.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [retry]);
  useEffect(
    () =>
      renderer.current?.update({
        appearance,
        restored,
        celebrated,
        narrative,
        reduced: reduced || systemReduced,
        selected,
      }),
    [
      appearance,
      reduced,
      systemReduced,
      selected,
      restored,
      celebrated,
      narrative,
    ],
  );
  const name =
    BUILDINGS.find((b) => b.id === selected)?.name ?? "No place selected";
  return (
    <section className="village-world" aria-labelledby="village-world-title">
      <h3 id="village-world-title">A village by the Mere</h3>
      <div className="village-viewport">
        <canvas
          ref={canvas}
          className="village-canvas"
          tabIndex={0}
          role="img"
          aria-label={`Illustrated village. ${name} selected.`}
          aria-describedby="village-camera-help"
        />
        {!ready && !error && (
          <p className="village-view-message" role="status">
            Opening the village view…
          </p>
        )}
        {error && (
          <div className="village-view-message">
            <p role="status">{error}</p>
            <button
              className="button secondary"
              onClick={() => setRetry((value) => value + 1)}
            >
              Retry village view
            </button>
          </div>
        )}
      </div>
      <p id="village-camera-help" className="field-help">
        Drag to explore, pinch to zoom. With the view focused, use arrow keys, +
        / −, Home to reset or Escape to clear selection. You can also use the
        controls and place list below.
      </p>
      <div className="village-camera-controls" aria-label="Village camera">
        <button
          className="button secondary"
          disabled={!ready}
          onClick={() => renderer.current?.zoom(1.25)}
        >
          Zoom in
        </button>
        <button
          className="button secondary"
          disabled={!ready}
          onClick={() => renderer.current?.zoom(0.8)}
        >
          Zoom out
        </button>
        <button
          className="button secondary"
          disabled={!ready}
          onClick={() => renderer.current?.reset()}
        >
          Reset view
        </button>
        <button
          className="button secondary"
          disabled={!ready}
          aria-label="Pan north"
          onClick={() => renderer.current?.pan(0, 60)}
        >
          ↑
        </button>
        <button
          className="button secondary"
          disabled={!ready}
          aria-label="Pan south"
          onClick={() => renderer.current?.pan(0, -60)}
        >
          ↓
        </button>
        <button
          className="button secondary"
          disabled={!ready}
          aria-label="Pan west"
          onClick={() => renderer.current?.pan(60, 0)}
        >
          ←
        </button>
        <button
          className="button secondary"
          disabled={!ready}
          aria-label="Pan east"
          onClick={() => renderer.current?.pan(-60, 0)}
        >
          →
        </button>
      </div>
      <div className="village-view-options">
        <label>
          Imagine the village
          <select
            aria-label="Village appearance"
            value={appearance}
            onChange={(event) =>
              setAppearance(event.target.value as Appearance | "current")
            }
          >
            <option value="current">My village</option>
            <option value="damaged">Before restoration</option>
            <option value="repaired">Restored</option>
            <option value="flourishing">Flourishing</option>
          </select>
        </label>
        <label className="checkbox-label">
          <input
            type="checkbox"
            checked={reduced || systemReduced}
            disabled={systemReduced}
            onChange={(event) => setReduced(event.target.checked)}
          />
          Reduced effects
        </label>
      </div>
      <p className="field-help">
        A glimpse of Merewick's future: changing this view does not spend
        supplies or restore buildings.
        {systemReduced
          ? " Motion is reduced to match your device settings."
          : ""}
      </p>
      <div
        className="village-place-picker"
        role="group"
        aria-label="Select a village place"
      >
        {BUILDINGS.map((building) => (
          <button
            key={building.id}
            className="button secondary"
            aria-pressed={selected === building.id}
            onClick={() => {
              setSelected(building.id);
              renderer.current?.focus(building.id);
            }}
          >
            {building.name}
          </button>
        ))}
      </div>
      <p className="village-selected" role="status">
        {selected
          ? `${name} is selected.`
          : "No place selected. Choose a place from the list."}
      </p>
      {restored.includes("garden") && narrative?.choices["jun.garden"] && (
        <p className="notice">
          {narrative.choices["jun.garden"] === "shared"
            ? "Jun's garden: a shared-harvest sign marks the bed for meals planned together."
            : "Jun's garden: a quiet seed-exchange shelf welcomes the next arrival."}
          {narrative.completed.includes("personal.jun.seeds")
            ? " Flowers from your salvaged seeds grow around it."
            : ""}
        </p>
      )}
    </section>
  );
}
