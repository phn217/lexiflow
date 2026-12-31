export const CI = Boolean(process.env.CI);

/** Chờ một việc bao lâu thì coi là hỏng, tính bằng mili giây. Máy chạy tự động trên GitHub chậm hơn máy bàn nhiều. */
export const PATIENCE = CI ? 18_000 : 6_000;
