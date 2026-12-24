import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { test } from 'node:test'
import { setTimeout as delay } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'
import * as Y from 'yjs'
import { SocketIOProvider } from 'y-socket.io'

async function until(predicate, message) {
  for (let attempt = 0; attempt < 100; attempt++) {
    if (predicate()) return
    await delay(50)
  }
  assert.fail(message)
}

test('Vite proxies collaboration HTTP requests and WebSocket updates', { timeout: 20000 }, async (t) => {
  const repository = fileURLToPath(new URL('../../', import.meta.url))
  const backend = spawn(process.execPath, ['Backend/server.js'], {
    cwd: repository,
    env: { ...process.env, PORT: '0' },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  t.after(async () => {
    if (backend.exitCode === null && backend.signalCode === null) {
      const exited = once(backend, 'exit')
      backend.kill()
      await exited
    }
  })
  let backendOutput = ''
  backend.stdout.on('data', (chunk) => { backendOutput += chunk })
  backend.stderr.on('data', (chunk) => { backendOutput += chunk })
  const startup = /Server is running on Port (\d+)/
  await until(() => startup.test(backendOutput) || backend.exitCode !== null,
    'Backend did not start')
  const match = backendOutput.match(startup)
  assert.ok(match, backendOutput)
  const previousPort = process.env.EDITOR_BACKEND_PORT
  process.env.EDITOR_BACKEND_PORT = match[1]
  t.after(() => {
    if (previousPort === undefined) delete process.env.EDITOR_BACKEND_PORT
    else process.env.EDITOR_BACKEND_PORT = previousPort
  })

  const vite = await createServer({
    server: { host: '127.0.0.1', port: 0, strictPort: true },
  })
  t.after(() => vite.close())
  await vite.listen()
  const origin = `http://127.0.0.1:${vite.httpServer.address().port}`
  const polling = await fetch(`${origin}/socket.io/?EIO=4&transport=polling`)
  assert.equal(polling.status, 200)
  assert.match(await polling.text(), /^0\{"sid":/)

  // Disable same-process broadcast channels: only the real backend may relay updates.
  const room = 'dev-proxy-regression'
  const docs = [new Y.Doc(), new Y.Doc()]
  const providers = docs.map((doc) => new SocketIOProvider(origin, room, doc, {
    autoConnect: true,
    disableBc: true,
  }))
  t.after(() => {
    for (const provider of providers) {
      provider.socket.disconnect()
      provider.destroy()
    }
    docs.forEach((doc) => doc.destroy())
  })
  await until(() => providers.every((provider) => provider.socket.connected),
    'Both clients must connect through the Vite WebSocket proxy')
  providers[0].awareness.setLocalStateField('user', { username: 'Alice' })
  providers[1].awareness.setLocalStateField('user', { username: 'Bob' })
  await until(() => providers.every((provider) => {
    const names = [...provider.awareness.getStates().values()].map((state) => state.user?.username)
    return names.includes('Alice') && names.includes('Bob')
  }), 'Both clients must receive collaborator presence')

  docs[0].getText('monaco').insert(0, 'const shared = true;')
  await until(() => docs[1].getText('monaco').toString() === 'const shared = true;',
    'The second client must receive the first client’s edit')
  docs[1].getText('monaco').insert(0, '// Bob\n')
  await until(() => docs[0].getText('monaco').toString() === '// Bob\nconst shared = true;',
    'Edits must also synchronize in the opposite direction')
})
