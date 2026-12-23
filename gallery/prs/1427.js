export default {
  summary:
    'This is the web version. The desktop app itself has no browser preview: build it with the commands in the pull request.',
  note: 'The desktop app itself has no browser preview.',
  builds: [
    {
      label: 'Web version',
      branch: 'docs/gallery-desktop',
      commit: '798714ec8ff536d9654b8c8a2157db164277aa13',
    },
  ],
}
