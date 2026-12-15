export const publishedExamples = [
  'lens-calculator',
  'gallery',
  'chat',
  'winamp',
] as const

export type PublishedExample = (typeof publishedExamples)[number]
