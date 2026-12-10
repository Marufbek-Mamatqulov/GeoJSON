import {
  Disc3, ListChecks, Link2, Layers, Brain, MapPinned, Search, Thermometer, Grid3x3,
  Scale, BarChartHorizontal, Puzzle, Compass, FolderKanban, History, Table2, TableProperties,
  Trophy, Plane, Ship, Lightbulb,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { Language } from '../../types';

export type MethodicId =
  | 'wheel' | 'quiz' | 'matchup' | 'flashcards' | 'memory' | 'diagram' | 'wordsearch'
  | 'hangman' | 'crossword' | 'truefalse' | 'rankorder' | 'unjumble' | 'alphabet' | 'groups'
  | 'timeline' | 'matrix' | 'filltable' | 'jeopardy' | 'around80' | 'geoduel' | 'zakovat';

type L3 = Record<Language, string>;

export interface MethodicGame {
  id: MethodicId;
  Icon: LucideIcon;
  /** Tailwind gradient for the icon tile */
  color: string;
  name: L3;
  desc: L3;
  /** Played by a whole class at the board (teams), not one learner */
  team?: boolean;
}

export const METHODIC_GAMES: MethodicGame[] = [
  { id: 'quiz',       Icon: ListChecks,        color: 'from-indigo-500 to-violet-600',  name: { uz: 'GeoViktorina', ru: 'ГеоВикторина', en: 'GeoQuiz' }, desc: { uz: "Tezkor ko'p variantli test o'yini", ru: 'Быстрый тест с выбором ответа', en: 'Fast multiple-choice challenge' } },
  { id: 'truefalse',  Icon: Scale,             color: 'from-emerald-500 to-teal-600',   name: { uz: 'Geodetektor', ru: 'Правда / Ложь', en: 'True / False' }, desc: { uz: "Tezkor hukm va 'Nega?' izohi", ru: 'Быстрый выбор с пояснением', en: 'Rapid choices with explanations' } },
  { id: 'matchup',    Icon: Link2,             color: 'from-sky-500 to-blue-600',       name: { uz: "Yerning tortishish kuchi", ru: 'Сопоставление', en: 'Match Up' }, desc: { uz: "Elementlarni to'g'ri juftliklarga bog'lang", ru: 'Соедините элементы в пары', en: 'Connect items into pairs' } },
  { id: 'flashcards', Icon: Layers,            color: 'from-cyan-500 to-sky-600',       name: { uz: 'Ikki qutb', ru: 'Флеш-карточки', en: 'Flash Cards' }, desc: { uz: 'Aylanuvchi ikki tomonlama kartalar', ru: 'Двусторонние карточки', en: 'Two-sided flipping cards' } },
  { id: 'memory',     Icon: Brain,             color: 'from-violet-500 to-purple-600',  name: { uz: 'Parallel va Meridian', ru: 'Параллель и Меридиан', en: 'Parallel & Meridian' }, desc: { uz: 'Yopiq kartalardan mos juftlarni toping', ru: 'Найдите пары среди закрытых карт', en: 'Find matching pairs of hidden cards' } },
  { id: 'diagram',    Icon: MapPinned,         color: 'from-teal-500 to-emerald-600',   name: { uz: 'Geolokatsiya', ru: 'Подпиши схему', en: 'Labelled Diagram' }, desc: { uz: "Xarita nuqtalariga to'g'ri nomlarni qo'ying", ru: 'Подпишите точки на карте', en: 'Label the pins on the map' } },
  { id: 'wordsearch', Icon: Search,            color: 'from-amber-500 to-orange-600',   name: { uz: 'Geokashfiyotlar', ru: 'Поиск слов', en: 'Wordsearch' }, desc: { uz: "Harflar jadvalidan yashirin so'zlarni toping", ru: 'Найдите слова в сетке букв', en: 'Find hidden words in the grid' } },
  { id: 'hangman',    Icon: Thermometer,       color: 'from-rose-500 to-red-600',       name: { uz: 'Global isish', ru: 'Глобальное потепление', en: 'Global Warming' }, desc: { uz: "So'zni toping — oq ayiqni qutqaring", ru: 'Угадайте слово — спасите медведя', en: 'Guess the word — save the bear' } },
  { id: 'crossword',  Icon: Grid3x3,           color: 'from-slate-500 to-zinc-600',     name: { uz: 'Geokrossvord', ru: 'Кроссворд', en: 'Crossword' }, desc: { uz: "Savollar asosida kataklarni to'ldiring", ru: 'Заполните клетки по вопросам', en: 'Fill the grid from the clues' } },
  { id: 'rankorder',  Icon: BarChartHorizontal,color: 'from-orange-500 to-amber-600',   name: { uz: 'Georeyting', ru: 'Георейтинг', en: 'GeoRanking' }, desc: { uz: "Obyektlarni to'g'ri tartibda joylang", ru: 'Расставьте объекты по порядку', en: 'Put objects in the right order' } },
  { id: 'unjumble',   Icon: Puzzle,            color: 'from-pink-500 to-rose-600',      name: { uz: 'Pangeya', ru: 'Собери фразу', en: 'Unjumble' }, desc: { uz: "Aralash bo'laklardan to'g'ri gap yig'ing", ru: 'Соберите фразу из частей', en: 'Rebuild the sentence' } },
  { id: 'alphabet',   Icon: Compass,           color: 'from-lime-500 to-green-600',     name: { uz: 'Kompasli Alifbo', ru: 'Компасный алфавит', en: 'Compass Alphabet' }, desc: { uz: "Harflar bo'yicha tezkor savol-javob", ru: 'Вопросы по буквам алфавита', en: 'Letter-by-letter quick questions' } },
  { id: 'groups',     Icon: FolderKanban,      color: 'from-blue-500 to-indigo-600',    name: { uz: 'Geoklassifikatsiya', ru: 'Геоклассификация', en: 'Geoclassification' }, desc: { uz: 'Kartochkalarni mos toifalarga saralang', ru: 'Распределите по категориям', en: 'Sort cards into categories' } },
  { id: 'timeline',   Icon: History,           color: 'from-yellow-500 to-amber-600',   name: { uz: 'Geoxronologiya', ru: 'Лента времени', en: 'Time Line' }, desc: { uz: 'Voqealarni xronologik tartibda joylang', ru: 'Расставьте события по времени', en: 'Order events chronologically' } },
  { id: 'matrix',     Icon: Table2,            color: 'from-fuchsia-500 to-pink-600',   name: { uz: 'Moslik matritsasi', ru: 'Матрица соответствий', en: 'Matching Matrix' }, desc: { uz: "Qator va ustun kesishmasida to'g'ri moslik", ru: 'Отметьте верные пересечения', en: 'Mark the right intersections' } },
  { id: 'filltable',  Icon: TableProperties,   color: 'from-emerald-500 to-green-600',  name: { uz: 'Geotizim', ru: 'Геосистема', en: 'Geosystem' }, desc: { uz: "Bo'sh kataklarni so'zlar bankidan to'ldiring", ru: 'Заполните пропуски из банка слов', en: 'Fill blanks from the word bank' } },
  { id: 'wheel',      Icon: Disc3,             color: 'from-red-500 to-orange-500',     name: { uz: 'Aylanadigan Yer', ru: 'Вращение Земли', en: 'Spin the Earth' }, desc: { uz: "G'ildirakni aylantiring va savolga javob bering", ru: 'Крутите колесо и отвечайте', en: 'Spin the wheel and answer' }, team: true },
  { id: 'jeopardy',   Icon: Trophy,            color: 'from-amber-400 to-yellow-600',   name: { uz: 'GeoJeopardy', ru: 'GeoJeopardy', en: 'GeoJeopardy' }, desc: { uz: 'Jamoaviy viktorina taxtasi', ru: 'Командная викторина', en: 'Team quiz board' }, team: true },
  { id: 'around80',   Icon: Plane,             color: 'from-sky-500 to-cyan-600',       name: { uz: "Dunyo bo'ylab 80 kun", ru: 'Вокруг света за 80 дней', en: '80 Days Around the World' }, desc: { uz: "Zar tashlab, savollarga javob berib sayohat qiling", ru: 'Бросайте кубик и путешествуйте', en: 'Roll the dice and travel' } },
  { id: 'geoduel',    Icon: Ship,              color: 'from-blue-500 to-cyan-600',      name: { uz: 'Geograflar dueli', ru: 'Дуэль географов', en: "Geographers' Duel" }, desc: { uz: 'Ikki jamoa arqon tortishuvi', ru: 'Перетягивание каната двух команд', en: 'Two-team tug of war' }, team: true },
  { id: 'zakovat',    Icon: Lightbulb,         color: 'from-violet-500 to-indigo-600',  name: { uz: 'Zakovat: Geografik Arena', ru: 'Заковат: Гео-арена', en: 'Zakovat: Geo Arena' }, desc: { uz: 'Mantiqiy savollar va geografik blits', ru: 'Логические вопросы и блиц', en: 'Logic riddles and blitz' }, team: true },
];

export const GAME_BY_ID = Object.fromEntries(METHODIC_GAMES.map(g => [g.id, g])) as Record<MethodicId, MethodicGame>;

// ── UI strings ──────────────────────────────────────────────────────────────
const STR = {
  title:        { uz: "Geografik metodik o'yinlar", ru: 'Географические методические игры', en: 'Methodical geography games' },
  subtitle:     { uz: "Darsda va uyda o'ynash uchun 21 ta interaktiv o'yin. O'qituvchi o'z savollarini kiritib, havola orqali o'quvchilarga yuborishi mumkin.", ru: '21 интерактивная игра для урока и дома. Учитель может ввести свои вопросы и отправить ссылку ученикам.', en: '21 interactive games for class and home. Teachers can add their own questions and send a link to students.' },
  play:         { uz: "O'ynash", ru: 'Играть', en: 'Play' },
  edit:         { uz: 'Savollarni tahrirlash', ru: 'Редактировать вопросы', en: 'Edit questions' },
  share:        { uz: 'Havola yuborish', ru: 'Отправить ссылку', en: 'Send link' },
  back:         { uz: "O'yinlar ro'yxati", ru: 'Список игр', en: 'All games' },
  restart:      { uz: 'Qaytadan', ru: 'Заново', en: 'Restart' },
  check:        { uz: 'Tekshirish', ru: 'Проверить', en: 'Check' },
  next:         { uz: 'Keyingi', ru: 'Далее', en: 'Next' },
  finish:       { uz: 'Yakunlash', ru: 'Завершить', en: 'Finish' },
  correct:      { uz: "To'g'ri!", ru: 'Верно!', en: 'Correct!' },
  wrong:        { uz: 'Xato', ru: 'Ошибка', en: 'Wrong' },
  answer:       { uz: 'Javob', ru: 'Ответ', en: 'Answer' },
  showAnswer:   { uz: "Javobni ko'rsatish", ru: 'Показать ответ', en: 'Show answer' },
  true_:        { uz: "To'g'ri", ru: 'Правда', en: 'True' },
  false_:       { uz: "Noto'g'ri", ru: 'Ложь', en: 'False' },
  done:         { uz: "O'yin yakunlandi!", ru: 'Игра завершена!', en: 'Game complete!' },
  result:       { uz: 'Natija', ru: 'Результат', en: 'Result' },
  time:         { uz: 'Vaqt', ru: 'Время', en: 'Time' },
  mistakes:     { uz: 'Xatolar', ru: 'Ошибки', en: 'Mistakes' },
  playAgain:    { uz: "Qayta o'ynash", ru: 'Играть снова', en: 'Play again' },
  shareResult:  { uz: 'Natijani ulashish', ru: 'Поделиться результатом', en: 'Share result' },
  sharedBanner: { uz: "Sizga tayyor o'yin yuborildi", ru: 'Вам отправили готовую игру', en: 'A ready-made game was sent to you' },
  customBadge:  { uz: 'Sizning savollaringiz', ru: 'Ваши вопросы', en: 'Your questions' },
  teamBadge:    { uz: 'Jamoaviy', ru: 'Командная', en: 'Team' },
  teamCount:    { uz: 'Nechta jamoa o\'ynaydi?', ru: 'Сколько команд играет?', en: 'How many teams are playing?' },
  save:         { uz: 'Saqlash', ru: 'Сохранить', en: 'Save' },
  cancel:       { uz: 'Bekor qilish', ru: 'Отмена', en: 'Cancel' },
  reset:        { uz: 'Standart savollarga qaytarish', ru: 'Вернуть стандартные', en: 'Restore defaults' },
  format:       { uz: 'Yozish tartibi', ru: 'Формат', en: 'Format' },
  editError:    { uz: "Kamida bitta to'g'ri qator kiriting", ru: 'Введите хотя бы одну правильную строку', en: 'Enter at least one valid line' },
  shareTitle:   { uz: "O'yinni o'quvchilarga yuborish", ru: 'Отправить игру ученикам', en: 'Send the game to students' },
  shareDesc:    { uz: "Havolani ochgan o'quvchida aynan shu savollar bilan o'yin darhol boshlanadi.", ru: 'По ссылке игра сразу откроется с этими вопросами.', en: 'The link opens the game straight away with these questions.' },
  linkTooLong:  { uz: "Diqqat: savollar ko'p bo'lgani uchun havola uzun — Telegram/WhatsApp'da yaxshi ishlaydi.", ru: 'Ссылка длинная из‑за большого числа вопросов — лучше отправлять в Telegram/WhatsApp.', en: 'Long link because of many questions — Telegram/WhatsApp handle it fine.' },
  teamA:        { uz: '1-jamoa', ru: 'Команда 1', en: 'Team 1' },
  teamB:        { uz: '2-jamoa', ru: 'Команда 2', en: 'Team 2' },
  turn:         { uz: 'Navbat', ru: 'Ход', en: 'Turn' },
  spin:         { uz: 'Aylantirish', ru: 'Крутить', en: 'Spin' },
  roll:         { uz: 'Zar tashlash', ru: 'Бросить кубик', en: 'Roll dice' },
  points:       { uz: 'ball', ru: 'балл.', en: 'pts' },
  pack:         { uz: "Savollar to'plami", ru: 'Набор вопросов', en: 'Question pack' },
  start:        { uz: 'Boshlash', ru: 'Начать', en: 'Start' },
  hint:         { uz: 'Yordam', ru: 'Подсказка', en: 'Hint' },
  skip:         { uz: "O'tkazish", ru: 'Пропустить', en: 'Skip' },
  remaining:    { uz: 'qoldi', ru: 'осталось', en: 'left' },
  flip:         { uz: "Kartani aylantirish uchun bosing", ru: 'Нажмите, чтобы перевернуть', en: 'Tap to flip' },
  knew:         { uz: 'Bilardim', ru: 'Знал', en: 'Knew it' },
  didntKnow:    { uz: 'Bilmasdim', ru: 'Не знал', en: "Didn't know" },
  why:          { uz: 'Nega?', ru: 'Почему?', en: 'Why?' },
  typeAnswer:   { uz: 'Javobni yozing…', ru: 'Введите ответ…', en: 'Type the answer…' },
  correctTeam:  { uz: "To'g'ri javob berdi", ru: 'Ответили верно', en: 'Answered correctly' },
  nobody:       { uz: 'Hech kim', ru: 'Никто', en: 'Nobody' },
  winner:       { uz: "G'olib", ru: 'Победитель', en: 'Winner' },
  draw:         { uz: 'Durrang', ru: 'Ничья', en: 'Draw' },
  dragHint:     { uz: 'Elementni tanlang, keyin joyini bosing', ru: 'Выберите элемент, затем место', en: 'Pick an item, then its place' },
} satisfies Record<string, L3>;

export type MKey = keyof typeof STR;
export const mt = (lang: Language, k: MKey) => STR[k][lang] ?? STR[k].uz;
