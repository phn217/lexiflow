import { dictionaryPlugin } from '@lexiflow/dictionary/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';
import { creditsPlugin } from './credits-plugin.ts';
import { offlinePlugin } from './offline-plugin.ts';

/** Trang chỉ được chạy mã của chính Mực. connect-src để ngỏ https vì mỗi người tự chọn máy chủ đồng bộ của mình. */
const contentPolicy: Plugin = {
  name: 'lexiflow-content-policy',
  apply: 'build',
  transformIndexHtml: () => [
    {
      tag: 'meta',
      injectTo: 'head-prepend',
      attrs: {
        'http-equiv': 'Content-Security-Policy',
        content: [
          "default-src 'self'",
          "style-src 'self' 'unsafe-inline'",
          "img-src 'self' data: blob:",
          "connect-src 'self' https: http://localhost:* http://127.0.0.1:*",
          "object-src 'none'",
          "base-uri 'none'",
        ].join('; '),
      },
    },
  ],
};

export default defineConfig({
  // Đường dẫn tương đối: cùng một bản build chạy được ở gốc tên miền, ở thư mục con trên GitHub Pages và trong extension.
  base: './',
  plugins: [react(), dictionaryPlugin(), offlinePlugin(), creditsPlugin(), contentPolicy],
  build: { target: 'es2023', chunkSizeWarningLimit: 700 },
  server: { port: 5173, strictPort: true },
});
