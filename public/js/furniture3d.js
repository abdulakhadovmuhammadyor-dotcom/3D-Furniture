// 3D-модели мебели из простых коробок (без DOM и WebGL — чистые данные).
// Мировые оси: X — ширина комнаты, Z — длина комнаты (ось Y плана), Y — вверх.
// Коробка: { x0, y0, z0, x1, y1, z1, color: [r, g, b] }, всё в см.
// Модель всегда лежит внутри габарита предмета: footprint × высота h.

const C = {
  wood: [0.66, 0.49, 0.33],
  woodDark: [0.43, 0.30, 0.19],
  woodLight: [0.84, 0.74, 0.60],
  fabric: [0.47, 0.56, 0.66],
  fabricDark: [0.36, 0.44, 0.53],
  linen: [0.94, 0.93, 0.89],
  pillow: [0.99, 0.99, 0.97],
  blanket: [0.62, 0.71, 0.80],
  white: [0.93, 0.93, 0.91],
  metal: [0.33, 0.34, 0.37],
  red: [0.9, 0.2, 0.2],
  select: [0.2, 0.5, 0.9],
  glass: [0.72, 0.85, 0.9],
};

// Локальные координаты предмета: u — по ширине (0..w), v — по длине (0..l),
// y — по высоте (0..h). Сторона v = 0 — «спинка», прислоняется к стене.
// Детали обрезаются по габариту — для очень маленьких размеров модель не вылезет наружу.
function makeBuilder(boxes, w, l, h) {
  const clip = (a, max) => Math.min(max, Math.max(0, a));
  return (u0, y0, v0, u1, y1, v1, color) => {
    [u0, u1] = [clip(u0, w), clip(u1, w)];
    [y0, y1] = [clip(y0, h), clip(y1, h)];
    [v0, v1] = [clip(v0, l), clip(v1, l)];
    if (u1 - u0 > 0.01 && y1 - y0 > 0.01 && v1 - v0 > 0.01) {
      boxes.push({ u0, y0, v0, u1, y1, v1, color });
    }
  };
}

// Корпусная мебель: цоколь, корпус, столешница, двери/ящики с ручками спереди.
function cabinet(add, w, l, h, { doors = 0, drawers = 0, body = C.wood } = {}) {
  const plinth = Math.min(8, h * 0.08);
  const top = Math.min(3, h * 0.05);
  const front = Math.min(1.5, l * 0.05); // толщина фасадных деталей
  const inset = Math.min(2, w * 0.05, l * 0.05);
  add(inset, 0, inset, w - inset, plinth, l - inset, C.woodDark);
  add(0, plinth, 0, w, h - top, l - front, body);
  add(0, h - top, 0, w, h, l, C.woodDark);
  const fy0 = plinth + 1;
  const fy1 = h - top - 1;
  if (doors > 0) {
    const dw = w / doors;
    for (let i = 0; i < doors; i++) {
      add(i * dw + 0.5, fy0, l - front, (i + 1) * dw - 0.5, fy1, l, C.woodLight);
      const hx = i % 2 === 0 ? (i + 1) * dw - 6 : i * dw + 4;
      const hy = Math.min(fy1 - 4, fy0 + (fy1 - fy0) * 0.5);
      add(hx, hy - 8, l - front, hx + 2, hy + 8, l, C.metal);
    }
  }
  if (drawers > 0) {
    const dh = (fy1 - fy0) / drawers;
    for (let i = 0; i < drawers; i++) {
      add(0.5, fy0 + i * dh + 0.5, l - front, w - 0.5, fy0 + (i + 1) * dh - 0.5, l, C.woodLight);
      const hy = fy0 + (i + 0.5) * dh;
      add(w / 2 - 8, hy - 1, l - front, w / 2 + 8, hy + 1, l, C.metal);
    }
  }
}

function bed(add, w, l, h) {
  const head = Math.min(6, l * 0.05);
  const frame = h * 0.55;
  const mattressTop = h * 0.9;
  add(0, 0, 0, w, h, head, C.woodDark); // изголовье
  add(0, 0, head, w, frame, l, C.wood); // каркас
  add(2, frame, head + 1, w - 2, mattressTop, l - 2, C.linen); // матрас
  add(2, mattressTop, head + l * 0.3, w - 2, mattressTop + Math.min(2, h - mattressTop), l - 2, C.blanket); // одеяло
  const pillows = w >= 120 ? 2 : 1;
  const pw = (w - 10) / pillows;
  const pl = Math.min(40, l * 0.2);
  for (let i = 0; i < pillows; i++) {
    add(5 + i * pw + 2, mattressTop, head + 4, 5 + (i + 1) * pw - 2, h, head + 4 + pl, C.pillow);
  }
}

function sofa(add, w, l, h) {
  const arm = Math.min(18, w * 0.12);
  const back = Math.min(22, l * 0.25);
  const base = h * 0.4;
  const seat = h * 0.52;
  add(0, 0, 0, w, base, l, C.fabricDark);
  add(arm, base, back, w - arm, seat, l - 1, C.fabric); // подушки сиденья
  add(0, base, 0, w, h, back, C.fabricDark); // спинка
  add(0, base, back, arm, h * 0.7, l, C.fabricDark); // подлокотники
  add(w - arm, base, back, w, h * 0.7, l, C.fabricDark);
}

function table(add, w, l, h) {
  const top = Math.min(4, h * 0.08);
  const leg = Math.min(6, w * 0.1, l * 0.1);
  add(0, h - top, 0, w, h, l, C.wood);
  for (const [u, v] of [[2, 2], [w - 2 - leg, 2], [2, l - 2 - leg], [w - 2 - leg, l - 2 - leg]]) {
    add(u, 0, v, u + leg, h - top, v + leg, C.woodDark);
  }
}

function desk(add, w, l, h) {
  table(add, w, l, h);
  // тумба с ящиками справа под столешницей
  const top = Math.min(4, h * 0.08);
  const cw = Math.min(40, w * 0.35);
  add(w - cw - 2, 0, 2, w - 2, h - top, l - 3, C.woodLight);
  const dh = (h - top) / 3;
  for (let i = 1; i < 3; i++) add(w - cw - 2, i * dh - 0.5, l - 3, w - 2, i * dh + 0.5, l - 2, C.woodDark);
}

function chair(add, w, l, h) {
  const seatY = Math.min(46, h * 0.5);
  const seatT = Math.min(3, h * 0.05);
  const leg = Math.min(4, w * 0.1, l * 0.1);
  for (const [u, v] of [[1, 1], [w - 1 - leg, 1], [1, l - 1 - leg], [w - 1 - leg, l - 1 - leg]]) {
    add(u, 0, v, u + leg, seatY, v + leg, C.woodDark);
  }
  add(0, seatY, 0, w, seatY + seatT, l, C.wood);
  add(1, seatY + seatT, 1, w - 1, h, 1 + Math.min(3, l * 0.08), C.wood); // спинка
}

function shelf(add, w, l, h, { books = false } = {}) {
  const side = Math.min(2.5, w * 0.06);
  add(0, 0, 0, side, h, l, C.wood);
  add(w - side, 0, 0, w, h, l, C.wood);
  add(side, 0, 0, w - side, h, Math.min(1, l * 0.05), C.woodDark); // задняя стенка
  const count = Math.max(2, Math.round(h / 35));
  const gap = (h - 2) / count;
  const bookH = Math.min(18, gap - 4);
  const bookW = Math.min(12, (w - side * 2) * 0.12);
  const bookColors = [C.fabricDark, C.red, C.woodDark, C.metal];
  for (let i = 0; i <= count; i++) {
    const y = Math.min(h - 2, (h - 2) * (i / count));
    add(side, y, 0, w - side, y + 2, l, C.wood);
    // Книжный шкаф: несколько «книг» на каждой второй полке.
    if (books && i < count && bookH > 1) {
      for (let b = 0; b < 3; b++) {
        const x0 = side + 4 + b * (bookW + 2);
        add(x0, y + 2, 2, x0 + bookW, y + 2 + bookH, l - 2, bookColors[(i + b) % bookColors.length]);
      }
    }
  }
}

function armchair(add, w, l, h) {
  sofa(add, w, l, h);
}

// Угловой диван: основная часть вдоль задней стены и продолжение по правой стороне.
function sofaCorner(add, w, l, h) {
  const arm = Math.min(18, w * 0.08);
  const back = Math.min(22, l * 0.18);
  const depth = Math.min(l, 90);
  const base = h * 0.38;
  const seat = h * 0.5;
  const chaise = Math.min(w * 0.45, 100);
  add(0, 0, 0, w, base, depth, C.fabricDark);
  add(0, base, 0, w, h, back, C.fabricDark); // спинка
  add(arm, base, back, w - arm, seat, depth - 1, C.fabric); // сиденье
  add(0, base, back, arm, h * 0.7, depth, C.fabricDark); // подлокотник
  add(w - chaise, 0, depth, w, base, l, C.fabricDark); // угол
  add(w - chaise, base, depth, w, seat, l - 1, C.fabric);
  add(w - arm, base, l - back, w, h * 0.7, l, C.fabricDark); // подлокотник у окна
}

// Модульный диван: сиденье разбито на отдельные подушки.
function sofaModular(add, w, l, h) {
  const arm = Math.min(16, w * 0.08);
  const back = Math.min(22, l * 0.25);
  const base = h * 0.36;
  const seat = h * 0.5;
  const n = Math.max(2, Math.round(w / 80));
  const gap = Math.min(2, w * 0.01);
  const mw = (w - arm * 2 - gap * (n - 1)) / n;
  add(0, 0, 0, w, base, l, C.fabricDark);
  add(0, base, 0, w, h, back, C.fabricDark);
  add(0, base, 0, arm, h * 0.7, l, C.fabricDark);
  add(w - arm, base, 0, w, h * 0.7, l, C.fabricDark);
  for (let i = 0; i < n; i++) {
    const u0 = arm + i * (mw + gap);
    add(u0, base, back, u0 + mw, seat, l - 1, C.fabric);
  }
}

// Диван-кровать: сверху лежит сложенное спальное место.
function sofaBed(add, w, l, h) {
  sofa(add, w, l, h);
  const back = Math.min(22, l * 0.25);
  const seat = h * 0.52;
  add(4, seat, back + 4, w - 4, Math.min(h, seat + Math.max(2, h * 0.08)), l - 4, C.linen);
}

// Кресло-качалка: те же подушки, но на двух полозьях.
function rockingChair(add, w, l, h) {
  const arm = Math.min(12, w * 0.15);
  const back = Math.min(18, l * 0.22);
  const base = h * 0.32;
  const seat = h * 0.45;
  add(6, 0, 2, 10, 5, l - 2, C.woodDark);
  add(w - 10, 0, 2, w - 6, 5, l - 2, C.woodDark);
  add(0, 5, 0, w, base, l, C.fabricDark);
  add(0, base, 0, w, h, back, C.fabricDark);
  add(arm, base, back, w - arm, seat, l - 1, C.fabric);
  add(0, base, back, arm, h * 0.65, l, C.fabricDark);
  add(w - arm, base, back, w, h * 0.65, l, C.fabricDark);
}

// Табурет и барный табурет: сиденье и четыре ножки.
function stool(add, w, l, h) {
  const top = Math.min(4, h * 0.12);
  const leg = Math.min(4, w * 0.1, l * 0.1);
  add(0, h - top, 0, w, h, l, C.wood);
  for (const [u, v] of [[1, 1], [w - 1 - leg, 1], [1, l - 1 - leg], [w - 1 - leg, l - 1 - leg]]) {
    add(u, 0, v, u + leg, h - top, v + leg, C.woodDark);
  }
}

// Двухъярусная кровать: стойки, два спальных места и бортики верхнего яруса.
function bunkBed(add, w, l, h) {
  const post = Math.min(6, w * 0.08, l * 0.04);
  const lower = Math.min(35, h * 0.25);
  const upper = Math.max(lower + 30, h * 0.55);
  const deck = Math.min(10, h * 0.07);
  for (const [u, v] of [[0, 0], [w - post, 0], [0, l - post], [w - post, l - post]]) {
    add(u, 0, v, u + post, h, v + post, C.woodDark);
  }
  add(post, lower - deck, 0, w - post, lower, l, C.wood);
  add(post + 1, lower, 2, w - post - 1, lower + Math.min(10, h * 0.08), l - 2, C.linen);
  add(post, upper - deck, 0, w - post, upper, l, C.wood);
  add(post + 1, upper, 2, w - post - 1, upper + Math.min(10, h * 0.08), l - 2, C.linen);
  add(post, upper + 10, 0, w - post, Math.min(h, upper + 22), 2, C.wood);
  add(post, upper + 10, l - 2, w - post, Math.min(h, upper + 22), l, C.wood);
}

// Матрас: мягкий блок с более светлой верхней частью.
function mattress(add, w, l, h) {
  const edge = Math.min(3, h * 0.2);
  add(0, 0, 0, w, h, l, C.linen);
  add(1, h - edge, 1, w - 1, h, l - 1, C.white);
}

// Шкаф-купе: две сдвижные панели вместо распашных дверей.
function wardrobeSliding(add, w, l, h) {
  cabinet(add, w, l, h);
  const front = Math.min(1.5, l * 0.05);
  const top = Math.min(3, h * 0.05);
  const plinth = Math.min(8, h * 0.08);
  add(0.5, plinth + 1, l - front, w / 2 - 1, h - top - 1, l, C.woodLight);
  add(w / 2 + 1, plinth + 1, l - front, w - 0.5, h - top - 1, l, C.woodLight);
  add(w / 2 - 1, plinth + 1, l - front, w / 2 + 1, h - top - 1, l, C.metal);
}

// Гардероб: открытый каркас со штангой и одеждой.
function wardrobeOpen(add, w, l, h) {
  const side = Math.min(3, w * 0.04);
  const top = Math.min(4, h * 0.03);
  add(0, 0, 0, side, h, l, C.wood);
  add(w - side, 0, 0, w, h, l, C.wood);
  add(side, 0, 0, w - side, top, l, C.woodDark);
  add(side, h - top, 0, w - side, h, l, C.wood);
  add(side, 0, 0, w - side, h, Math.min(1, l * 0.03), C.woodDark);
  const rail = h * 0.75;
  add(side, rail, Math.max(0, l * 0.5 - 1), w - side, rail + 2, Math.min(l, l * 0.5 + 1), C.metal);
  const inner = w - side * 2;
  const n = Math.max(1, Math.min(4, Math.round(inner / 35)));
  const cw = inner / n;
  const cloth = [C.fabricDark, C.fabric, C.woodDark];
  for (let i = 0; i < n; i++) {
    const u0 = side + i * cw + cw * 0.2;
    add(u0, h * 0.35, l * 0.35, side + (i + 1) * cw - cw * 0.2, rail, l * 0.65, cloth[i % cloth.length]);
  }
}

// Буфет: нижние дверцы и застеклённая верхняя часть.
function buffet(add, w, l, h) {
  cabinet(add, w, l, h, { doors: 2, body: C.woodDark });
  const front = Math.min(1.5, l * 0.05);
  const top = Math.min(3, h * 0.05);
  const glassBottom = h * 0.52;
  add(2, glassBottom, l - front, w / 2 - 1, h - top - 1, l, C.glass);
  add(w / 2 + 1, glassBottom, l - front, w - 2, h - top - 1, l, C.glass);
}

// Витрина: корпус с большой стеклянной дверцей.
function displayCabinet(add, w, l, h) {
  cabinet(add, w, l, h, { body: C.woodDark });
  const front = Math.min(1.5, l * 0.05);
  const top = Math.min(3, h * 0.05);
  const bottom = Math.min(8, h * 0.08) + 1;
  add(2, bottom, l - front, w - 2, h - top - 1, l, C.glass);
  add(w / 2 - 1, bottom, l - front, w / 2 + 1, h - top - 1, l, C.metal);
}

// Пуф и банкетка — мягкие элементы без спинки.
function pouf(add, w, l, h) {
  add(0, 0, 0, w, h * 0.82, l, C.fabricDark);
  add(0, h * 0.82, 0, w, h, l, C.fabric);
}

function bench(add, w, l, h) {
  const top = Math.min(10, h * 0.32);
  const leg = Math.min(4, w * 0.07, l * 0.1);
  add(0, h - top, 0, w, h, l, C.fabric);
  for (const [u, v] of [[1, 1], [w - 1 - leg, 1], [1, l - 1 - leg], [w - 1 - leg, l - 1 - leg]]) {
    add(u, 0, v, u + leg, h - top, v + leg, C.woodDark);
  }
}

const MODELS = {
  wardrobe: (add, w, l, h) => cabinet(add, w, l, h, { doors: 2 }),
  'wardrobe-sliding': wardrobeSliding,
  'wardrobe-open': wardrobeOpen,
  bookcase: (add, w, l, h) => shelf(add, w, l, h, { books: true }),
  dresser: (add, w, l, h) => cabinet(add, w, l, h, { drawers: 3 }),
  chest: (add, w, l, h) => cabinet(add, w, l, h, { drawers: 4 }),
  nightstand: (add, w, l, h) => cabinet(add, w, l, h, { drawers: 1 }),
  'tv-stand': (add, w, l, h) => cabinet(add, w, l, h, { doors: 2, body: C.woodDark }),
  'shoe-cabinet': (add, w, l, h) => cabinet(add, w, l, h, { doors: 2 }),
  sideboard: (add, w, l, h) => cabinet(add, w, l, h, { doors: 3 }),
  buffet,
  'display-cabinet': displayCabinet,
  'bed-double': bed,
  'bed-single': bed,
  'bed-king': bed,
  'bed-with-lift': bed,
  'bunk-bed': bunkBed,
  'mattress-single': mattress,
  'mattress-double': mattress,
  sofa,
  'sofa-corner': sofaCorner,
  'sofa-modular': sofaModular,
  'sofa-bed': sofaBed,
  'sofa-compact': sofa,
  daybed: sofa,
  armchair,
  'rocking-chair': rockingChair,
  pouf,
  chair,
  stool,
  'bar-stool': stool,
  'dining-table': table,
  desk,
  'coffee-table': table,
  'console-table': table,
  shelf,
  etagere: shelf,
  polka: shelf,
  'ottoman-bench': bench,
};

export const MODEL_IDS = Object.freeze(Object.keys(MODELS));

// Коробки предмета в мировых координатах.
// Поворот 0/90/180/270° вокруг габарита: локальные оси u (ширина) и v (длина)
// переходят в мировые X и Z. Сторона v = 0 — спинка предмета.
export function furnitureBoxes(item, { bad = false, selected = false } = {}) {
  const local = [];
  const { w, l, h } = item;
  const add = makeBuilder(local, w, l, h);
  const model = MODELS[item.catalogId];
  if (model) model(add, w, l, h);
  else add(0, 0, 0, w, h, l, C.wood);

  const rot = ((Math.round(Number(item.rot) || 0) % 360) + 360) % 360;
  return local.map((b) => {
    let x0; let x1; let z0; let z1;
    if (rot === 90) {
      x0 = item.x + (l - b.v1);
      x1 = item.x + (l - b.v0);
      z0 = item.y + b.u0;
      z1 = item.y + b.u1;
    } else if (rot === 180) {
      x0 = item.x + (w - b.u1);
      x1 = item.x + (w - b.u0);
      z0 = item.y + (l - b.v1);
      z1 = item.y + (l - b.v0);
    } else if (rot === 270) {
      x0 = item.x + b.v0;
      x1 = item.x + b.v1;
      z0 = item.y + (w - b.u1);
      z1 = item.y + (w - b.u0);
    } else {
      x0 = item.x + b.u0;
      x1 = item.x + b.u1;
      z0 = item.y + b.v0;
      z1 = item.y + b.v1;
    }
    // Ошибка важнее выбора: проблемный предмет всегда красный.
    const color = bad
      ? b.color.map((c, i) => c * 0.35 + C.red[i] * 0.65)
      : selected
        ? b.color.map((c, i) => c * 0.6 + C.select[i] * 0.4)
        : b.color;
    return { x0, y0: b.y0, z0, x1, y1: b.y1, z1, color };
  });
}

// Стена с проёмом: четыре сегмента вокруг окна.
// axis — длина стены (x для верхней/нижней, z для левой/правой).
function wallWithWindow(side, room, win) {
  const t = 12;
  const W = room.width;
  const L = room.length;
  const H = room.height;
  const vertical = side === 'left' || side === 'right';
  const along = vertical ? L : W;
  const u0 = vertical ? win.z0 : win.x0;
  const u1 = vertical ? win.z1 : win.x1;
  const out = [];
  const push = (a0, a1, y0, y1) => {
    if (a1 - a0 <= 0.01 || y1 - y0 <= 0.01) return;
    if (side === 'left') out.push({ x0: -t, y0, z0: a0, x1: 0, y1, z1: a1, color: [0.92, 0.89, 0.83] });
    if (side === 'right') out.push({ x0: W, y0, z0: a0, x1: W + t, y1, z1: a1, color: [0.92, 0.89, 0.83] });
    if (side === 'top') out.push({ x0: a0, y0, z0: -t, x1: a1, y1, z1: 0, color: [0.92, 0.89, 0.83] });
    if (side === 'bottom') out.push({ x0: a0, y0, z0: L, x1: a1, y1, z1: L + t, color: [0.92, 0.89, 0.83] });
  };
  // боковые части во всю высоту, затем подоконная и надоконная
  push(-t, u0, 0, H);
  push(u1, along + t, 0, H);
  push(u0, u1, 0, win.y0);
  push(u0, u1, win.y1, H);
  return out;
}

function windowParts(win) {
  const t = 12;
  const frame = 5;
  const glassInset = frame + 2;
  const frameColor = [0.93, 0.91, 0.86];
  const frameBoxes = [];
  const glass = [];
  const vertical = win.wall === 'left' || win.wall === 'right';
  if (vertical) {
    const x0 = win.wall === 'left' ? -t : win.plane;
    const x1 = win.wall === 'left' ? 0 : win.plane + t;
    const z0 = win.z0;
    const z1 = win.z1;
    frameBoxes.push(
      { x0, y0: win.y0, z0, x1, y1: win.y0 + frame, z1, color: frameColor },
      { x0, y0: win.y1 - frame, z0, x1, y1: win.y1, z1, color: frameColor },
      { x0, y0: win.y0, z0, x1, y1: win.y1, z1: z0 + frame, color: frameColor },
      { x0, y0: win.y0, z0: z1 - frame, x1, y1: win.y1, z1, color: frameColor },
    );
    const xm = (x0 + x1) / 2;
    glass.push({
      x0: xm - 0.5, y0: win.y0 + glassInset, z0: z0 + glassInset,
      x1: xm + 0.5, y1: win.y1 - glassInset, z1: z1 - glassInset, color: [0.72, 0.85, 0.92],
    });
    // подоконник выступает внутрь комнаты
    const sillX0 = win.wall === 'left' ? 0 : win.plane - 8;
    frameBoxes.push({
      x0: sillX0, y0: win.y0 - 4, z0, x1: sillX0 + 8, y1: win.y0, z1, color: frameColor,
    });
  } else {
    const z0 = win.wall === 'top' ? -t : win.plane;
    const z1 = win.wall === 'top' ? 0 : win.plane + t;
    const x0 = win.x0;
    const x1 = win.x1;
    frameBoxes.push(
      { x0, y0: win.y0, z0, x1, y1: win.y0 + frame, z1, color: frameColor },
      { x0, y0: win.y1 - frame, z0, x1, y1: win.y1, z1, color: frameColor },
      { x0, y0: win.y0, z0, x1: x0 + frame, y1: win.y1, z1, color: frameColor },
      { x0: x1 - frame, y0: win.y0, z0, x1, y1: win.y1, z1, color: frameColor },
    );
    const zm = (z0 + z1) / 2;
    glass.push({
      x0: x0 + glassInset, y0: win.y0 + glassInset, z0: zm - 0.5,
      x1: x1 - glassInset, y1: win.y1 - glassInset, z1: zm + 0.5, color: [0.72, 0.85, 0.92],
    });
    const sillZ0 = win.wall === 'top' ? 0 : win.plane - 8;
    frameBoxes.push({
      x0, y0: win.y0 - 4, z0: sillZ0, x1, y1: win.y0, z1: sillZ0 + 8, color: frameColor,
    });
  }
  return { frame: frameBoxes, glass };
}

// Окно приводится к допустимым размерам комнаты.
export function resolveWindow(room, win = {}) {
  const W = Math.max(1, Number(room.width) || 1);
  const L = Math.max(1, Number(room.length) || 1);
  const H = Math.max(1, Number(room.height) || 1);
  const wall = ['top', 'bottom', 'left', 'right'].includes(win.wall) ? win.wall : 'top';
  const vertical = wall === 'left' || wall === 'right';
  const along = vertical ? L : W;
  const maxWidth = Math.max(10, along - 20);
  const width = Math.max(Math.min(40, maxWidth), Math.min(maxWidth, Number(win.width) || 140));
  const offset = Math.max(0, Math.min(along - width, Number(win.offset) || 0));
  const maxHeight = Math.max(10, H - 20);
  const height = Math.max(Math.min(40, maxHeight), Math.min(maxHeight, Number(win.height) || 140));
  const y0 = Math.max(10, Math.min(80, H - height - 10));
  const y1 = y0 + height;
  const x0 = wall === 'top' || wall === 'bottom' ? offset : 0;
  const x1 = wall === 'top' || wall === 'bottom' ? offset + width : W;
  const z0 = vertical ? offset : 0;
  const z1 = vertical ? offset + width : L;
  // В шейдере 0 — плоскость X (левая/правая стена), 1 — плоскость Z (верхняя/нижняя).
  const axis = vertical ? 0 : 1;
  const plane = wall === 'left' || wall === 'top' ? 0 : vertical ? W : L;
  const inward = wall === 'bottom' || wall === 'right' ? -1 : 1;
  return {
    wall, width, height, offset, y0, y1, x0, x1, z0, z1,
    axis, plane, inward, u0: vertical ? z0 : x0, u1: vertical ? z1 : x1,
  };
}

// Пол, стены (по отдельности, чтобы в обзоре прятать ближние), потолок и окно.
export function roomBoxes(room, win = null) {
  const W = room.width;
  const L = room.length;
  const H = room.height;
  const t = 12; // толщина стены
  const wall = [0.92, 0.89, 0.83];
  const walls = {
    left: [{ x0: -t, y0: 0, z0: -t, x1: 0, y1: H, z1: L + t, color: wall }],
    right: [{ x0: W, y0: 0, z0: -t, x1: W + t, y1: H, z1: L + t, color: wall }],
    top: [{ x0: 0, y0: 0, z0: -t, x1: W, y1: H, z1: 0, color: wall }],
    bottom: [{ x0: 0, y0: 0, z0: L, x1: W, y1: H, z1: L + t, color: wall }],
  };
  let windowInfo = null;
  let windowFrame = [];
  let windowGlass = [];
  if (win) {
    windowInfo = resolveWindow(room, win);
    walls[windowInfo.wall] = wallWithWindow(windowInfo.wall, room, windowInfo);
    const parts = windowParts(windowInfo);
    windowFrame = parts.frame;
    windowGlass = parts.glass;
  }
  return {
    floor: [{ x0: -t, y0: -4, z0: -t, x1: W + t, y1: 0, z1: L + t, color: [0.76, 0.6, 0.44] }],
    walls,
    ceiling: [{ x0: -t, y0: H, z0: -t, x1: W + t, y1: H + 4, z1: L + t, color: [0.97, 0.97, 0.96] }],
    window: windowInfo,
    windowFrame,
    windowGlass,
  };
}
