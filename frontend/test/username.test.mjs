import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import react from '@vitejs/plugin-react';
import { createServer } from 'vite';
import { normalizeUsername, usernameFromSearch } from '../src/app/username.js';

test('normalizes both form and decoded URL names without changing valid characters', () => {
  for (const [input, expected] of [[null, ''], ['', ''], [' \t\n ', ''], [' Alice ', 'Alice'], [' A+B ', 'A+B'], [' नमस्ते दुनिया ', 'नमस्ते दुनिया']]) {
    const search = input === null ? '' : `?username=${encodeURIComponent(input)}`;
    assert.equal(normalizeUsername(input), expected);
    assert.equal(usernameFromSearch(search), expected);
  }
  assert.equal(usernameFromSearch('?username=A%2BB'), 'A+B');
  assert.equal(usernameFromSearch('?username=Alice+Bob'), 'Alice Bob');
});

// Render the real App without mounting the browser-only Monaco binding.
// The initial join decision is made before useEffect or editor mounting.
test('URL display names follow the same blank-name rule as Join', async (t) => {
  const vite = await createServer({
    configFile: false,
    appType: 'custom',
    server: { middlewareMode: true, ws: false },
    optimizeDeps: { noDiscovery: true, include: [] },
    ssr: { noExternal: ['y-monaco'] },
    plugins: [react(), {
      name: 'test-stub-monaco-binding',
      enforce: 'pre',
      resolveId(id) {
        if (id === 'y-monaco') return '\0test-monaco-binding';
      },
      load(id) {
        if (id === '\0test-monaco-binding') return 'export class MonacoBinding {}';
      },
    }],
  });
  t.after(() => vite.close());
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'window');
  t.after(() => {
    if (descriptor) Object.defineProperty(globalThis, 'window', descriptor);
    else delete globalThis.window;
  });
  const { default: App } = await vite.ssrLoadModule('/src/app/App.jsx');
  function render(search) {
    globalThis.window = { location: { search } };
    return renderToStaticMarkup(createElement(App));
  }

  for (const query of ['', '?username=', '?username=%20%20%20', '?username=+++', '?username=%09%0A']) {
    assert.match(render(query), /Enter your username/, `${query || 'missing username'} must show Join`);
  }
  for (const query of ['?username=Alice', '?username=%20Alice%20', '?username=A%2BB', '?username=नमस्ते%20दुनिया']) {
    assert.match(render(query), /Shared code/, `${query} must show the editor`);
  }
});
