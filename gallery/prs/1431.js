export default {
  summary: 'The gallery looks the same. Compare the number of atoms for each image. It includes every atom with the name of an image, so it is a little higher than in the pull request.',
  showAtoms: true,
  builds: [
    { label: 'Before', branch: 'v1001', commit: 'd157da45f1f3f94a42cbf1d0df1fb9178b3c4587' },
    { label: 'This PR', branch: 't3/hill-climb-gallery-memory', commit: 'eae0df185b7641c1e2b09bf3e0208562a4de4061' },
  ],
}
