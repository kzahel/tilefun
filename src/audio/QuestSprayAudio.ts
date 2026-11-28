/** A brief rush of water and hiss, using the game's existing output bus. */
export function playQuestSpray(output: AudioNode): void {
  const { context } = output;
  const duration = 0.85;
  const now = context.currentTime;
  const buffer = context.createBuffer(
    1,
    Math.floor(context.sampleRate * duration),
    context.sampleRate,
  );
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  const water = context.createBufferSource();
  water.buffer = buffer;
  const filter = context.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.setValueAtTime(950, now);
  filter.frequency.exponentialRampToValueAtTime(2400, now + duration);
  const volume = context.createGain();
  volume.gain.setValueAtTime(0, now);
  volume.gain.linearRampToValueAtTime(0.26, now + 0.06);
  volume.gain.exponentialRampToValueAtTime(0.001, now + duration);
  water.connect(filter).connect(volume).connect(output);
  water.onended = () => {
    water.disconnect();
    filter.disconnect();
    volume.disconnect();
  };
  water.start(now);
}
