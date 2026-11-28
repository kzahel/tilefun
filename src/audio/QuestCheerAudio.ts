/** A short crowd of pitched whoops over handclaps, through the game effects bus. */
export function playQuestCheer(output: AudioNode): void {
  const { context } = output;
  const duration = 1.35;
  const buffer = context.createBuffer(
    1,
    Math.floor(context.sampleRate * duration),
    context.sampleRate,
  );
  const samples = buffer.getChannelData(0);
  for (let fan = 0; fan < 8; fan++) {
    const start = 0.04 + fan * 0.079;
    const length = 0.47 + (fan % 3) * 0.08;
    const pitch = 250 + fan * 37;
    const first = Math.floor(start * context.sampleRate);
    for (let i = first; i < Math.min(samples.length, first + length * context.sampleRate); i++) {
      const time = (i - first) / context.sampleRate;
      const age = time / length;
      const phase = 2 * Math.PI * pitch * time * (1.08 + age * (0.37 - 0.53 * age));
      const whoop = Math.sin(phase) + 0.35 * Math.sin(phase * 3) + 0.22 * Math.sin(phase * 4);
      const clapAge = (time * (5 + (fan % 3))) % 1;
      const clap = (Math.random() * 2 - 1) * Math.exp(-clapAge * 38);
      samples[i] = (samples[i] ?? 0) + Math.sin(Math.PI * age) * (0.034 * whoop + 0.08 * clap);
    }
  }
  const crowd = context.createBufferSource();
  crowd.buffer = buffer;
  crowd.connect(output);
  crowd.onended = () => crowd.disconnect();
  crowd.start();
}
