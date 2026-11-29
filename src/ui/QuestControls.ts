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
          control = button("×", () => this.confirm(quest, this.close));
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
    if (!this.canOpen() || this.busy) return;
    const quests = questTrackers(this.gc.stateView.quests);
    const choices = quests.map((quest) =>
      button(quest.offer, () => this.confirm(quest, this.openList)),
    );
    this.show("Quests", this.close, button("Back", this.close), ...choices);
  };

  private confirm(quest: QuestView, back: () => void): void {
    if (!this.canOpen() || this.busy) return;
    const description = document.createElement("p");
    description.textContent = `${quest.offer} Everyone will lose their progress on this quest. You can start it again later.`;
    const status = document.createElement("p");
    status.setAttribute("role", "status");
    const giveUp = button("Give up", () => {
      if (this.busy || !this.canOpen()) return;
      this.busy = giveUp.disabled = true;
      void this.gc
        .sendRequest({
          type: "farm-action",
          action: "quest-cancel",
          questId: quest.id,
          requestId: this.gc.takeRequestId(),
        })
        .then(this.close, () => {
          status.textContent = "Couldn't give up the quest. Try again.";
          giveUp.disabled = false;
          giveUp.focus();
        })
        .finally(() => {
          this.busy = false;
        });
    });
    this.show("Give up this quest?", back, description, button("Keep quest", back), giveUp, status);
  }

  private show(title: string, back: () => void, ...contents: HTMLElement[]): void {
    const heading = document.createElement("h2");
    heading.textContent = title;
    const panel = document.createElement("div");
    panel.className = "menu-page";
    panel.append(...contents);
    this.dialog.replaceChildren(heading, panel);
    this.dialog.setAttribute("aria-label", title);
    if (!this.dialog.open) {
      this.realmId = this.gc.realmId;
      this.clearInput();
      this.dialog.showModal();
    }
    activateMenu(this.dialog, back);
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
