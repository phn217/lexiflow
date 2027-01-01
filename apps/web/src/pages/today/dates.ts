export const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
export const asDate = (day: string) => new Date(`${day}T12:00:00`);
/** 0 là thứ Hai. */
export const weekdayOf = (day: string) => (asDate(day).getDay() + 6) % 7;
