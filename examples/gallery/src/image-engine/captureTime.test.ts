import { expect, test } from 'vitest'

import { captureTime } from './captureTime'

test('capture time respects original offsets, burst subseconds and unknown time zones', () => {
  const exif = { 'Date Time Original': '2024:02:29 21:00:00' }
  const time = Date.UTC(2024, 1, 29, 21)
  expect(captureTime(exif)).toBe(time)
  expect(
    captureTime({
      ...exif,
      'Sub Sec Time Original': '052',
      'Offset Time Original': '+05:30',
    }),
  ).toBe(time - 330 * 60000 + 52)
  expect(
    captureTime({
      ...exif,
      'Sub Sec Time Original': '7',
      'Offset Time Original': '-01:30',
    }),
  ).toBe(time + 90 * 60000 + 700)
  expect(captureTime({ ...exif, 'Sub Sec Time Original': '00025' })).toBe(
    time + 0.25,
  )
  expect(
    captureTime({ 'Date Time Original': '2023:02:29 21:00:00' }),
  ).toBeNull()
  expect(
    captureTime({ 'Date Time Original': '0000:00:00 00:00:00' }),
  ).toBeNull()
  expect(captureTime(null)).toBeNull()
})
