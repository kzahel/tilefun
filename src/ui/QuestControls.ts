import type { GameContext } from "../core/GameScene.js";
import { inputHint } from "../input/InputHints.js";
import { canvasScale } from "../input/ViewRect.js";
import { type QuestView, questStepNow } from "../quests/Quest.js";
import { questTrackerLayout } from "../scenes/questPlay.js";
import { activateMenu, deactivateMenu } from "./MenuNavigation.js";
import { questTrackers } from "./QuestMarkers.js";
import "./QuestControls.css";

const button = (text: string, click: () => void) => {
  const control = document.createElement("button");
  control.type = "button";
  control.textContent = text;
  control.onclick = click;
  return control;
};

/** The tracker buttons and the shared keyboard/controller quest menu. */
export class QuestControls {
  private readonly closeButtons = new Map<string, HTMLButtonElement>();
  private readonly dialog = document.createElement("dialog");
  private realmId: GameContext["realmId"];
  private busy = false;

  constructor(
    private readonly gc: GameContext,
    private readonly canOpen: () => boolean,
    private readonly clearInput: () => void,
  ) {
    this.dialog.className = "quest-dialog";
    this.dialog.addEventListener("keydown", (event) => event.stopPropagation());
    this.dialog.addEventListener("keyup", (event) => event.stopPropagation());
    this.dialog.addEventListener("cancel", (event) => {
      event.preventDefault();
      this.close();
    });
    document.body.append(this.dialog);
  }

  get visible(): boolean {
    return this.dialog.open;
  }

  present(): void {
    const available = this.canOpen();
    if (this.visible && (!available || this.realmId !== this.gc.realmId)) this.close();
    const { canvas, session, stateView } = this.gc;
    if (!available || !stateView.quests.some(questStepNow)) {
      this.clearButtons();
      return;
    }
    const rect = canvas.getBoundingClientRect();
    const scale = canvasScale(canvas);
    const shown = new Set<string>();
    let hint = inputHint("", "Menu → Quests");
    for (const view of session.views) {
      for (const { quest, cancelAt } of questTrackerLayout(this.gc, view)) {
        if (!cancelAt) continue;
        const key = `${view.seat}:${quest.id}`;
        shown.add(key);
        let control = this.closeButtons.get(key);
        if (!control) {
          control = button("×", () => void this.cancel(quest));
          control.className = "quest-tracker-cancel";
          control.setAttribute("aria-label", `Give up quest: ${quest.offer}`);
          control.title = "Give up quest";
          for (const type of ["keydown", "keyup"] as const)
            control.addEventListener(type, (event) => {
              if (event.key === "Enter" || event.key === " ") event.stopPropagation();
            });
          this.closeButtons.set(key, control);
          document.body.append(control);
        }
        control.style.left = `${rect.left + (view.region.x + cancelAt.x) / scale.x}px`;
        control.style.top = `${rect.top + (view.region.y + cancelAt.y) / scale.y}px`;
        if (control.dataset.hint !== hint) control.dataset.hint = hint;
        hint = "";
      }
    }
    for (const [key, control] of this.closeButtons) {
      if (shown.has(key)) continue;
      control.remove();
      this.closeButtons.delete(key);
    }
  }

  readonly openList = (): void => {
    if (!this.canOpen() || this.busy || this.visible) return;
    const status = document.createElement("p");
    status.setAttribute("role", "status");
    const choices = questTrackers(this.gc.stateView.quests).map((quest) =>
      button(`Give up · ${quest.offer}`, () => void this.cancel(quest, status)),
    );
    const heading = document.createElement("h2");
    heading.textContent = "Quests";
    const panel = document.createElement("div");
    panel.className = "menu-page";
    panel.append(button("Back", this.close), ...choices, status);
    this.dialog.replaceChildren(heading, panel);
    this.dialog.setAttribute("aria-label", "Quests");
    this.realmId = this.gc.realmId;
    this.clearInput();
    this.dialog.showModal();
    activateMenu(this.dialog, this.close);
  };

  private async cancel(quest: QuestView, status?: HTMLElement): Promise<void> {
    if (!this.canOpen() || this.busy) return;
    const realmId = this.gc.realmId;
    this.busy = true;
    if (status) status.textContent = "";
    try {
      await this.gc.sendRequest({
        type: "farm-action",
        action: "quest-cancel",
        questId: quest.id,
        requestId: this.gc.takeRequestId(),
      });
      if (status && realmId === this.gc.realmId) this.close();
    } catch {
      if (realmId !== this.gc.realmId) return;
      const message = "Couldn't give up the quest. Try again.";
      if (status && this.visible) status.textContent = message;
      else if (this.canOpen()) this.gc.chatHUD.addMessage(message);
    } finally {
      this.busy = false;
    }
  }

  private readonly close = (): void => {
    deactivateMenu(this.dialog);
    this.dialog.close();
  };

  private clearButtons(): void {
    for (const control of this.closeButtons.values()) control.remove();
    this.closeButtons.clear();
  }

  destroy(): void {
    this.close();
    this.clearButtons();
    this.dialog.remove();
  }
}
