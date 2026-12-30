// The rolling dice: real physics (cannon-es) drawn with three.js. Loaded only when needed.
//
// The day's numbers are fixed, but the tumble is different every time. Each roll is simulated
// first to see which side of each cube ends up on top, then the wanted number is put on that side.
import { Body, Box, ContactMaterial, Material, Plane, Vec3, World } from "cannon-es";
import {
  BoxGeometry,
  CanvasTexture,
  DirectionalLight,
  Group,
  MathUtils,
  Mesh,
  MeshStandardMaterial,
  PCFSoftShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Quaternion,
  Scene,
  ShadowMaterial,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
} from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

const INK = "#1a1413";
const COLORS = ["#ffc21f", "#ee4f80"];
const STEP = 1 / 60;
const UP = new Vector3(0, 1, 0);

// The numbers in the order BoxGeometry lists its sides: +x, -x, +y, -y, +z, -z. Opposites add to 7.
const SIDES = [3, 4, 1, 6, 2, 5];
const AXES = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].map((v) => new Vector3(...v));
const SPREAD = 0.245; // pip distance from the middle of a side
const PIPS = {
  1: [[0, 0]],
  2: [[-1, -1], [1, 1]],
  3: [[-1, -1], [0, 0], [1, 1]],
  4: [[-1, -1], [1, -1], [-1, 1], [1, 1]],
  5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]],
  6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]],
};
const pipRadius = (n) => (n === 1 ? 0.125 : 0.092);

/* ---------- Building a die ---------- */

/** A cube with rounded edges and a real dent for every pip. Normals are exact, so highlights stay smooth. */
function dieGeometry() {
  const radius = 0.15;
  const inner = 0.5 - radius;
  const geometry = new BoxGeometry(1, 1, 1, 72, 72, 72);
  const { position, normal, uv } = geometry.attributes;
  const point = new Vector3();
  const core = new Vector3();
  const out = new Vector3();
  const right = new Vector3();
  const up = new Vector3();
  const perSide = position.count / 6;
  for (let i = 0; i < position.count; i++) {
    const side = Math.floor(i / perSide);
    point.fromBufferAttribute(position, i);
    core.copy(point).clampScalar(-inner, inner);
    out.copy(point).sub(core).normalize();
    point.copy(core).addScaledVector(out, radius);

    // Position across the side, matching how the texture lies on it.
    const u = uv.getX(i) - 0.5;
    const v = uv.getY(i) - 0.5;
    const face = AXES[side];
    up.set(0, Math.abs(face.y) ? 0 : 1, face.y ? -face.y : 0);
    right.crossVectors(up, face);
    const n = SIDES[side];
    const size = pipRadius(n);
    for (const [px, py] of PIPS[n]) {
      const dx = u - px * SPREAD;
      const dy = v - py * SPREAD;
      const t = Math.hypot(dx, dy) / size;
      if (t >= 1) continue;
      const depth = size * 0.42;
      point.addScaledVector(face, -depth * (1 - t * t));
      const slope = (2 * depth) / (size * size);
      out.addScaledVector(right, -slope * dx).addScaledVector(up, -slope * dy).normalize();
    }
    position.setXYZ(i, point.x, point.y, point.z);
    normal.setXYZ(i, out.x, out.y, out.z);
  }
  return geometry;
}

function sideTexture(n, color, anisotropy) {
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = INK;
  for (const [px, py] of PIPS[n]) {
    ctx.beginPath();
    ctx.arc((0.5 + px * SPREAD) * size, (0.5 - py * SPREAD) * size, pipRadius(n) * size * 0.97, 0, Math.PI * 2);
    ctx.fill();
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = anisotropy;
  return texture;
}

/* ---------- The stage, built once and reused ---------- */

let stage = null;

function buildStage() {
  const renderer = new WebGLRenderer({ alpha: true, antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;
  renderer.domElement.className = "dice-canvas";
  renderer.domElement.setAttribute("aria-hidden", "true");

  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.03).texture;
  scene.environmentIntensity = 0.55;
  pmrem.dispose();

  const sun = new DirectionalLight("#fffaf2", 1.75);
  sun.position.set(-2.4, 8, 1.6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 6, bottom: -6, near: 1, far: 20 });
  sun.shadow.radius = 7;
  sun.shadow.normalBias = 0.03;
  scene.add(sun);

  const floor = new Mesh(new PlaneGeometry(60, 30), new ShadowMaterial({ opacity: 0.24 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  const geometry = dieGeometry();
  const anisotropy = renderer.capabilities.getMaxAnisotropy();
  const dice = COLORS.map((color) => {
    // Matte, like painted wood: the shading shows the shape, with no glare over the pips.
    const materials = SIDES.map((n) => new MeshStandardMaterial({ map: sideTexture(n, color, anisotropy), roughness: 0.82 }));
    const mesh = new Mesh(geometry, materials);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    const body = new Group(); // follows the physics; the mesh inside is turned to choose the number
    body.add(mesh);
    scene.add(body);
    return { body, mesh };
  });

  const camera = new PerspectiveCamera(26, 1, 0.1, 100);
  return { renderer, scene, camera, dice, frame: 0 };
}

const draw = () => stage.renderer.render(stage.scene, stage.camera);

/** Fill `root` with the canvas, and aim so the dice settle over the `.dice` box. Returns half the visible width. */
function fitStage(root) {
  const { renderer, camera } = stage;
  root.prepend(renderer.domElement);
  const area = root.getBoundingClientRect();
  const box = root.querySelector(".dice").getBoundingClientRect();
  const width = document.documentElement.clientWidth;
  const height = area.height;
  renderer.setSize(width, height);
  const pixelsPerUnit = Math.min(112, width * 0.275);
  const distance = height / pixelsPerUnit / (2 * Math.tan(MathUtils.degToRad(camera.fov / 2)));
  const tilt = MathUtils.degToRad(57);
  camera.position.set(0, 0.5 + distance * Math.sin(tilt), distance * Math.cos(tilt));
  camera.lookAt(0, 0.5, 0);
  camera.aspect = width / height;
  camera.setViewOffset(width, height, 0, height / 2 - (box.top + box.height / 2 - area.top), width, height);
  return width / pixelsPerUnit / 2;
}

/* ---------- The roll ---------- */

const between = (a, b) => a + Math.random() * (b - a);

/** Throw two cubes in from the left. Returns every frame, or null if they didn't come to rest tidily. */
function simulate(edge) {
  const world = new World({ gravity: new Vec3(0, -34, 0), allowSleep: false });
  const plastic = new Material();
  const table = new Material();
  world.addContactMaterial(new ContactMaterial(plastic, table, { friction: 0.22, restitution: 0.42 }));
  world.addContactMaterial(new ContactMaterial(plastic, plastic, { friction: 0.08, restitution: 0.5 }));
  const wall = (x, y, z, rx, ry) => {
    const body = new Body({ mass: 0, material: table, shape: new Plane() });
    body.position.set(x, y, z);
    body.quaternion.setFromEuler(rx, ry, 0);
    world.addBody(body);
  };
  wall(0, 0, 0, -Math.PI / 2, 0);
  wall(Math.min(edge, 3) - 0.1, 0, 0, 0, -Math.PI / 2);
  wall(0, 0, -1.7, 0, 0);
  wall(0, 0, 1.5, Math.PI, 0);

  const bodies = [0, 1].map((i) => {
    const body = new Body({ mass: 1, material: plastic, shape: new Box(new Vec3(0.5, 0.5, 0.5)), linearDamping: 0.12, angularDamping: 0.12 });
    body.position.set(-edge - 1.1 - i * 1.3, between(1.6, 2.6), (i ? 0.7 : -0.7) + between(-0.15, 0.15));
    body.quaternion.setFromEuler(between(0, 6.28), between(0, 6.28), between(0, 6.28));
    body.velocity.set((edge + 1.4) * between(2.1, 2.9) + i, between(0, 2.5), between(-1.6, 1.6));
    body.angularVelocity.set(between(-9, 9), between(-7, 7), between(-20, -10));
    world.addBody(body);
    return body;
  });

  const frames = [];
  let calm = 0;
  while (frames.length < 210 && calm < 5) {
    world.step(STEP);
    frames.push(bodies.map(({ position: p, quaternion: q }) => ({ position: new Vector3(p.x, p.y, p.z), quaternion: new Quaternion(q.x, q.y, q.z, q.w) })));
    calm = bodies.every((b) => b.velocity.length() < 0.12 && b.angularVelocity.length() < 0.2) ? calm + 1 : 0;
  }
  const last = frames.at(-1);
  const flat = last.every(({ position, quaternion }) => position.y < 0.53 && topSide(quaternion).level > 0.998);
  const apart = Math.abs(last[0].position.x - last[1].position.x) > 0.7;
  const near = last.every(({ position }) => Math.abs(position.x) < Math.min(edge, 2.6));
  return calm >= 5 && flat && apart && near && frames.length > 70 ? frames : null;
}

/** The side pointing up, and how level it is (1 is perfectly flat). */
function topSide(quaternion) {
  let best = { side: 0, level: -1 };
  AXES.forEach((axis, side) => {
    const level = axis.clone().applyQuaternion(quaternion).dot(UP);
    if (level > best.level) best = { side, level };
  });
  return best;
}

/** Side by side, number up, each turned a little toward the other. */
function restingPose(i, quaternion) {
  const { side } = topSide(quaternion);
  const settled = new Quaternion().setFromUnitVectors(AXES[side].clone().applyQuaternion(quaternion), UP).multiply(quaternion);
  const across = AXES[(side + 2) % 6].clone().applyQuaternion(settled);
  const angle = Math.atan2(-across.z, across.x);
  const quarter = Math.PI / 2;
  const wanted = i ? -0.3 : 0.36;
  const turn = MathUtils.euclideanModulo(wanted - angle + quarter / 2, quarter) - quarter / 2;
  return {
    position: new Vector3(i ? 0.82 : -0.82, 0.5, i ? 0.06 : -0.04),
    quaternion: new Quaternion().setFromAxisAngle(UP, turn).multiply(settled),
  };
}

const smooth = (t) => t * t * (3 - 2 * t);

/** Call `frame` with the seconds passed until it returns false. Resolves when it ends or `finish` is called. */
function animate(frame) {
  let finish;
  const done = new Promise((resolve) => {
    let start = null;
    const end = () => {
      cancelAnimationFrame(stage.frame);
      frame(Infinity);
      draw();
      resolve();
    };
    const tick = (now) => {
      start ??= now;
      if (frame((now - start) / 1000) === false) {
        end();
        return;
      }
      draw();
      stage.frame = requestAnimationFrame(tick);
    };
    finish = end;
    cancelAnimationFrame(stage.frame);
    stage.frame = requestAnimationFrame(tick);
  });
  return { done, finish };
}

/** Get everything ready ahead of time, so the first roll doesn't stutter. */
export function prepare() {
  if (stage) return;
  stage = buildStage();
  stage.renderer.setSize(64, 64);
  draw();
  addEventListener("resize", () => {
    const root = stage.renderer.domElement.parentElement;
    if (!root?.isConnected) return;
    fitStage(root);
    draw();
  });
}

export async function roll(root, values, { still = false } = {}) {
  prepare();
  const edge = fitStage(root);
  let frames = null;
  for (let tries = 0; !frames && tries < 60; tries++) frames = simulate(edge);
  frames ??= [[0, 1].map((i) => ({ position: new Vector3(i ? 0.82 : -0.82, 0.5, 0), quaternion: new Quaternion() }))];

  // The yellow die is whichever ended up on the left.
  const last = frames.at(-1);
  const order = last[0].position.x < last[1].position.x ? [0, 1] : [1, 0];
  const rest = order.map((from, i) => {
    const { side } = topSide(last[from].quaternion);
    stage.dice[i].mesh.quaternion.setFromUnitVectors(AXES[SIDES.indexOf(values[i])], AXES[side]);
    return restingPose(i, last[from].quaternion);
  });

  const rolling = (frames.length - 1) * STEP;
  const gather = 0.38;
  const { done, finish } = animate((time) => {
    const at = Math.min(time / STEP, frames.length - 1);
    const a = frames[Math.floor(at)];
    const b = frames[Math.ceil(at)];
    const pull = smooth(MathUtils.clamp((time - rolling) / gather, 0, 1));
    stage.dice.forEach(({ body }, i) => {
      const from = order[i];
      body.position.lerpVectors(a[from].position, b[from].position, at % 1).lerp(rest[i].position, pull);
      body.quaternion.slerpQuaternions(a[from].quaternion, b[from].quaternion, at % 1).slerp(rest[i].quaternion, pull);
    });
    return time < rolling + gather;
  });
  if (still) finish();
  root.addEventListener("pointerdown", finish, { once: true }); // an impatient tap lands them straight away
  await done;
  root.removeEventListener("pointerdown", finish);
  return rest;
}

/** Both dice jump and spin for joy. */
export function cheer(rest) {
  animate((time) => {
    let moving = false;
    stage.dice.forEach(({ body }, i) => {
      const t = MathUtils.clamp((time - i * 0.1) / 0.72, 0, 1);
      const hop = MathUtils.clamp((time - i * 0.1 - 0.72) / 0.3, 0, 1);
      if (hop < 1) moving = true;
      body.position.copy(rest[i].position);
      body.position.y += 0.75 * 4 * t * (1 - t) + 0.16 * 4 * hop * (1 - hop);
      body.quaternion.setFromAxisAngle(UP, (i ? -1 : 1) * Math.PI * 2 * smooth(t)).multiply(rest[i].quaternion);
    });
    return moving;
  });
}
