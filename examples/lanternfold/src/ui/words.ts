/**
 * Names of the buttons for a screen reader. Nothing of this is ever drawn: the
 * picture has to tell everything. So they are short and literal.
 */
export const labels = {
  en: {
    play: 'Play',
    next: 'Next level',
    levels: 'Levels',
    level: 'Level',
    locked: 'locked',
    done: 'done',
    sound: 'Sound',
    peek: 'Show from the side',
    restart: 'Restart',
    help: 'Hint',
    back: 'Back',
  },
  ru: {
    play: 'Играть',
    next: 'Следующий уровень',
    levels: 'Уровни',
    level: 'Уровень',
    locked: 'закрыт',
    done: 'пройден',
    sound: 'Звук',
    peek: 'Показать сбоку',
    restart: 'Заново',
    help: 'Подсказка',
    back: 'Назад',
  },
}

export const words =
  labels[/^(ru|be|uk|kk)/i.test(navigator.language) ? 'ru' : 'en']
