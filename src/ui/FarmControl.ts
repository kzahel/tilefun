import "./FarmControl.css";
import type { FarmChoice, FarmRequest } from "../farming/FarmInteraction.js";
import { actionHint, type KeyHint } from "../input/InputHints.js";
import { type PageInset, shift } from "../input/ViewRect.js";
import type { QuestChoice, QuestRequest } from "../quests/Quest.js";

type PlaceAction = FarmRequest | QuestRequest;
type PlaceChoice = FarmChoice | QuestChoice;

function targetKey(request: PlaceAction | null | undefined): string {
  return request
    ? "questId" in request
      ? `quest:${request.questId}:${request.action}`
      : "entityId" in request
        ? `actor:${request.entityId}`
        : `prop:${request.propId}`
    : "";
}

export class FarmControl {
  private readonly root = document.createElement("div");
  private readonly button = document.createElement("button");
  private readonly text = document.createElement("p");
  private choice: PlaceChoice | undefined;
  private busy = false;
  private feedback = "";

  constructor(
    private readonly send: (request: PlaceAction) => Promise<unknown>,
    private readonly keyHint?: KeyHint,
  ) {
    this.root.className = "farm-control";
    this.root.hidden = true;
    this.button.type = "button";
    this.button.onclick = () => this.activate();
    this.text.setAttribute("role", "status");
    this.root.append(this.button, this.text);
    document.body.append(this.root);
  }

  update(choice: PlaceChoice | undefined): void {
    if (
      targetKey(choice?.request) !== targetKey(this.choice?.request) ||
      choice?.label !== this.choice?.label
    )
      this.feedback = "";
    this.choice = choice;
    this.root.hidden = !choice;
    this.button.hidden = !choice?.request;
    this.button.disabled = this.busy;
    const hint = actionHint(choice?.use ? "use_item" : "enter_place", this.keyHint);
    const label = choice?.request ? [choice.label, hint].filter(Boolean).join(" · ") : "";
    if (this.button.textContent !== label) this.button.textContent = label;
    const status =
      this.feedback || (choice?.request ? (choice.status ?? "") : (choice?.label ?? ""));
    if (this.text.textContent !== status) this.text.textContent = status;
    this.text.hidden = !status;
  }

  activate(): void {
    const { choice } = this;
    const request = choice?.request;
    if (!request || this.busy) return;
    this.busy = true;
    this.feedback = "";
    void this.send(request)
      .catch((error: Error) => {
        if (targetKey(this.choice?.request) === targetKey(request)) this.feedback = error.message;
      })
      .finally(() => {
        this.busy = false;
      });
  }

  place(inset: PageInset): void {
    shift(this.root, inset.left, -inset.bottom);
  }

  destroy(): void {
    this.root.remove();
  }
}
