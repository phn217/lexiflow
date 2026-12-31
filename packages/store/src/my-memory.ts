interface Suggestion {
  segment: string;
  translation: string;
  match: number;
}
interface Reply {
  responseStatus?: number | string;
  responseData?: { translatedText?: string };
  quotaFinished?: boolean;
  matches?: Suggestion[];
}

/** Dịch vụ nhận tối đa 500 ký tự mỗi lần. */
const MAX_LENGTH = 480;
const plain = (text: string) => text.trim().toLowerCase();

/**
 * Dịch qua MyMemory, dịch vụ miễn phí của bên thứ ba. Câu sẽ rời khỏi máy nên chỉ gọi khi người dùng đã bật.
 * Kho của họ do cộng đồng góp, bản đứng đầu có lúc sai hẳn ("Good morning" ra "panay"),
 * nên ở đây lấy bản khớp nhất trong số những bản dịch của đúng câu này.
 */
export async function translateWithMyMemory(text: string): Promise<string> {
  const query = text.slice(0, MAX_LENGTH);
  const res = await fetch(`https://api.mymemory.translated.net/get?${new URLSearchParams({ q: query, langpair: 'en|vi' })}`);
  const reply = (await res.json()) as Reply;
  const best = (reply.matches ?? []).filter((m) => plain(m.segment) === plain(query)).sort((a, b) => b.match - a.match)[0];
  const translated = best?.translation || reply.responseData?.translatedText || '';
  if (Number(reply.responseStatus) !== 200 || reply.quotaFinished || !translated) throw new Error('Dịch vụ dịch miễn phí đã hết lượt hôm nay.');
  return translated;
}
