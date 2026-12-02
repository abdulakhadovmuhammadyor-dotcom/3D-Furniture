// Состояние приложения, формы, кнопки и сообщения.
import { t, getLang, setLang, applyStatic } from './i18n.js';
import { checkItem, findPlace, shortage, rotated, footprint } from './geometry.js';
import { resolveWindow } from './furniture3d.js';
import { createPlanner } from './planner.js';
import { createScene3D } from './scene3d.js';

const state = {
  room: { width: 400, length: 350, height: 270 },
  items: [],
  catalog: [],
  selectedId: null,
  nextId: 1,
  flashId: null,     // предмет, который кратко подсвечивается красным
  lastValid: null,   // последняя допустимая позиция при перетаскивании
  message: null,     // { type, render() } — пересобирается при смене языка
  personHeight: 170, // рост человека, см — задаёт камеру 3D
  window: { wall: 'top', offset: 130, width: 140, height: 140 },
};

const HEIGHT_KEY = 'planner-person-height';
const HEIGHT_MIN = 100;
const HEIGHT_MAX = 250;
const HEIGHT_DEFAULT = 170;

function loadPersonHeight() {
  try {
    const saved = Number(localStorage.getItem(HEIGHT_KEY));
    if (Number.isInteger(saved) && saved >= HEIGHT_MIN && saved <= HEIGHT_MAX) return saved;
  } catch { /* хранилище недоступно — берём рост по умолчанию */ }
  return HEIGHT_DEFAULT;
}

state.personHeight = loadPersonHeight();

const $ = (sel) => document.querySelector(sel);
const roomForm = $('#room-form');
const addForm = $('#add-form');
const catalogSelect = $('#catalog-select');
const categorySelect = $('#category-select');
const messageEl = $('#message');
const personInput = $('#person-height');

// Два одинаковых набора полей окна: в боковой панели и поверх 3D-сцены.
const winGroups = [
  {
    wall: $('#window-wall'),
    offset: $('#window-offset'),
    width: $('#window-width'),
    height: $('#window-height'),
  },
  {
    wall: $('#v3-win-wall'),
    offset: $('#v3-win-offset'),
    width: $('#v3-win-width'),
    height: $('#v3-win-height'),
  },
];

// ---------- помощники ----------

const nameOf = (item) => item.name[getLang()] ?? item.name.ru;
const byId = (id) => state.items.find((it) => it.id === id);
const selected = () => byId(state.selectedId);
const onFloor = (problems) => problems.filter((p) => p.type !== 'height');

function describe(problems) {
  return problems.map((p) => {
    if (p.type === 'wall') return t(`wall_${p.side}`, { cm: p.cm });
    if (p.type === 'height') return t('tooHigh', { cm: p.cm });
    const other = byId(p.id);
    return t('overlap', { name: other ? nameOf(other) : '?' });
  }).join('; ');
}

function shortageText(item, s) {
  const parts = [];
  if (s.byWidth > 0) parts.push(t('byWidth', { cm: s.byWidth }));
  if (s.byLength > 0) parts.push(t('byLength', { cm: s.byLength }));
  if (s.byHeight > 0) parts.push(t('byHeight', { cm: s.byHeight }));
  return t('noPlace', { name: nameOf(item), parts: parts.join(', ') });
}

function say(type, render) {
  state.message = { type, render };
  const text = render();
  messageEl.className = `message ${type}`;
  messageEl.textContent = text;
  // Если открыт 3D-вид, показываем то же сообщение поверх сцены.
  if (scene3d?.isOpen()) scene3d.notify(text, type);
}

function flash(id) {
  state.flashId = id;
  render();
  setTimeout(() => {
    if (state.flashId === id) {
      state.flashId = null;
      render();
    }
  }, 700);
}

// Чтение целого числа из поля с проверкой диапазона
function readInt(input, labelKey) {
  const min = Number(input.min);
  const max = Number(input.max);
  const raw = input.value.trim();
  const value = Number(raw);
  if (raw === '' || !Number.isInteger(value) || value < min || value > max) {
    input.classList.add('invalid');
    input.focus();
    const field = t(labelKey).replace(/,.*$/, '');
    say('error', () => t('badNumber', { field, min, max }));
    return null;
  }
  input.classList.remove('invalid');
  return value;
}

// ---------- отрисовка ----------

function badIds() {
  const ids = new Set();
  for (const it of state.items) {
    if (checkItem(it, state.room, state.items).length) ids.add(it.id);
  }
  if (state.flashId !== null) ids.add(state.flashId);
  return ids;
}

const planner = createPlanner($('#plan'), {
  getView: () => ({
    room: state.room,
    items: state.items,
    selectedId: state.selectedId,
    badIds: badIds(),
    window: state.window,
    cm: t('cm'),
    labelOf: (it) => {
      const f = footprint(it);
      return [nameOf(it), `${f.w}×${f.l}`];
    },
  }),
  onSelect: (id) => {
    state.selectedId = id;
    render();
  },
  onDragStart: (id) => {
    const it = byId(id);
    state.lastValid = onFloor(checkItem(it, state.room, state.items)).length ? null : { x: it.x, y: it.y };
  },
  onDragMove: (id, x, y) => {
    const it = byId(id);
    if (it.x === x && it.y === y) return;
    it.x = x;
    it.y = y;
    const problems = checkItem(it, state.room, state.items);
    if (!onFloor(problems).length) state.lastValid = { x, y };
    if (problems.length) {
      say('error', () => t('problems', { name: nameOf(it), reasons: describe(problems) }));
    } else {
      say('info', () => `${nameOf(it)}. ${t('position', { x: it.x, y: it.y })}`);
    }
    render();
  },
  onDragEnd: (id) => {
    const it = byId(id);
    const problems = onFloor(checkItem(it, state.room, state.items));
    if (problems.length && state.lastValid) {
      const reasons = describe(problems);
      it.x = state.lastValid.x;
      it.y = state.lastValid.y;
      say('error', () => t('dropReverted', { name: nameOf(it), reasons }));
    }
    state.lastValid = null;
    render();
  },
});

function renderSelected() {
  const it = selected();
  const info = $('#selected-info');
  for (const btn of document.querySelectorAll('#selected-card [data-rotate]')) btn.disabled = !it;
  for (const id of ['#btn-find', '#btn-delete']) $(id).disabled = !it;
  if (!it) {
    info.textContent = t('noSelection');
    return;
  }
  const rot = it.rot ? `, ${it.rot}°` : '';
  info.textContent = `${nameOf(it)} — ${t('dims', { w: it.w, l: it.l, h: it.h })}${rot}. ${t('position', { x: it.x, y: it.y })}`;
}

function renderList() {
  const list = $('#item-list');
  list.replaceChildren();
  if (!state.items.length) {
    const li = document.createElement('li');
    li.className = 'muted';
    li.textContent = t('empty');
    list.append(li);
    return;
  }
  for (const it of state.items) {
    const problems = checkItem(it, state.room, state.items);
    const li = document.createElement('li');
    li.classList.toggle('selected', it.id === state.selectedId);
    li.classList.toggle('bad', problems.length > 0);
    li.textContent = nameOf(it);
    const small = document.createElement('small');
    small.textContent = problems.length ? describe(problems) : t('dims', { w: it.w, l: it.l, h: it.h });
    li.append(small);
    li.addEventListener('click', () => {
      state.selectedId = it.id;
      render();
    });
    list.append(li);
  }
}

const CATEGORY_ORDER = [
  'sofas', 'armchairs', 'chairs', 'beds', 'mattresses',
  'daybeds', 'wardrobes', 'dressers', 'shelving', 'sideboards', 'tables',
];

function catalogLabel(c) {
  return `${c.name[getLang()] ?? c.name.ru} (${c.w}×${c.l}×${c.h})`;
}

function renderCategorySelect() {
  const prev = categorySelect.value || 'all';
  const present = [...new Set(state.catalog.map((c) => c.category).filter(Boolean))];
  const known = CATEGORY_ORDER.filter((cat) => present.includes(cat));
  const extra = present.filter((cat) => !CATEGORY_ORDER.includes(cat));
  const cats = [...known, ...extra];
  categorySelect.replaceChildren();
  const all = document.createElement('option');
  all.value = 'all';
  all.textContent = t('allCategories');
  categorySelect.append(all);
  for (const cat of cats) {
    const opt = document.createElement('option');
    opt.value = cat;
    opt.textContent = t(`cat_${cat}`);
    categorySelect.append(opt);
  }
  categorySelect.value = cats.includes(prev) ? prev : 'all';
}

function renderCatalog() {
  renderCategorySelect();
  const cat = categorySelect.value || 'all';
  const items = state.catalog.filter((c) => cat === 'all' || c.category === cat);
  const prev = catalogSelect.value;
  catalogSelect.replaceChildren(...items.map((c) => {
    const opt = document.createElement('option');
    opt.value = c.id;
    opt.textContent = catalogLabel(c);
    return opt;
  }));
  if (prev && items.some((c) => c.id === prev)) catalogSelect.value = prev;
}

function render() {
  planner.draw();
  renderSelected();
  renderList();
  // Поворот, перенос, добавление и удаление мебели, а также окно сразу видны в 3D.
  if (scene3d?.isOpen()) scene3d.update(state.items, badIds(), state.selectedId, state.window);
}

function renderLang() {
  applyStatic();
  document.querySelectorAll('[data-lang]').forEach((b) => b.classList.toggle('active', b.dataset.lang === getLang()));
  renderCatalog();
  if (state.message) messageEl.textContent = state.message.render();
  scene3d?.refreshTexts();
  render();
}

// ---------- действия ----------

function applyRoom(evt) {
  evt.preventDefault();
  // namedItem: у elements есть своё свойство length (число полей)
  const field = (name) => roomForm.elements.namedItem(name);
  const width = readInt(field('width'), 'width');
  if (width === null) return;
  const length = readInt(field('length'), 'length');
  if (length === null) return;
  const height = readInt(field('height'), 'height');
  if (height === null) return;
  state.room = { width, length, height };
  // Окно не должно выйти за новую стену — подгоняем положение и размер.
  syncWindowInputs();
  const bad = state.items.filter((it) => checkItem(it, state.room, state.items).length);
  if (bad.length) {
    say('error', () => t('roomHasErrors', { list: bad.map(nameOf).join(', ') }));
  } else {
    say('ok', () => t('roomUpdated'));
  }
  render();
}

// Рост человека задаёт высоту глаз и угол обзора в 3D-виде.
function applyPersonHeight() {
  const value = readInt(personInput, 'personHeight');
  if (value === null) return;
  state.personHeight = value;
  try { localStorage.setItem(HEIGHT_KEY, String(value)); } catch { /* не критично */ }
  scene3d?.setPersonHeight(value);
  say('ok', () => t('personHeightSet', { cm: value }));
}

// ---------- окно ----------

// Приводит окно к допустимым размерам комнаты и обновляет оба набора полей.
function syncWindowInputs() {
  const win = resolveWindow(state.room, state.window);
  state.window = {
    wall: win.wall, offset: win.offset, width: win.width, height: win.height,
  };
  const vertical = win.wall === 'left' || win.wall === 'right';
  const along = vertical ? state.room.length : state.room.width;
  const maxOffset = Math.max(0, along - win.width);
  for (const g of winGroups) {
    g.wall.value = win.wall;
    g.offset.min = '0';
    g.offset.max = String(maxOffset);
    g.offset.value = win.offset;
    g.width.value = win.width;
    g.height.value = win.height;
  }
}

// Пользователь изменил окно: запоминаем, подгоняем поля и перестраиваем план и 3D.
function applyWindowFrom(group) {
  state.window = resolveWindow(state.room, {
    wall: group.wall.value,
    offset: Number(group.offset.value),
    width: Number(group.width.value),
    height: Number(group.height.value),
  });
  syncWindowInputs();
  say('info', () => t('windowSet', { offset: state.window.offset }));
  render();
}

function fillAddForm() {
  const c = state.catalog.find((x) => x.id === catalogSelect.value);
  if (!c) return;
  const f = addForm.elements;
  f.w.value = c.w;
  f.l.value = c.l;
  f.h.value = c.h;
  for (const k of ['w', 'l', 'h']) f[k].classList.remove('invalid');
}

function addItem(evt) {
  evt.preventDefault();
  const c = state.catalog.find((x) => x.id === catalogSelect.value);
  if (!c) return;
  const f = addForm.elements;
  const w = readInt(f.w, 'width');
  if (w === null) return;
  const l = readInt(f.l, 'length');
  if (l === null) return;
  const h = readInt(f.h, 'height');
  if (h === null) return;

  const item = { id: state.nextId, catalogId: c.id, name: c.name, w, l, h, x: 0, y: 0, rot: 0 };
  const place = findPlace(item, state.room, state.items);
  if (!place) {
    const s = shortage(item, state.room, state.items);
    say('error', () => shortageText(item, s));
    return;
  }
  Object.assign(item, place);
  state.nextId += 1;
  state.items.push(item);
  state.selectedId = item.id;
  say('ok', () => t('added', { name: nameOf(item) }));
  render();
}

function rotateSelected(deg = 90) {
  const it = selected();
  if (!it) return;
  const next = rotated(it, deg);
  const problems = onFloor(checkItem(next, state.room, state.items));
  if (problems.length) {
    say('error', () => t('rotateBlocked', { name: nameOf(it), reasons: describe(problems) }));
    flash(it.id);
    return;
  }
  Object.assign(it, { x: next.x, y: next.y, rot: next.rot });
  const all = checkItem(it, state.room, state.items);
  if (all.length) say('error', () => t('problems', { name: nameOf(it), reasons: describe(all) }));
  else say('info', () => `${nameOf(it)} — ${it.rot}°. ${t('position', { x: it.x, y: it.y })}`);
  render();
}

function findForSelected() {
  const it = selected();
  if (!it) return;
  const place = findPlace(it, state.room, state.items);
  if (!place) {
    const s = shortage(it, state.room, state.items);
    say('error', () => shortageText(it, s));
    flash(it.id);
    return;
  }
  if (place.x === it.x && place.y === it.y && place.rot === it.rot) {
    say('ok', () => t('alreadyOk', { name: nameOf(it) }));
    return;
  }
  const turned = place.rot !== it.rot;
  Object.assign(it, place);
  say('ok', () => t('placed', {
    name: nameOf(it),
    x: it.x,
    y: it.y,
    rotated: turned ? t('placedRotated', { deg: place.rot }) : '',
  }));
  render();
}

function deleteSelected() {
  const it = selected();
  if (!it) return;
  state.items = state.items.filter((x) => x !== it);
  state.selectedId = null;
  say('info', () => t('deleted', { name: nameOf(it) }));
  render();
}

function moveSelected(dx, dy) {
  const it = selected();
  if (!it) return;
  const wasBad = onFloor(checkItem(it, state.room, state.items)).length > 0;
  const next = { ...it, x: it.x + dx, y: it.y + dy };
  const problems = onFloor(checkItem(next, state.room, state.items));
  if (problems.length && !wasBad) {
    say('error', () => t('moveBlocked', { name: nameOf(it), reasons: describe(problems) }));
    flash(it.id);
    return;
  }
  it.x = next.x;
  it.y = next.y;
  const all = checkItem(it, state.room, state.items);
  if (all.length) say('error', () => t('problems', { name: nameOf(it), reasons: describe(all) }));
  else say('info', () => `${nameOf(it)}. ${t('position', { x: it.x, y: it.y })}`);
  render();
}

// 3D-вид создаётся при первом открытии
let scene3d;

// Выбор мебели кликом в 3D: подсвечиваем и даём подсказку про поворот.
function selectIn3d(id) {
  state.selectedId = id;
  const it = byId(id);
  if (it) say('info', () => `${nameOf(it)}. ${t('rotateHint3d')}`);
  else say('info', () => t('noSelection'));
  render();
}

function open3d() {
  if (scene3d === undefined) {
    try {
      scene3d = createScene3D({
        root: $('#view3d'),
        canvas: $('#canvas3d'),
        prompt: $('#v3-prompt'),
        help: $('#v3-help'),
        crosshair: $('#v3-cross'),
        toast: $('#v3-msg'),
        windowPanel: $('#v3-window-panel'),
        buttons: {
          overview: $('#v3-overview'),
          walk: $('#v3-walk'),
          close: $('#v3-close'),
          rotate: [$('#v3-rotate'), $('#v3-rotate-180'), $('#v3-rotate-270')],
          daynight: $('#v3-daynight'),
          window: $('#v3-window'),
        },
        t,
        onClose: () => render(),
      });
    } catch (err) {
      console.error(err);
      scene3d = null;
    }
  }
  if (!scene3d) {
    say('error', () => t('noWebgl'));
    return;
  }
  scene3d.open(state.room, state.items, badIds(), {
    personHeight: state.personHeight,
    selectedId: state.selectedId,
    window: state.window,
    onSelect: selectIn3d,
    onRotate: (deg) => rotateSelected(deg),
  });
}

function onKey(evt) {
  if (scene3d?.isOpen()) return;
  if (evt.target.closest('input, select, textarea') || planner.isDragging()) return;
  const step = evt.shiftKey ? 10 : 1;
  const moves = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
  if (moves[evt.key] && selected()) {
    evt.preventDefault();
    moveSelected(...moves[evt.key]);
  } else if (evt.key === 'r' || evt.key === 'R' || evt.key === 'к' || evt.key === 'К') {
    rotateSelected();
  } else if (evt.key === 'Delete') {
    deleteSelected();
  }
}

// ---------- запуск ----------

async function init() {
  roomForm.addEventListener('submit', applyRoom);
  addForm.addEventListener('submit', addItem);
  catalogSelect.addEventListener('change', fillAddForm);
  categorySelect.addEventListener('change', () => {
    renderCatalog();
    fillAddForm();
  });
  for (const btn of document.querySelectorAll('#selected-card [data-rotate]')) {
    btn.addEventListener('click', () => rotateSelected(Number(btn.dataset.rotate)));
  }
  $('#btn-find').addEventListener('click', findForSelected);
  $('#btn-delete').addEventListener('click', deleteSelected);
  $('#btn-3d').addEventListener('click', open3d);
  personInput.value = state.personHeight;
  personInput.addEventListener('change', applyPersonHeight);
  syncWindowInputs();
  for (const group of winGroups) {
    for (const field of [group.wall, group.offset, group.width, group.height]) {
      field.addEventListener('change', () => applyWindowFrom(group));
    }
  }
  document.addEventListener('keydown', onKey);
  document.querySelectorAll('[data-lang]').forEach((b) => b.addEventListener('click', () => {
    setLang(b.dataset.lang);
    renderLang();
  }));
  document.querySelectorAll('input').forEach((inp) => inp.addEventListener('input', () => inp.classList.remove('invalid')));

  try {
    const res = await fetch('/api/catalog');
    if (!res.ok) throw new Error(res.status);
    state.catalog = await res.json();
  } catch {
    say('error', () => t('catalogError'));
  }
  renderLang();
  fillAddForm();
}

init();
