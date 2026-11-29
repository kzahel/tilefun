import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createGamepadWakeLock } from "./GamepadWakeLock.js";

const idleMs = 180_000;

function pad(axes: number[], pressed = false) {
  return {
    connected: true,
    mapping: "standard",
    buttons: [{ pressed }],
    axes,
  } as unknown as Gamepad;
}

function screenLock() {
  const lock = Object.assign(new EventTarget(), {
    released: false,
    type: "screen" as const,
    onrelease: null,
    release: vi.fn(async () => {
      lock.released = true;
    }),
  });
  return lock;
}

describe("gamepad screen wake lock", () => {
  const page = Object.assign(new EventTarget(), { hidden: false, hasFocus: () => true });
  const browser = new EventTarget();
  const request = vi.fn<WakeLock["request"]>();
  let wakeLock: ReturnType<typeof createGamepadWakeLock>;

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "performance"] });
    page.hidden = false;
    request.mockReset().mockImplementation(async () => screenLock());
    vi.stubGlobal("window", browser);
    vi.stubGlobal("document", page);
    vi.stubGlobal("navigator", { wakeLock: { request } });
    wakeLock = createGamepadWakeLock();
  });

  afterEach(() => {
    wakeLock?.dispose();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("starts on controller input from any pad and expires after the last input", async () => {
    const lock = screenLock();
    request.mockResolvedValueOnce(lock);
    const resting = pad([0.1, 0.1]);
    wakeLock?.poll([resting, null]);
    expect(request).not.toHaveBeenCalled();
    wakeLock?.poll([resting, pad([0, 0, 0.15, 0.15])]);
    expect(request).toHaveBeenCalledWith("screen");
    await vi.advanceTimersByTimeAsync(idleMs - 1);
    wakeLock?.poll([resting, pad([], true)]);
    await vi.advanceTimersByTimeAsync(idleMs - 1);
    expect(lock.release).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(lock.release).toHaveBeenCalledOnce();
    expect(request).toHaveBeenCalledOnce();
  });

  it("releases when hidden and waits for controller activity on return", async () => {
    const lock = screenLock();
    request.mockResolvedValueOnce(lock);
    const pressing = pad([], true);
    wakeLock?.poll([pressing]);
    await vi.advanceTimersByTimeAsync(0);
    page.hidden = true;
    page.dispatchEvent(new Event("visibilitychange"));
    expect(lock.release).toHaveBeenCalledOnce();
    wakeLock?.poll([pressing]);
    page.hidden = false;
    page.dispatchEvent(new Event("visibilitychange"));
    wakeLock?.poll([pad([])]);
    expect(request).toHaveBeenCalledOnce();
    wakeLock?.poll([pressing]);
    expect(request).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(0);
  });

  it("discards a lock granted after the window lost focus", async () => {
    const lock = screenLock();
    let grant: ((lock: WakeLockSentinel) => void) | undefined;
    request.mockImplementationOnce(() => new Promise((resolve) => (grant = resolve)));
    const pressing = pad([], true);
    wakeLock?.poll([pressing]);
    wakeLock?.poll([pressing]);
    expect(request).toHaveBeenCalledOnce();
    browser.dispatchEvent(new Event("blur"));
    grant?.(lock);
    await vi.advanceTimersByTimeAsync(0);
    expect(lock.release).toHaveBeenCalledOnce();
  });

  it("tolerates a denied request and retries during continued controller use", async () => {
    const lock = screenLock();
    request.mockRejectedValueOnce(new Error("Denied")).mockResolvedValueOnce(lock);
    const pressing = pad([], true);
    wakeLock?.poll([pressing]);
    await vi.advanceTimersByTimeAsync(29_999);
    wakeLock?.poll([pressing]);
    expect(request).toHaveBeenCalledOnce();
    await vi.advanceTimersByTimeAsync(1);
    wakeLock?.poll([pressing]);
    expect(request).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(0);
    browser.dispatchEvent(new Event("pagehide"));
    expect(lock.release).toHaveBeenCalledOnce();
  });
});
