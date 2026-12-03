import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'wxt';

export default defineConfig({
  srcDir: 'src',
  modules: ['@wxt-dev/module-react'],
  manifest: {
    name: 'API Lens',
    description:
      'Monitor and inspect fetch and XMLHttpRequest calls made by the current page.',
    permissions: ['storage', 'activeTab', 'scripting', 'sidePanel', 'tabs'],
    icons: {
      16: '/icon/16.png',
      32: '/icon/32.png',
      48: '/icon/48.png',
      128: '/icon/128.png',
    },
    action: {
      default_title: 'API Lens',
      default_icon: {
        16: '/icon/16.png',
        32: '/icon/32.png',
      },
    },
  },
  vite: () => ({
    plugins: [tailwindcss()],
  }),
});
