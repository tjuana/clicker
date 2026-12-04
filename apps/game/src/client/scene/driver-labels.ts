import { TILE } from '@clicker/game';
import { useThree } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import { type Camera, Vector3 } from 'three';
import { useRace } from '../race/store';
import type { Sample } from '../race/timeline';
import { raceColour } from '../slots';
import { useClient } from '../store';
import { CAR } from './race-look';

/** Keep nameplates in CSS pixels and move them with the same sample and camera as the cars. */
export function useDriverLabels() {
  const canvas = useThree((s) => s.gl.domElement);
  const info = useRace((s) => s.model?.info);
  const players = useClient((s) => s.snapshot?.players);
  const you = useClient((s) => s.you);
  const labels = useMemo(() => new Map<number, HTMLSpanElement>(), []);
  useEffect(() => {
    const parent = canvas.parentElement;
    if (!info || !parent || !players) return;
    const container = document.createElement('div');
    container.className = 'driver-labels';
    for (const [slot, car] of info) {
      if (car.id === you) continue;
      const player = players.find((p) => p.id === car.id);
      if (!player) continue;
      const tag = document.createElement('span');
      tag.textContent = player.name;
      tag.style.borderLeftColor = raceColour(slot);
      tag.hidden = true;
      container.append(tag);
      labels.set(slot, tag);
    }
    parent.append(container);
    return () => {
      container.remove();
      labels.clear();
    };
  }, [canvas, info, players, you, labels]);
  return useMemo(() => {
    const p = new Vector3();
    const xs = new Float32Array(CAR.capacity),
      ys = new Float32Array(CAR.capacity);
    return (sample: Sample, camera: Camera, width: number, height: number, lift: Float32Array) => {
      let count = 0;
      camera.updateMatrixWorld();
      for (const [slot, tag] of labels) {
        let show = false;
        for (let i = 0; i < sample.count; i++) {
          const car = sample.cars[i];
          if (!car || car.slot !== slot) continue;
          p.set(car.x / TILE, 0.16 + (lift[slot] ?? 0) * CAR.flightLift, car.y / TILE);
          const distance = p.distanceToSquared(camera.position);
          if (distance > 16 || distance < 0.18) break;
          p.project(camera);
          if (p.z < 0 || p.z > 1 || Math.abs(p.x) > 1) break;
          const x = ((1 + p.x) * width) / 2;
          const y = ((1 - p.y) * height) / 2;
          if (y < 74 || y > height * 0.76) break;
          show = true;
          for (let j = 0; j < count; j++) {
            if (Math.abs(x - (xs[j] ?? 0)) < 98 && Math.abs(y - (ys[j] ?? 0)) < 23) {
              show = false;
              break;
            }
          }
          if (show) {
            xs[count] = x;
            ys[count++] = y;
            tag.style.transform = `translate3d(${Math.round(x)}px,${Math.round(y)}px,0) translate(-50%,-100%)`;
          }
          break;
        }
        if (tag.hidden === show) tag.hidden = !show;
      }
    };
  }, [labels]);
}
