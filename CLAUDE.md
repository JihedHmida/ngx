# ngx: Angular packages workspace

Reusable packages (`ngx-*`, no scope) consumed by `website-shell`. Angular 22, zoneless, Vitest (`ng test <lib> --no-watch`).

## Packages
ngx-seo-utils, ngx-analytics, ngx-text-slot, ngx-media-slot, ngx-server-cache, ngx-modal, ngx-storage-utils, ngx-runtime-initializer.
- Packages are headless: no HTTP to webcore. The app fills stores / provides tokens (e.g. `TextSlotStore.setSlots`).
- Slots are identified by `slotKey` (stable key written in templates, unique per page).
- `src/` is a playground wiring every package, with SSR + `ServerCache` (`CACHE_ADMIN_TOKEN` env enables admin routes).

## Commands
- `npm run build:libs` / `npm run test:libs` / `ng build <lib>` / `ng test <lib> --no-watch`
- Packages are linked by `file:` (dist folders) until a registry exists; change version specifiers then.

## Rules
Meaningful names only (no short variables), no `any` without reason, SSR-safe code (guard `window`/`document`).
Dynamic pages are NOT a package: they stay in each shell.
