import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveWindow, roomBoxes } from '../public/js/furniture3d.js';
import { SUN_BY_WALL } from '../public/js/scene3d.js';

const room = { width: 400, length: 350, height: 270 };
const EPS = 1e-9;

const alongOf = (wall) => (wall === 'left' || wall === 'right' ? room.length : room.width);

test('окно подгоняется под комнату на любой стене', () => {
  for (const wall of ['top', 'bottom', 'left', 'right']) {
    const w = resolveWindow(room, { wall, offset: 99999, width: 99999, height: 99999 });
    assert.equal(w.wall, wall);
    const along = alongOf(wall);
    assert.ok(w.width > 0 && w.width <= along, `${wall}: ширина`);
    assert.ok(w.offset >= 0 && w.offset + w.width <= along + EPS, `${wall}: смещение`);
    assert.ok(w.y0 >= 0 && w.y1 <= room.height, `${wall}: высота`);
    assert.equal(w.axis, wall === 'left' || wall === 'right' ? 0 : 1, `${wall}: ось плоскости`);
    assert.ok(w.u1 > w.u0, `${wall}: пустой проём`);
  }
});

test('окно по умолчанию: 140×140 на 80 см от пола', () => {
  const w = resolveWindow(room, {});
  assert.equal(w.wall, 'top');
  assert.deepEqual([w.x0, w.x1, w.y0, w.y1], [0, 140, 80, 220]);
  assert.deepEqual([w.u0, w.u1], [0, 140]);
});

test('стена с окном — четыре сегмента, проём свободен, рама и стекло на месте', () => {
  for (const wall of ['top', 'bottom', 'left', 'right']) {
    const win = resolveWindow(room, { wall, offset: 130, width: 140, height: 140 });
    const rb = roomBoxes(room, win);
    assert.ok(rb.window, `${wall}: нет данных окна`);
    assert.equal(rb.walls[wall].length, 4, `${wall}: должно быть 4 сегмента`);
    const vertical = wall === 'left' || wall === 'right';
    for (const b of rb.walls[wall]) {
      const b0 = vertical ? b.z0 : b.x0;
      const b1 = vertical ? b.z1 : b.x1;
      const overlapU = Math.min(b1, win.u1) - Math.max(b0, win.u0);
      const overlapY = Math.min(b.y1, win.y1) - Math.max(b.y0, win.y0);
      assert.ok(overlapU <= EPS || overlapY <= EPS, `${wall}: стена перекрывает проём`);
    }
    assert.equal(rb.windowFrame.length, 5, `${wall}: рама и подоконник`);
    assert.equal(rb.windowGlass.length, 1, `${wall}: стекло`);
    const g = rb.windowGlass[0];
    const g0 = vertical ? g.z0 : g.x0;
    const g1 = vertical ? g.z1 : g.x1;
    assert.ok(g0 > win.u0 && g1 < win.u1, `${wall}: стекло шире проёма`);
    assert.ok(g.y0 > win.y0 && g.y1 < win.y1, `${wall}: стекло выше проёма`);
  }
});

test('без окна стена сплошная, а с окном окно не выходит за её длину', () => {
  const plain = roomBoxes(room);
  assert.equal(plain.window, null);
  assert.equal(plain.walls.top.length, 1);
  const rb = roomBoxes(room, { wall: 'left', offset: 9999, width: 140, height: 140 });
  for (const b of rb.walls.left) {
    assert.ok(b.z0 >= -12 && b.z1 <= room.length + 12, 'сегмент вылез за стену');
  }
  const w = rb.window;
  assert.ok(w.offset + w.width <= room.length + EPS);
});

test('солнце светит с улицы в комнату через окно на каждой стене', () => {
  const inward = {
    top: [0, 0, 1], bottom: [0, 0, -1], left: [1, 0, 0], right: [-1, 0, 0],
  };
  for (const wall of ['top', 'bottom', 'left', 'right']) {
    const s = SUN_BY_WALL[wall];
    const dot = s[0] * inward[wall][0] + s[2] * inward[wall][2];
    assert.ok(dot > 0.5, `${wall}: луч не направлен внутрь`);
    assert.ok(s[1] < 0, `${wall}: солнце должно светить вниз`);
  }
});
