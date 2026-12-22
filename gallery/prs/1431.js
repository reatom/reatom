export default {
  summary: 'The gallery looks the same. Compare the number of atoms for each image. It includes every atom with the name of an image, so it is a little higher than in the pull request.',
  showAtoms: true,
  builds: [
    { label: 'Before', branch: 'v1001', commit: '4d32408397d8c219f8b9357d0972f1a9790a6cd6' },
    { label: 'This PR', branch: 't3/hill-climb-gallery-memory', commit: '678f6e58e616daaeaff64102b94dee1a9db27c92' },
  ],
}
