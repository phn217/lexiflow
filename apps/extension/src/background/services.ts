import { Dictionary, fetchSource } from '@lexiflow/dictionary';
import { Library, MucDatabase } from '@lexiflow/store';

/** Cùng một kho dữ liệu với ứng dụng trong extension, vì cả hai có chung địa chỉ gốc chrome-extension://… */
export const db = new MucDatabase();
export const library = new Library(db);
export const dictionary = new Dictionary(fetchSource(chrome.runtime.getURL('dict/')));
