# Stockroom

Two clients and one server share a shelf. Every button calls one Reatom action. The browser runs it at once, and the server runs the same action on its own copy and decides. It shows the prototype [`@reatom/sync`](../../packages/sync/README.md).

```bash
pnpm install
pnpm --filter @reatom/sync run build
pnpm --filter stockroom dev
```

- [`src/model.ts`](src/model.ts): the actions. Both sides run this file.
- [`src/client.ts`](src/client.ts): the transport, a live channel that carries only a revision number, and a journal for each tab in `localStorage`.
- [`server/http.ts`](server/http.ts): the server, plain `node:http` with one record in memory.

The page lists what to try. Ann and Bob live in different time zones, so "today" differs between them and on the server.
