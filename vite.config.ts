import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'node:path';

// 工具站（Vite 应用）：dev 起本地服务，build 打成静态站到 dist/。
// base:'./' 用相对路径，部署到任意子路径（如 /tool/geo-basemap-aligner/）都能正确加载资源。
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  server: { host: '0.0.0.0' },
  resolve: {
    alias: { '@': path.resolve(__dirname, './src') },
  },
});
