import assert from 'node:assert/strict';
import { test } from 'node:test';
import { downloadCode } from '../src/app/download.js';

for (const code of ['', '// collaborators: नमस्ते\nconst value = "✓";\n']) {
  test(`downloads the exact ${code ? 'Unicode' : 'empty'} snapshot`, async (t) => {
    const blobUrl = 'blob:local-test';
    let blob;
    let appended = false;
    let clicked = false;
    let removed = false;
    const anchor = {
      click() {
        assert.equal(appended, true);
        assert.equal(this.href, blobUrl);
        assert.equal(this.download, 'shared-code.js');
        clicked = true;
      },
      remove() { removed = true; },
    };
    t.mock.method(URL, 'createObjectURL', (value) => {
      blob = value;
      return blobUrl;
    });
    const revoke = t.mock.method(URL, 'revokeObjectURL', (value) => {
      assert.equal(value, blobUrl);
    });
    const savedDocument = globalThis.document;
    globalThis.document = {
      createElement(tag) {
        assert.equal(tag, 'a');
        return anchor;
      },
      body: {
        appendChild(element) {
          assert.equal(element, anchor);
          appended = true;
        },
      },
    };
    t.after(() => {
      if (savedDocument === undefined) delete globalThis.document;
      else globalThis.document = savedDocument;
    });
    t.mock.timers.enable({ apis: ['setTimeout'] });
    downloadCode(code);
    assert.equal(clicked, true);
    assert.equal(removed, true);
    assert.equal(blob.type, 'text/javascript;charset=utf-8');
    assert.equal(await blob.text(), code);
    assert.equal(revoke.mock.callCount(), 0);
    t.mock.timers.tick(1000);
    assert.equal(revoke.mock.callCount(), 1);
  });
}
