# Compose dev-network recovery

## Symptom

- `http://127.0.0.1:4175/` or `/demo/admin/login` returns HTTP 502.
- Containers report healthy, but the gateway cannot reach the app containers (`dial tcp ... i/o timeout`).
- `docker compose restart` or `docker compose start` does not restore the stack.

## Cause

The Docker/WSL2 network state can go stale after a WSL boot, suspend, or restart. On 2026-12-10 the WSL boot log reported `/sbin/init failed to start within 10000ms` and DNS `getaddrinfo` failures; Docker then force-stopped the containers at 09:32:57 and recreated the project bridge only when the stack was recreated. Restarting existing containers does not rebuild the bridge/veth state.

This is an environment/network lifecycle issue, not a builder or demo application failure.

## Recovery

From the repository root:

```sh
docker compose -f compose.dev.yaml down
docker compose -f compose.dev.yaml up -d
```

Wait for both endpoints, then verify:

```sh
curl -fsS http://127.0.0.1:4175/ >/dev/null \
  && curl -fsS http://127.0.0.1:4175/demo/admin/login >/dev/null \
  && echo healthy
```

`down` removes this project's containers and network but preserves its volumes; `up -d` recreates the network. Do not use `docker compose start` for a wedged network — it only starts existing containers and does not recreate the bridge.

## Scope

Port **4175** is the Filament Theme Builder (Vue builder plus the Laravel/Filament demo). Port **8080** may host a different Angular project (`azab-booker-dev-web`); it is not this application.
