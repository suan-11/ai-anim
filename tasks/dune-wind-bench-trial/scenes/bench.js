import { makeThreeShot } from '../../../src/kit/index.js';
import { css, rng } from '../../../src/core/util.js';
import author from '../author.mjs';

const clamp = x => Math.min(1, Math.max(0, x));
function ease(t, a, b) {
  const u = clamp((t - a) / (b - a));
  return u * u * (3 - 2 * u);
}
const oldPeak = -0.25;
const peak = t => oldPeak + 1.38 * ease(t, 7.3, 13.15);
function height(x, z, ridge) {
  const dz = z / 1.28, cross = Math.max(0, 1 - dz * dz);
  const dx = x - ridge + 0.12 * z * z;
  const s = dx < 0 ? Math.max(0, 1 + dx / 2.65) ** 1.55 : Math.max(0, 1 - dx / 1.45);
  return 0.18 + cross * (1.16 * s + 0.008 * Math.sin(11 * x + 4 * z) * s);
}
function sandMap(T) {
  const rand = rng(3904), cv = document.createElement('canvas');
  cv.width = 512; cv.height = 256;
  const c = cv.getContext('2d'), pixels = c.createImageData(cv.width, cv.height);
  for (let y = 0; y < cv.height; y++) for (let x = 0; x < cv.width; x++) {
    const k = 4 * (x + y * cv.width), ripple = 4 * Math.sin(x * 0.15 + 1.6 * Math.sin(y / 35)), n = (rand() - 0.5) * 35 + ripple;
    pixels.data[k] = 208 + n; pixels.data[k + 1] = 157 + n; pixels.data[k + 2] = 93 + n; pixels.data[k + 3] = 255;
  }
  c.putImageData(pixels, 0, 0);
  const tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace; return tex;
}

const benchWorlds = new WeakMap();

async function buildBenchWorld(T, P, toColor) {
  const geos = [], mats = [], texs = [];
  const trackGeo = g => (geos.push(g), g);
  const trackMat = m => (mats.push(m), m);
  const trackTex = t => (texs.push(t), t);

  const scene = new T.Scene();
  scene.background = toColor(P.bg);
  scene.fog = new T.FogExp2(0, 0.049);
  scene.fog.color.copy(toColor(P.bg));
  scene.add(new T.HemisphereLight(toColor(P.hemiSky), toColor(P.hemiGround), 1.6));
  const sun = new T.DirectionalLight(toColor(P.sun), 2.5); sun.position.set(-4, 6, 2); scene.add(sun);
  const rim = new T.DirectionalLight(toColor(P.rim), 1); rim.position.set(3, 3, -5); scene.add(rim);

  const mat = (rgb, metalness = 0) => trackMat(new T.MeshStandardMaterial({ color: toColor(rgb), roughness: metalness ? 0.46 : 0.87, metalness }));
  function mesh(geo, m, x, y, z, parent = scene) {
    const obj = new T.Mesh(geo, m); obj.position.set(x, y, z); parent.add(obj); return obj;
  }
  const box = (x, y, z, w, h, d, m) => mesh(trackGeo(new T.BoxGeometry(w, h, d)), m, x, y, z);
  const rod = (a, b, rad, m, parent = scene) => {
    const p = new T.Vector3(...a), q = new T.Vector3(...b), v = q.clone().sub(p);
    const o = mesh(trackGeo(new T.CylinderGeometry(rad, rad, v.length(), 12)), m, 0, 0, 0, parent);
    o.position.copy(p).lerp(q, 0.5);
    o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), v.normalize());
    return o;
  };

  const teal = mat(P.teal), deep = mat(P.deep), brass = mat(P.brass, 0.48), red = mat(P.signal), cream = mat(P.cream);
  box(0, -0.33, 0, 160, 0.15, 100, teal);
  const shadow = mesh(
    trackGeo(new T.CircleGeometry(1, 64)),
    trackMat(new T.MeshBasicMaterial({ color: toColor(P.shadow), transparent: true, opacity: 0.5 })),
    0, -0.246, 0.08,
  );
  shadow.rotation.x = -Math.PI / 2; shadow.scale.set(4.65, 1.8, 1);
  box(0.35, -0.09, 0, 7.35, 0.30, 2.94, deep);
  box(0.35, 0.08, 0, 7.35, 0.13, 2.94, brass);
  box(0.35, 0.155, 0, 7.24, 0.11, 2.80, mat(P.tray));

  // Front rail with engraved reference marks locked to the stationary tray (instanced).
  box(0.35, 0.195, 1.44, 7.34, 0.105, 0.048, brass);
  const tickGeo = trackGeo(new T.BoxGeometry(0.012, 1, 0.004));
  const ticks = new T.InstancedMesh(tickGeo, deep, 49);
  const tickDummy = new T.Object3D();
  for (let i = 0; i <= 48; i++) {
    tickDummy.position.set(-3.19 + i * 0.147, 0.196 + (i % 4 ? 0 : 0.012), 1.469);
    tickDummy.scale.set(1, i % 4 ? 0.032 : 0.065, 1);
    tickDummy.updateMatrix();
    ticks.setMatrixAt(i, tickDummy.matrix);
  }
  ticks.instanceMatrix.needsUpdate = true;
  scene.add(ticks);

  const geo = trackGeo(new T.PlaneGeometry(7.22, 2.7, 140, 44));
  geo.rotateX(-Math.PI / 2); geo.translate(0.36, 0, 0);
  const map = trackTex(sandMap(T));
  const surface = mesh(geo, trackMat(new T.MeshStandardMaterial({ map, roughness: 1 })), 0, 0, 0);

  // Reference needle rides on an external stand, directly above the initial crest.
  box(oldPeak, -0.04, -1.8, 0.62, 0.34, 0.47, deep);
  rod([oldPeak, 0.06, -1.8], [oldPeak, 2.18, -1.8], 0.032, brass);
  rod([oldPeak, 2.18, -1.8], [oldPeak, 2.18, 0], 0.032, brass);
  const pointer = new T.Group(); pointer.position.set(oldPeak, 1.66, 0); scene.add(pointer);
  rod([0, 0.53, 0], [0, 0.06, 0], 0.018, cream, pointer);
  const tip = mesh(trackGeo(new T.ConeGeometry(0.07, 0.25, 18)), red, 0, -0.07, 0, pointer);
  tip.rotation.z = Math.PI;

  // Bench fan; spokes and cage remain fixed while the curved blades spin.
  const fan = new T.Group(); fan.position.set(-3.33, 1.23, 0.02); fan.rotation.y = 1.02; scene.add(fan);
  box(-3.33, -0.05, 0.02, 0.81, 0.34, 0.7, deep);
  rod([-3.33, 0.04, 0.02], [-3.33, 1.16, 0.02], 0.07, brass);
  for (const z of [-0.10, 0.18]) {
    mesh(trackGeo(new T.TorusGeometry(0.71, 0.04, 10, 56)), brass, 0, 0, z, fan);
  }
  for (const radius of [0.25, 0.47, 0.61]) mesh(trackGeo(new T.TorusGeometry(radius, 0.011, 6, 48)), deep, 0, 0, 0.19, fan);
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    rod([0.11 * Math.cos(a), 0.11 * Math.sin(a), 0.22], [0.7 * Math.cos(a), 0.7 * Math.sin(a), 0.18], 0.013, brass, fan);
  }
  const rotor = new T.Group(); fan.add(rotor);
  const blade = new T.Shape();
  blade.moveTo(0.05, 0.03); blade.quadraticCurveTo(0.16, 0.44, 0.60, 0.43);
  blade.quadraticCurveTo(0.75, 0.10, 0.15, -0.04); blade.closePath();
  const bladeGeo = trackGeo(new T.ShapeGeometry(blade, 12));
  const bladeMat = trackMat(new T.MeshStandardMaterial({ color: toColor(P.blade), roughness: 0.87, metalness: 0, side: T.DoubleSide }));
  for (let i = 0; i < 4; i++) {
    mesh(bladeGeo, bladeMat, 0, 0, 0.02, rotor).rotation.z = i * Math.PI / 2;
  }
  mesh(trackGeo(new T.SphereGeometry(0.13, 16, 12)), red, 0, 0, 0.20, fan);

  const rand = rng(1243);
  const dustSeeds = Array.from({ length: 148 }, () => [rand(), rand(), rand(), rand()]);
  const dust = new T.InstancedMesh(trackGeo(new T.IcosahedronGeometry(0.018, 0)), mat(P.dust), dustSeeds.length);
  scene.add(dust);
  const trans = new T.Object3D();
  const tracked = mesh(trackGeo(new T.DodecahedronGeometry(0.068, 0)), mat(P.ember), 0, 0, 0);

  let logo = null;
  if (author.logo) {
    const img = new Image();
    img.src = new URL(author.logo, new URL('../author.mjs', import.meta.url)).href;
    await img.decode();
    logo = img;
  }

  return {
    scene, surface, pointer, rotor, dust, dustSeeds, trans, tracked, logo,
    lastRidge: NaN,
    refs: 0,
    dispose() {
      scene.clear();
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
      for (const t of texs) t.dispose();
    },
  };
}

async function acquireBenchWorld(bridge, T, P, toColor) {
  let entry = benchWorlds.get(bridge);
  if (!entry) {
    entry = {
      promise: buildBenchWorld(T, P, toColor).catch(err => {
        benchWorlds.delete(bridge);
        throw err;
      }),
    };
    benchWorlds.set(bridge, entry);
  }
  const world = await entry.promise;
  world.refs++;
  return world;
}

function releaseBenchWorld(bridge, world) {
  world.refs--;
  if (world.refs <= 0) {
    benchWorlds.delete(bridge);
    world.dispose();
  }
}

export function bench(id, baseAt = 0) {
  return makeThreeShot(id, {
    camera: { pos: [-0.2, 2.25, 8.8], target: [0, 0.92, 0], fov: 32 }, background: 'cover',
    async setup(ctx, api) {
      this.T = api.THREE;
      const world = await acquireBenchWorld(api.bridge, api.THREE, api.P, api.color);
      this.world = world;
      this.scene = world.scene;
      api.scene = world.scene;
    },
    update(ctx, api) {
      const w = this.world, t = baseAt + ctx.f.lt, r = peak(t);
      if (w.lastRidge !== r) {
        const geo = w.surface.geometry, pos = geo.attributes.position;
        for (let i = 0; i < pos.count; i++) pos.setY(i, height(pos.getX(i), pos.getZ(i), r));
        pos.needsUpdate = true;
        geo.computeVertexNormals();
        w.lastRidge = r;
      }
      w.pointer.position.y = 1.63 + (1 - ease(t, 0.04, 0.78)) * 0.31;
      const wind = ease(t, 6, 6.95);
      w.rotor.rotation.z = (t - 6) * wind * 13;
      w.dust.visible = wind > 0.02;
      if (w.dust.visible) {
        for (const [i, [a, b, c, d]] of w.dustSeeds.entries()) {
          const u = (a + t * (0.13 + b * 0.08)) % 1, x = r - 2.45 + 3.42 * u, z = (c - 0.5) * 1.96, h = (u * (4 + b * 2)) % 1;
          w.trans.position.set(x, height(x, z, r) + 0.012 + 4 * h * (1 - h) * (0.04 + 0.12 * d), z);
          w.trans.scale.setScalar(0.35 + 0.52 * d); w.trans.updateMatrix(); w.dust.setMatrixAt(i, w.trans.matrix);
        }
        w.dust.instanceMatrix.needsUpdate = true;
      }
      const u = ease(t, 7.6, 10.55), x = r - 1.21 + 2.04 * u, h = (3 * u) % 1;
      const y = height(x, 0.20, r) + 0.053 + 4 * h * (1 - h) * 0.18;
      w.tracked.visible = t >= 7.4 && t < 11;
      w.tracked.position.set(x, y, 0.2);
      w.tracked.rotation.set(u * 7, u * 4, 0);
      let camera = { pos: [-0.15, 2.4, 8.7], target: [-0.04, 1.02, 0], fov: 32 };
      if (t < 0.94) camera = { pos: [-0.22, 1.94, 4.25], target: [oldPeak, 1.39, 0], fov: 27 };
      if (t >= 6 && t < 7.12) camera = { pos: [-1.02, 1.73, 2.8], target: [-3.32, 1.27, 0], fov: 32 };
      if (t >= 8 && t < 11) camera = { pos: [x - 0.15, y + 0.60, 2.72], target: [x, y - 0.04, 0.17], fov: 29 };
      api.setCamera(camera);
    },
    overlay(ctx) {
      const { text, type, gl, comp, f, P } = ctx, c = text.ctx, t = baseAt + f.lt;
      const logo = this.world?.logo;
      const s = ctx.H / 540;
      const labelSize = Math.round(14 * s);
      const padX = Math.round(32 * (ctx.W / 960));
      const labelY = ctx.H - Math.round(24 * s);
      text.clear();
      type.writeLine('沙盘实验示意', padX, labelY, {
        size: labelSize, weight: 500, family: 'sans', color: css(P.ash), anchor: 'left',
      });
      if (t >= 11 && t < 13.3) {
        type.writeLine('延时', ctx.W - padX, labelY, {
          size: labelSize, weight: 500, family: 'sans', color: css(P.ash), anchor: 'right',
        });
      }
      const a = ease(t, 3.6, 4.02) * (1 - ease(t, 5.56, 5.96));
      if (a > 0 && (author.name || logo)) {
        const ox = ctx.W * 0.68 + (1 - a) * 18 * s;
        const oy = ctx.H * 0.35;
        let start = Math.round(48 * s);
        c.save();
        c.globalAlpha = a;
        c.translate(ox, oy);
        if (logo) {
          const scale = Math.min((68 * s) / logo.width, (36 * s) / logo.height);
          const w = logo.width * scale, h = logo.height * scale;
          c.drawImage(logo, 0, -h / 2, w, h);
          start = w + Math.round(12 * s);
        } else {
          const form = ease(t, 3.6, 4.45);
          const dotR = 1.6 * s;
          for (let i = 0; i < 36; i++) {
            const az = i * Math.PI / 18 + (1 - form) * 2.4;
            const rad = (16 + (1 - form) * (14 + 8 * Math.sin(i * 2.7))) * s;
            c.fillStyle = css(i % 4 ? P.sparkA : P.sparkB);
            c.beginPath();
            c.arc(19 * s + Math.cos(az) * rad, Math.sin(az) * rad, dotR, 0, Math.PI * 2);
            c.fill();
          }
          c.beginPath();
          c.moveTo(16 * s, -6 * s);
          c.lineTo(25 * s, 0);
          c.lineTo(16 * s, 6 * s);
          c.fill();
        }
        c.restore();
        if (author.name) {
          type.writeLine(author.name, ox + start, oy + Math.round(8 * s), {
            size: Math.round(23 * s), weight: 600, family: 'sans', color: css(P.bone, a), anchor: 'left',
          });
        }
      }
      text.upload();
      comp.draw(gl, text, ctx.out, { premult: false });
    },
    dispose() {
      if (this.world) {
        releaseBenchWorld(this.bridge, this.world);
        this.world = null;
      }
      this.scene = null;
    },
    post: { zoom: 1, shake: [0, 0], ca: 0, halation: 0, bloom: 0, grain: 0, vignette: 0.10 },
  });
}
