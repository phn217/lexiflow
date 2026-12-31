import { fileURLToPath } from 'node:url';
import { createTestHarness } from 'wrangler';
import { type FakeAi, startFakeAi } from './fake-ai.ts';

export interface Cloud {
  url: string;
  ai: FakeAi;
  close(): Promise<void>;
}

/** Máy chủ Mực thật chạy trong đúng nhân của Cloudflare, phục vụ luôn bản web, nối với một dịch vụ AI giả. */
export async function startCloud({ invite = '' } = {}): Promise<Cloud> {
  const ai = await startFakeAi();
  const server = createTestHarness({
    workers: [
      {
        configPath: fileURLToPath(new URL('../apps/server/wrangler.jsonc', import.meta.url)),
        vars: { AI_BASE_URL: ai.url, AI_MODEL: 'mo-hinh-thu' },
        secrets: invite ? { SIGNUP_CODE: invite } : {},
      },
    ],
  });
  const { url } = await server.listen();
  await server.getWorker().applyD1Migrations('DB');
  return {
    url: url.origin,
    ai,
    close: async () => {
      await server.close();
      ai.close();
    },
  };
}
