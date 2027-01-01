import { hostOf, normalizeTerm } from '@lexiflow/core';
import logo from '@lexiflow/design/logo.svg?url';
import { paintSquid, seedOf, skinOf } from '@lexiflow/design/squid.ts';
import { Dictionary, fetchSource } from '@lexiflow/dictionary';
import { h, LookupPopup, wave } from '@lexiflow/popup';
import { addDoc, fadingWords, getDevice, Library, LocalPopupApi, MucDatabase, setDevice } from '@lexiflow/store';
import type { Article, FoundWord, Reply } from '../messages.ts';
import { ALL_SITES, askPage, ensureInPage, openApp } from '../tabs.ts';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const db = new MucDatabase();
const library = new Library(db);
const dictionary = new Dictionary(fetchSource(new URL('/dict/', location.href).href));
const changed = () => void chrome.runtime.sendMessage({ type: 'changed' });
const go = async (path: string) => {
  await openApp(path);
  close();
};
const api = new LocalPopupApi(library, dictionary, { open: go, changed });
const popup = new LookupPopup({ api, page: () => ({ title: '', url: '' }), inline: $('result') });

$<HTMLImageElement>('logo').src = logo;
$('wave').append(wave());

const { theme, disabledHosts } = await getDevice(db);
if (theme !== 'system') document.documentElement.dataset.panel = theme;

// ── Tra từ ──────────────────────────────────────────────────────────────

const query = $<HTMLInputElement>('query');
const calm = matchMedia('(prefers-reduced-motion: reduce)');

function lookup(): void {
  const text = normalizeTerm(query.value);
  if (!text) return;
  document.documentElement.classList.add('looking');
  popup.open({ text, sentence: '', offset: 0, anchor: { left: 0, top: 0, bottom: 0 } });
}
$('search').addEventListener('submit', (e) => (e.preventDefault(), lookup()));
new MutationObserver(() => popup.isOpen || document.documentElement.classList.remove('looking')).observe($('result'), { childList: true });

$('home').addEventListener('click', (e) => (e.preventDefault(), void go('/')));
$('settings').addEventListener('click', () => void go('/cai-dat'));

const wanted = new URLSearchParams(location.search).get('tra');
if (wanted !== null) {
  document.documentElement.classList.add('window');
  query.value = wanted;
  lookup();
} else {
  query.focus();
  await Promise.all([showDue(), showHere()]);
}

// ── Từ đang chìm ────────────────────────────────────────────────────────

async function showDue(): Promise<void> {
  const [sinking, words] = await Promise.all([fadingWords(db), library.allWords()]);
  if (sinking.length) {
    $('due').replaceChildren(
      h('h2', {}, `${sinking.length} từ đang chìm`),
      h('button', { type: 'button', className: 'btn btn-main', onclick: () => void go('/on') }, 'Kéo lên'),
      h('ul', { className: 'sinking' }, ...fitting(sinking).map((word, i) => h('li', { style: `--deep: ${Math.min(1, (1 - word.strength) * 2)}; --late: ${i * -0.9}s` }, swimmer(word, i)))),
    );
  } else if (words.length) $('due').replaceChildren(h('p', {}, 'Chưa từ nào chìm. Mực sẽ nhắc bằng con số trên biểu tượng.'));
}

type Sinking = Awaited<ReturnType<typeof fadingWords>>;

/** Bề ngang của khung đủ cho bốn con mực, gặp tên dài thì phải bớt đi. */
function fitting(words: Sinking): Sinking {
  let letters = 38;
  return words.slice(0, 4).filter(({ term }) => (letters -= Math.max(7, term.length)) >= 0);
}

/** Bấm vào con nào thì ôn luôn từ của con ấy. */
function swimmer({ term, strength }: Sinking[number], i: number): HTMLElement {
  const canvas = document.createElement('canvas');
  const look = { skin: skinOf({ status: 'fading', strength }), seed: seedOf(term) };
  const swim = (now: number): void => {
    paintSquid(canvas, 54, { ...look, time: now / 1000 + i });
    if (!calm.matches) requestAnimationFrame(swim);
  };
  swim(2400);
  return h('button', { type: 'button', lang: 'en', onclick: () => ((query.value = term), lookup()) }, canvas, term);
}

// ── Trang đang mở ───────────────────────────────────────────────────────

async function showHere(): Promise<void> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const host = hostOf(tab?.url ?? '');
  const everywhere = await chrome.permissions.contains(ALL_SITES);
  if (tab?.id === undefined || !/^https?:/.test(tab.url ?? '')) return blocked(everywhere);
  if (disabledHosts.includes(host)) return turnedOff(host);
  try {
    await ensureInPage(tab.id);
    present(tab.id, host, await askPage<FoundWord[]>(tab.id, { type: 'words' }), everywhere);
  } catch {
    blocked(everywhere);
  }
}

function askEverywhere(): HTMLElement {
  return h('p', { className: 'soft' },
    h('button', { type: 'button', className: 'link', onclick: () => void chrome.permissions.request(ALL_SITES).then((ok) => void (ok && close())) }, 'Luôn bật trên mọi trang'),
    ' để khỏi phải bấm biểu tượng mỗi lần.');
}

function blocked(everywhere: boolean): void {
  $('here').replaceChildren(
    h('p', { className: 'soft' }, 'Chrome không cho tiện ích chạy ở trang này. Với tệp PDF: bôi đen chữ, bấm chuột phải rồi chọn “Tra bằng Mực”.'),
    ...(everywhere ? [] : [askEverywhere()]),
  );
}

function turnedOff(host: string): void {
  const on = async () => {
    await setDevice(db, { disabledHosts: (await getDevice(db)).disabledHosts.filter((other) => other !== host) });
    changed();
    close();
  };
  $('here').replaceChildren(h('h2', {}, `Mực đang tắt ở ${host}`), h('button', { type: 'button', className: 'btn', onclick: () => void on() }, 'Bật lại'));
}

function present(tabId: number, host: string, found: FoundWord[], everywhere: boolean): void {
  const show = async (id: string) => {
    await askPage(tabId, { type: 'show', id });
    close();
  };
  const off = async () => {
    await setDevice(db, { disabledHosts: [...(await getDevice(db)).disabledHosts, host] });
    changed();
    close();
  };
  const portrait = ({ term, status }: FoundWord) => {
    const canvas = document.createElement('canvas');
    paintSquid(canvas, 26, { skin: status === 'known' ? 'mastered' : status, seed: seedOf(term), time: 2.4 });
    return canvas;
  };
  const problem = h('p', { className: 'error', role: 'alert' });
  const read = async () => {
    const reply = await askPage<Reply<Article>>(tabId, { type: 'article' });
    if (!reply.ok) return void (problem.textContent = reply.message);
    const { title, text, url } = reply.value;
    await go(`/doc/${await addDoc(db, { title, text, source: url, kind: 'page' })}`);
  };
  // Từ sắp quên lên trước: đó là từ đáng xem lại nhất trên trang này.
  const order = ['fading', 'learning', 'new', 'mastered'];
  const words = [...found].sort((a, b) => order.indexOf(a.status) - order.indexOf(b.status) || b.count - a.count).slice(0, 40);
  $('here').replaceChildren(
    ...(words.length
      ? [
          h('h2', {}, `Từ của bạn ở ${host}`),
          h('ul', { className: 'found' }, ...words.map((w) => h('li', {}, h('button', { type: 'button', lang: 'en', title: 'Tới chỗ có từ này', onclick: () => void show(w.id) }, portrait(w), w.term)))),
        ]
      : [h('p', { className: 'soft' }, `Chưa có từ nào của bạn ở ${host}. Bấm đúp vào từ lạ để tra và lưu.`)]),
    h('div', { className: 'row' }, h('button', { type: 'button', className: 'btn', onclick: () => void read() }, 'Đọc trang này trong Mực'), everywhere && h('button', { type: 'button', className: 'link', onclick: () => void off() }, 'Tắt ở đây')),
    h('p', { className: 'soft' }, 'Xem bài có vừa sức không và học trước vài từ khó.'),
    problem,
    ...(everywhere ? [] : [askEverywhere()]),
  );
}
