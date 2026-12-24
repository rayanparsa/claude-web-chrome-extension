import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'wxt';

export default defineConfig({
  vite: () => ({ plugins: [tailwindcss()] }),
  manifest: {
    name: 'Rast: Persian RTL and Reading for Claude',
    short_name: 'Rast',
    description:
      'Smart right-to-left text, Persian fonts, code themes and comfortable reading controls for claude.ai.',
    // Only storage: the site is reached through the content script match, and
    // Google Fonts sends CORS headers, so no host permission is needed.
    permissions: ['storage'],
    minimum_chrome_version: '120',
    action: { default_title: 'Rast settings' },
    commands: {
      'toggle-focus': {
        suggested_key: { default: 'Alt+Shift+F' },
        description: 'Toggle focus mode',
      },
      'toggle-enabled': {
        suggested_key: { default: 'Alt+Shift+R' },
        description: 'Turn Rast on or off',
      },
    },
  },
});
