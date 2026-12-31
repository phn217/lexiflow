/** Đổi phiên âm ARPAbet của CMUdict sang IPA giọng Mỹ. */
const VOWELS: Record<string, string> = {
  AA: 'ɑː', AE: 'æ', AH: 'ʌ', AO: 'ɔː', AW: 'aʊ', AY: 'aɪ', EH: 'ɛ', ER: 'ɝː', EY: 'eɪ', IH: 'ɪ', IY: 'iː', OW: 'oʊ', OY: 'ɔɪ', UH: 'ʊ', UW: 'uː',
};
const CONSONANTS: Record<string, string> = {
  B: 'b', CH: 'tʃ', D: 'd', DH: 'ð', F: 'f', G: 'ɡ', HH: 'h', JH: 'dʒ', K: 'k', L: 'l', M: 'm', N: 'n', NG: 'ŋ', P: 'p', R: 'r', S: 's', SH: 'ʃ',
  T: 't', TH: 'θ', V: 'v', W: 'w', Y: 'j', Z: 'z', ZH: 'ʒ',
};
/** Cụm phụ âm được phép mở đầu âm tiết, dùng để đặt dấu trọng âm đúng chỗ. */
const ONSETS = new Set(
  'P R|P L|B R|B L|T R|D R|K R|K L|G R|G L|F R|F L|TH R|SH R|S P|S T|S K|S M|S N|S L|S W|T W|D W|K W|G W|P Y|B Y|K Y|F Y|M Y|V Y|HH Y|S P R|S P L|S T R|S K R|S K W'.split('|'),
);

export function arpabetToIpa(arpabet: string): string {
  const phones = arpabet.split(' ');
  const vowels = phones.flatMap((p, i) => (/\d$/.test(p) ? [i] : []));
  const stressAt = new Map<number, string>();
  vowels.forEach((v, n) => {
    const mark = phones[v]!.endsWith('1') ? 'ˈ' : phones[v]!.endsWith('2') ? 'ˌ' : '';
    if (!mark || vowels.length === 1) return;
    const floor = n === 0 ? 0 : vowels[n - 1]! + 1;
    let onset = v;
    while (onset > floor) {
      const cluster = phones.slice(onset - 1, v);
      if (cluster.length === 1 ? cluster[0] === 'NG' : !ONSETS.has(cluster.join(' '))) break;
      onset--;
    }
    stressAt.set(n === 0 ? 0 : onset, mark);
  });
  let out = '';
  phones.forEach((p, i) => {
    out += stressAt.get(i) ?? '';
    const base = p.replace(/\d$/, '');
    if (p.endsWith('0') && base === 'AH') out += 'ə';
    else if (p.endsWith('0') && base === 'ER') out += 'ɚ';
    else if (p.endsWith('0') && base === 'IY') out += 'i';
    else out += VOWELS[base] ?? CONSONANTS[base] ?? '';
  });
  return `/${out}/`;
}
