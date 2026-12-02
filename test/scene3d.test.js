import { test } from 'node:test';
import assert from 'node:assert/strict';
import { eyeLevel, viewFov, overviewPitch } from '../public/js/scene3d.js';

test('рост задаёт высоту глаз, но не выше потолка', () => {
  assert.equal(eyeLevel({ height: 270 }, 180), 180);
  assert.equal(eyeLevel({ height: 150 }, 180), 140);
  assert.equal(eyeLevel({ height: 270 }, 20), 40);
});

test('угол обзора шире при низком росте, наклон растёт с ростом', () => {
  const low = viewFov(70, 120);
  const mid = viewFov(70, 170);
  const high = viewFov(70, 220);
  assert.ok(low > mid && mid > high, 'обзор должен сужаться с ростом');
  assert.ok(Math.abs(mid - (70 * Math.PI) / 180) < 1e-12, 'при 170 см угол равен базовому');

  const shortView = overviewPitch({ height: 270 }, 120);
  const tallView = overviewPitch({ height: 270 }, 220);
  assert.ok(tallView > shortView, 'чем выше глаза, тем больше наклон вниз');
});

test('рост выше комнаты не поднимает камеру в потолок', () => {
  const room = { width: 300, length: 300, height: 240 };
  const eye = eyeLevel(room, 250);
  assert.equal(eye, 230);
  assert.ok(eye < room.height);
});
