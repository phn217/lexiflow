import type { DeviceSettings } from '@lexiflow/store';
import { h, icon } from './dom.ts';
import { Floating } from './floating.ts';
import type { LookupTarget } from './lookup-popup.ts';

/** Nút nhỏ hiện cạnh đoạn vừa bôi đen, để bôi đen chép chữ thì không bị khung tra từ nhảy ra che mất. */
export class SelectionDot extends Floating {
  show(target: LookupTarget, theme: DeviceSettings['theme'], pick: (target: LookupTarget) => void): void {
    const last = [...(target.range?.getClientRects() ?? [])].at(-1);
    const button = h('button', { className: 'dot', type: 'button', title: 'Tra bằng Mực', 'aria-label': 'Tra bằng Mực', onclick: () => (this.close(), pick(target)) }, icon('ink'));
    // Giữ nguyên đoạn đang bôi đen khi bấm vào nút.
    button.addEventListener('mousedown', (e) => e.preventDefault());
    this.setTheme(theme);
    this.mount(button, last ? { left: last.right + 2, top: last.top, bottom: last.bottom - 4 } : target.anchor, target.range);
  }
}
