import { startupAssetCacheReady } from "../assets/AssetLoader.js";
import { loadAtlasIndex } from "../assets/AtlasIndex.js";
import { type GameAssets, loadGameAssets } from "../assets/GameAssets.js";
import { generateGemSprite } from "../assets/GemSpriteGenerator.js";
import {
  loadModernInteriorsAtlasIndex,
  MODERN_INTERIORS_SHEET_KEY,
} from "../assets/ModernInteriorsAtlasIndex.js";
import { Spritesheet } from "../assets/Spritesheet.js";
import { AudioManager } from "../audio/AudioManager.js";
import { buildAudioManifest } from "../audio/SurfaceType.js";
import { BlendGraph } from "../autotile/BlendGraph.js";
import { normalizePlayerModel } from "../characters/PlayerModels.js";
import { firstPersonControls } from "../config/firstPersonControls.js";
import { viewDistance } from "../config/firstPersonViewDistance.js";
import { ConsoleEngine } from "../console/ConsoleEngine.js";
import { ConsoleUI } from "../console/ConsoleUI.js";
import { GameLoop } from "../core/GameLoop.js";
import type { GameContext } from "../core/GameScene.js";
import { SceneManager } from "../core/SceneManager.js";
import { Time } from "../core/Time.js";
import type { FaultReport } from "../diagnostics/FaultReport.js";
import { performanceMetrics } from "../diagnostics/PerformanceMetrics.js";
import { EditorMode } from "../editor/EditorMode.js";
import { EditorModel } from "../editor/EditorModel.js";
import { EditorPanel } from "../editor/EditorPanel.js";
import { startIdeaDelivery } from "../ideas/IdeaDialog.js";
import { HELD_SHEET } from "../inventory/Inventory.js";
import type { RenderResources } from "../rendering/RenderFrame.js";
import type { RenderHost, RenderHostFactory } from "../rendering/RenderHost.js";
import { IdeaScene } from "../scenes/IdeaScene.js";
import { carDrivingStyle } from "../traffic/CarControls.js";
import { finishStartup, showStartupAssets, showStartupStage } from "../ui/StartupProgress.js";
import { DoorPresentation } from "./DoorPresentation.js";
import type { GameTestHooks } from "./GameTestHooks.js";
import { readReloadCamera } from "./ReloadCamera.js";
import "../editor/EditorPanel.css";
import { InteriorCatalog } from "../editor/InteriorCatalog.js";
import { readInteriorRouteState } from "../editor/InteriorCatalogRoute.js";
import { PropCatalog } from "../editor/PropCatalog.js";
import { FlatStrategy } from "../generation/FlatStrategy.js";
import { descriptorChoice, type GenerationDescriptor } from "../generation/GenerationDescriptor.js";
import { ActionManager } from "../input/ActionManager.js";
import { keyboardSide } from "../input/KeyboardSchemes.js";
import type { TapMovement } from "../input/TapMovement.js";
import { touchMovementMode } from "../input/TapMovement.js";
import type { TouchButtons } from "../input/TouchButtons.js";
import type { TouchJoystick } from "../input/TouchJoystick.js";
import { interiorRealmId } from "../interiors/GameplayInterior.js";
import type { PlayerProfile } from "../persistence/PlayerProfileStore.js";
import { questStepNow } from "../quests/Quest.js";
import { Camera } from "../rendering/Camera.js";
import { DebugPanel } from "../rendering/DebugPanel.js";
import { cameraPixelSnap } from "../rendering/PresentationSettings.js";
import { CatalogScene } from "../scenes/CatalogScene.js";
import { EditScene } from "../scenes/EditScene.js";
import { InteriorCatalogScene } from "../scenes/InteriorCatalogScene.js";
import { MenuScene } from "../scenes/MenuScene.js";
import { PlayScene } from "../scenes/PlayScene.js";
import { WorldMapScene } from "../scenes/WorldMapScene.js";
import { DeviceSession } from "../session/DeviceSession.js";
import { followSeat, View } from "../session/View.js";
import type { RequestMessage, RequestResponse } from "../shared/requests.js";
import { HMR_KEY } from "../shared/storageKeys.js";
import { isNightTime } from "../sky/Sky.js";
import { NetEmulatedClientTransport } from "../transport/NetEmulatedClientTransport.js";
import type { IClientTransport } from "../transport/Transport.js";
import { ChatHUD } from "../ui/ChatHUD.js";
import { GemHUD } from "../ui/GemHUD.js";
import { MainMenu } from "../ui/MainMenu.js";
import { QuestControls } from "../ui/QuestControls.js";
import { WorldMap } from "../ui/WorldMap.js";
import { World } from "../world/World.js";
import { takeAdminToken } from "./adminToken.js";
import { registerClientConsole } from "./ClientConsoleBindings.js";
import { RemoteStateView } from "./ClientStateView.js";
import { FIRST_PERSON_TERRAIN, FirstPersonControl } from "./FirstPersonControl.js";
import { GameMenuChrome, type MenuChromeHost } from "./GameMenuChrome.js";
import { createHeadset, type XrControl } from "./Headset.js";
import { LocalPlayers } from "./LocalPlayers.js";
import { PlaceControls, type PlaceControlsHost } from "./PlaceControls.js";
import { PlayInputController, type PlayInputHost } from "./PlayInputController.js";
import { RequestBroker } from "./RequestBroker.js";
import { type ServerMessageHost, ServerMessageRouter } from "./ServerMessageRouter.js";
import { isTransitionBusy, SleepPresentation } from "./SleepPresentation.js";
import { WorldSessionActions, type WorldSessionHost } from "./WorldSessionActions.js";

export interface GameClientOptions {
  /** The WebGL2 world host (232); simulation and presentation stay shared. */
  renderHostFactory: RenderHostFactory;
  profile?: Omit<PlayerProfile, "pin" | "createdAt">;
  profileStore?: {
    listProfiles(): Promise<{ id: string; name: string; pin: string | null; createdAt: number }[]>;
    createProfile(name: string): Promise<{ id: string; name: string }>;
    /** Players update their own settings; identity fields are not updatable here. */
    updateProfile?(
      id: string,
      updates: Partial<Omit<NonNullable<GameClientOptions["profile"]>, "id" | "name">>,
    ): Promise<void>;
  };
  roomDirectory?: import("../rooms/RoomDirectory.js").RoomDirectory;
  /** When true, auto-join the first active realm instead of showing the realm list. */
  autoJoinRealm?: boolean;
  /** The client ID used for the server connection (for debug display). */
  clientId?: string;
}

/**
 * Browser client composition: owns the render host, transport, scenes and UI
 * components, and wires play input ({@link PlayInputController}), server
 * message routing ({@link ServerMessageRouter}), world/session operations
 * ({@link WorldSessionActions}) and menu chrome ({@link GameMenuChrome}).
 */
export class GameClient implements GameTestHooks {
  readonly performanceMetrics = performanceMetrics;
  readonly canvas: HTMLCanvasElement;
  private stopIdeaDelivery: (() => void) | undefined;
  private ctx: CanvasRenderingContext2D;
  readonly camera: Camera;
  readonly loop: GameLoop;
  private sheets = new Map<string, Spritesheet>();
  readonly renderHost: RenderHost;
  get renderer(): RenderResources {
    return this.renderHost.renderer;
  }
  /** The device session and seat 0's view (226); `camera` is the view's camera. */
  readonly device: DeviceSession;
  readonly view: View;
  private localPlayers: LocalPlayers | null = null;
  private actions: ActionManager;
  private readonly playInput: PlayInputController;
  readonly touchJoystick: TouchJoystick;
  readonly touchButtons: TouchButtons;
  readonly tapMovement: TapMovement;
  private readonly chrome: GameMenuChrome;
  private readonly questControls: QuestControls;
  private readonly gameContext: GameContext;
  private readonly session: WorldSessionActions;
  private readonly router: ServerMessageRouter;
  readonly debugPanel: DebugPanel;
  readonly editorMode: EditorMode;
  readonly editorModel: EditorModel;
  readonly editorPanel: EditorPanel;
  readonly mainMenu: MainMenu;
  private worldMap: WorldMap;
  private propCatalog: PropCatalog;
  private interiorCatalog: InteriorCatalog;
  readonly stateView: RemoteStateView;
  readonly transport: IClientTransport;
  readonly netEmulatedTransport: NetEmulatedClientTransport;
  private scenes: SceneManager;
  readonly time: Time;
  readonly consoleEngine: ConsoleEngine;
  private consoleUI: ConsoleUI;
  private chatHUD: ChatHUD;
  readonly audioManager: AudioManager;

  readonly firstPerson = new FirstPersonControl(
    () => this.canvas,
    () => this.sheets,
  );
  xr: XrControl | undefined;

  // Mutable state exposed via GameContext
  private gemSpriteCanvas: HTMLCanvasElement | null = null;
  readonly gemHUD = new GemHUD();
  private debugEnabled = false;

  /** Request/response correlation. */
  nextRequestId = 1;
  private readonly requests: RequestBroker;

  private readonly placeControls: PlaceControls;
  readonly doorPresentation = new DoorPresentation();
  readonly sleepPresentation = new SleepPresentation();
  /** True once init() has completed and we're ready to show UI. */
  initDone = false;
  private startupWorldReady = false;
  /** Player profile (display name, id). */
  readonly profile: NonNullable<GameClientOptions["profile"]> | null = null;
  /** Profile store for listing/creating profiles (Switch Player). */
  readonly profileStore: GameClientOptions["profileStore"];
  /** The client ID used for the server connection (for debug display). */
  private clientId: string;
  private readonly adminToken: string | undefined;

  constructor(canvas: HTMLCanvasElement, transport: IClientTransport, options: GameClientOptions) {
    const admin = takeAdminToken(new URL(window.location.href));
    this.adminToken = admin.token;
    if (admin.token !== undefined) window.history.replaceState(window.history.state, "", admin.url);
    this.renderHost = options.renderHostFactory(canvas);
    this.canvas = canvas;
    this.ctx = this.renderHost.uiContext;
    this.netEmulatedTransport = new NetEmulatedClientTransport(transport);
    this.transport = this.netEmulatedTransport;
    this.requests = new RequestBroker((message) => this.transport.send(message));
    this.transport.onDisconnect?.(() => this.router.disconnected());
    const autoJoinRealm = options.autoJoinRealm ?? false;
    this.profile = options.profile ?? null;
    const inputSettings = {
      movementMode: touchMovementMode(this.profile?.touchMovement),
      pinchZoom: this.profile?.pinchZoom === true,
      carDriving: carDrivingStyle(this.profile?.carDriving),
    };
    const reloadCamera = readReloadCamera(
      sessionStorage.getItem(HMR_KEY),
      this.profile?.id ?? null,
    );
    this.profileStore = options.profileStore;
    this.clientId = options.clientId ?? "local";
    this.camera = new Camera();
    this.camera.pixelSnap = cameraPixelSnap(new URLSearchParams(window.location.search));
    const verticalFollow = () => this.consoleEngine.cvars.get("cl_verticalfollow")?.get() === true;
    this.view = new View(followSeat({ verticalFollow }), this.camera);
    this.actions = new ActionManager();
    if (new URLSearchParams(window.location.search).has("nogamepad")) {
      this.actions.disableGamepad();
    }
    const playInputHost = this.playInputHost();
    this.playInput = new PlayInputController(canvas, this.actions, playInputHost, inputSettings);
    this.touchJoystick = this.playInput.touchJoystick;
    this.touchButtons = this.playInput.touchButtons;
    this.tapMovement = this.playInput.tapMovement;
    this.debugPanel = new DebugPanel();
    this.editorModel = new EditorModel();
    this.editorMode = new EditorMode(canvas, this.camera, this.actions, this.editorModel);
    this.editorPanel = new EditorPanel(this.editorModel);
    this.editorModel.onExitEditor = () => this.toggleEditor();
    this.mainMenu = new MainMenu();
    this.chrome = new GameMenuChrome(this.chromeHost(), this.playInput);
    this.mainMenu.onOptions = (opener) => this.chrome.openOptions(opener);
    this.mainMenu.onBuild = () => this.toggleEditor();
    this.worldMap = new WorldMap({
      quests: () => this.stateView.quests,
      night: () => isNightTime(this.stateView.sky.now?.time),
      snapshot: () =>
        this.gcSendRequest({ type: "get-world-map", requestId: this.nextRequestId++ }),
      travel: (map, point) =>
        this.gcSendRequest({
          type: "join-realm",
          requestId: this.nextRequestId++,
          worldId: map.worldId,
          arrival: { ...point, generation: map.generation },
        }),
      close: () => {
        if (this.scenes.current instanceof WorldMapScene) this.scenes.pop();
      },
    });
    this.mainMenu.roomDirectory = options.roomDirectory ?? null;
    this.propCatalog = new PropCatalog();
    this.propCatalog.onClose = () => {
      if (this.scenes.current instanceof CatalogScene) this.scenes.pop();
    };
    this.interiorCatalog = new InteriorCatalog();
    this.interiorCatalog.onClose = () => {
      if (this.scenes.has(InteriorCatalogScene)) this.scenes.pop();
    };
    this.editorModel.onOpenCatalog = () => this.scenes.push(new CatalogScene());
    this.propCatalog.onSelect = (propType: string) => {
      this.editorModel.selectedPropType = propType;
      this.editorModel.setTab("props");
      if (this.scenes.has(CatalogScene)) this.scenes.pop();
    };

    this.scenes = new SceneManager();
    this.time = new Time();
    this.consoleEngine = new ConsoleEngine();
    this.consoleEngine.rconSend = async (command: string) => {
      const resp = await this.gcSendRequest({
        type: "rcon",
        requestId: this.nextRequestId++,
        command,
      });
      return resp.output;
    };
    this.consoleUI = new ConsoleUI(this.consoleEngine);
    this.chatHUD = new ChatHUD();
    this.audioManager = new AudioManager();

    this.editorModel.onPatternHistory = (direction) => {
      const room = this.stateView.roomState;
      const identity = this.stateView.interior;
      this.transport.send(
        room && identity
          ? {
              type: "edit-room-history",
              roomId: interiorRealmId(identity.parentWorldId, identity.featureId),
              expectedRevision: room.revision,
              direction,
            }
          : { type: "edit-pattern-history", direction },
      );
    };
    // Client-side world with no generator (chunks populated from server messages)
    const clientWorld = new World(new FlatStrategy());
    this.stateView = new RemoteStateView(clientWorld);
    this.device = new DeviceSession(this.stateView, {
      allCars3d: new URLSearchParams(location.search).has("allcars3d"),
      view: this.view,
    });

    // Send profile identity to server (profileId for persistence, displayName for labels)
    if (this.profile) {
      this.transport.send({
        type: "identify",
        displayName: this.profile.name,
        profileId: this.profile.id,
        playerModel: normalizePlayerModel(this.profile.playerModel),
      });
    }

    this.session = new WorldSessionActions(this.sessionHost());
    // Route server messages to RemoteStateView and the client UI
    const router = new ServerMessageRouter(this.messageHost(), { autoJoinRealm, reloadCamera });
    this.router = router;
    this.transport.onMessage((msg) => router.route(msg));

    this.placeControls = new PlaceControls(this.placeControlsHost(), this.actions);
    this.gameContext = this.buildGameContext();
    this.scenes.setContext(this.gameContext);
    this.questControls = new QuestControls(
      this.gameContext,
      () =>
        this.initDone &&
        this.playInput.playActive() &&
        !this.stateView.editorEnabled &&
        !this.consoleUI.visible,
      () => this.playInput.clearPlayInput(),
    );
    this.mainMenu.questAction = () =>
      !this.stateView.editorEnabled && this.stateView.quests.some(questStepNow)
        ? this.questControls.openList
        : undefined;
    this.loop = new GameLoop({
      update: (dt) => this.update(dt),
      render: (alpha, presentationSeconds) => this.render(alpha, presentationSeconds),
    });
  }

  async init(): Promise<void> {
    this.firstPerson.preloadScene();
    this.resize();
    window.addEventListener("resize", () => this.resize());
    // Prevent buttons from stealing keyboard focus — keeps all keys routed to the game.
    // Text inputs (e.g. MainMenu world name/seed) are excluded so they remain typeable.
    // SELECT elements are NOT prevented — preventDefault on mousedown blocks native dropdowns.
    document.addEventListener("mousedown", (e) => {
      const tag = (e.target as HTMLElement).tagName;
      if (tag === "BUTTON" && !(e.target as HTMLElement).closest(".options-dialog")) {
        e.preventDefault();
      }
    });
    this.chrome.mount();
    this.playInput.attachFocusListeners();
    this.stopIdeaDelivery = startIdeaDelivery();
    this.playInput.attachPlayClicks();
    this.actions.attach();
    this.bindActions();

    // Unlock Web Audio on first user gesture (autoplay policy)
    const unlockAudio = () => {
      this.audioManager.tryResume();
      if (this.audioManager.ready) {
        document.removeEventListener("click", unlockAudio);
        document.removeEventListener("keydown", unlockAudio);
        document.removeEventListener("touchstart", unlockAudio);
      }
    };
    document.addEventListener("click", unlockAudio);
    document.addEventListener("keydown", unlockAudio);
    document.addEventListener("touchstart", unlockAudio);

    const gc = this.gameContext;
    this.localPlayers = new LocalPlayers(gc, keyboardSide(this.profile?.keyboardSide));
    this.xr = createHeadset(gc, {
      loop: this.loop,
      pads: this.localPlayers,
      resize: () => this.resize(),
    });
    // Register console cvars and commands
    registerClientConsole(gc, this.netEmulatedTransport);
    this.firstPerson.viewDistance = viewDistance(this.profile?.firstPersonViewDistance);
    this.firstPerson.controls = firstPersonControls(
      this.profile?.firstPersonControls,
      this.profile ? "mouse" : "simple",
    );
    if (this.profile?.firstPerson) this.consoleEngine.cvars.get("r_firstperson")?.set(true);
    this.pushStartScene();

    showStartupStage(
      "assets",
      "Loading artwork and sounds…",
      "Preparing images, sounds and tile data.",
    );
    const blendGraph = new BlendGraph();
    await startupAssetCacheReady;
    const [assets] = await Promise.all([
      loadGameAssets(blendGraph, showStartupAssets),
      loadAtlasIndex(),
      loadModernInteriorsAtlasIndex(),
      this.audioManager.preload(buildAudioManifest()),
    ]);
    showStartupStage(
      "world",
      "Preparing your world…",
      "Loading nearby scenery and placing your player.",
    );
    this.applyAssets(assets, blendGraph);

    // The camera was already set by the "world-loaded" message sent during
    // onConnect (fires before init() runs).

    // Set up menu callbacks
    this.session.bindMainMenu();

    this.applyStartupRoute();

    document.addEventListener("visibilitychange", () => {
      this.stateView.resetPresentationClock();
      this.camera.requestSnap();
      if (document.visibilityState === "hidden") {
        this.session.flushServer();
      }
    });
    window.addEventListener("beforeunload", () => {
      this.session.flushServer();
    });

    this.initDone = true;

    // If we received a realm-list while connecting (multiplayer lobby), show it now
    const lobbyRealmList = this.router.takeLobbyRealmList();
    if (lobbyRealmList) this.scenes.push(new MenuScene(lobbyRealmList));

    this.loop.start();
    if (this.session.startupMenuRequested && !this.scenes.has(MenuScene))
      await this.session.toggleMenu();
    this.canvas.dataset.ready = "true";
  }

  /** Start in play mode (or restore edit mode from HMR state). */
  private pushStartScene(): void {
    const hmrJson = sessionStorage.getItem(HMR_KEY);
    if (hmrJson) {
      sessionStorage.removeItem(HMR_KEY);
      try {
        const hmr = JSON.parse(hmrJson);
        this.scenes.push(hmr.isEditMode ? new EditScene() : new PlayScene());
        if (hmr.debugEnabled) {
          this.debugEnabled = true;
          this.debugPanel.visible = true;
        }
        if (typeof hmr.zoom === "number") {
          this.debugPanel.setZoom(hmr.zoom);
        }
      } catch {
        this.scenes.push(new PlayScene());
      }
    } else {
      this.scenes.push(new PlayScene());
    }
  }

  /** Hand loaded sheets to the menus, editor, catalogs and render host. */
  private applyAssets(assets: GameAssets, blendGraph: BlendGraph): void {
    this.sheets = assets.sheets;
    this.mainMenu.characterPicker.setAssets(this.sheets, this.profile?.playerModel);
    this.session.bindCharacterPicker();
    this.editorPanel.setAssets(assets.sheets, assets.blendSheets, blendGraph);
    const meComplete = assets.sheets.get("me-complete");
    if (meComplete) this.propCatalog.setImage(meComplete.image);
    const modernInteriors = assets.sheets.get(MODERN_INTERIORS_SHEET_KEY);
    if (modernInteriors) this.interiorCatalog.setImage(modernInteriors.image);

    // Generate procedural gem sprite and add to sheets
    this.gemSpriteCanvas = generateGemSprite();
    this.gemHUD.setIcon(this.gemSpriteCanvas);
    this.sheets.set("gem", new Spritesheet(this.gemSpriteCanvas, 16, 16));
    this.renderHost.setAssets(assets, blendGraph);
  }

  private update(dt: number): void {
    this.time.elapsed += dt;
    // Apply buffered server state at the start of each client tick so
    // entity position changes are synchronized with camera.savePrev/follow.
    if (!this.stateView.pendingMessageCount) this.transport.pump?.();
    this.stateView.applyPending();
    this.editorModel.setIndoorContext(!!this.stateView.interior);
    // Tick client-side sprite animations (animTimer/frameCol not serialized).
    this.stateView.tickAnimations(dt);
    this.scenes.update(dt);
    // First person builds its ground from chunk data and draws flat colours until
    // a chunk's terrain image arrives (250), so a loaded chunk is presentable there.
    const ready = this.device.seatWorldReady(
      this.firstPerson.drawing ? FIRST_PERSON_TERRAIN : this.renderer,
    );
    if (this.initDone && ready) this.startupWorldReady = true;
    this.doorPresentation.update(this.mainMenu.currentWorldId, ready);
    this.sleepPresentation.update();
    this.chrome.update();
    this.placeControls.update(dt, this.initDone && ready);
  }

  private render(alpha: number, presentationSeconds: number): void {
    this.time.alpha = alpha;
    this.time.presentationSeconds = presentationSeconds;
    this.renderHost.beginFrame();
    this.scenes.render(alpha);
    this.questControls.present();
    if (this.initDone && (this.startupWorldReady || this.scenes.has(MenuScene))) finishStartup();
    if (this.initDone) this.gemHUD.present(this.stateView, this.device.views.length === 1);
  }

  /** Update the passive development action without changing menu focus. */
  setDevelopmentUpdate(label: string | null, reload: () => void): void {
    this.mainMenu.setDevelopmentUpdate(label, reload);
  }

  /** Set hosting info to display in the main menu (when this client is hosting P2P). */
  setHostingInfo(info: import("../ui/HostingBanner.js").HostingInfo): void {
    this.mainMenu.hostingInfo = info;
  }

  /** Save UI state to sessionStorage so it survives Vite HMR reloads. */
  saveHMRState(): void {
    const state = {
      realmId: this.mainMenu.currentWorldId,
      profileId: this.profile?.id ?? null,
      isEditMode: this.scenes.current instanceof EditScene,
      debugEnabled: this.debugEnabled,
      zoom: this.debugPanel.zoom,
      cameraX: this.camera.x,
      cameraY: this.camera.y,
    };
    sessionStorage.setItem(HMR_KEY, JSON.stringify(state));
  }

  destroy(): void {
    this.playInput.clearPlayInput();
    this.questControls.destroy();
    this.chrome.optionsDialog.destroy();
    this.gemHUD.destroy();
    this.chrome.optionsButton?.remove();
    this.playInput.detachFocusListeners();
    this.chrome.showStorageStatus("", false);
    this.stopIdeaDelivery?.();
    this.xr?.dispose();
    this.firstPerson.dispose();
    this.renderHost.dispose();
    this.debugPanel.destroy();
    this.placeControls.destroy();
    this.localPlayers?.destroy();
    this.doorPresentation.destroy();
    this.sleepPresentation.destroy();
    this.loop.stop();
    this.session.flushServer();
    this.device.dispose();
    this.scenes.clear();
    this.requests.dispose();
    this.transport.close();
    this.worldMap.destroy();
    this.chrome.destroy();
    this.actions.detach();
    this.consoleUI.destroy();
    this.mainMenu.destroy();
  }

  // ---- Actions ----

  /** World map, menu, catalog or interior catalog overlays block world shortcuts. */
  private overlayOpen(): boolean {
    return (
      this.scenes.has(WorldMapScene) ||
      this.scenes.has(MenuScene) ||
      this.scenes.has(CatalogScene) ||
      this.scenes.has(InteriorCatalogScene)
    );
  }

  private bindActions(): void {
    this.actions.on("toggle_world_map", () => this.toggleWorldMap());
    this.actions.on("toggle_phone", () => this.chrome.sky.phone.toggle());
    this.actions.on("skip_time", () => void this.chrome.sky.phone.skipTime());
    this.actions.on("toggle_menu", () => {
      // The map, a catalog or the menu closes; otherwise the menu opens.
      const { scenes } = this;
      if (
        scenes.current instanceof WorldMapScene ||
        scenes.has(CatalogScene) ||
        scenes.has(InteriorCatalogScene) ||
        scenes.has(MenuScene)
      )
        scenes.pop();
      else
        void this.session
          .toggleMenu()
          .catch((error) => this.consoleEngine.output.printError(String(error)));
    });
    this.actions.on("toggle_debug", () => {
      if (this.overlayOpen()) return;
      this.toggleDebug();
    });
    this.actions.on("toggle_editor", () => {
      if (this.overlayOpen()) return;
      this.toggleEditor();
    });
    this.actions.on("toggle_console", () => this.consoleUI.toggle());
    this.actions.on("toggle_base_mode", () => {
      if (this.overlayOpen()) return;
      if (this.debugEnabled) this.debugPanel.toggleBaseMode();
    });
  }

  private toggleDebug(): void {
    this.debugEnabled = !this.debugEnabled;
    this.debugPanel.visible = this.debugEnabled;
  }

  private toggleEditor(): void {
    if (isTransitionBusy(this) || this.chrome.optionsDialog.visible) return;
    this.scenes.replace(
      this.scenes.current instanceof EditScene ? new PlayScene() : new EditScene(),
    );
  }

  private toggleWorldMap(): void {
    if (isTransitionBusy(this) || this.chrome.optionsDialog.visible) return;
    if (this.scenes.current instanceof WorldMapScene) {
      this.scenes.pop();
      return;
    }
    if (!(this.scenes.current instanceof PlayScene || this.scenes.current instanceof EditScene))
      return;
    this.scenes.push(new WorldMapScene(this.worldMap));
  }

  private applyStartupRoute(): void {
    const params = new URLSearchParams(window.location.search);
    this.interiorCatalog.setRouteState(readInteriorRouteState(params));

    const debug = params.get("debug");
    if (debug === "1" || debug === "true") {
      this.debugEnabled = true;
      this.debugPanel.visible = true;
    }

    const panel = params.get("panel") ?? params.get("open");
    if (panel === "interiors") {
      if (!this.scenes.has(InteriorCatalogScene)) this.scenes.push(new InteriorCatalogScene());
    } else if (panel === "props" || panel === "catalog") {
      if (!this.scenes.has(CatalogScene)) this.scenes.push(new CatalogScene());
    }
  }

  // ---- Helpers (also exposed via GameContext) ----

  /** Bounded gameplay context for automatic fault reporting. */
  getFaultContext(): FaultReport["context"] {
    const p = this.stateView.playerEntity.position;
    return {
      mode: "serialized",
      worldId: (this.mainMenu.currentWorldId ?? "").slice(0, 100),
      generation: (this.canvas.dataset.generation ?? "").slice(0, 2000),
      x: p.wx,
      y: p.wy,
      serverTick: this.stateView.serverTick,
      hidden: document.hidden,
    };
  }

  /** Send a request and resolve the response with its matching requestId. */
  gcSendRequest<R extends RequestMessage>(msg: R, seat = 0): Promise<RequestResponse<R>> {
    if (
      this.adminToken &&
      ["create-world", "recreate-world", "delete-world", "rename-world", "rcon"].includes(msg.type)
    )
      return this.requests.send({ ...msg, adminToken: this.adminToken });
    return this.requests.send(msg, seat);
  }

  private showWorldIdentity(generation: GenerationDescriptor): void {
    this.canvas.dataset.generator = descriptorChoice(generation);
    this.canvas.dataset.seed = String(generation.seed);
    this.canvas.dataset.generation = JSON.stringify(generation);
  }

  // ---- Collaborator hosts (getters read the client lazily) ----

  private playInputHost(): PlayInputHost {
    const client = this;
    return {
      get currentScene() {
        return client.scenes?.current;
      },
      get stateView() {
        return client.stateView;
      },
      view: this.view,
      firstPerson: this.firstPerson,
      transport: this.transport,
      get audioManager() {
        return client.audioManager;
      },
      get doorBusy() {
        return isTransitionBusy(client);
      },
      get storagePaused() {
        return client.chrome.storagePaused;
      },
      get menuOpen() {
        return client.chrome.menuOpen;
      },
      get zoom() {
        return client.debugPanel.zoom;
      },
      set zoom(zoom: number) {
        client.debugPanel.setZoom(zoom);
      },
    };
  }

  private placeControlsHost(): PlaceControlsHost {
    const client = this;
    return {
      get stateView() {
        return client.stateView;
      },
      doorPresentation: this.doorPresentation,
      sleepPresentation: this.sleepPresentation,
      session: this.device,
      canvas: this.canvas,
      get playing() {
        return client.scenes.current instanceof PlayScene;
      },
      get overlayOpen() {
        return client.scenes.has(IdeaScene) || client.overlayOpen();
      },
      get inputBlocked() {
        return client.playInput.inputBlocked || client.questControls.visible;
      },
      get storagePaused() {
        return client.chrome.storagePaused;
      },
      get movementMode() {
        return client.playInput.movementMode;
      },
      get carDriving() {
        return client.playInput.carDriving;
      },
      get movement() {
        const scene = client.scenes.current;
        return scene instanceof PlayScene ? scene.lastMovement : client.actions.getMovement();
      },
      clearPlayInput: (sendNeutral) => this.playInput.clearPlayInput(sendNeutral),
      request: async (message, seat) => {
        const result = await this.gcSendRequest(
          { ...message, requestId: this.nextRequestId++ },
          seat,
        );
        if (message.type === "farm-action") {
          const sound =
            message.action === "harvest"
              ? "gem_pickup"
              : message.action === "chop" || message.action === "fence"
                ? "impact_wood_light_000"
                : undefined;
          const buffer = sound && this.audioManager.getBuffer(sound);
          if (buffer)
            this.audioManager.playOneShot({
              buffer,
              volume: 0.36,
              pitch: message.action === "harvest" ? 1.24 : 0.9,
            });
        }
        return result;
      },
    };
  }

  private sessionHost(): WorldSessionHost {
    const client = this;
    return {
      transport: this.transport,
      view: this.view,
      scenes: this.scenes,
      mainMenu: this.mainMenu,
      stateView: this.stateView,
      profile: this.profile,
      profileStore: this.profileStore,
      get menuBlocked() {
        return isTransitionBusy(client) || client.chrome.optionsDialog.visible;
      },
      clearPlayInput: () => this.playInput.clearPlayInput(),
      sendRequest: (msg) => this.gcSendRequest(msg),
      takeRequestId: () => this.nextRequestId++,
    };
  }

  private chromeHost(): MenuChromeHost {
    const client = this;
    return {
      canvas: this.canvas,
      renderHost: this.renderHost,
      get stateView() {
        return client.stateView;
      },
      get audioManager() {
        return client.audioManager;
      },
      mainMenu: this.mainMenu,
      get scenes() {
        return client.scenes;
      },
      get consoleEngine() {
        return client.consoleEngine;
      },
      firstPerson: this.firstPerson,
      get localPlayers() {
        return client.localPlayers;
      },
      profile: this.profile,
      profileStore: this.profileStore,
      get doorBusy() {
        return isTransitionBusy(client);
      },
      toggleMenu: () => this.session.toggleMenu(),
      skipTime: async (to) => {
        if (
          this.overlayOpen() ||
          this.scenes.has(IdeaScene) ||
          this.chrome.menuOpen ||
          this.chrome.storagePaused ||
          isTransitionBusy(this)
        )
          return;
        try {
          await this.gcSendRequest({ type: "skip-time", to, requestId: this.nextRequestId++ });
        } catch (error) {
          this.consoleEngine.output.printError(String(error));
        }
      },
      toggleWorldMap: () => this.toggleWorldMap(),
      toggleEditor: () => this.toggleEditor(),
      toggleDebug: () => this.toggleDebug(),
    };
  }

  private messageHost(): ServerMessageHost {
    const client = this;
    return {
      stateView: this.stateView,
      canvas: this.canvas,
      camera: this.camera,
      get renderer() {
        return client.renderer;
      },
      device: this.device,
      scenes: this.scenes,
      mainMenu: this.mainMenu,
      editorModel: this.editorModel,
      audioManager: this.audioManager,
      doorPresentation: this.doorPresentation,
      sleepPresentation: this.sleepPresentation,
      consoleEngine: this.consoleEngine,
      chatHUD: this.chatHUD,
      requests: this.requests,
      get debugPaused() {
        return client.debugPanel.paused || !!client.localPlayers?.paused;
      },
      get initDone() {
        return client.initDone;
      },
      playActive: () => this.playInput.playActive(),
      clearPlayInput: () => this.playInput.clearPlayInput(),
      showStorageStatus: (message, paused) => this.chrome.showStorageStatus(message, paused),
      showWorldIdentity: (generation) => this.showWorldIdentity(generation),
      sendVisibleRange: (force) => this.session.sendVisibleRange(force),
      sendDebugState: (paused, force) => this.session.sendDebugState(paused, force),
      sendRequest: (msg) => this.gcSendRequest(msg),
      takeRequestId: () => this.nextRequestId++,
      destroy: () => this.destroy(),
    };
  }

  // ---- GameContext construction ----

  private buildGameContext(): GameContext {
    // Use a proxy-like object so mutable fields (debugEnabled, gemSpriteCanvas, editorButton)
    // always reflect the latest value from GameClient.
    const client = this;
    const input = this.playInput;
    return {
      doorPresentation: this.doorPresentation,
      sleepPresentation: this.sleepPresentation,
      get realmId() {
        return client.mainMenu.currentWorldId;
      },
      get storagePaused() {
        return client.chrome.storagePaused;
      },
      get inputBlocked() {
        return input.inputBlocked || client.questControls.visible;
      },
      get excavatorMovement() {
        return client.placeControls.vehicle.excavatorMovement;
      },
      get touchMovement() {
        return input.movementMode;
      },
      get carDriving() {
        return input.carDriving;
      },
      tapMovement: input.tapMovement,
      touchPinch: input.touchPinch,
      touchTap: input.touchTap,
      touchHold: input.touchHold,
      canvas: this.canvas,
      ctx: this.ctx,
      camera: this.camera,
      actions: this.actions,
      stateView: this.stateView,
      transport: this.transport,
      drawHeldItemIcon(column, row, x, y) {
        const sheet = client.sheets.get(HELD_SHEET);
        if (!sheet) return;
        client.ctx.imageSmoothingEnabled = false;
        sheet.drawTile(client.ctx, column, row, x, y, 5);
      },
      get spriteCatalog() {
        return client.renderer.assets;
      },
      get renderer() {
        return client.renderer;
      },
      drawUiOverlay: (items) => client.renderHost.drawUiOverlay(items),
      view3d: client.renderHost.view3d,
      session: this.device,
      view: this.view,
      sceneFrame: this.device.frame,
      audioManager: this.audioManager,
      editorMode: this.editorMode,
      editorModel: this.editorModel,
      editorPanel: this.editorPanel,
      mainMenu: this.mainMenu,
      propCatalog: this.propCatalog,
      interiorCatalog: this.interiorCatalog,
      debugPanel: this.debugPanel,
      touchJoystick: this.touchJoystick,
      touchButtons: this.touchButtons,
      console: this.consoleEngine,
      consoleUI: this.consoleUI,
      chatHUD: this.chatHUD,
      scenes: this.scenes,
      time: this.time,
      clientId: this.clientId,
      profile: this.profile,
      get gemSpriteCanvas() {
        return client.gemSpriteCanvas;
      },
      set gemSpriteCanvas(v) {
        client.gemSpriteCanvas = v;
      },
      get debugEnabled() {
        return client.debugEnabled;
      },
      set debugEnabled(v) {
        client.debugEnabled = v;
      },
      get editorButton() {
        return client.chrome.editorButton;
      },
      set editorButton(v) {
        client.chrome.editorButton = v;
      },
      firstPerson: this.firstPerson,
      flushServer: () => this.session.flushServer(),
      sendRequest: <R extends RequestMessage>(msg: R) => this.gcSendRequest(msg),
      takeRequestId: () => this.nextRequestId++,
      sendVisibleRange: (force?: boolean) => this.session.sendVisibleRange(force),
      sendDebugState: (paused: boolean, force?: boolean) =>
        this.session.sendDebugState(paused, force),
    };
  }

  // ---- UI ----

  private resize(): void {
    // Use the canvas's actual displayed size (respects split-screen CSS when 3D view is active)
    const rect = this.canvas.getBoundingClientRect();
    this.renderHost.resize(Math.round(rect.width), Math.round(rect.height));
    this.device.layoutViews(
      this.canvas.width,
      this.canvas.height,
      this.scenes.has(PlayScene),
      !this.xr?.immersive,
    );
  }
}
