/** Bảng chữ Crockford: không có I, L, O, U nên chép tay hay đọc qua điện thoại đều khó nhầm. */
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

function randomCode(length: number): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(length)), (byte) => ALPHABET[byte & 31]).join('');
}

/** Thẻ của từng máy, 260 bit ngẫu nhiên. */
export const newToken = (): string => randomCode(52);
/** Khoá khôi phục, 125 bit, chia nhóm cho dễ chép. */
export const newRecoveryKey = (): string => randomCode(25).match(/.{5}/g)!.join('-');
/** Mã ghép máy, 40 bit, chỉ dùng một lần trong 10 phút. */
export const newPairingCode = (): string => randomCode(8);

/** Người dùng gõ thường, thiếu gạch hay nhầm chữ O với số 0 thì vẫn hiểu. */
export function normalizeCode(input: string): string {
  return input.toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
}

/**
 * Cơ sở dữ liệu chỉ giữ bản băm. SHA-256 một vòng là đủ vì mọi khoá ở đây đều do máy sinh ngẫu nhiên,
 * không phải mật khẩu người đặt nên không dò được.
 */
export async function sha256(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}
