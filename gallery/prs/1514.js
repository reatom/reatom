export default {
  realPhotos: true,
  summary: 'Open the sample photos, open one, press E, and choose Crop.',
  note: 'Open a photo, press E, choose Crop.',
  builds: [
    { label: 'Before', branch: 'feat/gallery-editing-light', commit: 'ceeda81154dbd1f6812188154a8dac6eb8c536a9' },
    { label: 'This PR', branch: 'feat/gallery-editing-crop', commit: 'f3e2329d4f90c3f4b55f53f296e0330aa9f68843' },
  ],
}
