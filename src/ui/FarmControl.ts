import "./FarmControl.css";
import type { FarmChoice, FarmRequest } from "../farming/FarmInteraction.js";
import { actionHint, type KeyHint } from "../input/InputHints.js";
import { type PageInset, shift } from "../input/ViewRect.js";
import type { QuestChoice, QuestRequest } from "../quests/Quest.js";
import type { SleepChoice, SleepRequest } from "../sky/BedSleep.js";
import { drawQuestPromptPicture } from "./QuestMarkerArt.js";

type PlaceAction = FarmRequest | QuestRequest | SleepRequest;
type PlaceChoice = FarmChoice | QuestChoice | SleepChoice;

function targetKey(request: PlaceAction | null | undefined): string {
  return request
    ? "questId" in request
      ? `quest:${request.questId}:${request.action}`
      : request.type === "sleep-bed"
        ? `bed:${request.propId}`
        : "entityId" in request
          ? `actor:${request.entityId}`
          : `prop:${request.propId}`
    : "";
}

export class FarmControl {
  private readonly root = document.createElement("div");
  private readonly button = document.createElement("button");
  private readonly picture = document.createElement("canvas");
  private readonly caption = document.createElement("span");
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
    this.picture.width = 36;
    this.picture.height = 22;
    this.picture.hidden = true;
    this.picture.setAttribute("aria-hidden", "true");
    this.button.append(this.picture, this.caption);
    this.text.setAttribute("role", "status");
    this.root.append(this.button, this.text);
    document.body.append(this.root);
  }

  update(choice: PlaceChoice | undefined): void {
    const picture = choice && "picture" in choice ? choice.picture : undefined;
    const previous = this.choice && "picture" in this.choice ? this.choice.picture : undefined;
    this.picture.hidden = !picture;
    if (picture && (picture.item !== previous?.item || picture.mark !== previous.mark)) {
      const ctx = this.picture.getContext("2d");
      ctx?.clearRect(0, 0, this.picture.width, this.picture.height);
      if (ctx) drawQuestPromptPicture(ctx, picture, 0, this.picture.height / 2);
    }
    if (
      targetKey(choice?.request) !== targetKey(this.choice?.request) ||
      choice?.label !== this.choice?.label
    )
      this.feedback = "";
    this.choice = choice;
    this.root.hidden = !choice;
    this.button.hidden = !choice?.request;
    this.button.disabled = this.busy;
    const hint = actionHint(
      choice && "use" in choice && choice.use ? "use_item" : "enter_place",
      this.keyHint,
    );
    const label = choice?.request ? [choice.label, hint].filter(Boolean).join(" · ") : "";
    if (this.caption.textContent !== label) this.caption.textContent = label;
    const choiceStatus = choice && "status" in choice ? (choice.status ?? "") : "";
    const status = this.feedback || (choice?.request ? choiceStatus : (choice?.label ?? ""));
    if (this.text.textContent !== status) this.text.textContent = status;
    this.text.hidden = !status;
  }

  activate(): boolean {
    const { choice } = this;
    const request = choice?.request;
    if (!request) return false;
    if (this.busy) return true;
    this.busy = true;
    this.feedback = "";
    void this.send(request)
      .catch((error: Error) => {
        if (targetKey(this.choice?.request) === targetKey(request)) this.feedback = error.message;
      })
      .finally(() => {
        this.busy = false;
      });
    return true;
  }

  place(inset: PageInset): void {
    shift(this.root, inset.left, -inset.bottom);
  }

  destroy(): void {
    this.root.remove();
  }
}
