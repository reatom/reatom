export default {
  realPhotos: true,
  summary: 'Edit one photo, press Copy edits, select more photos, and press Paste edits.',
  note: 'Edit a photo, press C, select others, press V.',
  builds: [
    { label: 'Before', branch: 'feat/gallery-editing-crop', commit: 'b99982961811e4bb9ea3be7e347aa9f64d1361e7' },
    { label: 'This PR', branch: 'feat/gallery-editing-paste', commit: 'e551a0b14de5b13b1ac8fac8bbc011f4b381d3d9' },
  ],
}
