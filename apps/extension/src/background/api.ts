import { LocalPopupApi } from '@lexiflow/store';
import { openApp } from '../tabs.ts';
import { dataChanged } from './refresh.ts';
import { dictionary, library } from './services.ts';

export const api = new LocalPopupApi(library, dictionary, { open: openApp, changed: dataChanged });
