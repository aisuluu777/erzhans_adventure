// Кто может говорить в диалогах ("speaker" в JSON) и как он выглядит.
// sprite — лист из public/assets/characters (по нему же вырезается портрет для окна диалога);
// portrait — отдельный лист портрета из 3 кадров: обычный, говорит, моргает.
export const SPEAKERS = {
  erzhan: { name: 'Эржан', sprite: 'erzhan' },
  narrator: { name: 'Рассказчица', sprite: 'storyteller', portrait: 'narrator_portrait' },
  alibek: { name: 'Алибек', sprite: 'alibek' },
  elhan: { name: 'Эльхан', sprite: 'elhan' },
  gulmyrza: { name: 'Гульмырза', sprite: 'gulmyrza' },
  sanayat: { name: 'Санаят', sprite: 'sanayat' },
  ramazan: { name: 'Рамазан', sprite: 'ramazan' },
  levi: { name: 'Леви', sprite: 'levi' },
  spiderman: { name: 'Человек-паук', sprite: 'spiderman' },
  friends: { name: 'Все вместе' },
};
