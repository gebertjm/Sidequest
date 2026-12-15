import { useEffect, useRef, useState } from "react";
import {
  composePrompt,
  defaultPromptOptions,
  isHumanSubject,
  promptFields,
  promptPresets,
  restorePromptOptions,
  type ComposedPrompt,
  type PromptField,
  type PromptOptions,
} from "./prompts";

const STORAGE_KEY = "sidequest-prompt-generator-v1";
function loadDraft() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    return {
      options: restorePromptOptions(saved.options),
      seed: typeof saved.seed === "string" ? saved.seed.slice(0, 64) : "",
      output:
        saved.output &&
        typeof saved.output.positive === "string" &&
        typeof saved.output.negative === "string" &&
        typeof saved.output.seed === "string"
          ? ({
              positive: saved.output.positive.slice(0, 2048),
              negative: saved.output.negative.slice(0, 1024),
              seed: saved.output.seed.slice(0, 64),
            } as ComposedPrompt)
          : undefined,
    };
  } catch {
    return {
      options: { ...defaultPromptOptions },
      seed: "",
      output: undefined,
    };
  }
}

export function PromptGenerator({
  onUse,
  canUse,
}: {
  onUse: (prompt: string) => void;
  canUse: boolean;
}) {
  const [draft, setDraft] = useState(loadDraft);
  const [status, setStatus] = useState("");
  const [storageError, setStorageError] = useState(false);
  const [peopleOpen, setPeopleOpen] = useState(false);
  const positiveInput = useRef<HTMLTextAreaElement>(null);
  const negativeInput = useRef<HTMLTextAreaElement>(null);
  const { options, seed, output } = draft;
  const human = isHumanSubject(options.subject);
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(draft));
      setStorageError(false);
    } catch {
      setStorageError(true);
    }
  }, [draft]);
  function update(key: keyof PromptOptions, value: string) {
    setDraft((previous) => ({
      ...previous,
      options: { ...previous.options, [key]: value },
    }));
  }
  function field(key: PromptField, disabled = false) {
    return (
      <div className="prompt-field" key={key}>
        <label htmlFor={`builder-${key}`}>{promptFields[key].label}</label>
        <select
          id={`builder-${key}`}
          value={options[key]}
          disabled={disabled}
          onChange={(event) => update(key, event.target.value)}
        >
          {key !== "subject" && (
            <option value="random">Random · vary each time</option>
          )}
          {promptFields[key].options.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </div>
    );
  }
  async function copy(which: "positive" | "negative") {
    if (!output) return;
    try {
      await navigator.clipboard.writeText(output[which]);
      setStatus(
        which === "positive" ? "Prompt copied." : "Negative prompt copied.",
      );
    } catch {
      const input =
        which === "positive" ? positiveInput.current : negativeInput.current;
      input?.focus();
      input?.select();
      setStatus(
        "Select Copy from your device’s text menu to copy the highlighted prompt.",
      );
    }
  }
  return (
    <section className="page prompt-builder">
      <a className="inline-link" href="#tools">
        ← My tools
      </a>
      <div className="eyebrow studio-eyebrow">THE START OF SOMETHING</div>
      <h1>
        Find your next <em>image.</em>
      </h1>
      <p className="page-description">
        Make a prompt for an image model. Let chance lead, or choose the details
        that matter. Works offline, with no generation quota used.
      </p>
      <form
        className="generator-card"
        onSubmit={(event) => {
          event.preventDefault();
          const nextSeed = seed.trim() || crypto.randomUUID().slice(0, 8);
          const next = composePrompt(options, nextSeed);
          setDraft({ ...draft, output: next });
          setStatus(
            "New prompt ready. Edit it below, copy it, or use it in the image studio.",
          );
          requestAnimationFrame(() => positiveInput.current?.focus());
        }}
      >
        <h2>Start with a spark</h2>
        <div
          className="preset-options"
          role="group"
          aria-label="Prompt presets"
        >
          {promptPresets.map((preset) => (
            <button
              key={preset.name}
              className="button secondary"
              type="button"
              onClick={() => {
                setDraft({
                  ...draft,
                  options: {
                    ...defaultPromptOptions,
                    ...preset.values,
                    details: options.details,
                    avoid: options.avoid,
                  },
                });
                setPeopleOpen(
                  preset.name === "Figure study" || preset.name === "Anatomy",
                );
                setStatus(
                  `${preset.name} controls selected. Generate a prompt when ready.`,
                );
              }}
            >
              {preset.name}
            </button>
          ))}
        </div>
        <p className="field-help">
          Chosen values stay fixed. Fields set to Random change with each new
          seed. Presets replace the controls and keep your custom details.
        </p>
        <div className="image-actions">
          <button className="button primary" type="submit">
            Generate prompt
          </button>
        </div>
        <div className="prompt-field-grid">
          {(
            [
              "subject",
              "style",
              "setting",
              "framing",
              "lighting",
              "mood",
            ] as const
          ).map((key) => field(key))}
        </div>
        <details
          className="prompt-details"
          open={peopleOpen}
          onToggle={(event) => setPeopleOpen(event.currentTarget.open)}
        >
          <summary>People, figure & anatomy</summary>
          <p className="field-help">
            Human subjects are always adults, ages 25+. Nude and draped studies
            use a nonsexual fine-art or educational context.
          </p>
          {!human && (
            <p className="field-help">
              These controls apply when you choose people or fantasy characters.
            </p>
          )}
          <div className="prompt-field-grid">
            {(
              ["presentation", "age", "build", "skin", "hair", "pose"] as const
            ).map((key) => field(key, !human))}
            <div className="prompt-field">
              <label htmlFor="builder-coverage">Figure / coverage</label>
              <select
                id="builder-coverage"
                value={options.coverage}
                disabled={!human}
                onChange={(event) => update("coverage", event.target.value)}
              >
                <option value="clothed">Fully clothed</option>
                <option value="draped">Draped figure study · adult</option>
                <option value="nude">Nude figure study · adult</option>
              </select>
            </div>
            {field("clothing", !human || options.coverage !== "clothed")}
            {field("anatomy", !human)}
          </div>
        </details>
        <details className="prompt-details">
          <summary>Color & repeatable randomness</summary>
          <div className="prompt-field-grid">
            {field("palette")}
            <div className="prompt-field">
              <label htmlFor="builder-seed">Seed (optional)</label>
              <input
                id="builder-seed"
                value={seed}
                maxLength={64}
                placeholder="A word or number"
                onChange={(event) =>
                  setDraft({ ...draft, seed: event.target.value })
                }
              />
            </div>
          </div>
          <p className="field-help">
            Leave the seed blank for a fresh variation. The same seed and
            controls recreate the same prompt. This seed controls prompt text,
            not the image model.
          </p>
        </details>
        <div className="prompt-custom">
          <label htmlFor="builder-details">Specific details to include</label>
          <textarea
            id="builder-details"
            rows={3}
            maxLength={600}
            value={options.details}
            placeholder="Freckles, a silver prosthetic hand, a green scarf, holding a ceramic cup…"
            onChange={(event) => update("details", event.target.value)}
          />
          <label htmlFor="builder-avoid">Things to avoid</label>
          <input
            id="builder-avoid"
            maxLength={400}
            value={options.avoid}
            placeholder="Hats, busy backgrounds, oversaturated colors…"
            onChange={(event) => update("avoid", event.target.value)}
          />
        </div>
        <div className="image-actions">
          <button className="button primary" type="submit">
            Generate with these details
          </button>
          <button
            className="button secondary"
            type="button"
            onClick={() => {
              setDraft({
                ...draft,
                options: { ...defaultPromptOptions },
                seed: "",
              });
              setStatus("Controls reset. Your last prompt is still below.");
            }}
          >
            Reset controls
          </button>
        </div>
      </form>
      {status && (
        <p className="notice" role="status">
          {status}
        </p>
      )}
      {storageError && (
        <p className="notice">
          Device storage couldn’t save this draft. Copy your prompt before
          leaving this page.
        </p>
      )}
      {output ? (
        <section
          className="generator-card prompt-output"
          aria-label="Generated prompts"
        >
          <div className="section-heading">
            <h2>Your starting point</h2>
            <span className="count-badge">Editable · ready to copy</span>
          </div>
          <label htmlFor="builder-positive">Image prompt</label>
          <textarea
            id="builder-positive"
            ref={positiveInput}
            rows={12}
            maxLength={2048}
            value={output.positive}
            onChange={(event) =>
              setDraft({
                ...draft,
                output: { ...output, positive: event.target.value },
              })
            }
          />
          <div className="prompt-footer">
            <span>{output.positive.length.toLocaleString()} / 2,048</span>
            <span>Generated with seed: {output.seed}</span>
          </div>
          <div className="image-actions">
            <button
              className="button secondary"
              disabled={!output.positive.trim()}
              onClick={() => copy("positive")}
            >
              Copy prompt
            </button>
            <button
              className="button primary"
              disabled={!canUse || !output.positive.trim()}
              onClick={() => onUse(output.positive)}
            >
              Use in image studio
            </button>
            <button
              className="button secondary"
              onClick={() => {
                setDraft({ ...draft, seed: output.seed });
                setStatus(
                  "Seed filled in. Keep the same controls to recreate this prompt.",
                );
              }}
            >
              Reuse seed
            </button>
          </div>
          {!canUse && (
            <p className="field-help">
              Finish saving your current image or resolving its request before
              sending a new prompt to the studio.
            </p>
          )}
          <label htmlFor="builder-negative">Negative prompt</label>
          <textarea
            id="builder-negative"
            ref={negativeInput}
            rows={3}
            maxLength={1024}
            value={output.negative}
            onChange={(event) =>
              setDraft({
                ...draft,
                output: { ...output, negative: event.target.value },
              })
            }
          />
          <div className="image-actions">
            <button
              className="button secondary"
              disabled={!output.negative.trim()}
              onClick={() => copy("negative")}
            >
              Copy negative prompt
            </button>
          </div>
          <p className="field-help">
            Paste negatives into a model’s separate negative-prompt field if
            supported. Sidequest’s image studio takes only the image prompt.
            Model support for nudity and anatomy varies.
          </p>
        </section>
      ) : (
        <div className="empty-state prompt-empty">
          <h2>A few choices. Endless directions.</h2>
          <p>
            Generate your first prompt above. Your editable result and controls
            will stay on this device.
          </p>
        </div>
      )}
    </section>
  );
}
