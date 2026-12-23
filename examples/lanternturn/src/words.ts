import { language, words as shared } from '../../lanternfold/src/ui/words.ts'

const own = {
  en: {
    story: 'The roads fell apart. Look from the right side, and Pim can walk.',
    end: 'All lanterns burn. Thank you for looking!',
    apart: 'And this is how far apart it really is!',
  },
  ru: {
    story: 'Дороги распались. Посмотри с нужной стороны, и Пим пройдёт.',
    end: 'Все фонари горят. Спасибо, что смотришь!',
    apart: 'А на самом деле — вот как всё далеко!',
  },
}
export { language }
export const words = { ...shared, ...own[language] }
