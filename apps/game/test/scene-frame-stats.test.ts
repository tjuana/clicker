import { describe, expect, it } from 'vitest';
import {
  createFrameMeter,
  createGpuTimer,
  createWindow,
  type DrawCounters,
  type TimerContext,
} from '../src/client/scene/frame-stats';

/** three's counters as `WebGLRenderer.render()` treats them: reset first when asked, then count. */
function counters() {
  const info: DrawCounters = {
    autoReset: true,
    render: { calls: 0, triangles: 0 },
    reset() {
      info.render.calls = 0;
      info.render.triangles = 0;
    },
  };
  const render = (calls: number, triangles: number): void => {
    if (info.autoReset) info.reset();
    info.render.calls += calls;
    info.render.triangles += triangles;
  };
  return { info, render };
}

const TIME_ELAPSED = 0x88bf;
const DISJOINT = 0x8fbb;
const AVAILABLE = 0x8867;
const RESULT = 0x8866;

/**
 * A GPU that finishes each query `lag` collections after it ended, every one taking `ns`. It breaks
 * the rules the way WebGL does, which is not by throwing: a second query begun while one is open
 * is refused and nothing happens, and asking a query that is running or was never begun for its
 * result answers null. Each of those counts as an error.
 */
function fakeGpu(ns: number, lag = 1) {
  let made = 0;
  let errors = 0;
  let disjoint = false;
  let open: object | null = null;
  // Queries that have ended, and how many frames ago: only these have a result to ask for.
  const ages = new Map<object, number>();
  const gl: TimerContext = {
    QUERY_RESULT: RESULT,
    QUERY_RESULT_AVAILABLE: AVAILABLE,
    createQuery: () => {
      made += 1;
      return {};
    },
    deleteQuery: () => {},
    beginQuery: (_target, query) => {
      if (open !== null) {
        errors += 1;
        return;
      }
      open = query;
      ages.delete(query);
    },
    endQuery: () => {
      if (open === null) {
        errors += 1;
        return;
      }
      ages.set(open, 0);
      open = null;
    },
    getQueryParameter: (query, name) => {
      const age = ages.get(query);
      if (age === undefined) {
        errors += 1;
        return null;
      }
      return name === AVAILABLE ? age >= lag : ns;
    },
    getParameter: (name) => (name === DISJOINT ? disjoint : null),
  };
  const ext = { TIME_ELAPSED_EXT: TIME_ELAPSED, GPU_DISJOINT_EXT: DISJOINT };
  /** One frame's worth of GPU progress. */
  const tick = (): void => {
    for (const [query, age] of ages) ages.set(query, age + 1);
  };
  return {
    gl,
    ext,
    tick,
    made: () => made,
    errors: () => errors,
    interrupt: () => {
      disjoint = true;
    },
  };
}

describe('a window of frames', () => {
  it('gives the median and the 95th percentile of what it holds', () => {
    const window = createWindow(100);
    for (let v = 100; v >= 1; v--) window.push(v);
    expect(window.spread()).toEqual({ median: 50, p95: 95 });
  });

  it('keeps only the latest frames', () => {
    const window = createWindow(4);
    for (const v of [100, 100, 3, 4, 5, 6]) window.push(v);
    expect(window.spread()).toEqual({ median: 4, p95: 6 });
  });

  it('has nothing to say before the first frame', () => {
    expect(createWindow(4).spread()).toBeNull();
  });
});

describe('the GPU timer', () => {
  it('hands over each frame in milliseconds once the GPU has finished it', () => {
    const gpu = fakeGpu(1_500_000, 2);
    const timer = createGpuTimer(gpu.gl, gpu.ext);
    const got: number[] = [];
    timer.begin();
    timer.end();
    timer.collect((ms) => got.push(ms));
    expect(got).toEqual([]);
    gpu.tick();
    gpu.tick();
    timer.collect((ms) => got.push(ms));
    expect(got).toEqual([1.5]);
  });

  it('makes its queries once, not once a frame', () => {
    const gpu = fakeGpu(1_000_000);
    const timer = createGpuTimer(gpu.gl, gpu.ext);
    for (let frame = 0; frame < 1000; frame++) {
      timer.collect(() => {});
      timer.begin();
      timer.end();
      gpu.tick();
    }
    expect(gpu.made()).toBeLessThanOrEqual(8);
  });

  it('skips frames rather than open a second query when the GPU is far behind', () => {
    const gpu = fakeGpu(1_000_000, 1_000);
    const timer = createGpuTimer(gpu.gl, gpu.ext);
    for (let frame = 0; frame < 50; frame++) {
      timer.collect(() => {});
      timer.begin();
      timer.end();
    }
    expect(gpu.made()).toBeLessThanOrEqual(8);
  });

  it('keeps timing after a frame that never reached its end', () => {
    const gpu = fakeGpu(1_000_000);
    const timer = createGpuTimer(gpu.gl, gpu.ext);
    const got: number[] = [];
    // R3F runs a frame outside any try: one that throws skips the after-effect and never ends
    // the query it opened.
    timer.begin();
    for (let frame = 0; frame < 20; frame++) {
      timer.collect((ms) => got.push(ms));
      timer.begin();
      timer.end();
      gpu.tick();
    }
    expect(got.length).toBeGreaterThanOrEqual(18);
    expect(gpu.errors()).toBe(0);
  });

  it('throws away every frame in flight when the GPU was interrupted', () => {
    const gpu = fakeGpu(1_000_000);
    const timer = createGpuTimer(gpu.gl, gpu.ext);
    const got: number[] = [];
    timer.begin();
    timer.end();
    gpu.tick();
    gpu.interrupt();
    timer.collect((ms) => got.push(ms));
    expect(got).toEqual([]);
  });
});

describe('the frame meter', () => {
  it('counts every render of a frame, not only the last', () => {
    const { info, render } = counters();
    const meter = createFrameMeter(() => 0, info, null);
    meter.begin(0);
    render(10, 1000); // the scene into the composer's target
    render(1, 2); // the bloom's last pass to the screen
    meter.end();
    expect(meter.read(0, 0)).toMatchObject({ calls: 11, triangles: 1002 });
  });

  it('starts every frame from zero', () => {
    const { info, render } = counters();
    const meter = createFrameMeter(() => 0, info, null);
    for (let frame = 0; frame < 3; frame++) {
      meter.begin(0);
      render(15, 64_222);
      meter.end();
    }
    expect(meter.read(0, 0)).toMatchObject({ calls: 15, triangles: 64_222 });
  });

  it('is not moved by a one-off frame', () => {
    // The race's first frame also builds the sky's maps: 42 calls once, 15 ever after.
    const { info, render } = counters();
    const meter = createFrameMeter(() => 0, info, null);
    for (const calls of [15, 15, 15, 15, 15, 15, 15, 15, 42]) {
      meter.begin(0);
      render(calls, calls * 1000);
      meter.end();
    }
    expect(meter.read(0, 0)).toMatchObject({ calls: 15, triangles: 15_000 });
  });

  it('times the CPU between the start and the end of a frame', () => {
    const { info } = counters();
    let now = 0;
    const meter = createFrameMeter(() => now, info, null);
    for (const cost of [1, 2, 3]) {
      meter.begin(0);
      now += cost;
      meter.end();
    }
    expect(meter.read(0, 0)?.cpu).toEqual({ median: 2, p95: 3 });
  });

  it('says there is no GPU time where there is no timer', () => {
    const { info } = counters();
    const meter = createFrameMeter(() => 0, info, null);
    meter.begin(0);
    meter.end();
    expect(meter.read(0, 0)?.gpu).toBeNull();
  });

  it('reads the GPU time of finished frames', () => {
    const { info } = counters();
    const gpu = fakeGpu(2_000_000);
    const meter = createFrameMeter(() => 0, info, createGpuTimer(gpu.gl, gpu.ext));
    for (let frame = 0; frame < 3; frame++) {
      meter.begin(0);
      meter.end();
      gpu.tick();
    }
    expect(meter.read(0, 0)?.gpu).toEqual({ median: 2, p95: 2 });
  });

  it('gives three its own counters back when it stops', () => {
    const { info } = counters();
    const meter = createFrameMeter(() => 0, info, null);
    expect(info.autoReset).toBe(false);
    meter.dispose();
    expect(info.autoReset).toBe(true);
  });

  it('has nothing to say before its first frame', () => {
    const { info } = counters();
    expect(createFrameMeter(() => 0, info, null).read(0, 0)).toBeNull();
  });

  /** Frames whose timestamps are `stamps`; the injected clock is `clock` at each begin and end. */
  function stamped(stamps: number[], clock: { begins: number[]; ends: number[] }) {
    const { info } = counters();
    let now = 0;
    const meter = createFrameMeter(() => now, info, null);
    stamps.forEach((stamp, i) => {
      now = clock.begins[i] as number;
      meter.begin(stamp);
      now = clock.ends[i] as number;
      meter.end();
    });
    return meter;
  }

  /** Frames with `gaps` between their timestamps, the first at 0. */
  function spaced(gaps: number[]) {
    const stamps = [0];
    for (const gap of gaps) stamps.push((stamps[stamps.length - 1] as number) + gap);
    const zeros = stamps.map(() => 0);
    return stamped(stamps, { begins: zeros, ends: zeros }).read(0, 0);
  }

  it('times the interval between the timestamps of consecutive frames', () => {
    // Intervals 16, 17, 17: the lower middle is 17 and the nearest rank for p95 is the last.
    const zeros = [0, 0, 0, 0];
    const meter = stamped([0, 16, 33, 50], { begins: zeros, ends: zeros });
    expect(meter.read(0, 0)?.frame).toEqual({ median: 17, p95: 17 });
  });

  it('has no frame time from a single frame', () => {
    expect(stamped([0], { begins: [0], ends: [3] }).read(0, 0)?.frame).toBeNull();
  });

  it('takes the interval from the frame timestamps, not from the clock or the work in a frame', () => {
    // The clock's gaps (5, 35, 1) and the work (1, 12, 2, 9 ms) differ frame to frame: an interval
    // taken from the clock, start to start or end to end, cannot come out 16, 17, 17.
    const meter = stamped([0, 16, 33, 50], { begins: [0, 5, 40, 41], ends: [1, 17, 42, 50] });
    expect(meter.read(0, 0)?.frame).toEqual({ median: 17, p95: 17 });
  });

  it('counts the slow frames, which the 95th percentile cannot see', () => {
    // Six hitches in 120 frames are 5%: nearest rank puts p95 on the seventh largest, a normal frame.
    const read = spaced([...Array<number>(114).fill(16.7), ...Array<number>(6).fill(50)]);
    expect(read?.frame?.p95).toBeCloseTo(16.7);
    expect(read?.slow).toBe(6);
  });

  it('counts slow frames against the median, so a window of hitches still shows them', () => {
    // 20 of 120 are slow, so p95 is itself a slow interval: a limit taken from it would count none.
    const read = spaced([...Array<number>(100).fill(16.7), ...Array<number>(20).fill(50)]);
    expect(read?.slow).toBe(20);
  });

  it('counts no slow frames in a steady window', () => {
    expect(spaced(Array<number>(120).fill(16.7))?.slow).toBe(0);
  });

  it('counts no slow frames while there is no frame time', () => {
    expect(spaced([])?.slow).toBe(0);
  });

  it('carries the canvas size it is asked for', () => {
    const meter = stamped([0], { begins: [0], ends: [1] });
    expect(meter.read(390, 844)).toMatchObject({ width: 390, height: 844 });
  });
});
