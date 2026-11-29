import { playerView } from "../config/playerView.js";
import { registerClientCommands } from "../console/clientCommands.js";
import { registerClientCVars } from "../console/clientCVars.js";
import { cvarPlayerView, setCVarPlayerView } from "../console/PlayerViewCVars.js";
import { registerServerCommandStubs } from "../console/serverCommandStubs.js";
import type { GameContext } from "../core/GameScene.js";
import type { PlayerProfile } from "../persistence/PlayerProfileStore.js";
import { directionHeading } from "../rendering/firstperson/FirstPersonCamera.js";
import type { NetEmulatedClientTransport } from "../transport/NetEmulatedClientTransport.js";

/**
 * Register client cvars and commands on the game console and wire the cvars
 * to network emulation, camera zoom and the debug panel. `profile` is the
 * selected player's saved view of play.
 */
export function registerClientConsole(
  gc: GameContext,
  netEmulatedTransport: NetEmulatedClientTransport,
  profile?: Pick<PlayerProfile, "playerView" | "firstPerson"> | null,
): void {
  const engine = gc.console;
  const clientCVars = registerClientCVars(engine);
  registerClientCommands(engine, gc);
  registerServerCommandStubs(engine);

  const applyNetEmulationConfig = () => {
    netEmulatedTransport.setConfig({
      enabled: clientCVars.cl_netem.get(),
      txLossPct: clientCVars.cl_netem_tx_loss_pct.get(),
      rxLossPct: clientCVars.cl_netem_rx_loss_pct.get(),
      txLatencyMs: clientCVars.cl_netem_tx_latency_ms.get(),
      rxLatencyMs: clientCVars.cl_netem_rx_latency_ms.get(),
      txJitterMs: clientCVars.cl_netem_tx_jitter_ms.get(),
      rxJitterMs: clientCVars.cl_netem_rx_jitter_ms.get(),
    });
  };
  applyNetEmulationConfig();
  clientCVars.cl_netem.onChange(applyNetEmulationConfig);
  clientCVars.cl_netem_tx_loss_pct.onChange(applyNetEmulationConfig);
  clientCVars.cl_netem_rx_loss_pct.onChange(applyNetEmulationConfig);
  clientCVars.cl_netem_tx_latency_ms.onChange(applyNetEmulationConfig);
  clientCVars.cl_netem_rx_latency_ms.onChange(applyNetEmulationConfig);
  clientCVars.cl_netem_tx_jitter_ms.onChange(applyNetEmulationConfig);
  clientCVars.cl_netem_rx_jitter_ms.onChange(applyNetEmulationConfig);

  // Wire r_pixelscale cvar to camera zoom
  clientCVars.r_pixelscale.onChange((val) => {
    gc.camera.zoom = val;
  });

  // Wire r_show3d to debug panel checkbox (bidirectional)
  clientCVars.r_show3d.onChange((val) => {
    gc.debugPanel.show3d = val;
  });
  gc.debugPanel.onShow3dChange((checked) => {
    clientCVars.r_show3d.set(checked);
  });

  // Seat 0's view (tactical 229): Options (saved per player), the V key, the
  // console, ?view=fps and ?view=third all set these two cvars (`PlayerViewCVars`).
  // Turning one on turns the other off; with both off the view is top-down.
  const applyPlayerView = () => {
    const sprite = gc.stateView.playerEntity.sprite;
    gc.firstPerson?.setSeatView(
      0,
      cvarPlayerView(engine.cvars),
      sprite ? directionHeading(sprite.direction) : undefined,
    );
  };
  clientCVars.r_firstperson.onChange((val) => {
    if (val) clientCVars.r_thirdperson.set(false);
    applyPlayerView();
  });
  clientCVars.r_thirdperson.onChange((val) => {
    if (val) clientCVars.r_firstperson.set(false);
    applyPlayerView();
  });
  // The saved choice; a profile from before third person has only `firstPerson`.
  setCVarPlayerView(
    engine.cvars,
    playerView(profile?.playerView, profile?.firstPerson ? "first" : "top"),
  );
  const startView = new URLSearchParams(location.search).get("view");
  if (startView === "fps") clientCVars.r_firstperson.set(true);
  if (startView === "third") clientCVars.r_thirdperson.set(true);
  clientCVars.r_fpshadows.onChange((val) => {
    if (gc.firstPerson) gc.firstPerson.shadows = val;
  });
  if (gc.firstPerson && !gc.firstPerson.shadows) clientCVars.r_fpshadows.set(false);
  clientCVars.r_pixelcars3d.onChange((val) => {
    if (gc.firstPerson) gc.firstPerson.pixelBodies = val;
  });
  if (gc.firstPerson && !gc.firstPerson.pixelBodies) clientCVars.r_pixelcars3d.set(false);
  clientCVars.r_groundnearest.onChange((val) => {
    if (gc.firstPerson) gc.firstPerson.groundNearest = val;
  });
  if (gc.firstPerson?.groundNearest) clientCVars.r_groundnearest.set(true);
  clientCVars.r_pixelgrid.onChange((val) => {
    if (gc.firstPerson) gc.firstPerson.pixelGrid = val;
  });
  if (gc.firstPerson && !gc.firstPerson.pixelGrid) clientCVars.r_pixelgrid.set(false);
  clientCVars.r_sun3d.onChange((val) => {
    if (gc.firstPerson) gc.firstPerson.sun = val;
  });
  if (gc.firstPerson && !gc.firstPerson.sun) clientCVars.r_sun3d.set(false);
  // Options owns the saved choice; the cvar changes it until the next reload.
  if (gc.firstPerson) clientCVars.r_dynshadows.set(gc.firstPerson.dynamicShadows);
  clientCVars.r_dynshadows.onChange((val) => {
    if (gc.firstPerson) gc.firstPerson.dynamicShadows = val;
  });
  // A headset session's display rate (252); a running session keeps its own.
  clientCVars.xr_rate.onChange((val) => {
    if (gc.xr) gc.xr.frameRate = Math.max(0, val);
  });
}
