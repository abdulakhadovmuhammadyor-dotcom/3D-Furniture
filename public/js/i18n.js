// Переводы интерфейса: русский и узбекский (латиница).

const dict = {
  ru: {
    title: 'Мебель на заказ: планировщик комнаты',
    room: 'Комната',
    width: 'Ширина, см',
    length: 'Длина, см',
    height: 'Высота, см',
    person: 'Человек',
    personHeight: 'Ваш рост, см',
    personHint: 'Рост задаёт высоту камеры и угол обзора в 3D-виде.',
    window: 'Окно',
    windowPanel: 'Окно',
    windowWall: 'Стена окна',
    winWallTop: 'Верхняя',
    winWallBottom: 'Нижняя',
    winWallLeft: 'Левая',
    winWallRight: 'Правая',
    windowOffset: 'Положение вдоль стены, см',
    windowWidth: 'Ширина окна, см',
    windowHeight: 'Высота окна, см',
    windowHint: 'Окно можно двигать вдоль стены. Сквозь него виден пейзаж, а днём в комнату идёт солнечный свет.',
    windowSet: 'Окно: положение {offset} см вдоль стены.',
    toNight: 'Ночь',
    toDay: 'День',
    height3d: 'Рост {cm} см — камера 3D на уровне глаз.',
    personHeightSet: 'Рост {cm} см учтён: камера 3D на этой высоте.',
    rotateHint3d: 'Поворот: кнопки «Повернуть 90°», «Повернуть 180°» или «Повернуть 270°», или клавиша R.',
    apply: 'Применить',
    addFurniture: 'Добавить мебель',
    category: 'Категория',
    allCategories: 'Все категории',
    cat_sofas: 'Диваны',
    cat_armchairs: 'Кресла',
    cat_chairs: 'Стулья и табуреты',
    cat_beds: 'Кровати',
    cat_mattresses: 'Матрасы',
    cat_daybeds: 'Тахты и софы',
    cat_wardrobes: 'Шкафы',
    cat_dressers: 'Комоды и тумбы',
    cat_shelving: 'Стеллажи и полки',
    cat_sideboards: 'Серванты, буфеты и витрины',
    cat_tables: 'Столы',
    item: 'Предмет',
    add: 'Добавить',
    selected: 'Выбранный предмет',
    noSelection: 'Нажмите на предмет на плане, чтобы выбрать его.',
    rotate90: 'Повернуть 90°',
    rotate180: 'Повернуть 180°',
    rotate270: 'Повернуть 270°',
    findPlace: 'Найти место',
    delete: 'Удалить',
    items: 'Мебель в комнате',
    empty: 'Пока ничего не добавлено.',
    hint: 'Перетаскивайте мебель мышью. R — поворот на 90°, стрелки — сдвиг на 1 см (Shift — на 10 см), Delete — удалить.',
    cm: 'см',
    position: 'Позиция: x = {x} см, y = {y} см',
    wall_left: 'выходит за левую стену на {cm} см',
    wall_right: 'выходит за правую стену на {cm} см',
    wall_top: 'выходит за верхнюю стену на {cm} см',
    wall_bottom: 'выходит за нижнюю стену на {cm} см',
    overlap: 'пересекается с предметом «{name}»',
    tooHigh: 'не проходит по высоте: выше потолка на {cm} см',
    problems: '«{name}»: {reasons}',
    dropReverted: 'Сюда ставить нельзя — «{name}»: {reasons}. Предмет возвращён на последнее допустимое место.',
    rotateBlocked: 'Повернуть нельзя — «{name}»: {reasons}.',
    moveBlocked: 'Сдвинуть нельзя — «{name}»: {reasons}.',
    placed: '«{name}» поставлен на свободное место: x = {x} см, y = {y} см{rotated}.',
    placedRotated: ', с поворотом на {deg}°',
    alreadyOk: '«{name}» уже стоит на допустимом месте.',
    noPlace: 'Для «{name}» нет места. Не хватает: {parts}.',
    byWidth: '{cm} см по ширине комнаты',
    byLength: '{cm} см по длине комнаты',
    byHeight: '{cm} см по высоте',
    added: '«{name}» добавлен в комнату.',
    deleted: '«{name}» удалён.',
    roomUpdated: 'Размеры комнаты обновлены.',
    roomHasErrors: 'Размеры комнаты обновлены. Предметы с ошибками выделены красным: {list}',
    badNumber: '«{field}»: введите целое число от {min} до {max}.',
    catalogError: 'Не удалось загрузить каталог мебели.',
    dims: '{w} × {l} × {h} см',
    view3d: '3D вид',
    overview: 'Обзор',
    enterRoom: 'Войти в комнату',
    close3d: 'Закрыть (Esc)',
    clickToLook: 'Нажмите, чтобы управлять взглядом мышью',
    help3dOverview: 'Мышь — вращать комнату, колесо — приблизить/отдалить. Нажмите на мебель, чтобы выбрать её, R — повернуть на 90°, N — день/ночь. Кнопки «Повернуть 90°», «Повернуть 180°» и «Повернуть 270°» — выбрать нужный угол. Кнопка «Окно» двигает окно прямо в сцене. «Войти в комнату» — прогулка внутри.',
    help3dWalk: 'W A S D или стрелки — идти, мышь — смотреть, Shift — быстрее, Esc — отпустить мышь.',
    noWebgl: 'Браузер не поддерживает WebGL — 3D вид недоступен.',
  },
  uz: {
    title: 'Buyurtma mebel: xona rejalashtiruvchisi',
    room: 'Xona',
    width: 'Eni, sm',
    length: 'Uzunligi, sm',
    height: 'Balandligi, sm',
    person: 'Inson',
    personHeight: "Bo'yingiz, sm",
    personHint: "Bo'y balandligi 3D ko'rinishda kamera balandligi va ko'rish burchagini belgilaydi.",
    window: 'Deraza',
    windowPanel: 'Deraza',
    windowWall: 'Deraza devori',
    winWallTop: 'Yuqori',
    winWallBottom: 'Pastki',
    winWallLeft: 'Chap',
    winWallRight: "O'ng",
    windowOffset: "Devor bo'ylab joylashuvi, sm",
    windowWidth: 'Deraza eni, sm',
    windowHeight: 'Deraza balandligi, sm',
    windowHint: "Derazani devor bo'ylab surish mumkin. Undan manzara ko'rinadi, kunduzi xonaga quyosh nuri tushadi.",
    windowSet: 'Deraza: devor bo\'ylab {offset} sm.',
    toNight: 'Tun',
    toDay: 'Kun',
    height3d: "Bo'yingiz {cm} sm — 3D kamera ko'z balandligida.",
    personHeightSet: "Bo'yingiz {cm} sm hisobga olindi: 3D kamera shu balandlikda.",
    rotateHint3d: "Burish: «90° burish», «180° burish» yoki «270° burish» tugmalari yoki R klavishi.",
    apply: "Qo'llash",
    addFurniture: "Mebel qo'shish",
    category: 'Kategoriya',
    allCategories: 'Barcha kategoriyalar',
    cat_sofas: 'Divanlar',
    cat_armchairs: 'Kreslolar',
    cat_chairs: 'Stullar va taburetkalar',
    cat_beds: 'Karavotlar',
    cat_mattresses: 'Matraslar',
    cat_daybeds: 'Taxtalar va sofalar',
    cat_wardrobes: 'Shkaflar',
    cat_dressers: 'Komodlar va tumbalar',
    cat_shelving: 'Javonlar va polkalar',
    cat_sideboards: 'Servantlar, bufetlar va vitrinalar',
    cat_tables: 'Stollar',
    item: 'Buyum',
    add: "Qo'shish",
    selected: 'Tanlangan buyum',
    noSelection: 'Tanlash uchun rejadagi buyumni bosing.',
    rotate90: '90° burish',
    rotate180: '180° burish',
    rotate270: '270° burish',
    findPlace: 'Joy topish',
    delete: "O'chirish",
    items: 'Xonadagi mebel',
    empty: "Hali hech narsa qo'shilmagan.",
    hint: "Mebelni sichqoncha bilan suring. R — 90° burish, strelkalar — 1 sm ga surish (Shift — 10 sm), Delete — o'chirish.",
    cm: 'sm',
    position: 'Joylashuv: x = {x} sm, y = {y} sm',
    wall_left: 'chap devordan {cm} sm chiqib ketgan',
    wall_right: "o'ng devordan {cm} sm chiqib ketgan",
    wall_top: 'yuqori devordan {cm} sm chiqib ketgan',
    wall_bottom: 'pastki devordan {cm} sm chiqib ketgan',
    overlap: '«{name}» bilan kesishadi',
    tooHigh: "balandlik bo'yicha sig'maydi: shiftdan {cm} sm baland",
    problems: '«{name}»: {reasons}',
    dropReverted: "Bu yerga qo'yib bo'lmaydi — «{name}»: {reasons}. Buyum oxirgi ruxsat etilgan joyga qaytarildi.",
    rotateBlocked: "Burib bo'lmaydi — «{name}»: {reasons}.",
    moveBlocked: "Surib bo'lmaydi — «{name}»: {reasons}.",
    placed: "«{name}» bo'sh joyga qo'yildi: x = {x} sm, y = {y} sm{rotated}.",
    placedRotated: ", {deg}° ga burilgan holda",
    alreadyOk: '«{name}» allaqachon ruxsat etilgan joyda turibdi.',
    noPlace: "«{name}» uchun joy yo'q. Yetmaydi: {parts}.",
    byWidth: "xona eni bo'yicha {cm} sm",
    byLength: "xona uzunligi bo'yicha {cm} sm",
    byHeight: "balandlik bo'yicha {cm} sm",
    added: "«{name}» xonaga qo'shildi.",
    deleted: "«{name}» o'chirildi.",
    roomUpdated: "Xona o'lchamlari yangilandi.",
    roomHasErrors: "Xona o'lchamlari yangilandi. Xatoli buyumlar qizil rangda: {list}",
    badNumber: "«{field}»: {min} dan {max} gacha butun son kiriting.",
    catalogError: "Mebel katalogini yuklab bo'lmadi.",
    dims: '{w} × {l} × {h} sm',
    view3d: '3D ko\'rinish',
    overview: 'Umumiy ko\'rinish',
    enterRoom: 'Xonaga kirish',
    close3d: 'Yopish (Esc)',
    clickToLook: 'Sichqoncha bilan qarash uchun bosing',
    help3dOverview: "Sichqoncha — xonani aylantirish, g'ildirak — yaqinlashtirish/uzoqlashtirish. Mebelni bosib tanlang, R — 90° burish, N — kun/tun. Tugmalar «90° burish», «180° burish» va «270° burish» kerakli burchakni tanlash uchun. «Deraza» tugmasi derazani sahnada suradi. «Xonaga kirish» — ichkarida yurish.",
    help3dWalk: "W A S D yoki strelkalar — yurish, sichqoncha — qarash, Shift — tezroq, Esc — sichqonchani bo'shatish.",
    noWebgl: 'Brauzer WebGL ni qo\'llab-quvvatlamaydi — 3D ko\'rinish mavjud emas.',
  },
};

const STORAGE_KEY = 'planner-lang';

function loadLang() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved && dict[saved]) return saved;
  } catch { /* хранилище недоступно — язык по умолчанию */ }
  return 'ru';
}

let lang = loadLang();

export function getLang() {
  return lang;
}

export function setLang(next) {
  if (!dict[next]) return;
  lang = next;
  try { localStorage.setItem(STORAGE_KEY, next); } catch { /* не критично */ }
}

// t('overlap', { name: 'Диван' }) → строка с подставленными значениями
export function t(key, params = {}) {
  const text = dict[lang][key] ?? dict.ru[key] ?? key;
  return text.replace(/\{(\w+)\}/g, (m, k) => (k in params ? String(params[k]) : m));
}

// Перевод всех элементов с атрибутом data-i18n
export function applyStatic(root = document) {
  document.documentElement.lang = lang;
  document.title = t('title');
  root.querySelectorAll('[data-i18n]').forEach((el) => {
    el.textContent = t(el.dataset.i18n);
  });
}
