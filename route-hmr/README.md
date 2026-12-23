# Route hot update, before and after

Two Vite dev servers run on one port and serve the same app from the same
`src/routes.tsx`. Only the build of `@reatom/vite` is different. Both builds, and
`@reatom/core` and `@reatom/react`, are pinned by commit in `package.json`.

`npm install && npm start`, then open http://localhost:3000/.
