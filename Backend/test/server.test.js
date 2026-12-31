import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

test('serves the editor and health endpoint when started from the repository root', async (t) => {
    const repository = fileURLToPath(new URL('../../', import.meta.url));
    const child = spawn(process.execPath, ['Backend/server.js'], {
        cwd: repository,
        env: { ...process.env, PORT: '0' },
        stdio: ['ignore', 'pipe', 'pipe'],
    });
    t.after(async () => {
        if (child.exitCode === null && child.signalCode === null) {
            const exited = once(child, 'exit');
            child.kill();
            await exited;
        }
    });

    const port = await new Promise((resolve, reject) => {
        let stdout = '';
        const timeout = setTimeout(() => reject(new Error('Server did not start')), 10000);
        child.stdout.on('data', (chunk) => {
            stdout += chunk;
            const match = stdout.match(/Server is running on Port (\d+)/);
            if (match) {
                clearTimeout(timeout);
                resolve(Number(match[1]));
            }
        });
        child.once('error', (error) => {
            clearTimeout(timeout);
            reject(error);
        });
        child.once('exit', (code) => {
            clearTimeout(timeout);
            reject(new Error(`Server exited with code ${code}`));
        });
    });

    const origin = `http://127.0.0.1:${port}`;
    const home = await fetch(origin);
    assert.equal(home.status, 200);
    assert.match(home.headers.get('content-type'), /text\/html/);
    const html = await home.text();
    assert.match(html, /id="root"/);
    const asset = html.match(/src="(\/assets\/[^"]+\.js)"/);
    assert.ok(asset, 'editor JavaScript bundle is referenced');
    const script = await fetch(origin + asset[1]);
    assert.equal(script.status, 200);
    assert.match(script.headers.get('content-type'), /javascript/);
    const health = await fetch(origin + '/health');
    assert.equal(health.status, 200);
    assert.deepEqual(await health.json(), { message: 'ok', success: true });
});
