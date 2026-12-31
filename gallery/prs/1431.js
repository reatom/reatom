export default {
  summary: 'The gallery looks the same. Compare the number of atoms for each image. It includes every atom with the name of an image, so it is a little higher than in the pull request.',
  showAtoms: true,
  builds: [
    { label: 'Before', branch: 'v1001', commit: '9fb1345891fb133d290d483fddd3f4480e3987b9' },
    { label: 'This PR', branch: 't3/hill-climb-gallery-memory', commit: 'a0f898024ed9bcc07334b61e594deb26a46739ae' },
  ],
}
