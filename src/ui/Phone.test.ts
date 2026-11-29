import { expect, it, vi } from "vitest";
import { ActionManager } from "../input/ActionManager.js";
import { controllerActionHint } from "../input/ControllerBindings.js";
import { ControllerInput } from "../input/ControllerInput.js";
import { DAY_SECONDS, START_SECONDS } from "../sky/Sky.js";
import { Phone } from "./Phone.js";

class Element {
  readonly dataset: Record<string, string> = {};
  readonly attributes = new Map<string, string>();
  children: Element[] = [];
  hidden = false;
  onclick?: () => void;
  set innerHTML(_html: string) {
    this.children = [new Element(), new Element()];
  }
  get firstElementChild() {
    return this.children[0];
  }
  get lastElementChild() {
    return this.children.at(-1);
  }
  append(...children: Element[]) {
    this.children.push(...children);
  }
  replaceChildren(...children: Element[]) {
    this.children = children;
  }
  setAttribute(key: string, value: string) {
    this.attributes.set(key, value);
  }
  blur() {}
  remove() {}
}

it("routes keyboard, controller and the Phone button to the same time-skip action", async () => {
  const win = new EventTarget();
  const body = new Element();
  const elements: Element[] = [];
  vi.stubGlobal("window", win);
  vi.stubGlobal("document", {
    body,
    hidden: false,
    hasFocus: () => true,
    createElement: () => {
      const element = new Element();
      elements.push(element);
      return element;
    },
  });
  const skip = vi.fn<ConstructorParameters<typeof Phone>[0]>(async () => {});
  const phone = new Phone(skip);
  const actions = new ActionManager();
  actions.attach();
  actions.on("skip_time", () => void phone.skipTime());
  const key = (type: string, code: string) =>
    win.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), { code, key: "" }));
  const present = (time: number) =>
    phone.present({ seed: 42, time, held: "clear" }, "P", controllerActionHint("skip_time"), "D↓");
  try {
    key("keydown", "KeyN");
    key("keyup", "KeyN");
    expect(skip).not.toHaveBeenCalled();
    phone.toggle();
    present(START_SECONDS);
    const button = elements.find(({ dataset }) => dataset.testid === "phone-skip");
    expect(button?.attributes.get("aria-label")).toBe("Skip to night");
    expect(controllerActionHint("skip_time")).toBe("L3");

    key("keydown", "KeyW");
    key("keydown", "KeyN");
    expect(actions.getMovement().dy).toBe(-1);
    key("keyup", "KeyW");
    key("keyup", "KeyN");
    await Promise.resolve();
    expect(skip.mock.calls).toEqual([["night"]]);

    present(DAY_SECONDS);
    expect(button?.attributes.get("aria-label")).toBe("Skip to morning");
    const controller = new ControllerInput();
    const pad = (pressed: boolean) =>
      ({
        connected: true,
        mapping: "standard",
        index: 0,
        axes: [0, 0, 0, 0],
        buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: i === 10 && pressed })),
      }) as unknown as Gamepad;
    controller.sample([pad(false)], 0);
    controller.sample([pad(true)], 1);
    await Promise.resolve();
    controller.sample([pad(true)], 2);
    expect(skip.mock.calls).toEqual([["night"], ["morning"]]);

    present(DAY_SECONDS + START_SECONDS);
    // The native click handler is shared by taps and mouse clicks.
    button?.onclick?.();
    await Promise.resolve();
    expect(skip.mock.calls).toEqual([["night"], ["morning"], ["night"]]);
  } finally {
    actions.detach();
    phone.destroy();
    vi.unstubAllGlobals();
  }
});
