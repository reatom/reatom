import { createActor, type StoryContext } from 'kahraman'

/** One canvas, user event session and step trace per play, including replays. */
export function createGalleryActor(context: StoryContext) {
  const paced =
    import.meta.env.VITE_RECORD_STORY === '1' || !navigator.webdriver
  const I = createActor({ clickDelay: paced ? 350 : 0 })
  I.init(context)
  return I
}
