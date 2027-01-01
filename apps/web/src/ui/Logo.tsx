import { BRAND } from '@lexiflow/core';
import logo from '@lexiflow/design/logo.svg?url';

export function Mark({ size = 32 }: { size?: number }) {
  return <img className="mark" src={logo} width={size} height={size} alt="" />;
}

export function Wordmark() {
  return (
    <span className="wordmark">
      <Mark size={40} />
      <span>{BRAND.name}</span>
    </span>
  );
}
