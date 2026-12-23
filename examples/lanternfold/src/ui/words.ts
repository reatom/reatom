const en = {
  play: 'Play',
  next: 'Next lantern',
  again: 'Play again',
  lanterns: 'Lanterns',
  sound: 'Sound',
  peek: 'Look behind the trick',
  peekOn: 'And this is how it really is!',
  restart: 'Start again',
  help: 'Help',
  back: 'Back',
  closed: 'still dark',
  story: 'The moon went out. Pim lights the lanterns, one by one.',
  end: 'The moon is awake. Thank you, Pim!',
}
const ru: typeof en = {
  play: 'Играть',
  next: 'Следующий фонарь',
  again: 'Сыграть ещё раз',
  lanterns: 'Фонари',
  sound: 'Звук',
  peek: 'Заглянуть за фокус',
  peekOn: 'А на самом деле — вот так!',
  restart: 'Начать заново',
  help: 'Подсказка',
  back: 'Назад',
  closed: 'пока темно',
  story: 'Луна погасла. Пим зажигает фонари, один за другим.',
  end: 'Луна проснулась. Спасибо, Пим!',
}

export const language = /^(ru|be|uk|kk)/i.test(navigator.language) ? 'ru' : 'en'
export const words = language === 'ru' ? ru : en
