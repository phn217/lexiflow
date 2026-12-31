import { addDoc as add, type NewDoc } from '@lexiflow/store';
import { db } from './services.ts';

export const addDoc = (input: NewDoc): Promise<string> => add(db, input);
