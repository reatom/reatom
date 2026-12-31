export default {
  realPhotos: true,
  summary: 'Edit one photo, press Copy edits, select more photos, and press Paste edits.',
  note: 'Edit a photo, press C, select others, press V.',
  builds: [
    { label: 'Before', branch: 'feat/gallery-editing-crop', commit: '3dd03e6ed3b3879d49c0a4a005b386ee9ec1d4dc' },
    { label: 'This PR', branch: 'feat/gallery-editing-paste', commit: 'cbbca61f15021b6cffdf3f7aeede0d70276133a8' },
  ],
}
