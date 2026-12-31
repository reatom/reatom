export default {
  realPhotos: true,
  summary: 'Open the sample photos, open one, press E, and choose Crop.',
  note: 'Open a photo, press E, choose Crop.',
  builds: [
    { label: 'Before', branch: 'feat/gallery-editing-light', commit: '036677a1f7cbe30af4090985d128a03a0efb0fb3' },
    { label: 'This PR', branch: 'feat/gallery-editing-crop', commit: '3dd03e6ed3b3879d49c0a4a005b386ee9ec1d4dc' },
  ],
}
