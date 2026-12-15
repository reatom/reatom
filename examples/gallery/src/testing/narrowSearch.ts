type Step = void | Promise<void>

export type Filters = {
  searchFor(query: string): Step
  toggleType(type: 'PNG' | 'AVIF'): Step
  seeOnlyFiles(...names: string[]): Step
}

export const title = 'Changing file types preserves the filename search'

export async function narrowSearch(I: Filters) {
  await I.searchFor('GREEN')
  await I.seeOnlyFiles('green.avif', 'green.png')

  await I.toggleType('PNG')
  await I.seeOnlyFiles('green.png')

  await I.toggleType('PNG')
  await I.seeOnlyFiles('green.avif', 'green.png')
}
