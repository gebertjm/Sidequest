import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  lazy,
  Suspense,
  Component,
  type ReactNode,
  type FormEvent,
} from "react";
import {
  deleteImage,
  deleteJob,
  getCooldown,
  imageMetadata,
  listImages,
  listJobs,
  saveCooldown,
  saveImage,
  saveJob,
  type ImageJob,
  type SavedImage,
} from "./client/db";
import {
  workersAI,
  ImageRequestError,
  type ClientImageProvider,
} from "./client/provider";
import { download, exportImage, validateImport } from "./client/files";
import { setupOffline } from "./client/offline";
import { PromptGenerator } from "./client/PromptGenerator";
import {
  setAppUpdatePending,
  villageUpdateBlocked,
  subscribeVillageGuard,
} from "./client/villageGuard";

const Village = lazy(() => import("./client/village/Village"));
class GameBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <section className="page">
        <h1>Village unavailable</h1>
        <p role="alert">
          The game could not load. Reopen online to finish installing its
          offline copy, then try again. Stored villages have not been reset.
        </p>
        <a className="button secondary" href="#games">
          Back to Games
        </a>
      </section>
    ) : (
      this.props.children
    );
  }
}

type Preferences = {
  name: string;
  theme: "system" | "light" | "dark";
  showPerchance: boolean;
};
function initialPreferences(): Preferences {
  try {
    const value = JSON.parse(
      localStorage.getItem("sidequest-preferences-v1") || "{}",
    );
    return {
      name:
        typeof value.name === "string" && value.name.trim()
          ? value.name.slice(0, 32)
          : "Sidequest",
      theme: ["system", "light", "dark"].includes(value.theme)
        ? value.theme
        : "system",
      showPerchance: value.showPerchance === true,
    };
  } catch {
    return { name: "Sidequest", theme: "system", showPerchance: false };
  }
}
function useBlobURL(blob?: Blob) {
  const [url, setURL] = useState("");
  useEffect(() => {
    if (!blob) {
      setURL("");
      return;
    }
    const value = URL.createObjectURL(blob);
    setURL(value);
    return () => URL.revokeObjectURL(value);
  }, [blob]);
  return url;
}
function Artwork({
  image,
  className = "",
}: {
  image: SavedImage;
  className?: string;
}) {
  const url = useBlobURL(image.blob);
  return url ? (
    <img
      className={className}
      src={url}
      alt={image.prompt || "Imported artwork"}
      loading="lazy"
    />
  ) : null;
}
function Icon({
  name,
}: {
  name: "compass" | "home" | "grid" | "settings" | "spark" | "arrow";
}) {
  const paths = {
    compass: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="m16 8-2.5 5.5L8 16l2.5-5.5Z" />
      </>
    ),
    home: <path d="m3 10 9-7 9 7v10h-6v-7H9v7H3Z" />,
    grid: (
      <>
        <rect x="3" y="3" width="7" height="7" rx="2" />
        <rect x="14" y="3" width="7" height="7" rx="2" />
        <rect x="3" y="14" width="7" height="7" rx="2" />
        <rect x="14" y="14" width="7" height="7" rx="2" />
      </>
    ),
    settings: (
      <>
        <circle cx="12" cy="12" r="4" />
        <path d="m9 3-1 3-3-1-2 4 2 3-2 3 2 4 3-1 1 3h6l1-3 3 1 2-4-2-3 2-3-2-4-3 1-1-3Z" />
      </>
    ),
    spark: (
      <path d="m12 3 2.6 6.4L21 12l-6.4 2.6L12 21l-2.6-6.4L3 12l6.4-2.6Z" />
    ),
    arrow: <path d="M5 12h14m-6-6 6 6-6 6" />,
  };
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24">
      {paths[name]}
    </svg>
  );
}
const pages = [
  "home",
  "tools",
  "studio",
  "prompts",
  "gallery",
  "settings",
  "games",
  "village",
];
const readPage = () =>
  pages.includes(location.hash.slice(1)) ? location.hash.slice(1) : "home";

export function App({
  provider = workersAI,
}: {
  provider?: ClientImageProvider;
}) {
  const [page, setPage] = useState(readPage);
  const villageBlocked = useSyncExternalStore(
    subscribeVillageGuard,
    villageUpdateBlocked,
  );
  const [preferences, setPreferences] = useState(initialPreferences);
  const [name, setName] = useState(preferences.name);
  const [online, setOnline] = useState(navigator.onLine);
  const [images, setImages] = useState<SavedImage[]>([]);
  const [jobs, setJobs] = useState<ImageJob[]>([]);
  const [prompt, setPrompt] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [storageOK, setStorageOK] = useState(true);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [preview, setPreview] = useState<SavedImage>();
  const [unsaved, setUnsaved] = useState<SavedImage>();
  const [cooldown, setCooldown] = useState<{
    retryAt: number;
    message: string;
  }>();
  const [now, setNow] = useState(Date.now());
  const [offlineStatus, setOfflineStatus] = useState(
    "Preparing offline access…",
  );
  const [update, setUpdate] = useState<ServiceWorkerRegistration>();
  const [updateRequested, setUpdateRequested] = useState(false);
  const lock = useRef(false);
  const main = useRef<HTMLElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const active = jobs.find((job) => job.status !== "failed");
  const blocked = cooldown && cooldown.retryAt > now;
  const refresh = useCallback(async () => {
    setImages(await listImages());
    setJobs(await listJobs());
  }, []);

  useEffect(() => {
    const route = () => {
      setPage(readPage());
      window.scrollTo(0, 0);
      main.current?.focus({ preventScroll: true });
    };
    const connection = () => setOnline(navigator.onLine);
    addEventListener("hashchange", route);
    addEventListener("online", connection);
    addEventListener("offline", connection);
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      removeEventListener("hashchange", route);
      removeEventListener("online", connection);
      removeEventListener("offline", connection);
      clearInterval(timer);
    };
  }, []);
  useEffect(() => {
    let mounted = true;
    Promise.all([listImages(), listJobs(), getCooldown()])
      .then(([saved, pending, limit]) => {
        if (mounted) {
          setImages(saved);
          setJobs(pending);
          if (limit) setCooldown(limit);
        }
      })
      .catch(() => {
        if (mounted) {
          setStorageOK(false);
          setError(
            "Device storage is unavailable. Generation is disabled so a request or image cannot be lost.",
          );
        }
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);
  useEffect(() => {
    const apply = () => {
      const dark =
        preferences.theme === "dark" ||
        (preferences.theme === "system" &&
          matchMedia("(prefers-color-scheme: dark)").matches);
      document.documentElement.dataset.color = dark ? "dark" : "light";
      document
        .querySelector('meta[name="theme-color"]')
        ?.setAttribute("content", dark ? "#211f26" : "#f7f6f2");
    };
    document.title = `${preferences.name} — ${page === "village" ? "Tiny Village" : page === "games" ? "Games" : "image studio"}`;
    const media = matchMedia("(prefers-color-scheme: dark)");
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, [preferences, page]);
  useEffect(() => {
    if (!import.meta.env.DEV) return setupOffline(setOfflineStatus, setUpdate);
    setOfflineStatus("Offline shell is enabled in production builds.");
  }, []);

  function preference(next: Preferences) {
    try {
      localStorage.setItem("sidequest-preferences-v1", JSON.stringify(next));
      setPreferences(next);
      setMessage("Preferences saved on this device.");
    } catch {
      setError(
        "Your preference could not be saved. Device storage may be full.",
      );
    }
  }
  async function complete(job: ImageJob, blob: Blob) {
    const image: SavedImage = {
      id: job.id,
      prompt: job.prompt,
      blob,
      createdAt: job.createdAt,
      source: "cloudflare",
      model: "@cf/black-forest-labs/flux-1-schnell",
    };
    setPreview(image);
    try {
      await saveImage(image);
      setUnsaved(undefined);
      await refresh();
      setMessage("Saved on this device. Your image is ready offline.");
    } catch {
      setUnsaved(image);
      setError(
        "Your image is ready, but storage could not save it. Export it now or use Save again. The request will not repeat.",
      );
    }
  }
  async function perform(job: ImageJob, recover: boolean) {
    setBusy(true);
    setError("");
    setMessage(
      recover
        ? "Checking the existing request…"
        : "Creating your image. This can take a little while…",
    );
    try {
      await complete(
        job,
        await (recover
          ? provider.recover(job.id)
          : provider.generate({ id: job.id, prompt: job.prompt })),
      );
    } catch (failure) {
      const problem =
        failure instanceof ImageRequestError
          ? failure
          : new ImageRequestError(
              "unknown",
              "The result could not be confirmed. Check the existing request before generating again.",
            );
      const uncertain = [
        "unknown",
        "pending",
        "auth_required",
        "unavailable",
      ].includes(problem.code);
      const next: ImageJob = {
        ...job,
        status: uncertain ? "unknown" : "failed",
        message: problem.message,
        retryAt: problem.retryAt,
      };
      try {
        await saveJob(next);
        if (problem.retryAt && problem.code !== "pending") {
          await saveCooldown(problem.retryAt, problem.message);
          setCooldown({ retryAt: problem.retryAt, message: problem.message });
        }
        await refresh();
      } catch {
        setJobs([next]);
        setStorageOK(false);
      }
      setError(problem.message);
      setMessage("");
    } finally {
      setBusy(false);
      lock.current = false;
    }
  }
  async function generate(event: FormEvent) {
    event.preventDefault();
    if (
      lock.current ||
      active ||
      blocked ||
      !online ||
      !storageOK ||
      unsaved ||
      !prompt.trim() ||
      loading
    )
      return;
    lock.current = true;
    const job: ImageJob = {
      id: crypto.randomUUID(),
      prompt: prompt.trim(),
      createdAt: Date.now(),
      status: "pending",
    };
    try {
      await saveJob(job);
      await refresh();
    } catch {
      lock.current = false;
      setStorageOK(false);
      setError(
        "The request could not be saved locally. No image request was sent.",
      );
      return;
    }
    await perform(job, false);
  }
  async function recover(job: ImageJob) {
    if (lock.current || !online) return;
    lock.current = true;
    await perform(job, true);
  }
  async function abandon(job: ImageJob) {
    if (
      !confirm(
        "This request may still finish on the server. Starting a new request may use more of your free quota. Remove this pending request from this device?",
      )
    )
      return;
    try {
      await deleteJob(job.id);
      await refresh();
      setError("");
      setMessage("Pending request removed. No new request has been sent.");
    } catch {
      setError("The pending request could not be removed.");
    }
  }
  async function importFile(file?: File) {
    if (!file || lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const blob = await validateImport(file);
      const image: SavedImage = {
        id: crypto.randomUUID(),
        prompt: prompt.trim(),
        blob,
        source: "import",
        createdAt: Date.now(),
      };
      setPreview(image);
      await saveImage(image);
      await refresh();
      setMessage("Imported and saved on this device.");
    } catch (failure) {
      setError(
        (failure as Error).message ||
          "The image could not be imported or saved.",
      );
    } finally {
      setBusy(false);
      lock.current = false;
      if (fileInput.current) fileInput.current.value = "";
    }
  }
  async function remove(image: SavedImage) {
    if (
      !confirm(
        "Delete this image and its prompt from this device? Export a copy first if you want to keep it.",
      )
    )
      return;
    try {
      await deleteImage(image.id);
      if (preview?.id === image.id) setPreview(undefined);
      await refresh();
      setMessage("Image deleted from this device.");
    } catch {
      setError("This image could not be deleted.");
    }
  }
  const imageActions = (image: SavedImage) => (
    <div className="image-actions">
      <button
        className="button secondary"
        onClick={() =>
          exportImage(image).catch(() =>
            setError("This image could not be exported."),
          )
        }
      >
        Export image
      </button>
      <button
        className="button secondary"
        onClick={() =>
          download(
            new Blob([imageMetadata(image)], { type: "application/json" }),
            `sidequest-${image.id}.json`,
          )
        }
      >
        Export prompt
      </button>
      {!unsaved && (
        <button className="button quiet danger" onClick={() => remove(image)}>
          Delete
        </button>
      )}
    </div>
  );
  const brand = (
    <>
      <span className="brand-icon">
        <Icon name="compass" />
      </span>
      <span>{preferences.name}</span>
      <span className="brand-dot">.</span>
    </>
  );

  return (
    <>
      <a
        className="skip-link"
        href="#main"
        onClick={(event) => {
          event.preventDefault();
          main.current?.focus();
        }}
      >
        Skip to content
      </a>
      <aside className="sidebar" inert={updateRequested}>
        <a className="brand" href="#home">
          {brand}
        </a>
        <div className="sidebar-label">YOUR SPACE</div>
        <nav className="navigation" aria-label="Main navigation">
          {(
            [
              ["home", "Home", "home"],
              ["tools", "My tools", "grid"],
              ["games", "Games", "compass"],
              ["gallery", "Gallery", "spark"],
              ["settings", "Settings", "settings"],
            ] as const
          ).map(([id, label, icon]) => (
            <a
              key={id}
              href={`#${id}`}
              aria-current={
                page === id ||
                (["studio", "prompts"].includes(page) && id === "tools") ||
                (page === "village" && id === "games")
                  ? "page"
                  : undefined
              }
            >
              <Icon name={icon} />
              <span>{label}</span>
            </a>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <p>
            A little space.
            <br />A world of possibilities.
          </p>
          <span className="version-label">SIDEQUEST · 0.3.0</span>
        </div>
      </aside>
      <div className="app-body">
        <header className="topbar" inert={updateRequested}>
          <a className="mobile-brand brand" href="#home">
            {brand}
          </a>
          <span className="date-label">
            A little space for everyday adventures.
          </span>
          <span className={`connection-pill ${online ? "" : "offline"}`}>
            <span className="status-dot" />
            {online ? "Online" : "Offline"}
          </span>
        </header>
        {update && (
          <div className="update-banner">
            <span>
              {updateRequested
                ? "Installing update. Your saved progress is safe…"
                : "A new version is ready. Finish saving or exporting before updating."}
            </span>
            <button
              className="button secondary"
              disabled={busy || !!unsaved || villageBlocked || updateRequested}
              onClick={() => {
                if (
                  villageUpdateBlocked() ||
                  lock.current ||
                  unsaved ||
                  !update.waiting
                )
                  return;
                // Hold new game mutations, including visibility-resume commands,
                // until activation. A delayed controllerchange must not race a save.
                setAppUpdatePending(true);
                setUpdateRequested(true);
                const release = () => {
                  setAppUpdatePending(false);
                  setUpdateRequested(false);
                };
                const changed = () => {
                  clearTimeout(timer);
                  if (villageUpdateBlocked() || lock.current) {
                    release();
                    setError(
                      "The update is installed. Finish saving or exporting, then reopen the app.",
                    );
                  } else location.reload();
                };
                const timer = setTimeout(() => {
                  navigator.serviceWorker.removeEventListener(
                    "controllerchange",
                    changed,
                  );
                  release();
                  setError(
                    "The update did not finish yet. Your village was kept; try updating again when ready.",
                  );
                }, 15_000);
                navigator.serviceWorker.addEventListener(
                  "controllerchange",
                  changed,
                  { once: true },
                );
                update.waiting?.postMessage({ type: "SKIP_WAITING" });
              }}
            >
              Update & reload
            </button>
          </div>
        )}
        <main id="main" ref={main} tabIndex={-1} inert={updateRequested}>
          {error && (
            <div className="notice error" role="alert">
              {error}
            </div>
          )}
          {message && (
            <p className="notice" role="status">
              {message}
            </p>
          )}
          {page === "games" && (
            <section className="page">
              <div className="eyebrow">SMALL WORLDS, NEW BEGINNINGS</div>
              <h1>
                Games<span className="brand-dot">.</span>
              </h1>
              <p className="page-description">
                A little adventure, saved on your device.
              </p>
              <a className="studio-card" href="#village">
                <span className="empty-icon">
                  <Icon name="home" />
                </span>
                <div>
                  <h2>Tiny Village: Lanternfall</h2>
                  <p>
                    Find a home beneath a forgotten lighthouse. An early village
                    foundation with local saves and discoveries.
                  </p>
                  <span className="inline-link">Visit Merewick →</span>
                </div>
              </a>
            </section>
          )}
          {page === "village" && (
            <GameBoundary>
              <Suspense fallback={<p role="status">Opening village…</p>}>
                <Village />
              </Suspense>
            </GameBoundary>
          )}
          {page === "home" && (
            <section className="page">
              <header className="home-welcome">
                <div className="eyebrow">EVERYDAY ADVENTURES</div>
                <h1>
                  A little space.
                  <br />
                  For your next <em>sidequest.</em>
                </h1>
                <p>
                  Turn a passing idea into a picture. Make something for your
                  next adventure, then keep it close on your device.
                </p>
                <a className="button primary" href="#studio">
                  Open image studio <Icon name="arrow" />
                </a>
              </header>
              <section className="home-install">
                <h2>Make room on your Home Screen</h2>
                <p className="page-description">
                  In Safari, tap Share → Add to Home Screen. Keep Open as Web
                  App enabled if shown, then tap Add.
                </p>
                <p className="field-help">
                  Open the installed app online once, then wait for Settings →
                  Offline access to say Ready. Saved images and manual imports
                  work offline; AI generation needs a connection.
                </p>
              </section>
            </section>
          )}
          {page === "tools" && (
            <section className="page">
              <div className="eyebrow">A COLLECTION OF POSSIBILITIES</div>
              <h1>
                My tools<span className="brand-dot">.</span>
              </h1>
              <p className="page-description">
                A little help for your next big idea.
              </p>
              <a className="studio-card" href="#studio">
                <span className="empty-icon">
                  <Icon name="spark" />
                </span>
                <div>
                  <h2>Image studio</h2>
                  <p>Imagine it. Make it. Keep it.</p>
                  <span className="inline-link">Open studio →</span>
                </div>
              </a>
              <a className="studio-card" href="#prompts">
                <span className="empty-icon">
                  <Icon name="compass" />
                </span>
                <div>
                  <h2>Image prompt generator</h2>
                  <p>A little chance. A few details. A whole new direction.</p>
                  <span className="inline-link">Build a prompt →</span>
                </div>
              </a>
            </section>
          )}
          {page === "prompts" && (
            <PromptGenerator
              canUse={!busy && !unsaved && !active}
              onUse={(next) => {
                setPrompt(next);
                setMessage(
                  "Prompt added to the studio. Review it, then choose Generate image when ready.",
                );
                location.hash = "studio";
              }}
            />
          )}
          {page === "studio" && (
            <section className="page">
              <a className="inline-link" href="#tools">
                ← My tools
              </a>
              <div className="eyebrow studio-eyebrow">A LITTLE IMAGINATION</div>
              <h1>
                Create a little <em>wonder.</em>
              </h1>
              <p className="page-description">
                Describe what’s in your head. Give it a place in the world.
              </p>
              <a className="inline-link" href="#prompts">
                Need an idea? Build a prompt →
              </a>
              <form className="generator-card" onSubmit={generate}>
                <label htmlFor="prompt">Prompt</label>
                <textarea
                  id="prompt"
                  value={prompt}
                  onChange={(event) => setPrompt(event.target.value)}
                  maxLength={2048}
                  rows={5}
                  placeholder="A tiny wizard’s cottage tucked inside an ancient oak, warm lantern light, storybook illustration…"
                  aria-describedby="prompt-help"
                  disabled={busy}
                />
                <div className="prompt-footer">
                  <span id="prompt-help">
                    {prompt.length.toLocaleString()} / 2,048
                  </span>
                  <span>Workers AI · FLUX.1 schnell</span>
                </div>
                <button
                  className="button primary generate"
                  type="submit"
                  disabled={
                    loading ||
                    busy ||
                    !!active ||
                    !!blocked ||
                    !online ||
                    !storageOK ||
                    !!unsaved ||
                    !prompt.trim()
                  }
                >
                  {busy ? "Working…" : "Generate image"}
                  <Icon name="spark" />
                </button>
                {busy && (
                  <div
                    className="generation-progress"
                    role="progressbar"
                    aria-label="Creating or retrieving image"
                  >
                    <span />
                  </div>
                )}
                <p className="field-help">
                  One image per request. Prompts go to Cloudflare. Saved images
                  stay on this device. No paid fallback or automatic retries.
                </p>
              </form>
              {!online && (
                <p className="notice">
                  You’re offline. Your gallery and image import are still
                  available.
                </p>
              )}
              {blocked && (
                <p className="notice" role="status">
                  {cooldown.message}
                  <br />
                  Available again after{" "}
                  {new Date(cooldown.retryAt).toLocaleString()}.
                </p>
              )}
              {jobs.length > 0 && (
                <section
                  className="pending-list"
                  aria-label="Saved image requests"
                >
                  {jobs.map((job) => (
                    <article className="pending-card" key={job.id}>
                      <strong>
                        {job.status === "failed"
                          ? "Request did not complete"
                          : "A request to check"}
                      </strong>
                      <p className="job-prompt">{job.prompt}</p>
                      <p>
                        {job.message ||
                          "This request was saved before contacting the server. Check it to retrieve any completed image."}
                      </p>
                      <div className="image-actions">
                        <button
                          className="button secondary"
                          disabled={busy || !online || !!unsaved}
                          onClick={() => recover(job)}
                        >
                          Check request
                        </button>
                        <button
                          className="button quiet"
                          disabled={busy}
                          onClick={() => abandon(job)}
                        >
                          Remove request
                        </button>
                      </div>
                      <small>
                        Checking retrieves this request only. It never generates
                        another image.
                      </small>
                    </article>
                  ))}
                </section>
              )}
              <section className="import-card">
                <h2>Bring your own inspiration</h2>
                <p>
                  Import a picture from Files or Photos. The prompt above
                  becomes its caption. Everything is saved locally.
                </p>
                <input
                  ref={fileInput}
                  className="file-input"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  aria-label="Import an image"
                  disabled={busy || !storageOK}
                  onChange={(event) => importFile(event.target.files?.[0])}
                />
                <p className="field-help">JPEG, PNG or WebP · up to 10 MB</p>
                {preferences.showPerchance && (
                  <a
                    className="button secondary perchance-link"
                    href="https://perchance.org/ai-text-to-image-generator"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Open Perchance ↗
                  </a>
                )}
                {preferences.showPerchance && (
                  <p className="field-help">
                    Opens an independent website. Download an image there and
                    import it here manually.
                  </p>
                )}
              </section>
              {preview && (
                <section className="preview-card" aria-label="Image preview">
                  <div className="section-heading">
                    <h2>
                      {unsaved ? "Ready to save" : "Your latest creation"}
                    </h2>
                    <a className="inline-link" href="#gallery">
                      View gallery →
                    </a>
                  </div>
                  <Artwork image={preview} className="image-preview" />
                  <p className="image-prompt">
                    {preview.prompt || "Imported image"}
                  </p>
                  {imageActions(preview)}
                  {unsaved && (
                    <button
                      className="button primary"
                      onClick={async () => {
                        try {
                          await saveImage(unsaved);
                          setUnsaved(undefined);
                          await refresh();
                          setError("");
                          setMessage("Image saved on this device.");
                        } catch {
                          setError(
                            "Storage is still unavailable. Export the image before leaving.",
                          );
                        }
                      }}
                    >
                      Save again
                    </button>
                  )}
                </section>
              )}
            </section>
          )}
          {page === "gallery" && (
            <section className="page">
              <div className="eyebrow">KEEP A LITTLE WONDER</div>
              <h1>
                Your gallery<span className="brand-dot">.</span>
              </h1>
              <p className="page-description">
                {images.length} saved {images.length === 1 ? "image" : "images"}{" "}
                · on this device, available offline.
              </p>
              {loading ? (
                <p role="status">Opening your gallery…</p>
              ) : images.length === 0 ? (
                <div className="empty-state">
                  <span className="empty-icon">
                    <Icon name="spark" />
                  </span>
                  <h2>Your story starts here.</h2>
                  <p>Create or import your first image in the studio.</p>
                  <a className="button primary" href="#studio">
                    Open studio
                  </a>
                </div>
              ) : (
                <div className="gallery-grid">
                  {images.map((image) => (
                    <article className="gallery-card" key={image.id}>
                      <Artwork image={image} />
                      <div className="gallery-card-copy">
                        <span className="image-source">
                          {image.source === "import"
                            ? "Imported"
                            : "FLUX.1 schnell"}{" "}
                          · {new Date(image.createdAt).toLocaleDateString()}
                        </span>
                        <p className="image-prompt">
                          {image.prompt || "Imported image"}
                        </p>
                        {imageActions(image)}
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          )}
          {page === "settings" && (
            <section className="page">
              <div className="eyebrow">THE LITTLE DETAILS</div>
              <h1>
                Make it yours<span className="brand-dot">.</span>
              </h1>
              <div className="settings-card">
                <h2>Your space</h2>
                <form
                  onSubmit={(event) => {
                    event.preventDefault();
                    if (name.trim())
                      preference({ ...preferences, name: name.trim() });
                  }}
                >
                  <label htmlFor="app-name">App name</label>
                  <div className="input-row">
                    <input
                      id="app-name"
                      value={name}
                      onChange={(event) => setName(event.target.value)}
                      maxLength={32}
                      required
                    />
                    <button className="button secondary">Save name</button>
                  </div>
                </form>
                <fieldset>
                  <legend>Appearance</legend>
                  <div className="theme-options">
                    {(["system", "light", "dark"] as const).map((theme) => (
                      <button
                        key={theme}
                        aria-pressed={preferences.theme === theme}
                        onClick={() => preference({ ...preferences, theme })}
                      >
                        {theme[0].toUpperCase() + theme.slice(1)}
                      </button>
                    ))}
                  </div>
                </fieldset>
                <label className="checkbox-label">
                  <input
                    type="checkbox"
                    checked={preferences.showPerchance}
                    onChange={(event) =>
                      preference({
                        ...preferences,
                        showPerchance: event.target.checked,
                      })
                    }
                  />
                  Show the optional Perchance link in the studio
                </label>
                <p className="field-help">
                  Perchance opens separately. Sidequest does not send it
                  prompts, scrape it, or request images from it.
                </p>
              </div>
              <div className="settings-card">
                <h2>App & storage</h2>
                <div className="setting-row">
                  <div>
                    <strong>Offline access</strong>
                    <p>{offlineStatus}</p>
                  </div>
                </div>
                <div className="setting-row">
                  <div>
                    <strong>Your images, with you</strong>
                    <p>
                      Images and prompts live in IndexedDB on this device.
                      Export images and their prompts before clearing browser
                      data or moving devices. Browser storage can be evicted;
                      offline storage is not a backup.
                    </p>
                  </div>
                </div>
                <div className="setting-row">
                  <div>
                    <strong>Generation access</strong>
                    <p>
                      Cloudflare Access sign-in is required. If your session
                      expires, reopen Sidequest online, sign in, then check any
                      pending request. The gallery stays available offline.
                    </p>
                  </div>
                  <a className="button secondary" href="/">
                    Reopen to sign in
                  </a>
                </div>
              </div>
            </section>
          )}
          <footer className="page-footer">
            <span>Sidequest · a little space for everyday adventures</span>
            <span>Made to be yours.</span>
          </footer>
        </main>
      </div>
    </>
  );
}
