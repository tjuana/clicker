import { BRAKE, GAS, LEFT, RIGHT } from '@clicker/game';

/**
 * Every source that can hold a bit: keyboard aliases. Several sources may hold the
 * same bit (W and the up arrow), so releasing one must not clear what another still holds.
 */
export const SOURCE_BITS: Readonly<Record<string, number>> = {
  KeyW: GAS,
  ArrowUp: GAS,
  KeyS: BRAKE,
  ArrowDown: BRAKE,
  KeyA: LEFT,
  ArrowLeft: LEFT,
  KeyD: RIGHT,
  ArrowRight: RIGHT,
};

export interface RaceKeys {
  /** Each returns whether the mask changed, which is exactly when a message is worth sending. */
  press(source: string): boolean;
  release(source: string): boolean;
  /** Focus lost or tab hidden: no key-up will come for anything held. */
  clear(): boolean;
  stick(bits: number): boolean;
  mask(): number;
}

export function createRaceKeys(): RaceKeys {
  let touch = 0;
  const down = new Set<string>();
  const mask = (): number => {
    let bits = touch;
    for (const source of down) bits |= SOURCE_BITS[source] ?? 0;
    return bits;
  };
  const changed = (change: () => void): boolean => {
    const before = mask();
    change();
    return mask() !== before;
  };
  return {
    press: (source) => (source in SOURCE_BITS ? changed(() => down.add(source)) : false),
    release: (source) => changed(() => down.delete(source)),
    stick: (bits) =>
      changed(() => {
        touch = bits;
      }),
    clear: () =>
      changed(() => {
        touch = 0;
        down.clear();
      }),
    mask,
  };
}
