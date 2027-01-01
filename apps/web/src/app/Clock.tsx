/** Đồng hồ trên biển: thanh trượt và mấy giờ chọn sẵn ở thanh trên cùng, còn trên trời thì nắm mặt trời mà kéo. */
import { setDevice } from '@lexiflow/store';
import { type PointerEvent, useEffect, useRef, useState } from 'react';
import { clockText, DAWN, MIDNIGHT } from '../sea/day.ts';
import { sea, useFrame } from '../sea/index.ts';
import { useData } from './data.tsx';
import { dragHour, useHour } from './hour.ts';
import { db } from './services.ts';

const PRESETS: readonly [label: string, hour: number | null][] = [['Sáng sớm', 6], ['Ban ngày', 10], ['Hoàng hôn', 17.75], ['Đêm', 21.5], ['Giờ thật', null]];

export function HourPicker() {
  const hour = useHour();
  const { device } = useData();
  return (
    <div className="hours">
      <label>
        <span>Giờ trên biển</span>
        <input type="range" min={DAWN} max={MIDNIGHT} step={0.05} value={hour} aria-valuetext={clockText(hour)} onChange={(e) => dragHour(Number(e.target.value))} />
      </label>
      <div className="hours-presets">
        {PRESETS.map(([label, preset]) => (
          <button key={label} type="button" aria-pressed={device.hour === preset} onClick={() => void setDevice(db, { hour: preset })}>
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function Clock() {
  const hour = useHour();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const outside = (e: Event) => box.current?.contains(e.target as Node) || setOpen(false);
    const escape = (e: KeyboardEvent) => e.key === 'Escape' && (setOpen(false), button.current?.focus());
    document.addEventListener('pointerdown', outside);
    document.addEventListener('focusin', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('focusin', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);
  return (
    <div className="clock" ref={box}>
      <button ref={button} type="button" className="clock-button" aria-expanded={open} aria-label={`Giờ trên biển: ${clockText(hour)}`} title="Đổi giờ trên biển" onClick={() => setOpen(!open)}>
        <i className={sea.day.sun > 1 ? 'moon' : undefined} />
        <span>{clockText(hour)}</span>
      </button>
      {open && <HourPicker />}
    </div>
  );
}

/** Từ lúc mặt trời mọc tới lúc lặn là chừng này giờ, trải trên chừng này phần bề ngang màn hình. */
const [DAYLIGHT, SPAN] = [13.1, 0.46];

/** Chỗ nắm để kéo mặt trời, đêm thì kéo mặt trăng. Ai dùng bàn phím thì có thanh trượt ở đồng hồ. */
export function Sun() {
  const knob = useRef<HTMLDivElement>(null);
  const [from, setFrom] = useState<{ x: number; hour: number } | null>(null);
  useFrame(() => {
    const { view, day, shot } = sea;
    const [x, y] = day.sun < 1.03 ? view.sun : view.moon;
    const { style } = knob.current!;
    style.display = shot.sun && view.sea > 40 ? '' : 'none';
    style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
  });
  const grab = (e: PointerEvent) => {
    knob.current!.setPointerCapture(e.pointerId);
    setFrom({ x: e.clientX, hour: sea.day.hour });
  };
  return (
    <div
      ref={knob} className={from ? 'sun held' : 'sun'} aria-hidden="true" onPointerDown={grab} onLostPointerCapture={() => setFrom(null)}
      onPointerMove={(e) => from && dragHour(from.hour + ((e.clientX - from.x) / (sea.w * SPAN)) * DAYLIGHT)}
    >
      <span>Kéo để đổi giờ</span>
    </div>
  );
}
