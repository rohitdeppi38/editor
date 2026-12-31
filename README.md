# Collaborative Code Editor

A small real-time JavaScript editor demo. React and Monaco provide the editor UI; Yjs synchronizes the shared document, and Socket.IO carries updates and collaborator presence through the Node.js/Express server.

## Quick start

Use Node.js 22.12+ (CI uses Node 22) or Node.js 24, with npm. Run the commands below from the repository root:

```sh
npm --prefix Backend ci
npm --prefix Backend start
```

Open [http://localhost:3000](http://localhost:3000) to use the checked-in frontend build. The backend health endpoint is [http://localhost:3000/health](http://localhost:3000/health).

### Try collaboration

1. Open the editor in two browser windows, ideally separate browser profiles.
2. Join as two different display names, for example Alice and Bob.
3. Type in one window and check the other for the edit and both names in the Users list.
4. Use **Download .js** to export the current document.

## Frontend development

Leave the backend running in one terminal. In a second terminal, from the repository root:

```sh
npm --prefix frontend ci
npm --prefix frontend run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

Open [http://127.0.0.1:5173](http://127.0.0.1:5173). Vite proxies `/socket.io` to the backend, including WebSocket connections.

If port 3000 is already in use, set `PORT=3001` on the backend and set `EDITOR_BACKEND_PORT=3001` on Vite. The two settings must refer to the same port. For example, on Linux or macOS:

```sh
PORT=3001 npm --prefix Backend start
# In another terminal:
EDITOR_BACKEND_PORT=3001 npm --prefix frontend run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

## Checks

```sh
npm --prefix Backend test
npm --prefix frontend test
npm --prefix frontend run build
```

The backend tests check the served HTML, JavaScript and health endpoint. Frontend tests cover download content and two real Yjs clients synchronizing presence and edits through the Vite proxy. The build writes to `frontend/dist`; it does not automatically replace `Backend/public`. If changing the frontend's served production build, keep the checked-in build in `Backend/public` in sync.

## Demo limitations

- All visitors share one document on the running server. Display names are not authentication, and the demo does not provide private rooms, access controls, or durable document storage. Keep it on a trusted local development network and do not enter sensitive code.
- Monaco currently loads its runtime assets from jsDelivr, so the editor needs network access to the CDN on a cold load.
- The automated collaboration check uses protocol clients, not actual browser UI automation.
