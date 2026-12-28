export default {
  realPhotos: true,
  summary: 'Open the sample photos, open one, and press E.',
  note: 'Open a photo and press E.',
  builds: [
    { label: 'Before', branch: 'v1001', commit: 'd157da45f1f3f94a42cbf1d0df1fb9178b3c4587' },
    { label: 'This PR', branch: 'feat/gallery-editing-light', commit: 'ceeda81154dbd1f6812188154a8dac6eb8c536a9' },
  ],
}
