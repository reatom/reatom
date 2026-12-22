export default {
  summary:
    'In “Before”, the caption “coast calm.jpg” has no space, and the grid can start with another folder than “Album 2”, the first one in the sidebar.',
  sample: {
    name: 'Three fixes',
    albums: {
      'Zinc sea': { hue: 190, files: ['zinc 1.jpg', 'zinc 2.jpg', 'zinc 3.jpg'] },
      'Album 10': { hue: 260, files: ['ten 1.jpg', 'ten 2.jpg', 'ten 3.jpg'] },
      'Album 2': { hue: 28, files: ['coast calm.jpg', 'coast wind.jpg', 'coast rain.jpg'] },
      'amber hills': { hue: 45, files: ['amber 1.jpg', 'amber 2.jpg', 'amber 3.jpg'] },
    },
  },
  fact(document) {
    const nested = document?.querySelectorAll('[role="button"] button').length
    const cards = document?.querySelectorAll('[data-name-head]').length
    if (!cards) return ''
    return `${nested} buttons are nested inside the buttons of ${cards} photos`
  },
  builds: [
    { label: 'Before', branch: 'v1001', commit: '4d32408397d8c219f8b9357d0972f1a9790a6cd6' },
    {
      label: 'This PR',
      branch: 't3/gallery-file-names-folder-order-card',
      commit: '2c71aa5475e75ecd55957a8ddf27548a005e9358',
    },
  ],
}
