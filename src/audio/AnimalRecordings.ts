/** Cache each take per audio context, sharing in-flight loads between actors. */
export class AnimalRecordings {
  private readonly buffers = new Map<string, AudioBuffer>();
  private readonly loading = new Map<string, Promise<AudioBuffer | undefined>>();

  constructor(private readonly ctx: AudioContext) {}

  async load(path: string): Promise<AudioBuffer | undefined> {
    const cached = this.buffers.get(path);
    if (cached) return cached;
    let pending = this.loading.get(path);
    if (!pending) {
      pending = fetch(`${import.meta.env.BASE_URL}${path}`)
        .then((response) => {
          if (!response.ok) throw new Error(`Animal audio HTTP ${response.status}`);
          return response.arrayBuffer();
        })
        .then((bytes) => this.ctx.decodeAudioData(bytes))
        .then((buffer) => {
          this.buffers.set(path, buffer);
          return buffer;
        })
        .catch((error: unknown) => {
          console.warn("[audio] Animal voice unavailable", path, error);
          return undefined;
        })
        .finally(() => this.loading.delete(path));
      this.loading.set(path, pending);
    }
    return pending;
  }
}
