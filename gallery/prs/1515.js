export default {
  realPhotos: true,
  summary: 'Edit one photo, press Copy edits, select more photos, and press Paste edits.',
  note: 'Edit a photo, press C, select others, press V.',
  builds: [
    { label: 'Before', branch: 'feat/gallery-editing-crop', commit: 'f3e2329d4f90c3f4b55f53f296e0330aa9f68843' },
    { label: 'This PR', branch: 'feat/gallery-editing-paste', commit: '6ff41ecc2b71870b9c18fac6a72ad17110337003' },
  ],
}
