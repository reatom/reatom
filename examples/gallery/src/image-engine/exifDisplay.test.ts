import { expect, test } from 'vitest'

import {
  buildCameraHudRows,
  formatGpsAltitude,
  buildGpsMapsUrl,
  formatGpsCoordinateParts,
} from './exifDisplay'

test('camera GPS fractions keep sub-minute precision in details and map links', () => {
  const latitude = '12, 15500000/1000000, 0'
  const longitude = '34/1 12/1 9/4'
  expect(formatGpsCoordinateParts(latitude)).toBe("12° 15' 30.000000''")
  expect(formatGpsCoordinateParts(longitude)).toBe("34° 12' 2.250000''")
  expect(
    buildGpsMapsUrl({
      'GPS Latitude': latitude,
      'GPS Longitude': longitude,
      'GPS Latitude Ref': 'S',
      'GPS Longitude Ref': 'W',
    }),
  ).toContain("S+12°+15'+30.000000''+W+34°+12'+2.250000''")
  expect(formatGpsCoordinateParts('12, 1/0, 0')).toBe('12, 1/0, 0')
})

const coordinates = {
  'GPS Latitude': '12, 0, 0',
  'GPS Longitude': '34, 0, 0',
  'GPS Latitude Ref': 'S',
  'GPS Longitude Ref': 'W',
}

test.each([
  ['GPS Latitude Ref', ''],
  ['GPS Longitude Ref', ''],
  ['GPS Latitude Ref', 'E'],
  ['GPS Longitude Ref', 'N'],
  ['GPS Latitude', '90, 0, 1'],
  ['GPS Longitude', '181'],
  ['GPS Longitude', '180, 1, 0'],
  ['GPS Latitude', '10, 60, 0'],
  ['GPS Latitude', '10, 0, 60'],
  ['GPS Latitude', '12, 1/0, 0'],
  ['GPS Latitude', '12, /1, 0'],
  ['GPS Latitude', '-1'],
  ['GPS Latitude', ''],
  ['GPS Latitude', '12&other=1'],
])('rejects invalid %s %s in HUD and maps', (tag, value) => {
  const exif = { ...coordinates, [tag]: value }
  expect(buildGpsMapsUrl(exif)).toBe('')
  expect(buildCameraHudRows(exif)).toEqual([])
})

test('incomplete GPS has no assumed hemisphere', () => {
  expect(buildGpsMapsUrl({ 'GPS Latitude': '1', 'GPS Longitude': '2' })).toBe(
    '',
  )
})

test('normalizes valid refs and handles pole and dateline boundaries', () => {
  const exif = {
    'GPS Latitude': '90',
    'GPS Longitude': '180',
    'GPS Latitude Ref': ' s ',
    'GPS Longitude Ref': 'w',
  }
  expect(buildCameraHudRows(exif)).toEqual([
    { label: 'GPS', value: 'S 90°, W 180°', href: buildGpsMapsUrl(exif) },
  ])
  expect(buildGpsMapsUrl(exif)).toContain('S+90°+W+180°')
  expect(formatGpsCoordinateParts('12 59 59.9999999')).toBe("13° 0' 0.000000''")
})

test('altitude needs a valid reference and magnitude', () => {
  for (const [ref, expected] of [
    ['0', '1.5 m'],
    ['1', '-1.5 m'],
    ['2', '1.5 m'],
    ['3', '-1.5 m'],
    ['4', ''],
  ]) {
    expect(
      formatGpsAltitude({ 'GPS Altitude Ref': ref, 'GPS Altitude': '3/2' }),
    ).toBe(expected)
  }
  expect(formatGpsAltitude({ 'GPS Altitude': '5' })).toBe('')
  expect(
    formatGpsAltitude({ 'GPS Altitude Ref': '0', 'GPS Altitude': '5/0' }),
  ).toBe('')
})
