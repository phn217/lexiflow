import { Dictionary, fetchSource } from '@lexiflow/dictionary';
import { AiClient, Library, MucDatabase } from '@lexiflow/store';

/** Các dịch vụ dùng chung cho cả ứng dụng, tạo đúng một lần. */
export const db = new MucDatabase();
export const library = new Library(db);
export const dictionary = new Dictionary(fetchSource(new URL('dict/', document.baseURI).href));
export const ai = new AiClient(db);

/** Cùng một mã nguồn chạy ở hai nơi: trang web thường và trang nằm trong extension. */
export const IN_EXTENSION = location.protocol === 'chrome-extension:';

export async function lemmaIndex() {
  return dictionary.lemmas();
}
