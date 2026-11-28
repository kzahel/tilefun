const LANGUAGE = "en-US";
const GUIDANCE_RATE = 0.9;
const NPC_PITCHES = [0.84, 0.92, 1.06, 1.14] as const;

/** One short quest line. NPCs share a stable voice on each device. */
export function speakQuestLine(text: string, voiceSeed?: number): void {
  if (typeof speechSynthesis === "undefined" || typeof SpeechSynthesisUtterance === "undefined")
    return;

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = LANGUAGE;
  utterance.rate = GUIDANCE_RATE;
  if (voiceSeed !== undefined) {
    const voices = speechSynthesis
      .getVoices()
      .filter(({ lang }) => /^en(?:-|$)/i.test(lang))
      .sort((a, b) => a.voiceURI.localeCompare(b.voiceURI));
    const voice = voices[voiceSeed % voices.length];
    if (voice) {
      utterance.voice = voice;
      utterance.lang = voice.lang;
    }
    // Pitch and pace also distinguish characters when there is only one system voice.
    utterance.pitch = NPC_PITCHES[(voiceSeed >>> 8) % NPC_PITCHES.length] ?? NPC_PITCHES[0];
    utterance.rate = 0.86 + ((voiceSeed >>> 16) % 3) * 0.04;
  }
  speechSynthesis.cancel();
  speechSynthesis.speak(utterance);
}
