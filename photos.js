// Generated landscapes, so the page needs no image files. They are plain SVG.
const scenes = [
  ['dune', 'Dune at noon', 'Warm sand and one small cloud.', '#ffd9a0', '#ff9e6d', '#c8553d', '#fff3d6', 0.3, 0.72],
  ['fjord', 'Quiet fjord', 'Cold water before the first boat.', '#cfe8ef', '#7fb7c9', '#1f4e5f', '#ffffff', 0.7, 0.3],
  ['dusk', 'Dusk ridge', 'The last light behind the hills.', '#40305e', '#c2577a', '#1c1430', '#ffcf8b', 0.5, 0.52],
  ['moss', 'Moss valley', 'Rain stopped five minutes ago.', '#e3f0c9', '#8cb873', '#2f5233', '#fffbe0', 0.22, 0.28],
  ['ember', 'Ember coast', 'Red cliffs and a slow evening.', '#ffb08a', '#e4572e', '#5b1a18', '#ffe9c9', 0.66, 0.4],
  ['polar', 'Polar night', 'A green sky above the ice.', '#0b1e3b', '#1f8a80', '#071226', '#d9fff1', 0.78, 0.22],
  ['lilac', 'Lilac fields', 'Four rows of flowers to the horizon.', '#f4dcf5', '#b48bd6', '#5a3a86', '#fff6dd', 0.36, 0.34],
  ['harbor', 'Blue harbor', 'Morning fog leaves the bay.', '#dfe7f5', '#6f8fd0', '#22356b', '#fff1cf', 0.58, 0.3],
]

const hill = (seed, base, height) => {
  let d = `M0 900V${base}`
  for (let x = 0; x <= 1200; x += 60) {
    const y = base - height * (0.5 + 0.5 * Math.sin(x / 190 + seed) * Math.cos(x / 310 + seed * 2.3))
    d += `L${x} ${y.toFixed(0)}`
  }
  return `${d}V900Z`
}

export const photos = scenes.map(([id, title, text, top, mid, dark, sun, sx, sy], i) => {
  const layers = [0, 1, 2, 3]
    .map((n) => `<path d="${hill(i * 1.7 + n * 2.1, 560 + n * 95, 210 - n * 32)}" fill="${dark}" opacity="${0.28 + n * 0.24}"/>`)
    .join('')
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="900" viewBox="0 0 1200 900"><defs><linearGradient id="g" x2="0" y2="1"><stop stop-color="${top}"/><stop offset=".75" stop-color="${mid}"/></linearGradient></defs><rect width="1200" height="900" fill="url(#g)"/><circle cx="${sx * 1200}" cy="${sy * 900}" r="150" fill="${sun}" opacity=".25"/><circle cx="${sx * 1200}" cy="${sy * 900}" r="92" fill="${sun}"/>${layers}</svg>`
  return { id, title, text, src: `data:image/svg+xml,${encodeURIComponent(svg)}` }
})
