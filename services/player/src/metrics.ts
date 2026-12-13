type Sample = { at: number; ms: number; ok: boolean };

const MAX = 40;

export class MetricsStore {
  private search: Sample[] = [];
  private trackStart: Sample[] = [];
  private startedAt = Date.now();

  recordSearch(ms: number, ok: boolean): void {
    this.search.unshift({ at: Date.now(), ms, ok });
    this.search = this.search.slice(0, MAX);
  }

  recordTrackStart(ms: number, ok: boolean): void {
    this.trackStart.unshift({ at: Date.now(), ms, ok });
    this.trackStart = this.trackStart.slice(0, MAX);
  }

  private avg(samples: Sample[]): number | null {
    if (!samples.length) return null;
    return Math.round(samples.reduce((s, x) => s + x.ms, 0) / samples.length);
  }

  snapshot() {
    return {
      uptimeSec: Math.floor((Date.now() - this.startedAt) / 1000),
      search: {
        samples: this.search.length,
        avgMs: this.avg(this.search),
        lastMs: this.search[0]?.ms ?? null,
        lastOk: this.search[0]?.ok ?? null,
        lastAt: this.search[0]?.at ?? null,
      },
      trackStart: {
        samples: this.trackStart.length,
        avgMs: this.avg(this.trackStart),
        lastMs: this.trackStart[0]?.ms ?? null,
        lastOk: this.trackStart[0]?.ok ?? null,
        lastAt: this.trackStart[0]?.at ?? null,
      },
      targets: {
        cachedSearchMs: 300,
        liveSearchMs: 2000,
        trackStartMs: 3000,
        queueSyncMs: 500,
      },
      note: "Targets are goals, not guarantees. Values are local player samples only.",
    };
  }
}

export const metrics = new MetricsStore();
