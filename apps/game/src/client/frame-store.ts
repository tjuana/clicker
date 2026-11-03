import { create } from 'zustand';
import { browserStorage, type Memory } from './audio/mute';

const KEY = 'clicker.frameMeter';

/** A window of frames, in milliseconds. */
export interface Spread {
  median: number;
  p95: number;
}

/** What the scene measured over its last window of frames. */
export interface FrameReadout {
  /** Null where the browser has no GPU timer: Safari, Firefox, headless Chromium. */
  gpu: Spread | null;
  cpu: Spread;
  /**
   * Of a typical recent frame — the median of the last few — with every pass in it: shadows,
   * reflections and post-processing included.
   */
  calls: number;
  triangles: number;
  /** Interval between consecutive frames' starts; null until there are two frames. */
  frame: Spread | null;
  /** Intervals in the window longer than 1.5 times its median; 0 while there is no frame time. */
  slow: number;
  /** The canvas's drawing buffer, in pixels. */
  width: number;
  height: number;
}

interface FrameView {
  /** Off by default: an instrument for whoever builds the game, not a player's line. */
  shown: boolean;
  toggle: () => void;
  /** Null while no scene measures. */
  readout: FrameReadout | null;
  publish: (readout: FrameReadout | null) => void;
}

/**
 * Whether the line is shown, kept between visits, and what it says. Storage that throws (a private
 * window) leaves the line working for this visit and forgotten after it.
 */
export function createFrameView(storage: Memory | null, search = '') {
  // The address wins over the stored choice: exactly ?meter=1 shows, ?meter=0 hides, and either is
  // remembered. Anything else leaves the stored choice deciding.
  const asked = new URLSearchParams(search).get('meter');
  const remember = (shown: boolean): void => {
    try {
      storage?.setItem(KEY, shown ? '1' : '0');
    } catch {
      // Not remembered; nothing else to do.
    }
  };
  const read = (): boolean => {
    if (asked === '1' || asked === '0') {
      remember(asked === '1');
      return asked === '1';
    }
    try {
      return storage?.getItem(KEY) === '1';
    } catch {
      return false;
    }
  };

  return create<FrameView>((set, get) => ({
    shown: read(),
    readout: null,
    toggle: () => {
      const shown = !get().shown;
      set({ shown });
      remember(shown);
    },
    publish: (readout) => set({ readout }),
  }));
}

/**
 * A phone has no P, so the address asks for the line: it works on every device, cannot fire by
 * accident in the middle of a race, and the touch controls already own the bottom of the screen.
 * Room links use the path `/r/<id>` and the hash `#host=`, never the query, so `?meter=` collides
 * with nothing. Read through `globalThis` for the same reason as the storage: no DOM in the tests.
 */
export const useFrameView = createFrameView(
  browserStorage(),
  (globalThis as { location?: { search: string } }).location?.search ?? '',
);

/** The scene calls this a few times a second while it measures, and with null when it stops. */
export function publishFrame(readout: FrameReadout | null): void {
  useFrameView.getState().publish(readout);
}
