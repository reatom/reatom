export default {
  realPhotos: true,
  summary: 'Open the sample photos, open one, press E, and choose Crop.',
  note: 'Open a photo, press E, choose Crop.',
  builds: [
    { label: 'Before', branch: 'feat/gallery-editing-light', commit: 'ef1920e3530fa59647ebb08830553eeba9cee330' },
    { label: 'This PR', branch: 'feat/gallery-editing-crop', commit: 'b99982961811e4bb9ea3be7e347aa9f64d1361e7' },
  ],
}
