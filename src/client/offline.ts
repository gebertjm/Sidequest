export function setupOffline(
  onStatus: (message: string) => void,
  onUpdate: (registration: ServiceWorkerRegistration | undefined) => void,
) {
  if (!("serviceWorker" in navigator) || !isSecureContext) {
    onStatus("Use HTTPS to enable offline access.");
    return;
  }
  let stopped = false;
  let registration: ServiceWorkerRegistration | undefined;
  const status = (value: string) => {
    if (!stopped) onStatus(value);
  };
  const check = async () => {
    if (stopped || !registration) return;
    if (registration.waiting && navigator.serviceWorker.controller)
      onUpdate(registration);
    else if (!registration.waiting) onUpdate(undefined);
    if (!registration.active || registration.active.state !== "activated")
      return;
    const channel = new MessageChannel();
    const timer = setTimeout(() => {
      channel.port1.close();
      status("Could not verify offline access. Reopen online to retry.");
    }, 5000);
    channel.port1.onmessage = (event) => {
      clearTimeout(timer);
      channel.port1.close();
      status(
        event.data?.ready
          ? "Ready · Your gallery works offline."
          : "Offline copy incomplete. Reopen online to retry.",
      );
    };
    registration.active.postMessage({ type: "GET_OFFLINE_STATUS" }, [
      channel.port2,
    ]);
  };
  const controllerChanged = () => {
    check();
  };
  navigator.serviceWorker.addEventListener(
    "controllerchange",
    controllerChanged,
  );
  navigator.serviceWorker
    .register("/sw.js", { updateViaCache: "none" })
    .then((next) => {
      registration = next;
      const watch = () => {
        const worker = next.installing;
        worker?.addEventListener("statechange", () => {
          check();
          if (worker.state === "redundant" && !next.active)
            status("Offline setup did not finish. Reopen online to retry.");
        });
      };
      next.addEventListener("updatefound", watch);
      watch();
      check();
    })
    .catch(() =>
      status("Offline setup did not finish. Reopen online to retry."),
    );
  return () => {
    stopped = true;
    navigator.serviceWorker.removeEventListener(
      "controllerchange",
      controllerChanged,
    );
  };
}
