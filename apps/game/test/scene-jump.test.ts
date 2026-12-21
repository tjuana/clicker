import { BONUS, FLYING, JUMPING, ON_GRASS } from '@clicker/game';
import { BoxGeometry, InstancedMesh, Matrix4, MeshBasicMaterial, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import type { Sample, SampledCar } from '../src/client/race/timeline';
import { createJumpPhases, jumpArc, jumpPitch } from '../src/client/scene/jump';
import { createLandingGear } from '../src/client/scene/landing-gear';
import { poseCars } from '../src/client/scene/race-cars';
import { createRaceEffects } from '../src/client/scene/race-effects';
import { CAR, CHASE, DUST, JUMP, ROAD_Y } from '../src/client/scene/race-look';

const car = (slot: number, over: Partial<SampledCar> = {}): SampledCar => ({
  slot,
  x: 0,
  y: 0,
  heading: 0,
  speed: 100,
  lap: 1,
  flags: 0,
  alpha: 1,
  ...over,
});
const sample = (...cars: SampledCar[]): Sample => ({ alpha: 1, count: cars.length, cars });

describe('the arc and the pitch of a jump', () => {
  it('lift is nothing at both ends and the peak at the middle, below the chase camera', () => {
    expect(jumpArc(0)).toBe(0);
    expect(jumpArc(1)).toBe(0);
    expect(jumpArc(0.5) * JUMP.peak).toBeCloseTo(JUMP.peak, 9);
    expect(CAR.rideHeight + JUMP.peak).toBeLessThan(CHASE.above);
  });

  it('pitches the nose up early, down late, and level at the ends and at the top', () => {
    expect(jumpPitch(0)).toBeCloseTo(0, 9);
    expect(jumpPitch(0.5)).toBeCloseTo(0, 9);
    expect(jumpPitch(1)).toBeCloseTo(0, 9);
    expect(jumpPitch(0.25)).toBeCloseTo(0.25, 9);
    expect(jumpPitch(0.75)).toBeCloseTo(-0.2, 9);
    expect(jumpPitch(0.2)).toBeGreaterThan(0);
    expect(jumpPitch(0.9)).toBeLessThan(0);
  });

  it('is nothing outside the jump', () => {
    expect(jumpArc(-0.1)).toBe(0);
    expect(jumpArc(1.2)).toBe(0);
    expect(jumpPitch(1.2)).toBe(0);
  });
});

describe('the phase of a jump', () => {
  it('starts on the first tick the bit is seen and runs for the jump’s length', () => {
    const phases = createJumpPhases();
    expect(phases.progress(2, false, 100)).toBe(-1);
    expect(phases.progress(2, true, 100.4)).toBe(0);
    expect(phases.progress(2, true, 100.4 + BONUS.jumpTicks / 2)).toBeCloseTo(0.5, 9);
    expect(phases.progress(2, true, 100.4 + BONUS.jumpTicks * 2)).toBe(1);
  });

  it('ends when the bit clears, and a second jump starts afresh', () => {
    const phases = createJumpPhases();
    phases.progress(0, true, 10);
    expect(phases.progress(0, false, 20)).toBe(-1);
    expect(phases.progress(0, true, 40)).toBe(0);
  });

  it('keeps each slot its own', () => {
    const phases = createJumpPhases();
    phases.progress(0, true, 10);
    expect(phases.progress(1, true, 20)).toBe(0);
    expect(phases.progress(0, true, 10 + BONUS.jumpTicks / 2)).toBeCloseTo(0.5, 9);
  });

  it('starts again when the clock goes back, as a new race’s does', () => {
    const phases = createJumpPhases();
    phases.progress(0, true, 900);
    expect(phases.progress(0, true, 5)).toBe(0);
  });
});

describe('a jump seen before the clock has started', () => {
  it('has no progress yet and does not remember the unstarted clock as its start', () => {
    const phases = createJumpPhases();
    expect(phases.progress(0, true, Number.NEGATIVE_INFINITY)).toBe(0);
    expect(phases.progress(0, true, 100)).toBe(0);
    expect(phases.progress(0, true, 100 + BONUS.jumpTicks / 2)).toBeCloseTo(0.5, 9);
  });

  it('draws no NaN, and the arc still rises once the clock runs', () => {
    const gear = createLandingGear();
    const s = sample(car(0, { flags: JUMPING }));
    gear.update(s, 1 / 60, Number.NEGATIVE_INFINITY);
    const m = new Matrix4();
    gear.wheels.getMatrixAt(0, m);
    expect(m.elements.every(Number.isFinite)).toBe(true);
    expect(Number.isFinite(gear.pitch[0])).toBe(true);
    gear.update(s, 1 / 60, 100);
    gear.update(s, 1 / 60, 100 + BONUS.jumpTicks / 2);
    expect(gear.lift[0] ?? 0).toBeGreaterThan(0.5);
    gear.dispose();
  });
});

const translation = (m: Matrix4) => new Vector3().setFromMatrixPosition(m);

describe('the landing gear in a jump', () => {
  it('lifts the car and keeps the wheels down, unfolded and without jets', () => {
    const gear = createLandingGear();
    const s = sample(car(0, { flags: JUMPING }));
    gear.update(s, 1 / 60, 100);
    gear.update(s, 1 / 60, 100 + BONUS.jumpTicks / 2);
    expect(gear.lift[0] ?? 0).toBeCloseTo(JUMP.peak / CAR.flightLift, 5);
    expect(gear.pitch[0] ?? 1).toBeCloseTo(0, 5);
    const m = new Matrix4();
    gear.wheels.getMatrixAt(0, m);
    // A wheel's centre sits one tyre radius above the ground under the car, which is the peak up.
    expect(translation(m).y).toBeCloseTo(ROAD_Y + JUMP.peak + 0.028, 3);
    gear.jets.getMatrixAt(0, m);
    expect(m.elements[0]).toBeCloseTo(0, 6); // scaled to nothing
    gear.dispose();
  });

  it('tilts the wheels with the body', () => {
    const gear = createLandingGear();
    const s = sample(car(0, { flags: JUMPING }));
    gear.update(s, 1 / 60, 100);
    gear.update(s, 1 / 60, 100 + BONUS.jumpTicks / 4);
    const front = new Matrix4();
    const rear = new Matrix4();
    gear.wheels.getMatrixAt(0, front); // wheel 0 is a front one
    gear.wheels.getMatrixAt(2, rear);
    // Nose up: the front wheels are above the rear ones.
    expect(translation(front).y).toBeGreaterThan(translation(rear).y + 0.01);
    gear.dispose();
  });

  it('puts the car back on the road when the bit clears', () => {
    const gear = createLandingGear();
    gear.update(sample(car(0, { flags: JUMPING })), 1 / 60, 100);
    gear.update(sample(car(0, { flags: JUMPING })), 1 / 60, 110);
    gear.update(sample(car(0)), 1 / 60, 111);
    expect(gear.lift[0]).toBe(0);
    expect(gear.pitch[0]).toBe(0);
    gear.dispose();
  });
});

describe('the landing gear’s jump height', () => {
  it('is the jump alone: nothing in flight, the peak at the top of a jump', () => {
    const gear = createLandingGear();
    gear.update(sample(car(0, { flags: FLYING })), 1 / 60, 100);
    expect(gear.jump[0]).toBe(0);
    gear.update(sample(car(1, { flags: JUMPING })), 1 / 60, 100);
    gear.update(sample(car(1, { flags: JUMPING })), 1 / 60, 100 + BONUS.jumpTicks / 2);
    expect(gear.jump[1] ?? 0).toBeCloseTo(JUMP.peak, 6);
    gear.dispose();
  });
});

describe('the body in a jump', () => {
  const body = () => new InstancedMesh(new BoxGeometry(), new MeshBasicMaterial(), CAR.capacity);
  it('is raised by lift and nosed up by a positive pitch', () => {
    const m = body();
    const lift = new Float32Array(CAR.capacity);
    const pitch = new Float32Array(CAR.capacity);
    lift[0] = 2;
    pitch[0] = 0.25;
    poseCars([m], sample(car(0)), lift, undefined, undefined, pitch);
    const at = new Matrix4();
    m.getMatrixAt(0, at);
    expect(translation(at).y).toBeCloseTo(ROAD_Y + CAR.rideHeight + 2 * CAR.flightLift, 5);
    // The model's nose is +z: lifted, it ends higher than the body's centre.
    const nose = new Vector3(0, 0, 1).transformDirection(at);
    expect(nose.y).toBeGreaterThan(0.2);
  });
});

describe('the dust of a landing', () => {
  function harness() {
    const dust: number[] = [];
    const sparks: number[] = [];
    const fx = createRaceEffects(
      {
        dust: { spawn: (_x, _y, _z) => void dust.push(1) },
        sparks: { spawn: (_x, _y, _z) => void sparks.push(1) },
      },
      () => 0.5,
    );
    return { dust, fx };
  }

  it('rises once, when the jumping bit clears', () => {
    const h = harness();
    h.fx.update(sample(car(0, { flags: JUMPING })), 0, 1 / 60);
    h.fx.update(sample(car(0, { flags: JUMPING })), 0.02, 1 / 60);
    expect(h.dust).toHaveLength(0);
    h.fx.update(sample(car(0)), 0.04, 1 / 60);
    expect(h.dust.length).toBeGreaterThanOrEqual(JUMP.landingPuffs - 1);
    const after = h.dust.length;
    h.fx.update(sample(car(0)), 0.06, 1 / 60);
    expect(h.dust).toHaveLength(after);
  });

  it('is not raised for a car first seen on the ground', () => {
    const h = harness();
    h.fx.update(sample(car(0)), 0, 1 / 60);
    expect(h.dust).toHaveLength(0);
  });

  it('is not raised from the grass while the car is in the air', () => {
    const h = harness();
    for (let i = 0; i < 60; i++) {
      h.fx.update(
        sample(car(0, { flags: JUMPING | ON_GRASS, speed: DUST.minSpeed + 50 })),
        i / 60,
        1 / 60,
      );
    }
    expect(h.dust).toHaveLength(0);
  });
});
