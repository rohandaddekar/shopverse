# Local dev environment (Windows) — performance notes

Notes for when the laptop lags while Docker is running. Machine at the time of writing: 16 GB RAM, 12 logical CPUs, Docker Desktop on the WSL2 backend.

## Why Docker makes Windows lag

Docker Desktop doesn't run containers directly on Windows. It runs them inside one Linux VM (WSL2), shown as **`VmmemWSL`** in Task Manager.

```
Windows (16 GB RAM, 12 CPUs)
 ├── VS Code, browser, ...
 └── WSL2 VM (VmmemWSL)
      └── Docker → mongo, user-service, product-service, gateway, ...
```

Without a `.wslconfig` file, WSL2 can take **50% of RAM (~8 GB) and all CPUs**:

- Linux fills spare RAM with file cache (Mongo data, `node_modules`, image layers), and Windows gets it back only slowly. Windows then starts swapping to disk, so switching tabs and typing in the editor lag.
- `docker compose up --build` (pnpm install, turbo build, esbuild) can use all 12 cores and leave none for the UI.

## Fix A: cap the WSL2 VM with `.wslconfig` (recommended)

This is the supported way to limit Docker's resources on the WSL2 backend. Docker Desktop's own memory/CPU sliders are disabled there.

1. Create `C:\Users\<you>\.wslconfig`:

   ```ini
   [wsl2]
   memory=4GB
   processors=4
   swap=2GB
   ```

2. Quit Docker Desktop (tray icon → Quit), then in PowerShell:

   ```powershell
   wsl --shutdown
   ```

3. Start Docker Desktop again.
4. Optional: Docker Desktop → Settings → General → turn off "Start Docker Desktop when you sign in". Under Resources, turn on **Resource Saver**.

✅ Check:

- `docker info --format "{{.MemTotal}}"` shows ~3.8 GB (instead of ~7.8 GB).
- Task Manager: `VmmemWSL` stays under ~4 GB while the stack runs.

**What changes**

- Windows always keeps ~12 GB and 8 cores for the editor and browser.
- If containers need more than 4 GB, Linux uses the 2 GB swap first, which slows Docker but not Windows. After that it kills a container process: **exit code 137 / OOMKilled** (`docker ps -a`). If you see that, the limit is too low; raise `memory`.
- Docker builds may be a bit slower (4 cores instead of 12).
- The limit applies to **all** WSL distros, not just Docker.

**When to raise it**

| Phase | Extra containers | Suggested `memory` |
| ----- | ---------------- | ------------------ |
| 0–3 | mongo, 2–3 Node services, nginx, Redis | 4GB |
| 4+ | OpenSearch (1–2 GB), Kafka (~1 GB), Postgres, Prometheus/Grafana | 6GB (or run only what you need, see Fix B) |

To change it, edit the file → `wsl --shutdown` → start Docker again.

**Alternatives considered**

- Per-container limits in compose (`deploy.resources.limits.memory`). These limit containers *inside* the VM, so they don't protect Windows by themselves. Same idea as Kubernetes requests/limits (Phases 1 and 9).
- Hyper-V backend: has sliders in Docker Desktop, but is slower; Docker recommends WSL2.
- Quit Docker when not using it: works, but lags while it runs.

## Fix B: "light dev mode" (only Mongo in Docker)

For day-to-day work (especially frontend), run only the database in Docker and the Node processes natively on Windows. It's much lighter, and hot reload is faster. Most teams work like this: databases in Docker, the code you're editing natively.

1. Stop the full stack: `docker compose down`
2. Start Mongo only: `pnpm db:up` (= `docker compose up -d mongo`)
3. Start services, shared packages and web from the repo root: `pnpm dev`. Or use separate terminals: `pnpm dev:user`, `pnpm dev:product`, `pnpm dev:web`.
4. Open `http://localhost:5173`.

How it works:

- Services read their local `.env` (`services/*/.env`): `MONGO_URI` points at `localhost:27017`; ports are 4001 (user) and 4002 (product).
- The **Vite dev proxy** (`apps/web/vite.config.ts` → `server.proxy`) plays the gateway's role and routes `/api/users` → `:4001`, `/api/products` → `:4002`. **Keep it in sync with `apps/gateway/nginx.conf`** when new services are added.
- The browser still sees one origin (`localhost:5173`), so `SameSite=Strict` cookies work and no CORS is needed.

What light mode does NOT test (so run the full stack for these):

- Nginx gateway routing, its JSON error pages (404 `NOT_FOUND`, 503 `SERVICE_UNAVAILABLE`) and the `X-Request-Id` header.
- Dockerfiles, compose config and container networking.

When something is down in light mode, Vite's proxy answers **502** with a non-JSON body. The api-client turns that into `ApiError(502, "HTTP_ERROR", ...)` (expected).

## Full stack (checkpoints only)

```bash
docker compose up --build --watch     # dev: all containers + hot reload
docker compose -f docker-compose.yml up --build   # prod-like run
```

Use it at the end of a step, and before committing changes to the gateway, Dockerfiles or compose.
