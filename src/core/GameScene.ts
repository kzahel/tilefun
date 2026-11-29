import type { SpriteCatalog } from "../assets/SpriteCatalog.js";
import type { AudioManager } from "../audio/AudioManager.js";
import type { RemoteStateView } from "../client/ClientStateView.js";
import type { DoorPresentation } from "../client/DoorPresentation.js";
import type { FirstPersonControl } from "../client/FirstPersonControl.js";
import type { SleepPresentation } from "../client/SleepPresentation.js";
import type { XrControl } from "../client/XrControl.js";
import type { ConsoleEngine } from "../console/ConsoleEngine.js";
import type { ConsoleUI } from "../console/ConsoleUI.js";
import type { EditorMode } from "../editor/EditorMode.js";
import type { EditorModel } from "../editor/EditorModel.js";
import type { EditorPanel } from "../editor/EditorPanel.js";
import type { InteriorCatalog } from "../editor/InteriorCatalog.js";
import type { PropCatalog } from "../editor/PropCatalog.js";
import type { ActionManager } from "../input/ActionManager.js";
import type { TapMovement, TouchMovementMode } from "../input/TapMovement.js";
import type { TouchButtons } from "../input/TouchButtons.js";
import type { TouchHold } from "../input/TouchHold.js";
import type { TouchJoystick } from "../input/TouchJoystick.js";
import type { TouchPinch } from "../input/TouchPinch.js";
import type { TouchTap } from "../input/TouchTap.js";
import type { Camera } from "../rendering/Camera.js";
import type { DebugPanel } from "../rendering/DebugPanel.js";
import type { OverlayDraw } from "../rendering/OverlayFrame.js";
import type { RenderResources } from "../rendering/RenderFrame.js";
import type { SceneFrame } from "../rendering/SceneFrame.js";
import type { View3dHost } from "../rendering/View3dHost.js";
import type { ClientSeat } from "../session/ClientSeat.js";
import type { DeviceSession } from "../session/DeviceSession.js";
import type { View } from "../session/View.js";
import type { Movement } from "../shared/Movement.js";
import type { RequestMessage, RequestResponse } from "../shared/requests.js";
import type { CarDrivingStyle } from "../traffic/CarControls.js";
import type { IClientTransport } from "../transport/Transport.js";
import type { ChatHUD } from "../ui/ChatHUD.js";
import type { MainMenu } from "../ui/MainMenu.js";
import type { ChunkRange } from "../world/ChunkManager.js";
import type { SceneManager } from "./SceneManager.js";
import type { Time } from "./Time.js";

/**
 * Shared resources available to all scenes.
 * Constructed once by GameClient and passed to SceneManager.
 */
export interface GameContext {
  readonly doorPresentation?: DoorPresentation;
  readonly sleepPresentation?: SleepPresentation;
  readonly realmId?: string | null;
  readonly storagePaused?: boolean;
  readonly inputBlocked?: boolean;
  readonly excavatorMovement?: Movement | undefined;
  readonly touchMovement?: TouchMovementMode;
  readonly carDriving?: CarDrivingStyle;
  readonly tapMovement?: TapMovement;
  readonly touchPinch?: TouchPinch;
  readonly touchTap?: TouchTap;
  readonly touchHold?: TouchHold;
  readonly canvas: HTMLCanvasElement;
  /** Independent HUD/touch/debug UI surface, supplied by platform composition. */
  readonly ctx: CanvasRenderingContext2D;
  readonly camera: Camera;
  readonly actions: ActionManager;
  readonly stateView: RemoteStateView;
  readonly transport: IClientTransport;
  readonly spriteCatalog: SpriteCatalog;
  drawHeldItemIcon?(column: number, row: number, x: number, y: number): void;
  readonly renderer: RenderResources;
  /** Overlay items on the UI canvas above every view (see RenderHost.drawUiOverlay). */
  drawUiOverlay?(items: readonly OverlayDraw[]): void;
  /** Device replica, prediction and presentation. `view` is the display used by
   * the page's touch, mouse and debug controls. */
  readonly session: DeviceSession;
  readonly view: View;
  readonly sceneFrame: SceneFrame;
  readonly audioManager: AudioManager;

  // DOM UI components (scenes control their visibility)
  readonly editorMode: EditorMode;
  readonly editorModel: EditorModel;
  readonly editorPanel: EditorPanel;
  readonly mainMenu: MainMenu;
  readonly propCatalog: PropCatalog;
  readonly interiorCatalog: InteriorCatalog;
  readonly debugPanel: DebugPanel;
  readonly touchJoystick: TouchJoystick;
  readonly touchButtons: TouchButtons;
  readonly console: ConsoleEngine;
  readonly consoleUI: ConsoleUI;
  readonly chatHUD: ChatHUD;

  // Scene manager reference (so scenes can push/pop)
  readonly scenes: SceneManager;

  // Central time manager (elapsed time, render interpolation alpha)
  readonly time: Time;

  // Player identity
  readonly clientId: string;
  readonly profile: { id: string; name: string } | null;

  // Mutable client-side state
  gemSpriteCanvas: HTMLCanvasElement | null;
  debugEnabled: boolean;
  editorButton: HTMLButtonElement | null;
  /** Play in a headset (252), set once the page's game is built; absent in labs
   * and headless fixtures. */
  xr?: XrControl;
  /** 3D views on the render host's renderer (248); absent without graphics. */
  readonly view3d?: View3dHost | undefined;
  /** Experimental first-person view and look state (tactical 229). */
  readonly firstPerson?: FirstPersonControl;

  // Helper methods
  flushServer(): void;
  sendRequest<R extends RequestMessage>(msg: R): Promise<RequestResponse<R>>;
  /** A fresh request id for `sendRequest`. */
  takeRequestId(): number;
  sendVisibleRange(force?: boolean, delivery?: { seat: ClientSeat; range: ChunkRange }): void;
  sendDebugState(paused: boolean, force?: boolean): void;
}

/**
 * A game scene/state. Managed on a stack by SceneManager.
 * Each scene owns its update, render, and lifecycle.
 */
export interface GameScene {
  /** If true, the scene below also renders (for overlays like menus). */
  readonly transparent: boolean;

  /** Called when this scene is pushed onto the stack. */
  onEnter(ctx: GameContext): void;

  /** Called when this scene is popped from the stack. */
  onExit(ctx: GameContext): void;

  /** Called when this scene becomes the top again (scene above was popped). */
  onResume(ctx: GameContext): void;

  /** Called when another scene is pushed on top of this one. */
  onPause(ctx: GameContext): void;

  /** Fixed-timestep update. Only the top scene's update() is called. */
  update(dt: number, ctx: GameContext): void;

  /** Render frame. Called bottom-up through transparent scene chain. */
  render(alpha: number, ctx: GameContext): void;
}
