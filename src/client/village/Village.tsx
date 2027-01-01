import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type FormEvent,
} from "react";
import { download } from "../files";
import { MAX_IMPORT_BYTES, parseSave, serializeSave } from "./codec";
import { landmarks } from "./content";
import type { VillageSave } from "./model";
import { villageSession as session } from "./session";
import "./village.css";

function VillageScene({ discoveries }: { discoveries: string[] }) {
  return (
    <svg
      className="village-scene"
      role="img"
      aria-labelledby="village-scene-title"
      viewBox="0 0 800 380"
    >
      <title id="village-scene-title">
        Merewick: a cottage, river landing and lantern square. Use the place
        list below to explore.
      </title>
      <defs>
        <linearGradient id="village-dusk" x2="0" y2="1">
          <stop stopColor="#34515b" />
          <stop offset="1" stopColor="#183540" />
        </linearGradient>
        <radialGradient id="village-warm">
          <stop stopColor="#f2be69" stopOpacity=".5" />
          <stop offset="1" stopColor="#f2be69" stopOpacity="0" />
        </radialGradient>
      </defs>
      <path fill="url(#village-dusk)" d="M0 0h800v380H0z" />
      <circle cx="681" cy="69" r="26" fill="#e6dcc0" opacity=".8" />
      <path
        d="m0 194 128-65 115 54 133-66 166 86 124-56 134 68v159H0Z"
        fill="#3c5b50"
      />
      <path d="M0 275q155-66 310 7t490-6v104H0Z" fill="#597f83" />
      <path
        d="M0 298q155-66 310 7t490-6"
        fill="none"
        stroke="#a4c0b4"
        strokeWidth="3"
        opacity=".35"
      />
      <path d="m65 242 287-133 304 145-278 109Z" fill="#718467" />
      <path d="m282 281 65-37 138 64-53 27Z" fill="#c9ba94" opacity=".8" />
      <path d="m118 190 102 53v72l-102-52Z" fill="#d7c5a2" />
      <path d="m220 243 92-46v70l-92 48Z" fill="#ab9a7b" />
      <path d="m96 191 89-100 128 60-93 98Z" fill="#ac6d52" />
      <path d="m220 249 93-98 24 48-25 12Z" fill="#795644" />
      <path
        d="m144 161 70 33m-43-63 68 33"
        stroke="#714f43"
        strokeWidth="4"
        opacity=".6"
      />
      <path d="m157 234 30 15v48l-30-15Z" fill="#594d41" />
      {discoveries.includes("cottage") && (
        <ellipse cx="270" cy="260" rx="77" ry="59" fill="url(#village-warm)" />
      )}
      <path
        d="m246 243 34-17v30l-34 17Z"
        fill={discoveries.includes("cottage") ? "#f2be69" : "#43564f"}
      />
      <path d="m503 262 116 54-42 22-117-54Z" fill="#92735a" />
      <path d="m492 279 90 42m-64-57 90 42" stroke="#665546" strokeWidth="3" />
      <path d="M493 289v28m109-2v27" stroke="#665546" strokeWidth="7" />
      <path d="M423 244v-94" stroke="#84634e" strokeWidth="7" />
      {discoveries.includes("lantern-square") && (
        <circle cx="423" cy="163" r="53" fill="url(#village-warm)" />
      )}
      <path
        d="m411 146 12-8 12 8v27l-12 7-12-7Z"
        fill={discoveries.includes("lantern-square") ? "#e9ba72" : "#ae9d76"}
      />
      <g fill="#a6b68b">
        <ellipse cx="93" cy="252" rx="18" ry="8" />
        <ellipse cx="344" cy="193" rx="19" ry="9" />
        <ellipse cx="571" cy="255" rx="25" ry="9" />
      </g>
      <path d="M726 153v-45l13-14 13 14v45" fill="#b3b49d" opacity=".55" />
    </svg>
  );
}

export default function Village() {
  const state = useSyncExternalStore(session.subscribe, session.getSnapshot);
  const [name, setName] = useState("Merewick");
  const [seed, setSeed] = useState("");
  const [imported, setImported] = useState<VillageSave | null>(null);
  const [fileError, setFileError] = useState("");
  const [reading, setReading] = useState(false);
  const [exportMessage, setExportMessage] = useState("");
  const importInput = useRef<HTMLInputElement>(null);
  const confirmation = useRef<HTMLDivElement>(null);
  const save = state.save;
  const disabled =
    !state.ready ||
    state.busy ||
    !!state.draft ||
    state.externalChange ||
    reading ||
    !!imported;
  useEffect(() => {
    void session.open().then(() => session.resume());
  }, []);
  useEffect(() => {
    if (imported) confirmation.current?.focus();
  }, [imported]);
  function cancelImport() {
    setImported(null);
    requestAnimationFrame(() => importInput.current?.focus());
  }
  async function chooseFile(file?: File) {
    if (!file || state.busy || state.draft) return;
    setReading(true);
    setFileError("");
    setExportMessage("");
    try {
      if (file.size > MAX_IMPORT_BYTES)
        throw new Error("Choose a backup smaller than 5 MiB.");
      setImported(parseSave(await file.text()));
    } catch (error) {
      setFileError((error as Error).message);
    } finally {
      setReading(false);
      if (importInput.current) importInput.current.value = "";
    }
  }
  function exportBackup(value: unknown, suffix: string) {
    try {
      download(
        new Blob([JSON.stringify(value, null, 2)], {
          type: "application/json",
        }),
        `tiny-village-${suffix}.json`,
      );
      setExportMessage(
        suffix === "unsaved-recovery"
          ? "Unsaved recovery backup exported. This change is still not saved on this device."
          : "Backup exported. Keep a copy outside this browser.",
      );
    } catch {
      setFileError(
        "The backup could not be exported. Keep this page open and retry.",
      );
    }
  }
  function create(event: FormEvent) {
    event.preventDefault();
    void session.create(name, seed.trim() || crypto.randomUUID());
  }
  return (
    <section className="page village-page" aria-busy={state.busy || reading}>
      <a className="inline-link" href="#games">
        ← Games
      </a>
      <div className="eyebrow">A LIGHT IN THE WINDOW</div>
      <h1>
        Tiny Village<span className="brand-dot">.</span>
      </h1>
      <p className="page-description">
        A quiet place to begin again. Discover Merewick and keep your village
        close.
      </p>
      {state.error && (
        <p className="notice error" role="alert">
          {state.error}
        </p>
      )}
      {state.problem && (
        <p className="notice error" role="alert">
          This village could not be opened: {state.problem} Its stored record
          has been kept. Export the stored backup before replacing it.
        </p>
      )}
      {fileError && (
        <p className="notice error" role="alert">
          {fileError}
        </p>
      )}
      {state.message && (
        <p role="status" className="notice">
          {state.message}
        </p>
      )}
      {exportMessage && (
        <p role="status" className="notice">
          {exportMessage}
        </p>
      )}
      {state.externalChange && (
        <p className="notice">
          Another tab saved this village. Load the latest village before
          continuing.
        </p>
      )}
      {(!state.ready || state.externalChange) && (
        <button
          className="button secondary"
          disabled={state.busy || !!state.draft}
          onClick={() => void session.refresh()}
        >
          Load latest village
        </button>
      )}
      {state.busy && <p role="status">Saving village…</p>}
      {state.draft && (
        <div className="village-card">
          <h2>Keep your unsaved change safe</h2>
          <p>
            The scene below shows your last confirmed save. A recovery backup
            contains the change that could not be saved.
          </p>
          <div className="village-actions">
            <button
              className="button primary"
              disabled={state.busy || !state.retryable}
              onClick={() => void session.retry()}
            >
              Retry saving
            </button>
            <button
              className="button secondary"
              onClick={() => exportBackup(state.draft, "unsaved-recovery")}
            >
              Export unsaved recovery
            </button>
            <button
              className="button quiet"
              disabled={state.busy}
              onClick={() => {
                if (
                  confirm(
                    "Discard the unsaved change? Your previous stored village will be kept.",
                  )
                )
                  session.discardDraft();
              }}
            >
              Discard unsaved change
            </button>
          </div>
        </div>
      )}
      {!save && !state.token && state.ready && (
        <form className="village-card" onSubmit={create}>
          <h2>Make a home in Merewick</h2>
          <label htmlFor="village-name">Village name</label>
          <input
            id="village-name"
            value={name}
            maxLength={32}
            required
            disabled={disabled}
            onChange={(event) => setName(event.target.value)}
          />
          <label htmlFor="village-seed">World seed (optional)</label>
          <input
            id="village-seed"
            value={seed}
            maxLength={64}
            disabled={disabled}
            onChange={(event) => setSeed(event.target.value)}
          />
          <p className="field-help">
            The same seed and choices recreate the same discoveries. Leave blank
            for a new variation.
          </p>
          <button
            className="button primary"
            disabled={disabled || !name.trim()}
          >
            Start village
          </button>
        </form>
      )}
      {save && (
        <>
          <div className="village-heading">
            <h2>{save.state.name}</h2>
            <span className="village-saved">
              Saved on this device
            </span>
          </div>
          <VillageScene
            discoveries={save.state.discoveries.map((item) => item.id)}
          />
          <p className="field-help">
            An early glimpse of Lanternfall. For now, explore its quiet places
            and keep a backup of your discoveries.
          </p>
          <dl className="village-resources" aria-label="Village supplies">
            {Object.entries(save.state.resources).map(
              ([resource, quantity]) => (
                <div key={resource}>
                  <dt>{resource === "goods" ? "Crafted goods" : resource}</dt>
                  <dd>{quantity}</dd>
                </div>
              ),
            )}
          </dl>
          <h2>Take a look around</h2>
          <div className="village-places">
            {landmarks.map((place) => {
              const discovery = save.state.discoveries.find(
                (item) => item.id === place.id,
              );
              return (
                <article className="village-card" key={place.id}>
                  <h3>{place.name}</h3>
                  <p>{place.description}</p>
                  {discovery ? (
                    <p className="village-discovery">
                      {place.discoveries[discovery.variant]}
                    </p>
                  ) : (
                    <button
                      className="button secondary"
                      disabled={disabled}
                      onClick={() => void session.inspect(place.id)}
                    >
                      Look at {place.name.toLowerCase()}
                    </button>
                  )}
                </article>
              );
            })}
          </div>
          <p className="field-help">
            Discoveries save before they appear here. Supplies are ready for
            future restoration; looking around never spends them.
          </p>
          {save.state.clock.creditedThrough > Date.now() + 60_000 && (
            <div className="notice">
              <p>
                Your device clock is earlier than this save. Progress is safe;
                future production time is paused until it catches up.
              </p>
              <button
                className="button secondary"
                disabled={disabled}
                onClick={() => {
                  if (
                    confirm(
                      "Reset the production clock to this device's time? This grants no resources.",
                    )
                  )
                    void session.rebaseClock();
                }}
              >
                Reset production clock
              </button>
            </div>
          )}
        </>
      )}
      <section className="village-card" aria-labelledby="village-backups">
        <h2 id="village-backups">Your village, on this device</h2>
        <p>
          Local saves belong to this browser and this address, with no cloud
          sync. Browser storage can be cleared or evicted. Export a backup
          before switching devices or addresses.
        </p>
        <div className="village-actions">
          {save && (
            <button
              className="button secondary"
              disabled={state.busy}
              onClick={() =>
                exportBackup(JSON.parse(serializeSave(save)), "backup")
              }
            >
              Export village backup
            </button>
          )}
          {state.problem && state.raw != null && (
            <button
              className="button secondary"
              onClick={() => exportBackup(state.raw, "stored-recovery")}
            >
              Export stored backup
            </button>
          )}
          {state.checkpoint && (
            <button
              className="button secondary"
              disabled={disabled}
              onClick={() => {
                if (
                  confirm(
                    "Restore the last-known-good checkpoint? Export your current village first. This replaces the current village.",
                  )
                )
                  void session.replace(state.checkpoint!);
              }}
            >
              Restore checkpoint
            </button>
          )}
        </div>
        <label htmlFor="village-import">Import village backup</label>
        <input
          ref={importInput}
          id="village-import"
          type="file"
          accept="application/json,.json"
          disabled={disabled}
          onChange={(event) => void chooseFile(event.target.files?.[0])}
        />
        <p className="field-help">
          Tiny Village JSON backup · up to 5 MiB. A valid backup is previewed
          before replacement.
        </p>
        {imported && (
          <div
            className="notice"
            ref={confirmation}
            tabIndex={-1}
            aria-labelledby="import-preview"
          >
            <h3 id="import-preview">Import “{imported.state.name}”?</h3>
            <p>
              {imported.state.discoveries.length} discoveries.{" "}
              {state.token
                ? "This replaces your current village. Export a backup first if you want to keep it."
                : "This will become your village on this device."}
            </p>
            <div className="village-actions">
              <button
                className="button primary"
                disabled={state.busy || state.externalChange}
                onClick={() => {
                  const candidate = imported;
                  setImported(null);
                  void session.replace(candidate);
                }}
              >
                Confirm import
              </button>
              <button
                className="button secondary"
                disabled={state.busy}
                onClick={cancelImport}
              >
                Cancel import
              </button>
            </div>
          </div>
        )}
        <p className="field-help">
          Check Settings → Offline access for installation readiness. This
          foundation and its saves work offline after the shell is ready.
        </p>
      </section>
    </section>
  );
}
