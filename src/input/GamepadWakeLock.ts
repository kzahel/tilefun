import { STICK_DEAD_ZONE } from "./ControllerBindings.js";
import { controllerInput } from "./ControllerInput.js";

const IDLE_MS = 3 * 60_000;
const RETRY_MS = 30_000;

function isActivePad(pad: Gamepad | null): boolean {
  return (
    !!pad?.connected &&
    pad.mapping === "standard" &&
    (pad.buttons.some((button) => button.pressed) ||
      Math.hypot(pad.axes[0] ?? 0, pad.axes[1] ?? 0) > STICK_DEAD_ZONE ||
      Math.hypot(pad.axes[2] ?? 0, pad.axes[3] ?? 0) > STICK_DEAD_ZONE)
  );
}

/** Start the main game's controller poll and its display wake lock together. */
export function startGamepadInput(): () => void {
  const wakeLock = createGamepadWakeLock();
  controllerInput.start(wakeLock?.poll);
  return () => {
    controllerInput.stop();
    wakeLock?.dispose();
  };
}

/** Keep the display awake during foreground controller play, including windowed play. */
export function createGamepadWakeLock() {
  const wakeLock = navigator.wakeLock;
  if (!wakeLock) return;

  let lock: WakeLockSentinel | undefined;
  let requesting = false;
  let activeUntil = 0;
  let retryAt = 0;
  let idleTimer: ReturnType<typeof setTimeout> | undefined;

  const foreground = () => !document.hidden && document.hasFocus();

  const release = () => {
    activeUntil = 0;
    retryAt = 0;
    clearTimeout(idleTimer);
    idleTimer = undefined;
    if (lock) void lock.release().catch(() => {});
    lock = undefined;
  };

  function expire(): void {
    const remaining = activeUntil - performance.now();
    if (remaining > 0) idleTimer = setTimeout(expire, remaining);
    else release();
  }

  async function request(api: WakeLock): Promise<void> {
    requesting = true;
    try {
      const granted = await api.request("screen");
      // Focus or activity may have ended while Chrome was granting the request.
      if (foreground() && performance.now() < activeUntil) lock = granted;
      else await granted.release();
    } catch {
      // Permission and power policy can deny requests. Play continues either way.
    } finally {
      requesting = false;
    }
  }

  const onVisibilityChange = () => {
    if (document.hidden) release();
  };
  document.addEventListener("visibilitychange", onVisibilityChange);
  window.addEventListener("blur", release);
  window.addEventListener("pagehide", release);

  return {
    poll(pads: readonly (Gamepad | null)[]): void {
      if (!pads.some(isActivePad) || !foreground()) return;
      const now = performance.now();
      activeUntil = now + IDLE_MS;
      idleTimer ??= setTimeout(expire, IDLE_MS);
      // Retry a denial or browser-initiated release only during play and at a bounded rate.
      if (requesting || (lock && !lock.released) || now < retryAt) return;
      retryAt = now + RETRY_MS;
      void request(wakeLock);
    },
    dispose(): void {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("blur", release);
      window.removeEventListener("pagehide", release);
      release();
    },
  };
}
