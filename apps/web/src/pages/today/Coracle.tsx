import { useRef } from 'react';
import { type Query, Link } from '../../app/router.tsx';
import { sea, useFrame } from '../../sea/index.ts';
import { waveAt } from '../../sea/waves.ts';

/** Nút chính của trang Hôm nay: chiếc thuyền thúng nổi trên mặt nước. */
export function Coracle({ to, query, label }: { to: string; query?: Query; label: string }) {
  const boat = useRef<HTMLAnchorElement>(null);
  useFrame(() => {
    const el = boat.current!;
    const x = el.offsetLeft + el.offsetWidth / 2;
    const slope = (waveAt(x + 70, sea.time) - waveAt(x - 70, sea.time)) / 140;
    el.style.transform = `translateY(${(waveAt(x, sea.time) + sea.drift).toFixed(1)}px) rotate(${(slope * 0.8).toFixed(4)}rad)`;
  });
  return (
    <Link ref={boat} to={to} {...(query ? { query } : {})} className="coracle">
      <span>
        <svg viewBox="0 0 320 112" aria-hidden="true">
          <defs>
            <pattern id="weave" width="22" height="14" patternUnits="userSpaceOnUse">
              <path d="M0 0 11 7 0 14M11 0 22 7 11 14" stroke="#e79a1c" strokeWidth="2.4" fill="none" />
            </pattern>
            <clipPath id="bowl">
              <path d="M9 26C16 74 74 110 160 110S304 74 311 26Z" />
            </clipPath>
          </defs>
          <path className="oar" d="M236 30 318 -4" />
          <path className="blade" d="M314 -9C326 -20 344 -27 349 -20S338 0 320 4Z" />
          <g clipPath="url(#bowl)">
            <rect width="320" height="112" fill="#ffc640" />
            <rect width="320" height="112" fill="url(#weave)" opacity=".62" />
            <path d="M200 20H320V112H150C190 90 206 60 200 20Z" fill="#e88f14" opacity=".28" />
            <path className="wet" d="M0 82c27-9 53-9 80 0s53 9 80 0 53-9 80 0 53 9 80 0v34H0z" />
          </g>
          <path className="rim" d="M9 27C60 37 260 37 311 27" />
        </svg>
        <b>{label}</b>
      </span>
    </Link>
  );
}
