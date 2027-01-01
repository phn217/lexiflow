import { paintSquid } from '@lexiflow/design/squid.ts';
import type { DeviceSettings } from '@lexiflow/store';
import { h } from './dom.ts';
import { Floating } from './floating.ts';
import type { LookupTarget } from './lookup-popup.ts';

/** Nút nhỏ hiện cạnh đoạn vừa bôi đen, để bôi đen chép chữ thì không bị khung tra từ nhảy ra che mất. */
export class SelectionDot extends Floating {
  show(target: LookupTarget, theme: DeviceSettings['theme'], pick: (target: LookupTarget) => void): void {
    const last = [...(target.range?.getClientRects() ?? [])].at(-1);
    const squid = document.createElement('canvas');
    paintSquid(squid, 26, { skin: 'learning', seed: 3, time: 2.4, look: [-0.6, 0.3] });
    const button = h('button', { className: 'dot', type: 'button', title: 'Tra bằng Mực', 'aria-label': 'Tra bằng Mực', onclick: () => (this.close(), pick(target)) }, squid);
    // Giữ nguyên đoạn đang bôi đen khi bấm vào nút.
    button.addEventListener('mousedown', (e) => e.preventDefault());
    this.setTheme(theme);
    this.mount(button, last ? { left: last.right + 2, top: last.top + 8, bottom: last.bottom - 10 } : target.anchor, target.range);
  }
}
