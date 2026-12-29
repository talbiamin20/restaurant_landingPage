import * as THREE from 'three';
import {
  clamp, damp, easeIn, easeInOut, easeOut, easeOutBack, enter, leave, lerp, onScreen, onTick, pin,
  reducedMotion, seg, smooth, view, world,
} from '../lib/motion';
import { HERO, type DishId } from '../data';
import { Pizza, SLICES, loadPizza } from './pizza';
import { loadTexture } from './assets';
import { Burger } from './burger';
import { Steak, loadSteak } from './steak';
import { makeRelief } from './relief';

/** World units: the screen is always 10 tall at z = 0. */
const TALL = 10;
const FOV = 26;
const CAM = TALL / 2 / Math.tan((FOV * Math.PI) / 360);
const TAU = Math.PI * 2;

/** The angle the pizza was photographed at, so the model can stand in for the photo. */
const TILT = 0.68;

/** The wedge that points straight down once the pizza has settled. */
const YOURS = SLICES * 0.75;

const loadImage = async (url: string) => {
  const i = new Image();
  i.src = url;
  await i.decode();
  return i;
};

/** Studio light, built from glowing cards: long soft highlights on glaze and fat. */
function studio(renderer: THREE.WebGLRenderer) {
  const s = new THREE.Scene();
  s.background = new THREE.Color(0x3a2c24);
  const card = (w: number, h: number, x: number, y: number, z: number, c: number, k: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    s.add(m);
  };
  card(7, 5, -3, 7, 3, 0xfff1dc, 7);
  card(3, 7, -8, 1, 2, 0xffe2c0, 3);
  card(2.4, 7, 8, 2, -2, 0xff9a5c, 5);
  card(8, 1.4, 0, 1.5, 9, 0xffffff, 1.6);
  const p = new THREE.PMREMGenerator(renderer);
  const tex = p.fromScene(s, 0.035).texture;
  p.dispose();
  return tex;
}

type Pose = { x: number; y: number; z: number; s: number; rx: number; ry: number; rz: number };
const pose = (x: number, y: number, z: number, s: number, rx = 0, ry = 0, rz = 0): Pose => ({ x, y, z, s, rx, ry, rz });
const blend = (a: Pose, b: Pose, t: number): Pose =>
  pose(lerp(a.x, b.x, t), lerp(a.y, b.y, t), lerp(a.z, b.z, t), lerp(a.s, b.s, t), lerp(a.rx, b.rx, t), lerp(a.ry, b.ry, t), lerp(a.rz, b.rz, t));

export async function createStage(canvas: HTMLCanvasElement) {
  const T0 = performance.now(), mark = (n: string) => import.meta.env.DEV && console.log(`[stage] ${n} ${Math.round(performance.now() - T0)}ms`);
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 1, 80);
  camera.position.z = CAM;
  scene.environment = studio(renderer);
  scene.environmentIntensity = 0.75;
  renderer.getContext().finish();
  mark('env');

  const key = new THREE.DirectionalLight(0xfff0de, 2.1);
  key.position.set(-5, 9, 10);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -11, right: 11, top: 9, bottom: -9, near: 1, far: 34 });
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.02;
  key.shadow.radius = 5;
  const rim = new THREE.DirectionalLight(0xff8a4a, 1.3);
  rim.position.set(8, 4, -6);
  scene.add(key, rim, new THREE.AmbientLight(0xffffff, 0.35));

  /* Nothing but shadow: this is what makes the food hover over the page. */
  const wallMat = new THREE.ShadowMaterial({ opacity: 0.3, color: 0x240a02 });
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(60, 40), wallMat);
  wall.receiveShadow = true;
  scene.add(wall);

  const [pizzaAssets, steakAssets, tacoMap, tacoH] = await Promise.all([
    loadPizza(), loadSteak(),
    loadTexture('/3d/taco.webp'), loadImage('/3d/taco-height.png'),
  ]);
  mark('textures');
  const pizza = new Pizza(pizzaAssets);
  mark('pizza');
  const burger = new Burger();
  mark('burger');
  const steak = new Steak(steakAssets);
  mark('steak');
  const taco = makeRelief(tacoMap, tacoH, 0.42);
  const roots: Record<DishId, THREE.Object3D> = { pizza: pizza.root, burger: burger.root, steak: steak.root, taco };
  Object.values(roots).forEach((r) => scene.add(r));

  /* Embers, for the walk to the fire. */
  const E = 150;
  const seeds = new Float32Array(E * 3);
  for (let i = 0; i < E * 3; i++) seeds[i] = Math.random();
  const emberGeo = new THREE.BufferGeometry();
  emberGeo.setAttribute('position', new THREE.BufferAttribute(seeds, 3));
  const emberMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { t: { value: 0 }, a: { value: 0 }, w: { value: 16 }, px: { value: 1 } },
    vertexShader: `uniform float t,w,px; varying float v;
      void main(){ vec3 s=position; float k=fract(s.y+t*(.05+.1*s.z));
        vec3 p=vec3((s.x-.5)*w+sin(t*.9+s.z*40.+k*7.)*.5, -5.6+k*11.5, s.z*5.-1.);
        v=smoothstep(0.,.08,k)*(1.-smoothstep(.35,1.,k))*(.6+.4*sin(t*9.+s.x*60.));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); gl_PointSize=(2.+s.z*5.)*px; }`,
    fragmentShader: `uniform float a; varying float v; void main(){ float d=length(gl_PointCoord-.5);
        float g=smoothstep(.5,0.,d); gl_FragColor=vec4(mix(vec3(1.,.25,.04),vec3(1.,.8,.45),g*g)*g*v*a*1.6, g*v*a); }`,
  });
  const embers = new THREE.Points(emberGeo, emberMat);
  embers.frustumCulled = false;
  scene.add(embers);

  /* ---------- sizing, with a quality step-down for slow machines ---------- */
  let quality = 1, W = 0, H = 0, wide = 17.8;
  const resize = () => {
    W = view.w; H = canvas.clientHeight || view.h;
    // A pixel budget rather than a fixed ratio, so a big monitor costs the same as a laptop.
    const budget = Math.sqrt(2.1e6 / Math.max(1, W * H));
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6, Math.max(1, budget)) * quality);
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    camera.updateProjectionMatrix();
    wide = TALL * camera.aspect;
  };
  resize();
  let slow = 0;
  const watchSpeed = (dt: number) => {
    slow = dt > 0.026 ? slow + 1 : Math.max(0, slow - 0.5);
    if (slow > 45 && quality > 0.55) {
      quality *= 0.8;
      slow = 0;
      resize();
    }
  };

  /* ---------- state that eases ---------- */
  let ring = world.ring, course = world.course, spin = 0, px = 0, py = 0, born = -1;
  const v3 = new THREE.Vector3();
  const menuBox = () => document.querySelector<HTMLElement>('[data-menu-stage]')?.getBoundingClientRect();
  const place = (o: THREE.Object3D, p: Pose) => {
    o.visible = p.s > 0.001 && Math.abs(p.y) < 14;
    o.position.set(p.x, p.y, p.z);
    o.scale.setScalar(p.s);
    o.rotation.set(p.rx, p.ry, p.rz);
  };

  /** Each dish is modelled its own way up; this is how each one likes to be served. */
  const serve = (id: DishId, p: Pose, t: number): Pose => {
    const sway = reducedMotion ? 0 : Math.sin(t * 0.7) * 0.12;
    const lookY = px * 0.22, lookX = -py * 0.12;
    if (id === 'pizza') return { ...p, rx: p.rx - TILT + lookX, ry: p.ry + lookY * 0.7, rz: p.rz };
    if (id === 'burger') return { ...p, s: p.s * 0.8, y: p.y - 0.72 * p.s, rx: p.rx + 0.2 + lookX, ry: p.ry + t * (reducedMotion ? 0 : 0.35) + px * 0.5, rz: p.rz };
    if (id === 'steak') {
      // It turns on its plate, enough to see round the side of it.
      steak.turn.rotation.z = (reducedMotion ? 0 : Math.sin(t * 0.45) * 0.38) + px * 0.3;
      return { ...p, rx: p.rx + lookX, ry: p.ry * 0.6 + lookY * 0.3, rz: p.rz };
    }
    return { ...p, rx: p.rx + lookX, ry: p.ry + sway + lookY, rz: p.rz };
  };
  const hop = (id: DishId, now: number) => {
    const k = now - (world.hops[id] ?? -9);
    return k < 0.7 && !reducedMotion ? Math.sin(seg(k, 0, 0.7) * Math.PI * 2) * (1 - k / 0.7) : 0;
  };

  const frame = (now: number, dt: number) => {
    if (W !== view.w || H !== canvas.clientHeight) resize();
    const portrait = wide < 9.5;

    const showHero = onScreen('hero'), eSlice = enter('slice'), pSlice = pin('slice');
    const eDouble = enter('double'), pDouble = pin('double'), eRoom = enter('room'), pRoom = pin('room');
    const eMenu = enter('menu'), eClose = enter('close');
    const showMenu = !!document.querySelector('[data-menu-stage]') && onScreen('menu') && view.w >= 900;
    const showSlice = onScreen('slice') || showHero, showDouble = eDouble > 0 && leave('double') < 1;
    const showClose = eClose > 0;
    const fire = Math.max(smooth(seg(pRoom, 0.72, 0.95)) * (1 - smooth(seg(eMenu, 0.2, 0.9))), 0);

    const any = showSlice || showDouble || showMenu || showClose || fire > 0;
    canvas.style.visibility = any ? 'visible' : 'hidden';
    if (!any) return;
    watchSpeed(dt);

    if (born < 0) born = now;
    const age = reducedMotion ? 9 : now - born;
    px = damp(px, world.pointer.x, 4, dt);
    py = damp(py, world.pointer.y, 4, dt);
    const ringTo = world.ringDrag ?? world.ring;
    ring = reducedMotion ? ringTo : damp(ring, ringTo, world.ringDrag === null ? 6 : 22, dt);
    course = reducedMotion ? world.course : damp(course, world.course, 6, dt);
    if (!reducedMotion) spin += dt * (0.2 * seg(age, 1.5, 2.6) + 5.2 * Math.sin(seg(age, 0.35, 1.55) * Math.PI));

    Object.values(roots).forEach((r) => (r.visible = false));
    pizza.wedges.forEach((w) => (w.visible = true));
    wallMat.opacity = 0.3;
    wall.position.z = -1.6;

    /* ---- hero ring, and the pizza's journey into the next scene ---- */
    const R = portrait ? Math.min(wide * 0.44, 2.3) : Math.min(2.85, wide * 0.19);
    const orbitX = portrait ? wide * 0.6 : Math.min(wide * 0.36, 6.6);
    if (showSlice && !showDouble || (showSlice && eDouble < 1)) {
      const go = easeInOut(seg(eSlice, 0, 0.95));
      // Whatever plate is showing, the ring comes round to the pizza as you leave.
      const home = Math.round(ring / 4) * 4;
      const at = lerp(ring, home, smooth(seg(eSlice, 0.02, 0.4)));
      const cy = portrait ? 0.1 : -1.75;

      HERO.forEach(({ dish }, i) => {
        let q = (((i - at) % 4) + 4) % 4;
        if (q > 2) q -= 4;
        const a = (q * Math.PI) / 2;
        const drop = easeOutBack(seg(age, 0.5 + Math.abs(q) * 0.15, 1.6 + Math.abs(q) * 0.15));
        // The photograph has been sitting here since first paint. Now it gets tossed.
        const air = dish === 'pizza' ? seg(age, 0.35, 1.55) : 0;
        const toss = Math.sin(air * Math.PI) * (air < 1 ? 1 : 0);
        const slap = dish === 'pizza' ? Math.sin(seg(age, 1.55, 2.1) * Math.PI * 2) * (1 - seg(age, 1.55, 2.1)) : 0;
        const depth = 1 - Math.cos(a);
        // Directly behind the front plate there is nothing to see, so nothing to draw.
        if (depth > 1.93) return;
        let p = pose(
          Math.sin(a) * orbitX * (dish === 'pizza' ? 1 : lerp(2.6, 1, drop)),
          cy + Math.abs(Math.sin(a)) * (portrait ? 0.9 : 1.5) + (dish === 'pizza' ? toss * 2.6 - slap * 0.16 : 0) + hop(dish, now) * 0.35,
          -depth * 7.5,
          R * (1 - depth * 0.26),
          -TAU * smooth(air) * (air < 1 ? 1 : 0),
          Math.sin(a) * (dish === 'pizza' ? 0.3 : 0.45)
        );
        if (!reducedMotion) p.y += Math.sin(age * 1.1 + i * 1.6) * 0.05 * seg(age, 0, 1);
        p = serve(dish, p, now);

        if (dish !== 'pizza') {
          p.y += eSlice * TALL * 1.25;
          p.x *= 1 + eSlice * 0.6;
          if (dish === 'burger' && eDouble > 0) return;
          place(roots[dish], p);
          if (dish === 'burger') burger.pose(() => 0);
          return;
        }

        /* the pizza stays, stands up to face you, and is cut */
        const big = portrait ? wide * 0.47 : Math.min(3.9, wide * 0.24);
        const breathe = 1 + 0.02 * smooth(seg(pSlice, 0, 0.1));
        p = blend(p, pose(0, portrait ? 0.25 : 0, 0, big * breathe, py * -0.05, px * 0.06, 0), go);
        p.y += eDouble * TALL;
        place(pizza.root, p);
        const free = Math.atan2(Math.sin(spin), Math.cos(spin));
        pizza.spin.rotation.z = free * (1 - go) + (1 - easeOut(seg(eSlice + pSlice * 1.5, 0, 1.25))) * -TAU * 0.5 * go;

        const stretch = easeInOut(seg(pSlice, 0.06, 0.34)), fly = easeIn(seg(pSlice, 0.36, 0.62));
        const pull = stretch * (portrait ? 0.34 : 0.42);
        pizza.open((k) => pull * (0.92 + 0.08 * Math.cos(k * 2.4)) + (k === YOURS ? 0 : fly * (portrait ? 3.2 : 3.6)));
        const others = fly < 0.9;
        pizza.wedges.forEach((w, k) => {
          w.visible = k === YOURS || others;
          if (k !== YOURS) {
            w.position.z += fly * 1.1;
            w.rotation.set(fly * 0.9 * Math.sin(k * 0.785), -fly * 0.9 * Math.cos(k * 0.785), 0);
          }
        });
        /* one is left, and it turns to face you */
        const mine = easeInOut(seg(pSlice, 0.5, 0.8));
        const w = pizza.wedges[YOURS];
        if (mine > 0) {
          const s = lerp(1, portrait ? 1.7 : 1.62, mine);
          // The wedge is modelled around the pizza's centre, so lift it to pivot on its own middle.
          const tx = portrait ? 0 : 0.92, ty = portrait ? 1.38 : 0.9;
          w.scale.setScalar(s);
          w.position.x = lerp(w.position.x, tx, mine);
          w.position.y = lerp(w.position.y, ty, mine) + (reducedMotion ? 0 : Math.sin(now * 1.2) * 0.012 * mine);
          w.position.z = lerp(0, 0.35, mine);
          w.rotation.set(-0.5 * mine + py * 0.1 * mine, (0.32 + px * 0.25) * mine, -0.24 * mine);
        }
        pizza.updateStrands(stretch > 0 && fly < 0.98);
        wall.position.z = lerp(-1.6, -0.5, go);
        wallMat.opacity = lerp(0.3, 0.34, go);
      });
    }

    /* ---- the burger, built then closed ---- */
    if (showDouble) {
      const q = eDouble * 0.22 + pDouble;
      const shut = seg(q, 0.72, 0.96);
      const close = easeInOut(seg(shut, 0, 0.72));
      const S0 = portrait ? Math.min(1.02, wide * 0.21) : Math.min(1.56, wide * 0.092);
      const S1 = portrait ? wide * 0.33 : Math.min(2.55, wide * 0.15);
      const S = lerp(S0, S1, close);
      const gap = portrait ? 0.5 : 0.41;
      const land = seg(shut, 0.72, 1);
      const squash = reducedMotion ? 0 : Math.sin(land * Math.PI * 3) * (1 - land) * 0.16 * (land > 0 ? 1 : 0) + hop('burger', now) * 0.06;
      const x = portrait ? lerp(-wide * 0.17, 0, close) : lerp(wide * 0.1, wide * 0.17, close);
      const midOpen = (Burger.MID + gap * 3.5) * S;
      const y = lerp(portrait ? -0.95 : -0.25, portrait ? 0.55 : -0.15, close) - lerp(midOpen, Burger.MID * S, close) + eRoom * TALL;
      place(burger.root, pose(x, y, 0, S, lerp(0.2, 0.17, close) - py * 0.05, q * 2.6 + px * 0.25));
      burger.pose((i) => {
        const t = seg(q, 0.08 + i * 0.045, 0.27 + i * 0.045);
        const bob = reducedMotion ? 0 : Math.sin(now * 1.3 + i * 0.8) * 0.016 * (1 - close);
        const c = easeInOut(seg(shut, i * 0.03, 0.5 + i * 0.03));
        return burger.layers[i].apart * gap * (1 - c) + bob + (1 - easeOut(t)) * (11 / S);
      }, squash);
      burger.layers.forEach((l, i) => {
        l.node.rotation.y = (1 - easeOut(seg(q, 0.08 + i * 0.045, 0.34 + i * 0.045))) * (i % 2 ? 2 : -2);
        l.node.updateWorldMatrix(true, false);
        // The label hangs off the right-hand rim of its layer.
        v3.set(0, 0.12, 0).applyMatrix4(l.node.matrixWorld);
        v3.x += S * 1.02;
        v3.project(camera);
        world.anchors[i] = { x: ((v3.x + 1) / 2) * W, y: ((1 - v3.y) / 2) * H };
      });
      wall.position.z = -3;
      wallMat.opacity = 0.26;
    }

    /* ---- beside the menu ---- */
    if (showMenu && !showDouble) {
      const box = menuBox();
      if (box && box.width > 0) {
        const cx = ((box.left + box.width / 2 - W / 2) / H) * TALL;
        const cy = ((H / 2 - (box.top + box.height / 2)) / H) * TALL;
        const size = (Math.min(box.width, box.height) / H) * TALL * 0.46;
        (['taco', 'steak', 'pizza', 'burger'] as DishId[]).forEach((dish, i) => {
          const d = i - course;
          if (Math.abs(d) > 0.98 || (dish === 'pizza' && showClose)) return;
          const p = pose(cx + Math.abs(d) * 1.4, cy - d * 9.5 + hop(dish, now) * 0.3, 0, size * (1 - Math.abs(d) * 0.3), d * 1.1, d * 0.8);
          if (!reducedMotion) p.y += Math.sin(now * 1.1 + i) * 0.06;
          place(roots[dish], serve(dish, p, now));
          if (dish === 'pizza') {
            pizza.spin.rotation.z = spin;
            pizza.open(() => 0);
            pizza.updateStrands(false);
          }
          if (dish === 'burger') burger.pose(() => 0, hop('burger', now) * 0.08);
        });
        wall.position.z = -1.8;
        wallMat.opacity = 0.34;
      }
    }

    /* ---- sunrise: the same pizza, with your slice gone ---- */
    if (showClose) {
      const S = portrait ? wide * 0.82 : Math.min(6.2, wide * 0.4);
      const up = easeOut(eClose);
      place(pizza.root, pose(0, lerp(-9 - S, portrait ? -4.7 : -5 - S * 0.17, up), -0.5, S, -0.3 - py * 0.05, px * 0.06));
      // The gap finishes at twelve o'clock, under the headline.
      pizza.spin.rotation.z = Math.PI + (1 - up) * 2.6 + (reducedMotion ? 0 : Math.sin(now * 0.35) * 0.05);
      pizza.open(() => 0);
      pizza.wedges[YOURS].visible = false;
      pizza.updateStrands(false);
      wall.position.z = -1.6;
      wallMat.opacity = 0.3;
    }

    embers.visible = fire > 0.001;
    emberMat.uniforms.a.value = fire;
    emberMat.uniforms.t.value = reducedMotion ? 3 : now;
    emberMat.uniforms.w.value = wide * 1.1;
    emberMat.uniforms.px.value = renderer.getPixelRatio() * clamp(H / 900, 0.7, 1.2);

    renderer.render(scene, camera);
  };

  mark('relief');
  // Build the shaders off the main thread where the browser can, so the page never locks up.
  await renderer.compileAsync(scene, camera);
  // One frame with everything in it, so no scene stutters the first time you reach it.
  canvas.style.visibility = 'hidden';
  Object.values(roots).forEach((r) => (r.position.z = -20));
  pizza.updateStrands(true);
  renderer.render(scene, camera);
  mark('compile');
  if (import.meta.env.DEV) Object.assign(window, { __stage: { renderer, scene, key, wall, THREE, setQuality: (q: number) => { quality = q; resize(); } } });
  const off = onTick(frame, 0);
  world.ready = true;
  document.documentElement.dataset.gl = 'on';
  // If the graphics driver drops us mid-visit, the photographs step back in until it returns.
  const lost = () => (document.documentElement.dataset.gl = 'off');
  const back = () => (document.documentElement.dataset.gl = 'on');
  canvas.addEventListener('webglcontextlost', lost);
  canvas.addEventListener('webglcontextrestored', back);
  return () => {
    off();
    canvas.removeEventListener('webglcontextlost', lost);
    canvas.removeEventListener('webglcontextrestored', back);
    world.ready = false;
    delete document.documentElement.dataset.gl;
    renderer.dispose();
  };
}
