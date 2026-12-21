import { BONUS, TILE } from '@clicker/game';
import { BoxGeometry, InstancedMesh, Matrix4, MeshBasicMaterial, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import type { Sample, SampledCar } from '../src/client/race/timeline';
import { confettiSpeed, dragTravel } from '../src/client/scene/particles';
import { CONFETTI, ROAD_Y, ROCKET } from '../src/client/scene/race-look';
import { drawRockets } from '../src/client/scene/rocket-mesh';
import { createRockets, type Pose, rocketPose } from '../src/client/scene/shots';

const car = (slot: number, x: number, y: number): SampledCar => ({
  slot,
  x,
  y,
  heading: 0,
  speed: 0,
  lap: 1,
  flags: 0,
  alpha: 1,
});
const sample = (...cars: SampledCar[]): Sample => ({ alpha: 1, count: cars.length, cars });
const shot = (to: number, at: number, over = {}) => ({
  kind: 'rocket' as const,
  from: 0,
  to,
  x: 0,
  y: 0,
  at,
  due: at + 12,
  ...over,
});
const blank = (): Pose => ({ x: 0, y: 0, z: 0, dx: 0, dy: 0, dz: 0 });

describe('the flight of a rocket', () => {
  it('starts at the launch, ends at the target and is highest half way', () => {
    const out = blank();
    rocketPose(out, 0, 1, 2, 5, 6);
    expect([out.x, out.z]).toEqual([1, 2]);
    const start = out.y;
    rocketPose(out, 1, 1, 2, 5, 6);
    expect(out.x).toBeCloseTo(5, 9);
    expect(out.z).toBeCloseTo(6, 9);
    rocketPose(out, 0.5, 1, 2, 5, 6);
    const peak = out.y;
    expect(peak - start).toBeCloseTo(ROCKET.arc, 9);
    for (const p of [0.2, 0.4, 0.6, 0.8]) {
      rocketPose(out, p, 1, 2, 5, 6);
      expect(out.y).toBeLessThan(peak);
    }
  });

  it('points along the way it moves', () => {
    const a = blank();
    const b = blank();
    for (const p of [0, 0.3, 0.5, 0.8, 1]) {
      rocketPose(a, p, 1, 2, 5, -4);
      const h = 1e-6;
      rocketPose(b, Math.min(1, p + h), 1, 2, 5, -4);
      rocketPose(a, p, 1, 2, 5, -4);
      const moved = new Vector3(b.x - a.x, b.y - a.y, b.z - a.z).normalize();
      if (p === 1) continue;
      const heading = new Vector3(a.dx, a.dy, a.dz).normalize();
      expect(heading.dot(moved)).toBeGreaterThan(0.9999);
    }
  });
});

describe('the rockets in the air', () => {
  it('fly from the launch to where the target car is now', () => {
    const r = createRockets();
    r.launch(shot(3, 100, { x: 1 * TILE, y: 1 * TILE }));
    r.advance(sample(car(3, 5 * TILE, 1 * TILE)), 100);
    expect(r.live[0]?.x).toBeCloseTo(1, 6);
    r.advance(sample(car(3, 5 * TILE, 1 * TILE)), 112);
    expect(r.live[0]?.x).toBeCloseTo(5, 6);
    // The target moved: the end of the flight moves with it.
    r.advance(sample(car(3, 7 * TILE, 1 * TILE)), 112);
    expect(r.live[0]?.x).toBeCloseTo(7, 6);
  });

  it('keep to the last place seen when the target leaves the sample', () => {
    const r = createRockets();
    r.launch(shot(3, 100));
    r.advance(sample(car(3, 5 * TILE, 0)), 106);
    r.advance(sample(), 112);
    expect(r.live[0]?.x).toBeCloseTo(5, 6);
  });

  it('are not shown before the tick they were launched on', () => {
    const r = createRockets();
    r.seed([shot(3, 100)]);
    r.advance(sample(car(3, TILE, 0)), 98);
    expect(r.live[0]?.scale).toBe(0);
    r.advance(sample(car(3, TILE, 0)), 100);
    expect(r.live[0]?.scale).toBe(1);
  });

  it('are dropped when no arrival came, a while past their due tick', () => {
    const r = createRockets();
    r.launch(shot(3, 100));
    r.advance(sample(car(3, TILE, 0)), 112 + ROCKET.staleTicks);
    expect(r.live).toHaveLength(1);
    r.advance(sample(car(3, TILE, 0)), 112 + ROCKET.staleTicks + 1);
    expect(r.live).toHaveLength(0);
  });

  it('are seeded from a full once: a shot event for the same target and tick adds nothing', () => {
    const r = createRockets();
    r.seed([shot(3, 100)]);
    r.launch(shot(3, 100));
    expect(r.live).toHaveLength(1);
    r.launch(shot(3, 101));
    r.launch(shot(4, 100));
    expect(r.live).toHaveLength(3);
  });

  it('vanish on a hit, and shrink away over three ticks on a miss', () => {
    const r = createRockets();
    r.launch(shot(3, 100));
    r.launch(shot(4, 100));
    r.arrive({ to: 3, at: 100, hit: true, x: 0, y: 0 }, 112);
    expect(r.live.map((k) => k.to)).toEqual([4]);
    r.arrive({ to: 4, at: 100, hit: false, x: 2 * TILE, y: 0 }, 112);
    r.advance(sample(car(4, 9 * TILE, 0)), 113.5);
    const k = r.live[0];
    expect(k?.scale).toBeCloseTo(0.5, 6);
    // It ends where the arrival says, not where the car has driven on to.
    expect(k?.x).toBeCloseTo(2, 6);
    r.advance(sample(), 115);
    expect(r.live).toHaveLength(0);
  });

  it('know whether an arrival belonged to a rocket they held', () => {
    const r = createRockets();
    expect(r.arrive({ to: 3, at: 100, hit: true, x: 0, y: 0 }, 112)).toBe(false);
  });
});

describe('the rocket mesh', () => {
  it('keeps one hidden instance when nothing flies, so that its draw call stays', () => {
    const mesh = new InstancedMesh(new BoxGeometry(), new MeshBasicMaterial(), ROCKET.capacity);
    drawRockets(mesh, createRockets().live);
    expect(mesh.count).toBe(1);
    const m = new Matrix4();
    mesh.getMatrixAt(0, m);
    expect(new Vector3().setFromMatrixScale(m).length()).toBe(0);
  });

  it('draws each live rocket at its place, nose along its way', () => {
    const mesh = new InstancedMesh(new BoxGeometry(), new MeshBasicMaterial(), ROCKET.capacity);
    const r = createRockets();
    r.launch(shot(3, 100));
    r.advance(sample(car(3, 4 * TILE, 0)), 106);
    drawRockets(mesh, r.live);
    expect(mesh.count).toBe(1);
    const m = new Matrix4();
    mesh.getMatrixAt(0, m);
    const at = new Vector3().setFromMatrixPosition(m);
    expect(at.x).toBeGreaterThan(0.5);
    expect(at.y).toBeGreaterThan(ROAD_Y);
    expect(new Vector3(0, 0, 1).transformDirection(m).x).toBeGreaterThan(0.9);
  });
});

describe('the confetti ring', () => {
  const tick = 1 / 30;
  it('reaches the blast radius at the ninth tick, and is wider the longer it has gone', () => {
    const speed = confettiSpeed(BONUS.blastRadius / TILE, 9 * tick, CONFETTI.drag);
    expect(dragTravel(speed, CONFETTI.drag, 9 * tick)).toBeCloseTo(BONUS.blastRadius / TILE, 9);
    expect(dragTravel(speed, CONFETTI.drag, 4 * tick)).toBeLessThan(BONUS.blastRadius / TILE);
    expect(dragTravel(speed, CONFETTI.drag, 0)).toBe(0);
  });
});
