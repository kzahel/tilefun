import { afterEach, expect, it, vi } from "vitest";
import { speakQuestLine } from "./QuestSpeech.js";

function setup() {
  const speak = vi.fn();
  const getVoices = vi.fn();
  vi.stubGlobal("speechSynthesis", { speak, cancel: vi.fn(), getVoices });
  vi.stubGlobal(
    "SpeechSynthesisUtterance",
    class {
      voice = null;
      pitch = 1;
      constructor(readonly text: string) {}
    },
  );
  return { speak, getVoices };
}

afterEach(() => vi.unstubAllGlobals());

it("casts NPCs in available English voices and keeps their voice when the list is reordered", () => {
  const { getVoices, speak } = setup();
  const first = { lang: "en-US", voiceURI: "a" };
  const second = { lang: "en-GB", voiceURI: "b" };
  const french = { lang: "fr-FR", voiceURI: "0" };
  getVoices.mockReturnValue([french, second, first]);
  speakQuestLine("Find my dog!", 0);
  speakQuestLine("A letter, please!", 1);
  getVoices.mockReturnValue([first, second, french]);
  speakQuestLine("Thank you!", 0);

  expect(speak).toHaveBeenNthCalledWith(1, expect.objectContaining({ voice: first }));
  expect(speak).toHaveBeenNthCalledWith(
    2,
    expect.objectContaining({ voice: second, lang: "en-GB" }),
  );
  expect(speak).toHaveBeenNthCalledWith(
    3,
    expect.objectContaining({ voice: first, pitch: 0.84, rate: 0.86 }),
  );
});

it("varies NPC delivery using the fallback voice and keeps guidance neutral", () => {
  const { getVoices, speak } = setup();
  getVoices.mockReturnValue([]);
  speakQuestLine("Find my dog!", 0);
  speakQuestLine("A letter, please!", 256);
  speakQuestLine("Follow the paws!");

  expect(speak).toHaveBeenNthCalledWith(1, expect.objectContaining({ voice: null, pitch: 0.84 }));
  expect(speak).toHaveBeenNthCalledWith(2, expect.objectContaining({ voice: null, pitch: 0.92 }));
  expect(speak).toHaveBeenNthCalledWith(
    3,
    expect.objectContaining({ voice: null, lang: "en-US", pitch: 1, rate: 0.9 }),
  );
  expect(getVoices).toHaveBeenCalledTimes(2);
});
