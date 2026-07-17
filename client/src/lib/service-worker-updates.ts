export interface UpdateManagerOptions {
  preserveDraft(): void | Promise<void>;
  reload(): void;
  onUpdateReady(): void;
}

export function createServiceWorkerUpdateManager(options: UpdateManagerOptions) {
  let waiting: ServiceWorker | null = null;
  let activationRequested = false;
  let activationPromise: Promise<boolean> | null = null;

  const announce = (worker: ServiceWorker | null) => {
    if (!worker) return;
    waiting = worker;
    options.onUpdateReady();
  };

  return {
    observe(registration: ServiceWorkerRegistration) {
      announce(registration.waiting);
      registration.addEventListener?.("updatefound", () => {
        const installing = registration.installing;
        installing?.addEventListener("statechange", () => {
          if (installing.state === "installed" && navigator.serviceWorker.controller) announce(installing);
        });
      });
    },
    bindControllerChange(bind: (listener: () => void) => void) {
      bind(() => { if (activationRequested) options.reload(); });
    },
    async activateUpdate() {
      if (!waiting) return false;
      if (activationPromise) return activationPromise;
      activationPromise = (async () => {
        await options.preserveDraft();
        activationRequested = true;
        waiting?.postMessage({ type: "SKIP_WAITING" });
        return true;
      })();
      try {
        return await activationPromise;
      } catch (error) {
        activationPromise = null;
        throw error;
      }
    },
  };
}

type Listener = () => void;
let updateReady = false;
const listeners = new Set<Listener>();
const emit = () => listeners.forEach((listener) => listener());

const manager = typeof window === "undefined" ? null : createServiceWorkerUpdateManager({
  preserveDraft: () => { window.dispatchEvent(new CustomEvent("meloan:preserve-draft")); },
  reload: () => window.location.reload(),
  onUpdateReady: () => { updateReady = true; emit(); },
});

export function subscribeToServiceWorkerUpdates(listener: Listener) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
export function getServiceWorkerUpdateSnapshot() { return updateReady; }
export async function activateWaitingServiceWorker() { return manager?.activateUpdate() ?? false; }

export async function registerServiceWorkerLifecycle() {
  if (!manager || !("serviceWorker" in navigator)) return null;
  const registration = await navigator.serviceWorker.register("/sw.js");
  manager.observe(registration);
  manager.bindControllerChange((listener) => navigator.serviceWorker.addEventListener("controllerchange", listener));
  return registration;
}
