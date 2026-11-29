import { XR_FRAME_RATE } from "../client/XrControl.js";
import { DEFAULT_DYNAMIC_SHADOWS } from "../config/dynamicShadows.js";
import type { ConsoleEngine } from "./ConsoleEngine.js";
import type { CVar } from "./CVar.js";

export interface ClientCVars {
  r_showbboxes: CVar<boolean>;
  r_showchunks: CVar<boolean>;
  r_showgrid: CVar<boolean>;
  r_showfps: CVar<boolean>;
  r_pixelscale: CVar<number>;
  cl_netem: CVar<boolean>;
  cl_netem_tx_loss_pct: CVar<number>;
  cl_netem_rx_loss_pct: CVar<number>;
  cl_netem_tx_latency_ms: CVar<number>;
  cl_netem_rx_latency_ms: CVar<number>;
  cl_netem_tx_jitter_ms: CVar<number>;
  cl_netem_rx_jitter_ms: CVar<number>;
  cl_log_reconcile: CVar<boolean>;
  cl_reconcile_log_threshold: CVar<number>;
  cl_reconcile_log_interval_ms: CVar<number>;
  cl_verticalfollow: CVar<boolean>;
  r_show3d: CVar<boolean>;
  r_firstperson: CVar<boolean>;
  r_thirdperson: CVar<boolean>;
  r_fpshadows: CVar<boolean>;
  r_pixelcars3d: CVar<boolean>;
  r_groundnearest: CVar<boolean>;
  r_pixelgrid: CVar<boolean>;
  r_sun3d: CVar<boolean>;
  r_dynshadows: CVar<boolean>;
  xr_rate: CVar<number>;
}

export function registerClientCVars(engine: ConsoleEngine): ClientCVars {
  const r_showbboxes = engine.cvars.register<boolean>({
    name: "r_showbboxes",
    description: "Show collision hitboxes",
    type: "boolean",
    defaultValue: false,
    category: "r",
  });

  const r_showchunks = engine.cvars.register<boolean>({
    name: "r_showchunks",
    description: "Show chunk boundaries",
    type: "boolean",
    defaultValue: false,
    category: "r",
  });

  const r_showgrid = engine.cvars.register<boolean>({
    name: "r_showgrid",
    description: "Show tile grid overlay",
    type: "boolean",
    defaultValue: false,
    category: "r",
  });

  const r_showfps = engine.cvars.register<boolean>({
    name: "r_showfps",
    description: "Show FPS and entity count",
    type: "boolean",
    defaultValue: false,
    category: "r",
  });

  const r_pixelscale = engine.cvars.register<number>({
    name: "r_pixelscale",
    description: "Camera zoom level",
    type: "number",
    defaultValue: 1,
    min: 0.05,
    max: 3,
    category: "r",
  });

  const cl_netem = engine.cvars.register<boolean>({
    name: "cl_netem",
    description: "Enable client-side network emulation (loss/latency/jitter)",
    type: "boolean",
    defaultValue: false,
    category: "cl",
  });

  const cl_netem_tx_loss_pct = engine.cvars.register<number>({
    name: "cl_netem_tx_loss_pct",
    description: "Drop chance (%) for client->server packets",
    type: "number",
    defaultValue: 0,
    min: 0,
    max: 100,
    category: "cl",
  });

  const cl_netem_rx_loss_pct = engine.cvars.register<number>({
    name: "cl_netem_rx_loss_pct",
    description: "Drop chance (%) for server->client packets",
    type: "number",
    defaultValue: 0,
    min: 0,
    max: 100,
    category: "cl",
  });

  const cl_netem_tx_latency_ms = engine.cvars.register<number>({
    name: "cl_netem_tx_latency_ms",
    description: "Base latency in ms for client->server packets",
    type: "number",
    defaultValue: 0,
    min: 0,
    max: 5000,
    category: "cl",
  });

  const cl_netem_rx_latency_ms = engine.cvars.register<number>({
    name: "cl_netem_rx_latency_ms",
    description: "Base latency in ms for server->client packets",
    type: "number",
    defaultValue: 0,
    min: 0,
    max: 5000,
    category: "cl",
  });

  const cl_netem_tx_jitter_ms = engine.cvars.register<number>({
    name: "cl_netem_tx_jitter_ms",
    description: "Jitter range in ms for client->server packets (+/-)",
    type: "number",
    defaultValue: 0,
    min: 0,
    max: 1000,
    category: "cl",
  });

  const cl_netem_rx_jitter_ms = engine.cvars.register<number>({
    name: "cl_netem_rx_jitter_ms",
    description: "Jitter range in ms for server->client packets (+/-)",
    type: "number",
    defaultValue: 0,
    min: 0,
    max: 1000,
    category: "cl",
  });

  const cl_log_reconcile = engine.cvars.register<boolean>({
    name: "cl_log_reconcile",
    description: "Log client prediction reconciliation error summaries",
    type: "boolean",
    defaultValue: false,
    category: "cl",
  });

  const cl_reconcile_log_threshold = engine.cvars.register<number>({
    name: "cl_reconcile_log_threshold",
    description: "Minimum position error magnitude (world px) counted as notable",
    type: "number",
    defaultValue: 0.5,
    min: 0,
    max: 128,
    category: "cl",
  });

  const cl_reconcile_log_interval_ms = engine.cvars.register<number>({
    name: "cl_reconcile_log_interval_ms",
    description: "How often to emit reconciliation summary logs",
    type: "number",
    defaultValue: 1000,
    min: 100,
    max: 60000,
    category: "cl",
  });

  const cl_verticalfollow = engine.cvars.register<boolean>({
    name: "cl_verticalfollow",
    description: "Camera follows player vertical position (elevation + jumps)",
    type: "boolean",
    defaultValue: false,
    category: "cl",
  });

  const r_show3d = engine.cvars.register<boolean>({
    name: "r_show3d",
    description: "Show 3D debug view (split-screen)",
    type: "boolean",
    defaultValue: false,
    category: "r",
  });

  const r_firstperson = engine.cvars.register<boolean>({
    name: "r_firstperson",
    description: "First-person play view (V steps through the views; ?view=fps enables)",
    type: "boolean",
    defaultValue: false,
    category: "r",
  });

  const r_thirdperson = engine.cvars.register<boolean>({
    name: "r_thirdperson",
    description:
      "Third-person play view: a camera behind the player (V steps through the views; ?view=third enables)",
    type: "boolean",
    defaultValue: false,
    category: "r",
  });

  const r_fpshadows = engine.cvars.register<boolean>({
    name: "r_fpshadows",
    description: "Sun and contact shadows in the first-person view (?fpshadows=0 disables)",
    type: "boolean",
    defaultValue: true,
    category: "r",
  });

  const r_pixelcars3d = engine.cvars.register<boolean>({
    name: "r_pixelcars3d",
    description:
      "Vehicles in the 3D top-down view as outlined native-pixel images, as the fixed view draws them (?pixelcars=0 disables)",
    type: "boolean",
    defaultValue: true,
    category: "r",
  });

  const r_groundnearest = engine.cvars.register<boolean>({
    name: "r_groundnearest",
    description:
      "Prototype: the 3D view's ground sampled once per pixel, as trees and actors are (?groundnearest=1)",
    type: "boolean",
    defaultValue: false,
    category: "r",
  });

  const r_pixelgrid = engine.cvars.register<boolean>({
    name: "r_pixelgrid",
    description:
      "The 3D top-down view places camera, bodies and grass on one screen-pixel grid (?pixelgrid=0 turns it off)",
    type: "boolean",
    defaultValue: true,
    category: "r",
  });

  const r_sun3d = engine.cvars.register<boolean>({
    name: "r_sun3d",
    description: "3D views draw the sun's shadows as well as contact shadows (?sun3d=0)",
    type: "boolean",
    defaultValue: true,
    category: "r",
  });

  const r_dynshadows = engine.cvars.register<boolean>({
    name: "r_dynshadows",
    description:
      "3D views: moving bodies cast the sun's shadows onto the world, each other and themselves (?dynshadows=0 turns it off; Options saves it)",
    type: "boolean",
    defaultValue: DEFAULT_DYNAMIC_SHADOWS,
    category: "r",
  });

  const xr_rate = engine.cvars.register<number>({
    name: "xr_rate",
    description: "Display rate a headset session asks for, in Hz (0 keeps the headset's own)",
    type: "number",
    defaultValue: XR_FRAME_RATE,
    category: "r",
  });

  return {
    r_showbboxes,
    r_showchunks,
    r_showgrid,
    r_showfps,
    r_pixelscale,
    cl_netem,
    cl_netem_tx_loss_pct,
    cl_netem_rx_loss_pct,
    cl_netem_tx_latency_ms,
    cl_netem_rx_latency_ms,
    cl_netem_tx_jitter_ms,
    cl_netem_rx_jitter_ms,
    cl_log_reconcile,
    cl_reconcile_log_threshold,
    cl_reconcile_log_interval_ms,
    cl_verticalfollow,
    r_show3d,
    r_firstperson,
    r_thirdperson,
    r_fpshadows,
    r_pixelcars3d,
    r_groundnearest,
    r_pixelgrid,
    r_sun3d,
    r_dynshadows,
    xr_rate,
  };
}
