// @vitest-environment jsdom

import { beforeEach, describe, expect, it, vi } from "vitest";
import { createServiceWorkerUpdateManager } from "./service-worker-updates";

function worker(state: ServiceWorkerState = "installed") {
  return { state, postMessage: vi.fn(), addEventListener: vi.fn() } as unknown as ServiceWorker;
}

describe("service worker update lifecycle", () => {
  beforeEach(() => vi.restoreAllMocks());

  it("announces a waiting update without activating it", () => {
    const waiting = worker();
    const onUpdateReady = vi.fn();
    const manager = createServiceWorkerUpdateManager({ preserveDraft: vi.fn(), reload: vi.fn(), onUpdateReady });

    manager.observe({ waiting } as ServiceWorkerRegistration);

    expect(onUpdateReady).toHaveBeenCalledOnce();
    expect(waiting.postMessage).not.toHaveBeenCalled();
  });

  it("preserves the current draft before requesting activation", async () => {
    const waiting = worker();
    const preserveDraft = vi.fn(async () => undefined);
    const manager = createServiceWorkerUpdateManager({ preserveDraft, reload: vi.fn(), onUpdateReady: vi.fn() });
    manager.observe({ waiting } as ServiceWorkerRegistration);

    await manager.activateUpdate();

    expect(preserveDraft).toHaveBeenCalledOnce();
    expect(waiting.postMessage).toHaveBeenCalledWith({ type: "SKIP_WAITING" });
    expect(preserveDraft.mock.invocationCallOrder[0]).toBeLessThan(waiting.postMessage.mock.invocationCallOrder[0]);
  });

  it("reloads on controllerchange only after user-controlled activation", async () => {
    const reload = vi.fn();
    let controllerChange: (() => void) | undefined;
    const manager = createServiceWorkerUpdateManager({ preserveDraft: vi.fn(), reload, onUpdateReady: vi.fn() });
    manager.bindControllerChange((listener) => { controllerChange = listener; });
    manager.observe({ waiting: worker() } as ServiceWorkerRegistration);

    controllerChange?.();
    expect(reload).not.toHaveBeenCalled();
    await manager.activateUpdate();
    controllerChange?.();
    expect(reload).toHaveBeenCalledOnce();
  });

  it("coalesces repeated activation clicks", async () => {
    let releaseDraft!: () => void;
    const preserveDraft = vi.fn(() => new Promise<void>((resolve) => { releaseDraft = resolve; }));
    const waiting = worker();
    const manager = createServiceWorkerUpdateManager({ preserveDraft, reload: vi.fn(), onUpdateReady: vi.fn() });
    manager.observe({ waiting } as ServiceWorkerRegistration);

    const first = manager.activateUpdate();
    const second = manager.activateUpdate();
    expect(preserveDraft).toHaveBeenCalledOnce();
    releaseDraft();
    await Promise.all([first, second]);
    expect(waiting.postMessage).toHaveBeenCalledOnce();
  });
});
