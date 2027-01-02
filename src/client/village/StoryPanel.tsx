import { useEffect, useRef, useState } from "react";
import type { VillageSave } from "./model";
import {
  RESIDENTS,
  OBSERVATIONS,
  QUESTS,
  tr,
  type ResidentId,
} from "./storyContent";
import {
  meets,
  availableQuest,
  completionReason,
  relationship,
  residentReaction,
  residentRoutine,
  type NarrativeAction,
} from "./narrative";

export function StoryPanel({
  save,
  disabled,
  act,
}: {
  save: VillageSave;
  disabled: boolean;
  act: (action: NarrativeAction) => void;
}) {
  const state = save.state,
    n = state.narrative;
  const [talking, setTalking] = useState<ResidentId | null>(null);
  const [option, setOption] = useState<string | null>(null);
  const [summary, setSummary] = useState(false);
  const [size, setSize] = useState("1");
  const dialogue = useRef<HTMLDivElement>(null),
    confirm = useRef<HTMLDivElement>(null);
  const resident = RESIDENTS.find((r) => r.id === talking);
  const introduced = !!resident && n.introduced.includes(resident.id);
  useEffect(() => {
    if (talking) dialogue.current?.focus();
  }, [talking]);
  useEffect(() => {
    if (option) confirm.current?.focus();
  }, [option]);
  useEffect(() => {
    if (introduced) {
      setOption(null);
      dialogue.current?.focus();
    }
  }, [introduced]);
  function close() {
    const id = talking;
    setTalking(null);
    setOption(null);
    setSummary(false);
    requestAnimationFrame(() => document.getElementById(`talk-${id}`)?.focus());
  }
  return (
    <section
      className="village-story"
      style={{ fontSize: `${size}em` }}
      aria-labelledby="resident-title"
    >
      <div className="village-heading">
        <h2 id="resident-title">People of Merewick</h2>
        <label>
          Story text size
          <select
            aria-label="Story text size"
            value={size}
            onChange={(e) => setSize(e.target.value)}
          >
            <option value="1">Standard</option>
            <option value="1.15">Large</option>
            <option value="1.3">Larger</option>
          </select>
        </label>
      </div>
      <p>
        Small acts of help become shared history. Conversations are untimed and
        stay available while people work.
      </p>
      <div className="village-resident-list">
        {RESIDENTS.map((r) => {
          const available = r.requires.every((c) => meets(state, c));
          return (
            <article className="village-card village-resident" key={r.id}>
              <span
                className={`resident-monogram resident-${r.id}`}
                aria-hidden="true"
              >
                {r.name[0]}
              </span>
              <h3>{r.name}</h3>
              <p className="resident-role">{tr(r.role)}</p>
              <p>
                {available
                  ? relationship(state, r.id)
                  : "Arrives after cottage repair"}
              </p>
              <p>
                {available
                  ? residentRoutine(state, r.id)
                  : "A warm window will bring the first new arrival."}
              </p>
              <button
                className="button secondary"
                id={`talk-${r.id}`}
                disabled={disabled || !available}
                onClick={() => {
                  setTalking(r.id);
                  setOption(null);
                  setSummary(false);
                }}
              >
                Talk to {r.name}
              </button>
            </article>
          );
        })}
      </div>
      {resident && (
        <div
          className="village-card village-dialogue"
          role="region"
          aria-label={`Conversation with ${resident.name}`}
          ref={dialogue}
          tabIndex={-1}
        >
          <div className="eyebrow">BY THE MERE</div>
          <h3>{resident.name}</h3>
          <p>
            {summary
              ? tr(resident.role) + ". " + residentReaction(state, resident.id)
              : introduced
                ? residentReaction(state, resident.id)
                : tr(resident.intro)}
          </p>
          {!summary && (
            <button className="button quiet" onClick={() => setSummary(true)}>
              Skip to conversation summary
            </button>
          )}
          {!introduced && !option && (
            <div className="village-actions">
              {resident.options.map((o) => (
                <button
                  key={o.id}
                  className="button secondary"
                  disabled={disabled}
                  onClick={() => setOption(o.id)}
                >
                  {tr(o.text)}
                </button>
              ))}
            </div>
          )}
          {!introduced && option && (
            <div
              className="notice"
              ref={confirm}
              tabIndex={-1}
              aria-label="Welcome confirmation"
            >
              <p>{tr(resident.options.find((o) => o.id === option)!.text)}</p>
              <p>
                {resident.id === "jun"
                  ? "This welcome stays in your journal and changes the garden's later detail and conversation. Both welcomes support all village projects. No supplies are spent."
                  : "Record this introduction in your journal. No supplies are spent."}
              </p>
              <div className="village-actions">
                <button
                  className="button primary"
                  disabled={disabled}
                  onClick={() =>
                    act({ kind: "introduce", resident: resident.id, option })
                  }
                >
                  Confirm welcome
                </button>
                <button
                  className="button secondary"
                  onClick={() => {
                    setOption(null);
                    dialogue.current?.focus();
                  }}
                >
                  Choose another response
                </button>
              </div>
            </div>
          )}
          {introduced && (
            <p className="village-recorded">
              Your introduction is recorded.{" "}
              {resident.id === "jun"
                ? n.choices["jun.garden"] === "shared"
                  ? "You chose a shared harvest and meals."
                  : "You chose a quiet seed exchange."
                : "They remember your offer of help."}
            </p>
          )}
          <button className="button quiet" onClick={close}>
            Close conversation
          </button>
        </div>
      )}
      <section aria-labelledby="village-journal">
        <h2 id="village-journal">Village journal</h2>
        <p>
          Only people, clues and goals you have reached are recorded here.
          Required information never depends on a work schedule or personal
          gift.
        </p>
        <h3>At the cottage</h3>
        {OBSERVATIONS.map((o) => {
          const found = o.grants.every((id) => n.evidence.includes(id));
          return (
            <article className="village-card" key={o.id}>
              <h4>{tr(o.title)}</h4>
              {found ? (
                <p>{tr(o.text)}</p>
              ) : (
                <>
                  <p>
                    {state.economy.restored.includes("cottage")
                      ? "The repaired cottage is ready to explore."
                      : "Restore the cottage to explore inside."}
                  </p>
                  <button
                    className="button secondary"
                    disabled={
                      disabled || !o.requires.every((c) => meets(state, c))
                    }
                    onClick={() => act({ kind: "observe", observation: o.id })}
                  >
                    {tr(o.title)}
                  </button>
                </>
              )}
            </article>
          );
        })}
        <h3>Current goals</h3>
        {QUESTS.filter(
          (q) => availableQuest(state, q) && !n.completed.includes(q.id),
        ).map((q) => {
          const reason = completionReason(state, q);
          return (
            <article className="village-card" key={q.id}>
              <div className="eyebrow">
                {q.required ? "VILLAGE STORY" : "PERSONAL · OPTIONAL"}
              </div>
              <h4>{tr(q.title)}</h4>
              <p>{tr(q.description)}</p>
              <ul>
                {q.objectives.map((o) => (
                  <li key={o.text}>
                    {meets(state, o.condition) ? "Done: " : "Next: "}
                    {tr(o.text)}
                  </li>
                ))}
              </ul>
              {!!Object.keys(q.cost ?? {}).length && (
                <p>
                  Completing this task spends{" "}
                  {Object.entries(q.cost!)
                    .map(
                      ([key, amount]) =>
                        `${amount} ${key === "goods" ? "crafted good" : key}`,
                    )
                    .join(" + ")}
                  . Story keepsakes remain in your journal.
                </p>
              )}
              {!!Object.keys(q.reward).length && (
                <p>
                  One-time supplies:{" "}
                  {Object.entries(q.reward)
                    .map(([key, amount]) => `${amount} ${key}`)
                    .join(" + ")}
                  . Overflow is kept as stored rewards.
                </p>
              )}
              <button
                className="button secondary"
                disabled={disabled || !!reason}
                onClick={() => act({ kind: "complete", quest: q.id })}
              >
                Record progress: {tr(q.title)}
              </button>
              {reason && <p className="field-help">{reason}</p>}
            </article>
          );
        })}
        {n.completed.includes("q1.crossing") && (
          <p className="notice">
            The landing is ready. Expedition routes and their discoveries come
            in the next phase; your current journal remains available.
          </p>
        )}
        <details className="village-card">
          <summary>
            Shared history · {n.completed.length} completed goals
          </summary>
          {!n.completed.length && (
            <p>Your shared history will begin with the first completed goal.</p>
          )}
          {n.completed.map((id) => {
            const q = QUESTS.find((q) => q.id === id)!;
            return (
              <article key={id}>
                <h4>{tr(q.title)}</h4>
                <p>{tr(q.payoff)}</p>
              </article>
            );
          })}
          {n.introduced.includes("jun") && (
            <p>
              {n.choices["jun.garden"] === "shared"
                ? "Jun's welcome: a shared harvest and meals planned together."
                : "Jun's welcome: a quiet seed exchange for every arrival."}
            </p>
          )}
        </details>
      </section>
    </section>
  );
}
