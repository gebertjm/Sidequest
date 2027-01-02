import { useState, useRef, useEffect } from "react";
import {
  PROJECTS,
  capacity,
  tier,
  restoreReason,
  RESOURCE_KEYS,
  type EconomyAction,
} from "./economy";
import type { VillageSave } from "./model";
import type { BuildingId } from "./view/layout";
export function EconomyPanel({
  save,
  disabled,
  act,
  collect,
}: {
  save: VillageSave;
  disabled: boolean;
  act: (action: EconomyAction) => void;
  collect: () => void;
}) {
  const [preview, setPreview] = useState<BuildingId | null>(null),
    [note, setNote] = useState("");
  const confirmation = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (preview) confirmation.current?.focus();
  }, [preview]);
  const e = save.state.economy,
    has = (id: BuildingId) => e.restored.includes(id),
    project = PROJECTS.find((p) => p.id === preview);
  const cost = (values: Partial<typeof save.state.resources>) =>
    RESOURCE_KEYS.filter((key) => values[key])
      .map((key) => `${values[key]} ${key === "goods" ? "crafted goods" : key}`)
      .join(" + ");
  const gather = (resource: "wood" | "stone" | "food") => {
    setNote(
      resource === "wood"
        ? "At the village edge, old beams lie beside a fallen fence."
        : resource === "stone"
          ? "The old quarry path is lined with loose stone."
          : "Edible greens grow along the riverbank.",
    );
    act({ kind: "gather", resource });
  };
  return (
    <section aria-labelledby="village-projects">
      <h2 id="village-projects">Rebuild your village</h2>
      <p className="page-description">
        {tier(save.state)} · {e.restored.length} of 8 places restored · capacity{" "}
        {capacity(save.state)} per resource
      </p>
      <div className="village-card">
        <h3>A useful next step</h3>
        <p>
          {!has("cottage")
            ? "Repair the cottage roof. Your starting supplies are enough."
            : !has("workshop")
              ? "Restore the workshop to turn timber and stone into crafted goods."
              : !has("garden")
                ? "Plant the garden for a renewable food supply."
                : !has("landing")
                  ? "Craft goods and repair the river landing."
                  : !has("lantern-square")
                    ? "Restore the lantern square to bring the community together."
                    : !e.celebrated
                      ? "Hold a free village gathering and see restored places flourish."
                      : "Your village is thriving. Expand storage, improve harvests and prepare for future journeys."}
        </p>
        <div className="village-actions">
          <button
            className="button secondary"
            disabled={disabled}
            onClick={() => gather("wood")}
          >
            Gather wood (+2)
          </button>
          <button
            className="button secondary"
            disabled={disabled}
            onClick={() => gather("stone")}
          >
            Gather stone (+2)
          </button>
          <button
            className="button secondary"
            disabled={disabled}
            onClick={() => gather("food")}
          >
            Forage food (+1)
          </button>
        </div>
        {note && <p>{note}</p>}
        <p className="field-help">
          These sources never run out. There is no daily attendance requirement
          or upkeep debt.
        </p>
      </div>
      {RESOURCE_KEYS.some((key) => e.pending[key] > 0) && (
        <div className="notice">
          <p>
            Stored rewards: {cost(e.pending)}. Overflow is kept safely until
            there is room.
          </p>
          <button
            className="button secondary"
            disabled={
              disabled ||
              RESOURCE_KEYS.every(
                (key) =>
                  !e.pending[key] ||
                  save.state.resources[key] >= capacity(save.state),
              )
            }
            onClick={() => act({ kind: "claim" })}
          >
            Claim stored rewards
          </button>
        </div>
      )}
      <div className="village-places">
        {PROJECTS.map((p) => (
          <article className="village-card" key={p.id}>
            <h3>{p.name}</h3>
            <p>{p.benefit}</p>
            <p>
              {has(p.id)
                ? e.celebrated
                  ? "Flourishing"
                  : "Restored"
                : `Cost: ${cost(p.cost)}`}
            </p>
            {!has(p.id) && (
              <>
                <button
                  className="button secondary"
                  disabled={disabled || !!restoreReason(save.state, p.id)}
                  id={`restore-review-${p.id}`}
                  onClick={() => setPreview(p.id)}
                >
                  Review {p.name.toLowerCase()} restoration
                </button>
                {restoreReason(save.state, p.id) && (
                  <p className="field-help">
                    {restoreReason(save.state, p.id)}
                  </p>
                )}
              </>
            )}
          </article>
        ))}
      </div>
      {project && (
        <div
          className="notice"
          role="region"
          aria-label="Restoration confirmation"
          ref={confirmation}
          tabIndex={-1}
        >
          <h3>Restore {project.name.toLowerCase()}?</h3>
          <p>
            Spend {cost(project.cost)}. {project.benefit}
          </p>
          <div className="village-actions">
            <button
              className="button primary"
              disabled={disabled || !!restoreReason(save.state, project.id)}
              onClick={() => {
                act({ kind: "restore", building: project.id });
                setPreview(null);
              }}
            >
              Confirm restoration
            </button>
            <button
              className="button secondary"
              onClick={() => {
                const id = preview;
                setPreview(null);
                requestAnimationFrame(() =>
                  document.getElementById(`restore-review-${id}`)?.focus(),
                );
              }}
            >
              Cancel restoration
            </button>
          </div>
        </div>
      )}
      {has("workshop") && (
        <div className="village-card">
          <h3>Mara's workshop</h3>
          <p>
            Each crafted good costs 2 wood + 1 stone. Handcrafting is immediate;
            optional queued work takes one minute per good.
          </p>
          <div className="village-actions">
            <button
              className="button secondary"
              disabled={
                disabled ||
                save.state.resources.wood < 2 ||
                save.state.resources.stone < 1
              }
              onClick={() => act({ kind: "craft" })}
            >
              Handcraft one good
            </button>
            <button
              className="button secondary"
              disabled={
                disabled ||
                e.queue >= 10 ||
                save.state.resources.wood < 2 ||
                save.state.resources.stone < 1
              }
              onClick={() => act({ kind: "queue" })}
            >
              Queue one good
            </button>
          </div>
          <p>
            Queued: {e.queue}/10. Inputs are reserved when queued.{" "}
            {save.state.resources.goods >= capacity(save.state)
              ? "Storage is full; work is paused."
              : e.queue
                ? e.workshopAssigned
                  ? "Mara is working on the queue."
                  : "Assign Mara to start queued work."
                : "No queued work."}
          </p>
          <label className="checkbox-label">
            <input
              type="checkbox"
              disabled={disabled}
              checked={e.workshopAssigned}
              onChange={(event) =>
                act({
                  kind: "assign",
                  workplace: "workshop",
                  assigned: event.target.checked,
                })
              }
            />
            Assign Mara to workshop
          </label>
          {e.queue > 0 && (
            <button
              className="button quiet"
              disabled={disabled}
              onClick={() => act({ kind: "cancel-queue" })}
            >
              Cancel queue and return unused inputs
            </button>
          )}
        </div>
      )}
      {has("garden") && (
        <div className="village-card">
          <h3>Jun's garden</h3>
          <p>
            {has("mill")
              ? "The mill doubles harvests: 2 food per tending or minute of assigned work."
              : "Each tending yields 1 food. Assigned work grows 1 food per minute."}{" "}
            {save.state.resources.food >= capacity(save.state)
              ? "The pantry is full; work is paused."
              : ""}
          </p>
          <button
            className="button secondary"
            disabled={disabled}
            onClick={() => act({ kind: "tend" })}
          >
            Tend the garden
          </button>
          <label className="checkbox-label">
            <input
              type="checkbox"
              disabled={disabled}
              checked={e.gardenAssigned}
              onChange={(event) =>
                act({
                  kind: "assign",
                  workplace: "garden",
                  assigned: event.target.checked,
                })
              }
            />
            Assign Jun to garden
          </label>
        </div>
      )}
      {(has("garden") || has("workshop")) && (
        <div className="notice">
          <p>
            Workers continue while you are away, up to eight hours. Full storage
            pauses work. Return or collect to receive completed work; active
            gathering and handcrafting are always available.
          </p>
          <button
            className="button secondary"
            disabled={disabled}
            onClick={collect}
          >
            Collect completed work
          </button>
        </div>
      )}
      {has("bakery") && (
        <div className="village-card">
          <h3>Bakery provisions</h3>
          <p>
            {e.prepared
              ? "Provisions prepared and saved for a future expedition. They do not stack."
              : "Prepare a departure pack for 2 food + 1 wood. Expeditions arrive later; the pack remains saved until then."}
          </p>
          <button
            className="button secondary"
            disabled={
              disabled ||
              e.prepared ||
              save.state.resources.food < 2 ||
              save.state.resources.wood < 1
            }
            onClick={() => act({ kind: "prepare" })}
          >
            Prepare provisions
          </button>
        </div>
      )}
      {has("lantern-square") && !e.celebrated && (
        <button
          className="button primary"
          disabled={disabled}
          onClick={() => act({ kind: "celebrate" })}
        >
          Hold a village gathering
        </button>
      )}
    </section>
  );
}
