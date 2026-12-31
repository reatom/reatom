export default {
  realPhotos: true,
  summary: 'Open the sample photos, open one, and press E.',
  note: 'Open a photo and press E.',
  builds: [
    { label: 'Before', branch: 'v1001', commit: '9fb1345891fb133d290d483fddd3f4480e3987b9' },
    { label: 'This PR', branch: 'feat/gallery-editing-light', commit: '036677a1f7cbe30af4090985d128a03a0efb0fb3' },
  ],
}
