import { BRAND } from '@lexiflow/core';

/** Giọt mực cũng là con mực: hai mắt và ba xúc tu. */
export function Mark({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <path
        fill="var(--violet)"
        d="M32 3c7 9.500 18.500 20.500 18.500 33.500 0 5.300-2 9.700-4.500 13v7.300a3.700 3.700 0 0 1-7.400 0v-1.600l-2.900.900v3.300a3.700 3.700 0 0 1-7.400 0v-3.300l-2.900-.900v1.600a3.700 3.700 0 0 1-7.400 0v-7.300c-2.500-3.300-4.500-7.700-4.500-13C13.500 23.500 25 12.500 32 3Z"
      />
      <ellipse cx="25" cy="37.500" rx="4.300" ry="5" fill="var(--paper)" />
      <ellipse cx="39" cy="37.500" rx="4.300" ry="5" fill="var(--paper)" />
      <circle cx="26" cy="38.500" r="2.100" fill="var(--violet-deep)" />
      <circle cx="38" cy="38.500" r="2.100" fill="var(--violet-deep)" />
    </svg>
  );
}

export function Wordmark() {
  return (
    <span className="wordmark">
      <Mark size={30} />
      <span>{BRAND.name}</span>
    </span>
  );
}
