import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  footprint, overlaps, checkItem, findPlace, shortage, rotated, normalizeRotation,
} from '../public/js/geometry.js';

const room = { width: 300, length: 300, height: 250 };
const item = (id, w, l, x = 0, y = 0, rot = 0, h = 80) => ({ id, w, l, h, x, y, rot });

test('normalizeRotation приводит углы к 0..359', () => {
  assert.equal(normalizeRotation(90), 90);
  assert.equal(normalizeRotation(180), 180);
  assert.equal(normalizeRotation(270), 270);
  assert.equal(normalizeRotation(-90), 270);
});

test('footprint учитывает поворот', () => {
  assert.deepEqual(footprint(item(1, 200, 90)), { w: 200, l: 90 });
  assert.deepEqual(footprint(item(1, 200, 90, 0, 0, 90)), { w: 90, l: 200 });
  assert.deepEqual(footprint(item(1, 200, 90, 0, 0, 180)), { w: 200, l: 90 });
  assert.deepEqual(footprint(item(1, 200, 90, 0, 0, 270)), { w: 90, l: 200 });
});

test('касание сторонами — не пересечение', () => {
  assert.equal(overlaps({ x: 0, y: 0, w: 100, l: 100 }, { x: 100, y: 0, w: 50, l: 50 }), false);
  assert.equal(overlaps({ x: 0, y: 0, w: 100, l: 100 }, { x: 99, y: 0, w: 50, l: 50 }), true);
});

test('checkItem: стены, высота, пересечения', () => {
  const sofa = item('s', 200, 90, 120, -10, 0, 260);
  const bed = item('b', 100, 100, 0, 50);
  const problems = checkItem(sofa, room, [sofa, bed]);
  assert.deepEqual(problems, [
    { type: 'wall', side: 'right', cm: 20 },
    { type: 'wall', side: 'top', cm: 10 },
    { type: 'height', cm: 10 },
  ]);
  const p2 = checkItem(item('x', 50, 50, 90, 60), room, [bed]);
  assert.deepEqual(p2, [{ type: 'overlap', id: 'b' }]);
  assert.deepEqual(checkItem(item('x', 50, 50, 100, 60), room, [bed]), []);
});

test('findPlace в пустой комнате оставляет допустимое положение', () => {
  const it = item('a', 100, 50, 30, 40);
  assert.deepEqual(findPlace(it, room, [it]), { x: 30, y: 40, rot: 0 });
});

test('findPlace выводит предмет из пересечения в ближайшее место', () => {
  const big = item('big', 200, 300, 0, 0);
  const it = item('a', 100, 100, 150, 100);
  const p = findPlace(it, room, [big, it]);
  assert.deepEqual(p, { x: 200, y: 100, rot: 0 });
});

test('findPlace использует поворот, если иначе не влезает', () => {
  const big = item('big', 210, 300, 0, 0);
  const sofa = item('s', 200, 90, 0, 0);
  const p = findPlace(sofa, room, [big, sofa]);
  assert.deepEqual(p, { x: 210, y: 0, rot: 90 });
});

test('findPlace возвращает null, если не помещается по высоте', () => {
  const it = item('a', 50, 50, 0, 0, 0, 300);
  assert.equal(findPlace(it, room, [it]), null);
});

test('shortage: диван 200×90 в щель шириной 150 — не хватает 50 см', () => {
  // Занято всё, кроме полосы 150×300 справа.
  const big = item('big', 150, 300, 0, 0);
  const sofa = item('s', 200, 90, 0, 0);
  // Повёрнутый 90×200 влез бы, поэтому запретим поворот через квадрат-препятствие:
  // делаем полосу короче 200 по длине.
  const block = item('blk', 150, 150, 150, 150);
  assert.equal(findPlace(sofa, room, [big, block, sofa]), null);
  const s = shortage(sofa, room, [big, block, sofa]);
  // Свободно 150×150: лёжа 200×90 → 50 по ширине; стоя 90×200 → 50 по длине.
  assert.equal(s.byWidth + s.byLength, 50);
  assert.equal(s.byHeight, 0);
});

test('shortage: предмет больше пустой комнаты', () => {
  const it = item('a', 350, 320, 0, 0);
  const s = shortage(it, room, [it]);
  assert.deepEqual(s, { byWidth: 50, byLength: 20, byHeight: 0 });
});

test('shortage учитывает высоту', () => {
  const it = item('a', 50, 50, 0, 0, 0, 270);
  assert.equal(shortage(it, room, [it]).byHeight, 20);
});

test('rotated поворачивает вокруг центра', () => {
  const r = rotated(item('a', 200, 100, 50, 50));
  assert.deepEqual({ x: r.x, y: r.y, rot: r.rot }, { x: 100, y: 0, rot: 90 });
});

test('rotated на 180 и 270 градусов даёт нужные углы и положения', () => {
  const half = rotated(item('a', 200, 100, 50, 50), 180);
  assert.deepEqual({ x: half.x, y: half.y, rot: half.rot }, { x: 50, y: 50, rot: 180 });
  const threeQuarters = rotated(item('a', 200, 100, 50, 50), 270);
  assert.deepEqual({ x: threeQuarters.x, y: threeQuarters.y, rot: threeQuarters.rot }, { x: 100, y: 0, rot: 270 });
});

test('поворот проходит полный цикл 90 градусов', () => {
  const it = item('a', 200, 100, 50, 50);
  let current = { ...it, rot: 0 };
  current = rotated(current, 90);
  assert.equal(current.rot, 90);
  current = rotated(current, 90);
  assert.equal(current.rot, 180);
  current = rotated(current, 90);
  assert.equal(current.rot, 270);
  current = rotated(current, 90);
  assert.equal(current.rot, 0);
});
