// 3D-вид комнаты на чистом WebGL: обзор снаружи и прогулка по комнате от первого лица.
import { furnitureBoxes, roomBoxes } from './furniture3d.js';
import { rectOf, findPlace } from './geometry.js';

// ---------- матрицы 4×4 (по столбцам, как в WebGL) ----------

function perspective(fovy, aspect, near, far) {
  const f = 1 / Math.tan(fovy / 2);
  const nf = 1 / (near - far);
  return [f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0];
}

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => {
  const len = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / len, a[1] / len, a[2] / len];
};

function lookAt(eye, center, up) {
  const z = norm(sub(eye, center));
  const x = norm(cross(up, z));
  const y = cross(z, x);
  return [
    x[0], y[0], z[0], 0,
    x[1], y[1], z[1], 0,
    x[2], y[2], z[2], 0,
    -dot(x, eye), -dot(y, eye), -dot(z, eye), 1,
  ];
}

function multiply(a, b) {
  const out = new Array(16).fill(0);
  for (let c = 0; c < 4; c++) {
    for (let r = 0; r < 4; r++) {
      let s = 0;
      for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k];
      out[c * 4 + r] = s;
    }
  }
  return out;
}

// ---------- шейдеры ----------

const VERT = `
attribute vec3 aPos;
attribute vec3 aNormal;
attribute vec3 aColor;
uniform mat4 uViewProj;
varying vec3 vNormal;
varying vec3 vColor;
varying vec3 vWorld;
void main() {
  vNormal = aNormal;
  vColor = aColor;
  vWorld = aPos;
  gl_Position = uViewProj * vec4(aPos, 1.0);
}`;

const FRAG = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec3 vNormal;
varying vec3 vColor;
varying vec3 vWorld;
uniform vec3 uRoom;
uniform float uNight;
uniform float uUnlit;
uniform float uAlpha;

uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform float uSunPower;

uniform vec3 uLightPos[4];
uniform vec3 uLightColor[4];
uniform float uLightPower[4];
uniform float uLightRange[4];

uniform float uWinAxis;
uniform float uWinPlane;
uniform vec2 uWinU;
uniform vec2 uWinY;
uniform float uBeamPower;
uniform vec3 uBeamColor;

void main() {
  vec3 n = normalize(vNormal);
  vec3 c;
  if (uUnlit > 0.5) {
    c = vColor;
  } else {
    float amb = mix(0.5, 0.13, uNight);
    c = vColor * amb;
    float sun = max(dot(n, -uSunDir), 0.0);
    c += vColor * uSunColor * uSunPower * sun;

    for (int i = 0; i < 4; i++) {
      if (uLightPower[i] > 0.001) {
        vec3 d = uLightPos[i] - vWorld;
        float dist = length(d);
        float att = max(0.0, 1.0 - dist / uLightRange[i]);
        float diff = max(dot(n, d / max(dist, 0.001)), 0.0);
        c += vColor * uLightColor[i] * uLightPower[i] * att * att * (0.25 + 0.75 * diff);
      }
    }

    // Солнечное пятно от окна: луч идёт из проёма в комнату.
    if (uBeamPower > 0.001) {
      float t;
      float u;
      if (uWinAxis < 0.5) {
        t = (vWorld.x - uWinPlane) / uSunDir.x;
        u = vWorld.z - t * uSunDir.z;
      } else {
        t = (vWorld.z - uWinPlane) / uSunDir.z;
        u = vWorld.x - t * uSunDir.x;
      }
      float y = vWorld.y - t * uSunDir.y;
      float inside = step(0.001, t)
        * step(uWinU.x, u) * step(u, uWinU.y)
        * step(uWinY.x, y) * step(y, uWinY.y);
      c += vColor * uBeamColor * uBeamPower * inside * max(dot(n, -uSunDir), 0.0);
    }

    // сетка на полу: тонкие линии каждые 50 см
    if (n.y > 0.9 && abs(vWorld.y) < 0.5 && vWorld.x > 0.0 && vWorld.z > 0.0 && vWorld.x < uRoom.x && vWorld.z < uRoom.z) {
      vec2 g = abs(fract(vWorld.xz / 50.0 + 0.5) - 0.5) * 50.0;
      float line = 1.0 - smoothstep(0.4, 1.2, min(g.x, g.y));
      c = mix(c, c * 0.82, line);
    }
  }
  gl_FragColor = vec4(c, uAlpha);
}`;

function compile(gl, type, src) {
  const sh = gl.createShader(type);
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh));
  return sh;
}

// 6 граней × 2 треугольника; на вершину: позиция, нормаль, цвет
function pushBox(out, b) {
  const { x0, y0, z0, x1, y1, z1 } = b;
  const [r, g, bl] = b.color;
  const quad = (p0, p1, p2, p3, n) => {
    for (const p of [p0, p1, p2, p0, p2, p3]) out.push(p[0], p[1], p[2], n[0], n[1], n[2], r, g, bl);
  };
  quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1]);
  quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1]);
  quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0]);
  quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0]);
  quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0]);
  quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0]);
}

// ---------- свет и улица ----------

// Направление солнца для каждой стены: вектор идёт с улицы в комнату.
export const SUN_BY_WALL = {
  top: norm([0.35, -0.55, 0.78]),
  bottom: norm([0.35, -0.55, -0.78]),
  left: norm([0.78, -0.55, 0.35]),
  right: norm([-0.78, -0.55, 0.35]),
};

const COL = {
  metal: [0.33, 0.34, 0.37],
  shade: [0.88, 0.82, 0.68],
  bulb: [1.0, 0.94, 0.76],
  grass: [0.42, 0.62, 0.34],
  trunk: [0.42, 0.29, 0.18],
  leaf: [0.24, 0.52, 0.27],
  leafLight: [0.31, 0.6, 0.31],
  hill: [0.34, 0.49, 0.32],
  house: [0.82, 0.76, 0.64],
  roof: [0.56, 0.29, 0.23],
  door: [0.33, 0.23, 0.16],
  cloud: [0.96, 0.97, 0.99],
  sun: [1.0, 0.93, 0.62],
  moon: [0.9, 0.93, 1.0],
  star: [0.95, 0.96, 1.0],
};

function rngFrom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// Светильники: люстра в центре и две бра на стенах.
function fixtureParts(room) {
  const W = room.width;
  const L = room.length;
  const H = room.height;
  const cx = W / 2;
  const cz = L / 2;
  const shadeTop = Math.max(24, H - 24);
  const shadeBottom = Math.max(12, shadeTop - 22);
  const sconceY = Math.min(H - 16, Math.max(80, H * 0.68));
  const z1 = L * 0.3;
  const z2 = L * 0.7;
  const lit = [
    { x0: cx - 1, y0: shadeTop, z0: cz - 1, x1: cx + 1, y1: H, z1: cz + 1, color: COL.metal },
    { x0: cx - 22, y0: shadeBottom, z0: cz - 22, x1: cx + 22, y1: shadeTop, z1: cz + 22, color: COL.shade },
    // бра: основания на левой и правой стене
    { x0: 0, y0: sconceY - 11, z0: z1 - 13, x1: 4, y1: sconceY + 11, z1: z1 + 13, color: COL.metal },
    { x0: W - 4, y0: sconceY - 11, z0: z2 - 13, x1: W, y1: sconceY + 11, z1: z2 + 13, color: COL.metal },
  ];
  const glow = [
    { x0: cx - 7, y0: shadeBottom - 3, z0: cz - 7, x1: cx + 7, y1: shadeBottom + 1, z1: cz + 7, color: COL.bulb },
    { x0: 3, y0: sconceY - 7, z0: z1 - 7, x1: 6, y1: sconceY + 7, z1: z1 + 7, color: COL.bulb },
    { x0: W - 6, y0: sconceY - 7, z0: z2 - 7, x1: W - 3, y1: sconceY + 7, z1: z2 + 7, color: COL.bulb },
  ];
  const reach = Math.max(W, L, H);
  const lights = [
    { pos: [cx, Math.max(12, shadeBottom - 5), cz], color: [1.0, 0.82, 0.58], range: reach * 1.35 },
    { pos: [18, sconceY, z1], color: [1.0, 0.78, 0.52], range: reach * 0.85 },
    { pos: [W - 18, sconceY, z2], color: [1.0, 0.78, 0.52], range: reach * 0.85 },
  ];
  return { lit, glow, lights };
}

// Простой пейзаж вокруг дома: газон, деревья, холмы, домики, небо со светилами.
function outdoorParts(room, sunDir) {
  const W = room.width;
  const L = room.length;
  const H = room.height;
  const cx = W / 2;
  const cz = L / 2;
  const R = Math.max(W, L, 400);
  const rnd = rngFrom(20261202);
  const ground = [];
  const landscape = [];
  const box = (arr, x0, y0, z0, x1, y1, z1, color) => arr.push({ x0, y0, z0, x1, y1, z1, color });

  // газон
  const g = R * 4 + 2200;
  box(ground, -g, -40, -g, g, -4.5, g, COL.grass);

  // дальние холмы
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + 0.2;
    const dist = R * (3.0 + (i % 3) * 0.5);
    const x = cx + Math.cos(a) * dist;
    const z = cz + Math.sin(a) * dist;
    const hw = R * (0.75 + rnd() * 0.55);
    const hh = 100 + rnd() * 180;
    box(landscape, x - hw, -4, z - hw * 0.45, x + hw, hh, z + hw * 0.45, COL.hill);
  }

  // деревья вокруг комнаты — видны из окна на любой стене
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + 0.35 + rnd() * 0.18;
    const dist = R * (1.7 + rnd() * 0.9);
    const x = cx + Math.cos(a) * dist;
    const z = cz + Math.sin(a) * dist;
    const trunkH = 90 + rnd() * 90;
    const crownW = 110 + rnd() * 90;
    const crownH = 100 + rnd() * 110;
    box(landscape, x - 12, -4, z - 12, x + 12, trunkH, z + 12, COL.trunk);
    box(landscape, x - crownW / 2, trunkH - 10, z - crownW / 2, x + crownW / 2, trunkH + crownH, z + crownW / 2, COL.leaf);
    box(landscape, x - crownW * 0.32, trunkH + crownH * 0.55, z - crownW * 0.32, x + crownW * 0.32, trunkH + crownH + crownH * 0.35, z + crownW * 0.32, COL.leafLight);
  }

  // кусты ближе к дому
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + 0.8;
    const dist = R * (0.82 + rnd() * 0.2);
    const x = cx + Math.cos(a) * dist;
    const z = cz + Math.sin(a) * dist;
    const s = 45 + rnd() * 45;
    box(landscape, x - s, -4, z - s, x + s, s * 1.15, z + s, COL.leafLight);
  }

  // три домика вдалеке
  for (let i = 0; i < 3; i++) {
    const a = 0.7 + i * 2.05;
    const dist = R * (1.75 + i * 0.25);
    const x = cx + Math.cos(a) * dist;
    const z = cz + Math.sin(a) * dist;
    const bw = 240 + i * 30;
    const bd = 210 + i * 20;
    const bh = 210 + i * 15;
    box(landscape, x - bw / 2, -4, z - bd / 2, x + bw / 2, bh, z + bd / 2, COL.house);
    box(landscape, x - bw / 2 - 22, bh, z - bd / 2 - 22, x + bw / 2 + 22, bh + 48, z + bd / 2 + 22, COL.roof);
    box(landscape, x - 28, -4, z + bd / 2 - 2, x + 28, 105, z + bd / 2 + 3, COL.door);
    box(landscape, x + bw * 0.18, 95, z + bd / 2 - 2, x + bw * 0.18 + 45, 150, z + bd / 2 + 3, [0.7, 0.84, 0.9]);
  }

  const sky = [cx, Math.max(H * 1.2, 400), cz];
  const sunPos = [
    sky[0] - sunDir[0] * 5200,
    Math.max(900, sky[1] - sunDir[1] * 5200),
    sky[2] - sunDir[2] * 5200,
  ];
  const sun = [];
  box(sun, sunPos[0] - 170, sunPos[1] - 170, sunPos[2] - 170, sunPos[0] + 170, sunPos[1] + 170, sunPos[2] + 170, COL.sun);

  const moonPos = [sunPos[0] + 1800, sunPos[1] + 350, sunPos[2] - 900];
  const moon = [];
  box(moon, moonPos[0] - 130, moonPos[1] - 130, moonPos[2] - 130, moonPos[0] + 130, moonPos[1] + 130, moonPos[2] + 130, COL.moon);

  const clouds = [];
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + 0.4;
    const dist = 2600 + rnd() * 2200;
    const x = cx + Math.cos(a) * dist;
    const z = cz + Math.sin(a) * dist;
    const y = 1500 + rnd() * 900;
    const w = 420 + rnd() * 300;
    box(clouds, x - w, y, z - 110, x + w, y + 80, z + 110, COL.cloud);
    box(clouds, x - w * 0.55, y + 70, z - 80, x + w * 0.5, y + 150, z + 80, COL.cloud);
  }

  const stars = [];
  for (let i = 0; i < 70; i++) {
    const a = rnd() * Math.PI * 2;
    const el = 0.18 + rnd() * 1.05;
    const dist = 4800;
    const x = cx + Math.cos(a) * Math.cos(el) * dist;
    const z = cz + Math.sin(a) * Math.cos(el) * dist;
    const y = Math.sin(el) * dist + 300;
    const s = 16 + rnd() * 22;
    box(stars, x - s, y - s, z - s, x + s, y + s, z + s, COL.star);
  }
  return { ground, landscape, sun, moon, clouds, stars };
}

// ---------- сцена ----------

const PLAYER_R = 25;      // радиус «человека», см
const WALK_SPEED = 140;   // см/с
const RUN_SPEED = 320;
const MOUSE_SENS = 0.0025;

// ---------- рост человека и камера ----------

const REF_HEIGHT = 170;   // базовый рост, см
const EYE_MIN = 40;       // ниже этой отметки камеру не опускаем

// Высота глаз: ровно введённый рост, но не выше потолка (иначе камера окажется в потолке).
export function eyeLevel(room, personHeight) {
  return Math.max(EYE_MIN, Math.min(personHeight, room.height - 10));
}

// Угол обзора (вертикальный, радианы). Чем ниже глаза, тем шире обзор,
// чтобы комната целиком оставалась видна; при росте 170 см — базовый угол.
export function viewFov(baseDeg, personHeight) {
  const deg = baseDeg + (REF_HEIGHT - personHeight) * 0.08;
  return (Math.max(baseDeg - 8, Math.min(baseDeg + 8, deg)) * Math.PI) / 180;
}

// Наклон обзора: чем выше глаза относительно комнаты, тем больше смотрим вниз.
export function overviewPitch(room, personHeight) {
  const ratio = eyeLevel(room, personHeight) / Math.max(1, room.height);
  return Math.max(0.45, Math.min(1.05, 0.72 + (ratio - 0.63) * 0.5));
}

// Пересечение луча с коробкой (метод плит). Возвращает дистанцию или null.
function rayBox(origin, dir, min, max) {
  let t0 = 0;
  let t1 = Infinity;
  for (const i of [0, 1, 2]) {
    if (Math.abs(dir[i]) < 1e-9) {
      if (origin[i] < min[i] || origin[i] > max[i]) return null;
      continue;
    }
    let a = (min[i] - origin[i]) / dir[i];
    let b = (max[i] - origin[i]) / dir[i];
    if (a > b) [a, b] = [b, a];
    if (a > t0) t0 = a;
    if (b < t1) t1 = b;
    if (t0 > t1) return null;
  }
  return t0;
}

export function createScene3D({ root, canvas, prompt, help, crosshair, toast, buttons, windowPanel, t, onClose }) {
  const gl = canvas.getContext('webgl', { antialias: true });
  if (!gl) return null;

  const prog = gl.createProgram();
  gl.attachShader(prog, compile(gl, gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, compile(gl, gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  const loc = {
    pos: gl.getAttribLocation(prog, 'aPos'),
    normal: gl.getAttribLocation(prog, 'aNormal'),
    color: gl.getAttribLocation(prog, 'aColor'),
    viewProj: gl.getUniformLocation(prog, 'uViewProj'),
    room: gl.getUniformLocation(prog, 'uRoom'),
    night: gl.getUniformLocation(prog, 'uNight'),
    unlit: gl.getUniformLocation(prog, 'uUnlit'),
    alpha: gl.getUniformLocation(prog, 'uAlpha'),
    sunDir: gl.getUniformLocation(prog, 'uSunDir'),
    sunColor: gl.getUniformLocation(prog, 'uSunColor'),
    sunPower: gl.getUniformLocation(prog, 'uSunPower'),
    winAxis: gl.getUniformLocation(prog, 'uWinAxis'),
    winPlane: gl.getUniformLocation(prog, 'uWinPlane'),
    winU: gl.getUniformLocation(prog, 'uWinU'),
    winY: gl.getUniformLocation(prog, 'uWinY'),
    beamPower: gl.getUniformLocation(prog, 'uBeamPower'),
    beamColor: gl.getUniformLocation(prog, 'uBeamColor'),
    lightPos: [],
    lightColor: [],
    lightPower: [],
    lightRange: [],
  };
  for (let i = 0; i < 4; i++) {
    loc.lightPos.push(gl.getUniformLocation(prog, `uLightPos[${i}]`));
    loc.lightColor.push(gl.getUniformLocation(prog, `uLightColor[${i}]`));
    loc.lightPower.push(gl.getUniformLocation(prog, `uLightPower[${i}]`));
    loc.lightRange.push(gl.getUniformLocation(prog, `uLightRange[${i}]`));
  }
  const buffer = gl.createBuffer();

  let room = null;
  let obstacles = [];   // прямоугольники мебели на полу (для столкновений)
  let pickedItems = []; // предметы для выбора кликом
  let badIds = new Set();
  let selectedId = null;
  let ranges = {};      // name → { first, count }
  let mode = 'overview';
  let running = false;
  let lastTime = 0;
  let personHeight = REF_HEIGHT;
  let windowConfig = null;
  let windowInfo = null;
  let sunDir = SUN_BY_WALL.top;
  let fixtureLights = [];
  let night = false;
  let onSelect = null;
  let onRotate = null;
  let lastCamera = null; // положение камеры последнего кадра — для выбора кликом
  let toastTimer = 0;
  const keys = new Set();
  const orbit = { yaw: 0.65, pitch: 0.8, dist: 800 };
  const walker = { x: 0, z: 0, eye: 160, yaw: 0, pitch: 0, ghost: false };
  let dragLook = null;  // перетаскивание мышью (обзор или запасной вариант без захвата курсора)

  function buildMesh(items) {
    const data = [];
    const add = (name, boxes) => {
      const first = data.length / 9;
      boxes.forEach((b) => pushBox(data, b));
      ranges[name] = { first, count: data.length / 9 - first };
    };
    ranges = {};
    const rb = roomBoxes(room, windowConfig);
    windowInfo = rb.window;
    sunDir = SUN_BY_WALL[windowInfo?.wall] || SUN_BY_WALL.top;
    add('static', [
      ...rb.floor,
      ...items.flatMap((it) => furnitureBoxes(it, {
        bad: badIds.has(it.id),
        selected: it.id === selectedId,
      })),
    ]);
    for (const side of Object.keys(rb.walls)) {
      const frame = windowInfo?.wall === side ? rb.windowFrame : [];
      add(`wall-${side}`, [...rb.walls[side], ...frame]);
      if (windowInfo?.wall === side) add(`glass-${side}`, rb.windowGlass);
    }
    add('ceiling', rb.ceiling);
    const fx = fixtureParts(room);
    fixtureLights = fx.lights;
    add('fixtures', fx.lit);
    add('glow', fx.glow);
    const out = outdoorParts(room, sunDir);
    add('ground', out.ground);
    add('landscape', out.landscape);
    add('sun', out.sun);
    add('moon', out.moon);
    add('clouds', out.clouds);
    add('stars', out.stars);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
  }

  // Полная синхронизация сцены с состоянием планировщика: поворот, перенос,
  // добавление и удаление мебели, окно и время суток видны в 3D сразу.
  function setData(items, bad, selected, win) {
    pickedItems = items;
    obstacles = items.map(rectOf);
    badIds = bad instanceof Set ? bad : new Set(bad || []);
    selectedId = selected ?? null;
    if (win) windowConfig = win;
    if (room) buildMesh(items);
    updateUi();
  }

  // ---------- столкновения при ходьбе ----------

  function hitsFurniture(x, z) {
    return obstacles.some((r) => {
      const cx = Math.max(r.x, Math.min(x, r.x + r.w));
      const cz = Math.max(r.y, Math.min(z, r.y + r.l));
      return Math.hypot(x - cx, z - cz) < PLAYER_R;
    });
  }

  function canStand(x, z) {
    if (x < PLAYER_R || z < PLAYER_R || x > room.width - PLAYER_R || z > room.length - PLAYER_R) return false;
    return walker.ghost || !hitsFurniture(x, z);
  }

  function step(dt) {
    let fwd = 0;
    let side = 0;
    if (keys.has('KeyW') || keys.has('ArrowUp')) fwd += 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) fwd -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) side += 1;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) side -= 1;
    if (!fwd && !side) return;
    const speed = (keys.has('ShiftLeft') || keys.has('ShiftRight') ? RUN_SPEED : WALK_SPEED) * dt;
    const len = Math.hypot(fwd, side);
    const sy = Math.sin(walker.yaw);
    const cy = Math.cos(walker.yaw);
    // вперёд = (sin yaw, cos yaw), вправо = (−cos yaw, sin yaw)
    const dx = ((fwd * sy - side * cy) / len) * speed;
    const dz = ((fwd * cy + side * sy) / len) * speed;
    // по осям отдельно — так можно скользить вдоль стены
    if (canStand(walker.x + dx, walker.z)) walker.x += dx;
    if (canStand(walker.x, walker.z + dz)) walker.z += dz;
    if (walker.ghost && !hitsFurniture(walker.x, walker.z)) walker.ghost = false;
  }

  // ---------- выбор мебели кликом ----------

  function pick(clientX, clientY) {
    if (!lastCamera) return null;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    const nx = ((clientX - rect.left) / rect.width) * 2 - 1;
    const ny = 1 - ((clientY - rect.top) / rect.height) * 2;
    const { eye, fwd, right, up, tanHalf, aspect } = lastCamera;
    const dir = norm([
      fwd[0] + right[0] * nx * tanHalf * aspect + up[0] * ny * tanHalf,
      fwd[1] + right[1] * nx * tanHalf * aspect + up[1] * ny * tanHalf,
      fwd[2] + right[2] * nx * tanHalf * aspect + up[2] * ny * tanHalf,
    ]);
    let bestId = null;
    let bestT = Infinity;
    for (const it of pickedItems) {
      const r = rectOf(it);
      const t = rayBox(eye, dir, [r.x, 0, r.y], [r.x + r.w, it.h, r.y + r.l]);
      if (t !== null && t > 0 && t < bestT) {
        bestT = t;
        bestId = it.id;
      }
    }
    return bestId;
  }

  // ---------- кадр ----------

  function resize() {
    const dpr = window.devicePixelRatio || 1;
    const w = Math.round(canvas.clientWidth * dpr);
    const h = Math.round(canvas.clientHeight * dpr);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    gl.viewport(0, 0, canvas.width, canvas.height);
    return canvas.width / Math.max(1, canvas.height);
  }

  function draw() {
    const aspect = resize();
    const W = room.width;
    const L = room.length;
    const H = room.height;
    let eye;
    let view;
    let proj;
    if (mode === 'walk') {
      walker.eye = eyeLevel(room, personHeight);
      eye = [walker.x, walker.eye, walker.z];
      const cp = Math.cos(walker.pitch);
      const dir = [cp * Math.sin(walker.yaw), Math.sin(walker.pitch), cp * Math.cos(walker.yaw)];
      view = lookAt(eye, [eye[0] + dir[0], eye[1] + dir[1], eye[2] + dir[2]], [0, 1, 0]);
      proj = perspective(viewFov(70, personHeight), aspect, 5, 20000);
      lastCamera = null;
    } else {
      // Точка вращения — на уровне глаз человека: рост двигает камеру и наклон обзора.
      const target = [W / 2, Math.min(H * 0.6, Math.max(H * 0.15, eyeLevel(room, personHeight) * 0.5)), L / 2];
      const cp = Math.cos(orbit.pitch);
      eye = [
        target[0] + orbit.dist * cp * Math.sin(orbit.yaw),
        target[1] + orbit.dist * Math.sin(orbit.pitch),
        target[2] + orbit.dist * cp * Math.cos(orbit.yaw),
      ];
      view = lookAt(eye, target, [0, 1, 0]);
      const fov = viewFov(50, personHeight);
      proj = perspective(fov, aspect, 10, orbit.dist * 4 + 20000);
      // Базис камеры нужен, чтобы по клику пустить луч в сцену и выбрать мебель.
      const fwd = norm(sub(target, eye));
      const right = norm(cross(fwd, [0, 1, 0]));
      const up = cross(right, fwd);
      lastCamera = { eye, fwd, right, up, tanHalf: Math.tan(fov / 2), aspect };
    }

    gl.clearColor(...(night ? [0.015, 0.025, 0.06, 1] : [0.74, 0.85, 0.96, 1]));
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.useProgram(prog);
    gl.uniformMatrix4fv(loc.viewProj, false, new Float32Array(multiply(proj, view)));
    gl.uniform3f(loc.room, W, H, L);
    gl.uniform1f(loc.night, night ? 1 : 0);
    gl.uniform1f(loc.unlit, 0);
    gl.uniform1f(loc.alpha, 1);

    const sunColor = night ? [0.56, 0.68, 1.0] : [1.0, 0.9, 0.72];
    gl.uniform3fv(loc.sunDir, new Float32Array(sunDir));
    gl.uniform3fv(loc.sunColor, new Float32Array(sunColor));
    gl.uniform1f(loc.sunPower, night ? 0.14 : 0.34);

    if (windowInfo) {
      gl.uniform1f(loc.winAxis, windowInfo.axis);
      gl.uniform1f(loc.winPlane, windowInfo.plane);
      gl.uniform2f(loc.winU, windowInfo.u0, windowInfo.u1);
      gl.uniform2f(loc.winY, windowInfo.y0, windowInfo.y1);
    } else {
      gl.uniform1f(loc.winAxis, 0);
      gl.uniform1f(loc.winPlane, 0);
      gl.uniform2f(loc.winU, 0, 0);
      gl.uniform2f(loc.winY, 0, 0);
    }
    gl.uniform1f(loc.beamPower, night ? 0 : 0.42);
    gl.uniform3fv(loc.beamColor, new Float32Array([1.0, 0.84, 0.56]));

    // Четыре источника: окно (днём) + люстра и два бра (ночью).
    let winLightPos = [W / 2, H / 2, 0];
    if (windowInfo) {
      const wcx = (windowInfo.x0 + windowInfo.x1) / 2;
      const wcy = (windowInfo.y0 + windowInfo.y1) / 2;
      const wcz = (windowInfo.z0 + windowInfo.z1) / 2;
      const ix = windowInfo.wall === 'left' ? 1 : windowInfo.wall === 'right' ? -1 : 0;
      const iz = windowInfo.wall === 'top' ? 1 : windowInfo.wall === 'bottom' ? -1 : 0;
      winLightPos = [wcx + ix * 35, wcy, wcz + iz * 35];
    }
    const maxDim = Math.max(W, L, H);
    const windowLight = {
      pos: winLightPos,
      color: night ? [0.55, 0.68, 1.0] : [1.0, 0.9, 0.72],
      range: maxDim * 1.5,
    };
    const lights = [windowLight, ...fixtureLights];
    const powers = night ? [0.06, 0.9, 0.5, 0.5] : [0.32, 0.02, 0.02, 0.02];
    for (let i = 0; i < 4; i++) {
      const l = lights[i] || { pos: [0, 0, 0], color: [1, 1, 1], range: 1 };
      gl.uniform3fv(loc.lightPos[i], new Float32Array(l.pos));
      gl.uniform3fv(loc.lightColor[i], new Float32Array(l.color));
      gl.uniform1f(loc.lightPower[i], powers[i]);
      gl.uniform1f(loc.lightRange[i], Math.max(50, l.range || 1));
    }

    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    const stride = 9 * 4;
    gl.enableVertexAttribArray(loc.pos);
    gl.vertexAttribPointer(loc.pos, 3, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(loc.normal);
    gl.vertexAttribPointer(loc.normal, 3, gl.FLOAT, false, stride, 12);
    gl.enableVertexAttribArray(loc.color);
    gl.vertexAttribPointer(loc.color, 3, gl.FLOAT, false, stride, 24);

    const drawRange = (name) => {
      const r = ranges[name];
      if (r && r.count) gl.drawArrays(gl.TRIANGLES, r.first, r.count);
    };
    // в обзоре прячем стены, которые стоят между камерой и комнатой, и потолок
    const outside = {
      left: eye[0] < 0, right: eye[0] > W, top: eye[2] < 0, bottom: eye[2] > L,
    };

    drawRange('ground');
    // Улица видна только изнутри — в обзоре деревья не загораживают комнату.
    if (mode === 'walk') {
      drawRange('landscape');
      gl.uniform1f(loc.unlit, 1);
      if (night) {
        drawRange('moon');
        drawRange('stars');
      } else {
        drawRange('sun');
        drawRange('clouds');
      }
      gl.uniform1f(loc.unlit, 0);
    }
    drawRange('static');
    for (const side of ['left', 'right', 'top', 'bottom']) {
      if (mode === 'walk' || !outside[side]) drawRange(`wall-${side}`);
    }
    if (mode === 'walk') drawRange('ceiling');
    drawRange('fixtures');
    gl.uniform1f(loc.unlit, 1);
    drawRange('glow');
    gl.uniform1f(loc.unlit, 0);

    // Стекло рисуем последним и полупрозрачным, чтобы сквозь него был виден пейзаж.
    if (windowInfo) {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.uniform1f(loc.alpha, 0.24);
      for (const side of ['left', 'right', 'top', 'bottom']) {
        if (mode === 'walk' || !outside[side]) drawRange(`glass-${side}`);
      }
      gl.uniform1f(loc.alpha, 1);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }
  }

  function frame(time) {
    if (!running) return;
    const dt = Math.min(0.05, (time - (lastTime || time)) / 1000);
    lastTime = time;
    if (mode === 'walk') step(dt);
    draw();
    requestAnimationFrame(frame);
  }

  // ---------- режимы и интерфейс ----------

  const locked = () => document.pointerLockElement === canvas;
  // Захват курсора; если браузер его не даёт — смотрим перетаскиванием мыши.
  let lockFailed = !canvas.requestPointerLock;
  function lockPointer() {
    if (lockFailed || locked()) return;
    try {
      const p = canvas.requestPointerLock();
      if (p && p.catch) p.catch(() => { lockFailed = true; updateUi(); });
    } catch {
      lockFailed = true;
    }
  }
  document.addEventListener('pointerlockerror', () => {
    lockFailed = true;
    updateUi();
  });

  function updateUi() {
    buttons.overview.classList.toggle('active', mode === 'overview');
    buttons.walk.classList.toggle('active', mode === 'walk');
    const rotateButtons = Array.isArray(buttons.rotate) ? buttons.rotate : buttons.rotate ? [buttons.rotate] : [];
    for (const btn of rotateButtons) if (btn) btn.disabled = selectedId === null;
    if (buttons.daynight) {
      buttons.daynight.textContent = night ? t('toDay') : t('toNight');
      buttons.daynight.classList.toggle('active', night);
    }
    const eye = room ? Math.round(eyeLevel(room, personHeight)) : Math.round(personHeight);
    help.textContent = `${mode === 'walk' ? t('help3dWalk') : t('help3dOverview')} ${t('height3d', { cm: eye })}`;
    prompt.hidden = !(mode === 'walk' && !locked() && !lockFailed);
    crosshair.hidden = mode !== 'walk';
  }

  function toggleNight() {
    night = !night;
    updateUi();
  }

  // Сообщение поверх 3D-сцены (поворот, выбор, ошибки).
  function notify(text, type = 'info') {
    if (!toast) return;
    toast.textContent = text;
    toast.className = `v3-msg ${type}`;
    toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toast.hidden = true; }, 3200);
  }

  function setMode(next) {
    mode = next;
    if (mode === 'walk') {
      // встаём в свободное место, ближайшее к центру комнаты
      const spot = { id: '__player', w: 60, l: 60, h: 0, rot: 0, x: Math.round(room.width / 2 - 30), y: Math.round(room.length / 2 - 30) };
      const place = findPlace(spot, room, obstacles.map((r, i) => ({ id: i, w: r.w, l: r.l, h: 0, x: r.x, y: r.y, rot: 0 })));
      walker.x = place ? place.x + 30 : room.width / 2;
      walker.z = place ? place.y + 30 : room.length / 2;
      walker.x = Math.min(Math.max(walker.x, PLAYER_R), room.width - PLAYER_R);
      walker.z = Math.min(Math.max(walker.z, PLAYER_R), room.length - PLAYER_R);
      walker.ghost = hitsFurniture(walker.x, walker.z); // места нет — проходим сквозь мебель, пока не выйдем
      // смотрим в сторону дальней от нас части комнаты
      walker.yaw = Math.atan2(room.width / 2 - walker.x || 0.001, room.length - walker.z);
      walker.pitch = -0.08;
      lockPointer();
    } else if (locked()) {
      document.exitPointerLock();
    }
    keys.clear();
    updateUi();
  }

  canvas.addEventListener('pointerdown', (evt) => {
    if (mode === 'walk' && !lockFailed && !locked()) {
      lockPointer();
      return;
    }
    dragLook = {
      x: evt.clientX, y: evt.clientY, id: evt.pointerId, startX: evt.clientX, startY: evt.clientY,
    };
    try { canvas.setPointerCapture(evt.pointerId); } catch { /* перетаскивание работает и без захвата */ }
    updateUi();
  });

  canvas.addEventListener('pointermove', (evt) => {
    if (mode === 'walk' && locked()) {
      walker.yaw -= evt.movementX * MOUSE_SENS;
      walker.pitch = Math.max(-1.4, Math.min(1.4, walker.pitch - evt.movementY * MOUSE_SENS));
      return;
    }
    if (!dragLook || evt.pointerId !== dragLook.id) return;
    const dx = evt.clientX - dragLook.x;
    const dy = evt.clientY - dragLook.y;
    dragLook.x = evt.clientX;
    dragLook.y = evt.clientY;
    if (mode === 'walk') {
      walker.yaw -= dx * MOUSE_SENS * 1.5;
      walker.pitch = Math.max(-1.4, Math.min(1.4, walker.pitch - dy * MOUSE_SENS * 1.5));
    } else {
      orbit.yaw -= dx * 0.008;
      orbit.pitch = Math.max(0.12, Math.min(1.45, orbit.pitch + dy * 0.006));
    }
  });

  const endDrag = (evt) => {
    const drag = dragLook;
    dragLook = null;
    // Короткий клик (а не вращение) в обзоре выбирает мебель под курсором.
    if (drag && evt && mode === 'overview'
      && Math.hypot(evt.clientX - drag.startX, evt.clientY - drag.startY) < 5) {
      onSelect?.(pick(evt.clientX, evt.clientY));
    }
    updateUi();
  };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  canvas.addEventListener('wheel', (evt) => {
    evt.preventDefault();
    if (mode !== 'overview') return;
    const size = Math.max(room.width, room.length, room.height);
    orbit.dist = Math.max(size * 0.4, Math.min(size * 5, orbit.dist * Math.exp(evt.deltaY * 0.001)));
  }, { passive: false });

  document.addEventListener('pointerlockchange', updateUi);

  function onKeyDown(evt) {
    if (!running) return;
    if (evt.code === 'Escape') {
      if (!locked()) close();
      return;
    }
    // Поворот выбранной мебели прямо в 3D — сцена перестроится сразу.
    // evt.key проверяем тоже: в некоторых окружениях evt.code пустой, а на кириллице приходит «к».
    if (evt.code === 'KeyR' || evt.key === 'r' || evt.key === 'R' || evt.key === 'к' || evt.key === 'К') {
      evt.preventDefault();
      onRotate?.();
      return;
    }
    // День/ночь по клавише N.
    if (evt.code === 'KeyN' || evt.key === 'n' || evt.key === 'N' || evt.key === 'т' || evt.key === 'Т') {
      evt.preventDefault();
      toggleNight();
      return;
    }
    if (mode === 'walk' && /^(Key[WASD]|Arrow|Shift)/.test(evt.code)) {
      keys.add(evt.code);
      evt.preventDefault();
    }
  }
  const onKeyUp = (evt) => keys.delete(evt.code);
  const onBlur = () => keys.clear();

  buttons.overview.addEventListener('click', () => setMode('overview'));
  buttons.walk.addEventListener('click', () => setMode('walk'));
  buttons.close.addEventListener('click', () => close());
  const rotateButtons = Array.isArray(buttons.rotate) ? buttons.rotate : buttons.rotate ? [buttons.rotate] : [];
  for (const btn of rotateButtons) btn?.addEventListener('click', () => onRotate?.(Number(btn.dataset.rotate) || 90));
  buttons.daynight?.addEventListener('click', toggleNight);
  // Панель окна прямо в полноэкранной сцене: боковая панель там недоступна.
  buttons.window?.addEventListener('click', () => {
    if (!windowPanel) return;
    windowPanel.hidden = !windowPanel.hidden;
    buttons.window.classList.toggle('active', !windowPanel.hidden);
  });

  function open(roomData, items, bad, options = {}) {
    room = { ...roomData };
    personHeight = Number(options.personHeight) > 0 ? Number(options.personHeight) : REF_HEIGHT;
    onSelect = options.onSelect ?? null;
    onRotate = options.onRotate ?? null;
    if (options.window) windowConfig = options.window;
    setData(items, bad, options.selectedId, options.window);
    mode = 'overview';
    root.hidden = false;
    // на узком экране отходим дальше, чтобы комната поместилась по ширине
    const size = Math.max(room.width, room.length, room.height);
    const aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight);
    orbit.dist = (size * 1.9) / Math.min(1, Math.max(0.4, aspect));
    orbit.yaw = 0.65;
    orbit.pitch = overviewPitch(room, personHeight);
    document.body.classList.add('view3d-open');
    // растягиваем сцену на весь экран (если браузер разрешит), иначе — на всё окно
    if (root.requestFullscreen && !document.fullscreenElement) root.requestFullscreen().catch(() => {});
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    running = true;
    lastTime = 0;
    updateUi();
    requestAnimationFrame(frame);
  }

  function close() {
    if (!running) return;
    running = false;
    keys.clear();
    if (locked()) document.exitPointerLock();
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('blur', onBlur);
    root.hidden = true;
    document.body.classList.remove('view3d-open');
    if (windowPanel) windowPanel.hidden = true;
    buttons.window?.classList.remove('active');
    onClose?.();
  }

  // Обновление без повторного открытия: мебель, окно, время суток — сразу в 3D.
  function update(items, bad, selected, win) {
    if (!running || !room) return;
    setData(items, bad, selected, win);
  }

  // Новый рост: камера и наклон обзора пересчитываются на лету.
  function setPersonHeight(next) {
    const h = Number(next);
    if (!Number.isFinite(h) || h <= 0) return;
    personHeight = h;
    if (room) orbit.pitch = overviewPitch(room, personHeight);
    updateUi();
  }

  return {
    open, close, isOpen: () => running, refreshTexts: updateUi, update, setPersonHeight, notify,
  };
}
