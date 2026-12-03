import { BRAKE, GAS, LEFT, RIGHT } from '@clicker/game';
import { type PointerEvent, useCallback, useEffect, useRef } from 'react';
import { strings } from '../strings';
import { STICK } from './hud-config';

export function stickMask(x: number, y: number, previous: number) {
  const active = (value: number, bit: number) =>
    value >= (previous & bit ? STICK.release : STICK.engage) ? bit : 0;
  return active(-x, LEFT) | active(x, RIGHT) | active(-y, GAS) | active(y, BRAKE);
}

export function Joystick({ onChange }: { onChange: (mask: number) => void }) {
  const surface = useRef<HTMLFieldSetElement>(null);
  const knob = useRef<HTMLSpanElement>(null);
  const held = useRef<{ id: number; x: number; y: number; radius: number; mask: number } | null>(
    null,
  );
  const reset = useCallback(() => {
    const current = held.current;
    if (!current) return;
    held.current = null;
    if (surface.current?.hasPointerCapture(current.id))
      surface.current.releasePointerCapture(current.id);
    if (knob.current) knob.current.style.transform = '';
    onChange(0);
  }, [onChange]);
  useEffect(() => {
    const abort = new AbortController();
    const options = { signal: abort.signal };
    window.addEventListener('blur', reset, options);
    window.addEventListener('resize', reset, options);
    document.addEventListener('visibilitychange', reset, options);
    return () => {
      abort.abort();
      reset();
    };
  }, [reset]);
  const move = (event: PointerEvent) => {
    const stick = held.current;
    if (!stick || event.pointerId !== stick.id || !knob.current) return;
    const dx = event.clientX - stick.x;
    const dy = event.clientY - stick.y;
    const limit = Math.max(stick.radius, Math.hypot(dx, dy));
    const x = dx / limit;
    const y = dy / limit;
    knob.current.style.transform = `translate(${x * stick.radius}px,${y * stick.radius}px)`;
    const mask = stickMask(x, y, stick.mask);
    if (mask !== stick.mask) {
      stick.mask = mask;
      onChange(mask);
    }
  };
  const end = (event: PointerEvent) => {
    if (event.pointerId === held.current?.id) reset();
  };
  return (
    <fieldset
      className="race-stick"
      ref={surface}
      data-testid="joystick"
      aria-label={strings.ringRace.joystick}
      onPointerDown={(event) => {
        if (held.current || !knob.current || event.button !== 0) return;
        const box = event.currentTarget.getBoundingClientRect();
        event.currentTarget.setPointerCapture(event.pointerId);
        held.current = {
          id: event.pointerId,
          x: box.x + box.width / 2,
          y: box.y + box.height / 2,
          radius: (box.width - knob.current.offsetWidth) / 2,
          mask: 0,
        };
        move(event);
      }}
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={end}
      onLostPointerCapture={end}
      onContextMenu={(e) => e.preventDefault()}
    >
      <b>{strings.ringRace.gas}</b>
      <b>{strings.ringRace.brake}</b>
      <span ref={knob} className="race-knob" />
    </fieldset>
  );
}
