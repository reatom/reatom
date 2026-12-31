// `GALLERY_VARIANT` builds one more app next to the main one, to compare them.
const variant = process.env.GALLERY_VARIANT ?? ''

export default {
  app: {
    name: variant ? `Gallery-${variant}` : 'Gallery',
    identifier: `dev.reatom.gallery${variant ? `.${variant}` : ''}`,
    version: '0.0.1',
  },
  build: {
    mainProcess: 'bun',
    bun: { entrypoint: 'src/main.ts', minify: true },
    views: { bridge: { entrypoint: 'src/bridge.ts', format: 'iife' } },
    copy: { [process.env.GALLERY_DIST ?? '../dist']: 'views/gallery' },
    buildFolder: variant ? `build/${variant}` : 'build/main',
  },
  scripts: { postBuild: 'scripts/compile-main.ts' },
}
