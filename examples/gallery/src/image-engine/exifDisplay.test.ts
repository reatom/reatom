import { expect, test } from 'vitest'

import { buildGpsMapsUrl, formatGpsCoordinateParts } from './exifDisplay'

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
