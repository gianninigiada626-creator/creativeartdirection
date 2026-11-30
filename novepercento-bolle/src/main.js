// novepercento — "BOLLE" — FUORI ORA
// Instagram Story 1080x1920 — deterministic 3D scene, rendered frame-by-frame by render.js
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { TTFLoader } from 'three/addons/loaders/TTFLoader.js';
import { Font } from 'three/addons/loaders/FontLoader.js';
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js';

const Q = new URLSearchParams(location.search);
const SCALE = parseFloat(Q.get('scale') || '1');
const W = Math.round(1080 * SCALE), H = Math.round(1920 * SCALE);
const DURATION = 15;

// ───────────────────────── helpers
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const easeOutCubic = t => 1 - Math.pow(1 - clamp(t), 3);
const easeInOutCubic = t => { t = clamp(t); return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
const easeInOutSine = t => -(Math.cos(Math.PI * clamp(t)) - 1) / 2;
function spring(t, freq = 2, damp = 0.5) {           // damped spring step response 0 → 1
  if (t <= 0) return 0;
  const w = 2 * Math.PI * freq, z = damp, wd = w * Math.sqrt(1 - z * z);
  return 1 - Math.exp(-z * w * t) * (Math.cos(wd * t) + (z * w / wd) * Math.sin(wd * t));
}
function rng(seed) {
  return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
const PX = 256;                       // px per world unit on the z=0 plane (camera z=14, fov 30)
const py2y = py => (960 - py) / PX;   // story pixel row → world y

// ───────────────────────── timeline (seconds)
const T = { pop: 1.0, cover: 1.0, bolle: 1.8, sig: 2.7, fuori: 3.5, sub: 4.25 };
const LAYOUT = { sig: py2y(338), cover: py2y(790), bolle: py2y(1276), fuori: py2y(1528), sub: py2y(1610) };

// ───────────────────────── renderer / camera / composer
const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
renderer.setSize(W, H);
renderer.toneMapping = THREE.NoToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.VSMShadowMap;
document.body.appendChild(renderer.domElement);

const camera = new THREE.PerspectiveCamera(30, 1080 / 1920, 0.1, 100);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x000000);

// studio environment: burgundy cyclorama + softboxes (drives every glossy reflection)
function buildEnv() {
  const env = new THREE.Scene();
  env.add(new THREE.Mesh(new THREE.SphereGeometry(50, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: { top: { value: new THREE.Color('#4a1a20') }, mid: { value: new THREE.Color('#8a1020') }, bot: { value: new THREE.Color('#12030a') } },
    vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform vec3 top, mid, bot; varying vec3 vP;
      void main(){ float y = vP.y; vec3 c = y > 0. ? mix(mid, top, smoothstep(0., .8, y)) : mix(mid, bot, smoothstep(0., -.6, y)); gl_FragColor = vec4(c, 1.); }`,
  })));
  const box = (w, h, pos, color, k) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(...pos); m.lookAt(0, 0, 0); env.add(m);
  };
  box(16, 9, [-14, 15, 16], '#fff3ea', 5.0);   // key softbox, top-left
  box(3, 26, [18, 2, 8], '#ffe4ea', 3.2);      // strip light, right
  box(22, 5, [0, 26, -4], '#ffffff', 1.6);     // top
  box(30, 6, [0, -20, 10], '#ff3a58', 0.6);    // red bounce from the floor
  box(4, 22, [-16, -2, -14], '#ffd0dc', 2.2);  // back rim
  const pm = new THREE.PMREMGenerator(renderer);
  return pm.fromScene(env, 0.0).texture;
}
scene.environment = buildEnv();

const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 });
const composer = new EffectComposer(renderer, rt);
composer.setPixelRatio(1);
composer.setSize(W, H);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(W / 2, H / 2), 0.32, 0.5, 0.95);
composer.addPass(bloom);
const grade = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uFade: { value: 1 }, uGrain: { value: 0.05 }, uRes: { value: new THREE.Vector2(W, H) } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float uTime, uFade, uGrain; uniform vec2 uRes; varying vec2 vUv;
    vec3 shoulder(vec3 c){ // identity below .78, soft roll-off of HDR highlights above
      vec3 k = 0.78 + 0.22 * (1.0 - exp(-(c - 0.78) / 0.22));
      return mix(c, k, step(0.78, c)); }
    vec3 toSRGB(vec3 c){ c = max(c, 0.0); return mix(c * 12.92, 1.055 * pow(c, vec3(1.0/2.4)) - 0.055, step(0.0031308, c)); }
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main(){
      vec2 d = vUv - 0.5; float r2 = dot(d * vec2(0.5625, 1.0), d * vec2(0.5625, 1.0));
      float ca = 0.006 * r2;
      vec3 col;
      col.r = texture2D(tDiffuse, vUv - d * ca).r;
      col.g = texture2D(tDiffuse, vUv).g;
      col.b = texture2D(tDiffuse, vUv + d * ca).b;
      col = shoulder(col);
      col *= mix(1.0, 0.74, smoothstep(0.05, 0.42, r2));      // vignette
      col = toSRGB(col);
      vec2 fc = gl_FragCoord.xy + floor(fract(uTime * 3.17) * 997.0);
      float g = hash(fc) + hash(fc + 31.7) - 1.0;              // triangular film grain
      float l = dot(col, vec3(0.299, 0.587, 0.114));
      col += g * uGrain * (0.55 + 0.6 * (1.0 - l));
      gl_FragColor = vec4(col * uFade, 1.0);
    }`,
});
composer.addPass(grade);

// ───────────────────────── lights
const key = new THREE.DirectionalLight('#fff1ea', 1.7);
key.position.set(-2.4, 3.6, 12);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
Object.assign(key.shadow.camera, { left: -6, right: 6, top: 7, bottom: -7, near: 1, far: 30 });
key.shadow.radius = 22;
key.shadow.blurSamples = 25;
key.shadow.bias = -0.0005;
scene.add(key, key.target);
const rim = new THREE.DirectionalLight('#ff8aa6', 0.9);
rim.position.set(5, 2, -4);
scene.add(rim);

// ───────────────────────── backdrop (burgundy cyclorama + water caustics from the fish bag)
const BG_Z = -2.2;
const bgMat = new THREE.ShaderMaterial({
  uniforms: { uTime: { value: 0 }, uFlash: { value: 0 }, uCaus: { value: 1 },
    cA: { value: new THREE.Color('#c3172c') }, cB: { value: new THREE.Color('#86101f') }, cC: { value: new THREE.Color('#2c040b') } },
  vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
  fragmentShader: `
    uniform float uTime, uFlash, uCaus; uniform vec3 cA, cB, cC; varying vec3 vW;
    #define TAU 6.28318530718
    float caustic(vec2 uv, float time){
      vec2 p = mod(uv * TAU, TAU) - 250.0; vec2 i = p; float c = 1.0; float inten = .005;
      for (int n = 0; n < 5; n++) {
        float t = time * (1.0 - (3.5 / float(n + 1)));
        i = p + vec2(cos(t - i.x) + sin(t + i.y), sin(t - i.y) + cos(t + i.x));
        c += 1.0 / length(vec2(p.x / (sin(i.x + t) / inten), p.y / (cos(i.y + t) / inten)));
      }
      c /= 5.0; c = 1.17 - pow(c, 1.4); return pow(abs(c), 8.0);
    }
    void main(){
      vec2 p = vW.xy - vec2(0.15, 1.0);
      float r = length(p * vec2(1.0, 0.72));
      vec3 col = mix(cA, cB, smoothstep(0.0, 2.8, r));
      col = mix(col, cC, smoothstep(2.6, 6.5, r));
      float c1 = caustic(vW.xy * 0.15 + vec2(0.0, 0.02 * uTime), uTime * 0.32);
      col += vec3(1.0, 0.42, 0.42) * c1 * 0.075 * smoothstep(5.5, 0.6, r) * uCaus;
      col += vec3(1.0, 0.5, 0.55) * uFlash * smoothstep(3.2, 0.0, length(vW.xy - vec2(0.0, 0.7))) * 0.45;
      gl_FragColor = vec4(col, 1.0);
    }`,
});
const bg = new THREE.Mesh(new THREE.PlaneGeometry(18, 26), bgMat);
bg.position.z = BG_Z;
scene.add(bg);
const bgShadow = new THREE.Mesh(new THREE.PlaneGeometry(18, 26), new THREE.ShadowMaterial({ color: '#1a0006', opacity: 0.62 }));
bgShadow.position.z = BG_Z + 0.01;
bgShadow.receiveShadow = true;
scene.add(bgShadow);

// ───────────────────────── soap-bubble shader (thin-film iridescence, window reflections, pop)
const bubbleVS = `
  uniform float uTime, uWobble, uSeed;
  varying vec3 vN; varying vec3 vV; varying vec3 vObjN;
  void main(){
    vec3 n = normalize(position);
    float w = sin(n.x*3.1 + uTime*2.3 + uSeed) * sin(n.y*2.7 - uTime*1.9 + uSeed*1.7) * sin(n.z*2.3 + uTime*1.6 + uSeed*0.3);
    vec3 p = position + n * w * uWobble;
    vObjN = n;
    vec4 wp = modelMatrix * vec4(p, 1.0);
    vN = normalize(mat3(modelMatrix) * n);
    vV = normalize(cameraPosition - wp.xyz);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }`;
const bubbleFS = `
  uniform float uTime, uSeed, uSoft, uAlpha, uPop; uniform vec3 uPopDir;
  varying vec3 vN; varying vec3 vV; varying vec3 vObjN;
  vec3 film(float t){ return 0.5 + 0.5 * cos(6.28318 * (vec3(1.0, 0.82, 0.64) * t * 2.3 + vec3(0.0, 0.18, 0.38))); }
  float n3(vec3 p){ return sin(p.x*1.7 + sin(p.y*2.3)) * sin(p.y*1.9 + sin(p.z*2.1)) * sin(p.z*1.5 + sin(p.x*2.7)); }
  float windowMask(vec3 R, vec3 L, vec2 size, float soft){
    vec3 Ln = normalize(L); float f = dot(R, Ln); if (f <= 0.0) return 0.0;
    vec3 t1 = normalize(cross(Ln, vec3(0.0, 1.0, 0.0))); vec3 t2 = cross(t1, Ln);
    vec2 uv = vec2(dot(R, t1), dot(R, t2)) / f;
    vec2 q = abs(uv) / size;
    float box = (1.0 - smoothstep(1.0 - soft, 1.0, q.x)) * (1.0 - smoothstep(1.0 - soft, 1.0, q.y));
    float bars = smoothstep(0.03, 0.06 + soft * 0.2, abs(uv.x) / size.x) * smoothstep(0.03, 0.06 + soft * 0.2, abs(uv.y) / size.y);
    return box * mix(bars, 1.0, soft);
  }
  void main(){
    vec3 N = normalize(vN); vec3 V = normalize(vV);
    if (!gl_FrontFacing) N = -N;
    float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);
    float fres = pow(1.0 - ndv, mix(2.4, 1.5, uSoft));
    float th = 0.35 + 0.25 * n3(vObjN * 2.0 + vec3(0.0, uTime * 0.35, uSeed)) - 0.22 * vObjN.y + 0.12 * n3(vObjN * 5.0 - uTime * 0.2);
    vec3 irid = film(th + ndv * 0.45);
    vec3 R = reflect(-V, N);
    float w1 = windowMask(R, vec3(-0.42, 0.55, 0.72), vec2(0.26, 0.18), mix(0.12, 0.9, uSoft));
    float w2 = windowMask(R, vec3(0.62, -0.32, 0.72), vec2(0.5, 0.12), mix(0.3, 0.95, uSoft)) * 0.28;
    vec3 col = irid * (0.02 + fres * 0.75) * vec3(1.0, 0.9, 0.95) + vec3(1.0, 0.97, 0.95) * (w1 * 1.8 + w2);
    float ang = acos(clamp(dot(normalize(vObjN), uPopDir), -1.0, 1.0));
    if (uPop > 0.0) {
      float hole = uPop * 3.3;
      if (ang < hole) discard;
      col += (irid * 1.6 + 0.7) * exp(-pow((ang - hole) / 0.10, 2.0)) * 1.4;
    }
    gl_FragColor = vec4(col * uAlpha * mix(1.0, 0.4, uSoft), 1.0);
  }`;
function bubbleMaterial(seed, soft = 0, wobble = 0.02) {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uSeed: { value: seed }, uSoft: { value: soft }, uAlpha: { value: 1 }, uWobble: { value: wobble },
      uPop: { value: 0 }, uPopDir: { value: new THREE.Vector3(0.35, 0.45, 0.82).normalize() } },
    vertexShader: bubbleVS, fragmentShader: bubbleFS,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
}
const sphereGeo = new THREE.SphereGeometry(1, 64, 48);

// ambient bubble field
const bubbles = [];
{
  const R = rng(1234);
  const halfW = z => (14 - z) * Math.tan(15 * Math.PI / 180) * 0.5625;
  for (let i = 0; i < 17; i++) {
    const near = i < 3;
    const z = near ? lerp(4.0, 7.5, R()) : lerp(-1.7, 3.0, R());
    const hw = halfW(z) * 1.05;
    let x;
    if (near) x = (i % 2 ? -1 : 1) * lerp(0.92, 1.12, R()) * hw;
    else x = lerp(-hw, hw, R());
    const rad = near ? lerp(0.16, 0.26, R()) : lerp(0.03, 0.15, R()) * lerp(0.8, 1.25, (z + 2) / 5);
    const soft = near ? lerp(0.65, 0.95, R()) : clamp((z - 1.5) / 3) * 0.5;
    const m = new THREE.Mesh(sphereGeo, bubbleMaterial(R() * 10, soft, 0.025));
    m.scale.setScalar(rad);
    m.renderOrder = 10;
    scene.add(m);
    bubbles.push({ m, x, z, rad, y0: R(), speed: lerp(0.16, 0.42, R()) * (near ? 1.5 : 1), sway: lerp(0.04, 0.16, R()), ph: R() * 6.28, hh: (14 - z) * Math.tan(15 * Math.PI / 180) + rad + 0.2 });
  }
}

// intro hero bubble + pop
const hero = new THREE.Mesh(sphereGeo, bubbleMaterial(3.3, 0.0, 0.035));
hero.renderOrder = 11;
scene.add(hero);
const HERO_R = 1.5, HERO_POS = new THREE.Vector3(0, LAYOUT.cover, 1.4);

const DROPS = 140;
const dropGeo = new THREE.BufferGeometry();
dropGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(DROPS * 3), 3));
dropGeo.setAttribute('aA', new THREE.BufferAttribute(new Float32Array(DROPS), 1));
dropGeo.setAttribute('aS', new THREE.BufferAttribute(new Float32Array(DROPS), 1));
dropGeo.setAttribute('aC', new THREE.BufferAttribute(new Float32Array(DROPS * 3), 3));
const drops = new THREE.Points(dropGeo, new THREE.ShaderMaterial({
  uniforms: { uH: { value: H } },
  vertexShader: `attribute float aA; attribute float aS; attribute vec3 aC; uniform float uH; varying float vA; varying vec3 vC;
    void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = aS * uH * 0.5 / -mv.z; vA = aA; vC = aC; gl_Position = projectionMatrix * mv; }`,
  fragmentShader: `varying float vA; varying vec3 vC;
    void main(){ vec2 p = gl_PointCoord - 0.5; float d = length(p); float a = smoothstep(0.5, 0.15, d);
      float hl = smoothstep(0.22, 0.0, length(p - vec2(-0.12, -0.12)));
      gl_FragColor = vec4((vC * a * 0.8 + hl * 1.4) * vA, 1.0); }`,
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
}));
drops.frustumCulled = false;
drops.renderOrder = 12;
scene.add(drops);
const dropData = [];
{
  const R = rng(99);
  const popDir = new THREE.Vector3(0.35, 0.45, 0.82).normalize();
  for (let i = 0; i < DROPS; i++) {
    const u = R() * 2 - 1, a = R() * Math.PI * 2, s = Math.sqrt(1 - u * u);
    const n = new THREE.Vector3(s * Math.cos(a), u, s * Math.sin(a));
    const away = n.clone().addScaledVector(popDir, -n.dot(popDir)).normalize();   // film retracts away from the pop point
    const v = n.clone().multiplyScalar(lerp(0.6, 2.4, R())).addScaledVector(away, lerp(0.8, 3.2, R()));
    const c = new THREE.Color().setHSL(R(), 0.8, 0.7);
    dropData.push({ n, v, life: lerp(0.35, 0.95, R()), size: lerp(0.018, 0.06, R()), delay: Math.max(0, n.angleTo(popDir) / Math.PI) * 0.1, c });
  }
}
const ring = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
  uniforms: { uR: { value: 0.5 }, uA: { value: 0 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv*2.0-1.0; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `uniform float uR, uA; varying vec2 vUv;
    void main(){ float d = length(vUv); float r = exp(-pow((d - uR) / 0.018, 2.0)) + 0.35 * exp(-pow((d - uR*0.93) / 0.05, 2.0));
      vec3 c = 0.5 + 0.5 * cos(6.28318 * (vec3(1.0, 0.8, 0.6) * d * 3.0 + vec3(0.0, 0.2, 0.4)));
      gl_FragColor = vec4((c * 0.5 + 0.35) * r * uA, 1.0); }`,
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
}));
ring.renderOrder = 12;
scene.add(ring);

// ───────────────────────── "BOLLE" — inflated bubble-gum balloon lettering, built from sausage strokes
const arc = (cx, cy, rx, ry, a0, a1, n = 96) => {
  const p = []; for (let i = 0; i <= n; i++) { const a = lerp(a0, a1, i / n) * Math.PI / 180; p.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]); } return p;
};
const seg = (x0, y0, x1, y1) => [[x0, y0], [x1, y1]];
const join = (...parts) => { const o = []; for (const part of parts) for (const q of part) { const l = o[o.length - 1]; if (l && Math.hypot(l[0] - q[0], l[1] - q[1]) < 1e-6) continue; o.push(q); } return o; };

const BR = 0.17;  // balloon tube radius (letter units, cap height = 1)
const LETTERS = [
  { ch: 'B', w: 0.52, strokes: [
      seg(0, -0.02, 0, 1.02),
      join(seg(0, 1, 0.22, 1), arc(0.22, 0.755, 0.25, 0.245, 90, -90), seg(0.22, 0.51, 0, 0.51)),
      join(seg(0, 0.51, 0.25, 0.51), arc(0.25, 0.255, 0.27, 0.255, 90, -90), seg(0.25, 0, 0, 0)) ] },
  { ch: 'O', w: 0.74, strokes: [ arc(0.37, 0.5, 0.37, 0.5, 92, 268), arc(0.37, 0.5, 0.37, 0.5, -88, 88) ] },
  { ch: 'L', w: 0.44, strokes: [ seg(0, 1.03, 0, 0), seg(0, 0, 0.44, 0) ] },
  { ch: 'L', w: 0.44, strokes: [ seg(0, 1.03, 0, 0), seg(0, 0, 0.44, 0) ] },
  { ch: 'E', w: 0.46, strokes: [ seg(0, 0, 0, 1), seg(0, 1, 0.45, 1), seg(0, 0.5, 0.36, 0.5), seg(0, 0, 0.47, 0) ] },
];

// resample + smooth a polyline, extend both ends (room for the round caps)
function prepPath(pts, ext) {
  let P = pts.map(p => new THREE.Vector2(p[0], p[1]));
  const t0 = P[0].clone().sub(P[1]).normalize(), t1 = P[P.length - 1].clone().sub(P[P.length - 2]).normalize();
  P.unshift(P[0].clone().addScaledVector(t0, ext));
  P.push(P[P.length - 1].clone().addScaledVector(t1, ext));
  const cum = [0]; for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + P[i].distanceTo(P[i - 1]));
  const L = cum[cum.length - 1], step = 0.004, n = Math.max(8, Math.ceil(L / step));
  const out = []; let k = 1;
  for (let i = 0; i <= n; i++) {
    const s = L * i / n; while (k < cum.length - 1 && cum[k] < s) k++;
    const f = (s - cum[k - 1]) / ((cum[k] - cum[k - 1]) || 1);
    out.push(P[k - 1].clone().lerp(P[k], f));
  }
  for (let it = 0; it < 6; it++) {           // light laplacian smoothing (ends pinned)
    const c = out.map(v => v.clone());
    for (let i = 1; i < out.length - 1; i++) out[i].set((c[i - 1].x + c[i + 1].x) * 0.25 + c[i].x * 0.5, (c[i - 1].y + c[i + 1].y) * 0.25 + c[i].y * 0.5);
  }
  return { pts: out, L };
}

class Sausage {
  constructor(pts, seed) {
    this.src = pts; this.seed = seed;
    this.NS = Math.ceil(prepPath(pts, BR * 1.25).L / 0.009) + 1;   // rings along the stroke (fixed)
    this.NT = 56;                                                   // segments around
    const nv = this.NS * (this.NT + 1);
    this.geo = new THREE.BufferGeometry();
    this.pos = new Float32Array(nv * 3); this.nrm = new Float32Array(nv * 3);
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.geo.setAttribute('normal', new THREE.BufferAttribute(this.nrm, 3));
    const idx = [];
    for (let i = 0; i < this.NS - 1; i++) for (let j = 0; j < this.NT; j++) {
      const a = i * (this.NT + 1) + j, b = a + this.NT + 1;
      idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
    this.geo.setIndex(idx);
    this.lastR = -1;
  }
  build(R) {
    if (Math.abs(R - this.lastR) < 1e-5) return;
    this.lastR = R;
    const { NS, NT, seed } = this, zS = 0.8;
    const path = prepPath(this.src, R), L = path.L, P = path.pts, np = P.length - 1;
    const at = s => { const f = clamp(s / L) * np, i = Math.min(np - 1, Math.floor(f)); return P[i].clone().lerp(P[i + 1], f - i); };
    const cap = e => e >= R ? 1 : Math.sqrt(Math.max(0, 1 - (1 - e / R) ** 2));
    const grid = [], ctr = [], tan = [];
    for (let i = 0; i < NS; i++) {
      const s = L * i / (NS - 1);
      const c = at(s), tg = at(s + 0.01).sub(at(s - 0.01)).normalize();
      const nx = -tg.y, ny = tg.x;
      const e0 = s, e1 = L - s;
      const base = R * cap(e0) * cap(e1) * (1 + 0.07 * Math.sin(Math.PI * s / L)) * (1 + 0.025 * Math.sin(s * 6.3 + seed));
      const wz = Math.exp(-((e0 / (R * 1.2)) ** 2)) + Math.exp(-((e1 / (R * 1.2)) ** 2));
      const row = [];
      for (let j = 0; j <= NT; j++) {
        const th = (j / NT) * Math.PI * 2;
        const r = base * (1 + 0.06 * wz * (0.6 * Math.sin(9 * th + seed * 3) + 0.4 * Math.sin(15 * th + seed * 5)));
        row.push(new THREE.Vector3(c.x + r * Math.cos(th) * nx, c.y + r * Math.cos(th) * ny, zS * r * Math.sin(th)));
      }
      grid.push(row); ctr.push(c); tan.push(tg);
    }
    const a = new THREE.Vector3(), b = new THREE.Vector3(), n = new THREE.Vector3();
    for (let i = 0; i < NS; i++) for (let j = 0; j <= NT; j++) {
      const k = (i * (NT + 1) + j) * 3, p = grid[i][j];
      this.pos[k] = p.x; this.pos[k + 1] = p.y; this.pos[k + 2] = p.z;
      if (i === 0 || i === NS - 1) {
        const tg = tan[i]; const sgn = i === 0 ? -1 : 1; n.set(tg.x * sgn, tg.y * sgn, 0);
      } else {
        const jp = j === NT ? 1 : j + 1, jm = j === 0 ? NT - 1 : j - 1;
        a.subVectors(grid[i + 1][j], grid[i - 1][j]);
        b.subVectors(grid[i][jp], grid[i][jm]);
        n.crossVectors(a, b);
        if (n.lengthSq() < 1e-14) { const tg = tan[i]; n.set(tg.x, tg.y, 0).multiplyScalar(i < NS / 2 ? -1 : 1); }
        n.normalize();
        const out = new THREE.Vector3(p.x - ctr[i].x, p.y - ctr[i].y, p.z);
        if (n.dot(out) < 0) n.negate();
      }
      this.nrm[k] = n.x; this.nrm[k + 1] = n.y; this.nrm[k + 2] = n.z;
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.normal.needsUpdate = true;
    this.geo.computeBoundingSphere();
  }
}

const gumMat = new THREE.MeshPhysicalMaterial({
  color: '#ff6a9c', roughness: 0.16, metalness: 0.0,
  clearcoat: 1.0, clearcoatRoughness: 0.05,
  sheen: 0.35, sheenRoughness: 0.3, sheenColor: new THREE.Color('#ffb3c9'),
  iridescence: 0.22, iridescenceIOR: 1.35, iridescenceThicknessRange: [180, 520],
  envMapIntensity: 1.6,
});
const bolleGroup = new THREE.Group();
scene.add(bolleGroup);
const letterObjs = [];
{
  const overlap = 0.075, ROT = [-0.05, 0.035, -0.03, 0.05, -0.035], DY = [0.0, 0.03, -0.025, 0.02, 0.0], DZ = [0.04, -0.03, 0.05, -0.02, 0.03];
  let cursor = 0;
  LETTERS.forEach((L, i) => {
    const g = new THREE.Group(); const pivot = new THREE.Group();
    g.add(pivot);
    const sausages = L.strokes.map((s, k) => {
      const sg = new Sausage(s, i * 7 + k * 1.7 + 0.5);
      const mesh = new THREE.Mesh(sg.geo, gumMat);
      mesh.castShadow = true; mesh.frustumCulled = false;
      mesh.position.set(-L.w / 2, -0.5, 0);          // centre letter on its pivot
      pivot.add(mesh);
      return sg;
    });
    g.position.set(cursor + L.w / 2, DY[i], DZ[i]);
    g.rotation.z = ROT[i];
    bolleGroup.add(g);
    letterObjs.push({ g, pivot, sausages, baseX: cursor + L.w / 2, baseY: DY[i], baseRot: ROT[i] });
    cursor += L.w + 2 * BR - overlap;
  });
  const total = cursor - (2 * BR - overlap);
  letterObjs.forEach(o => { o.baseX -= total / 2; o.g.position.x = o.baseX; });
  const visualW = total + 2 * BR;
  bolleGroup.userData.k = 3.18 / visualW;
}
bolleGroup.scale.setScalar(bolleGroup.userData.k);
bolleGroup.position.set(0, LAYOUT.bolle, 0.85);

// ───────────────────────── async assets (cover, signature, fonts)
const tl = new THREE.TextureLoader();
let coverGroup, coverPivot, glintMat, sigGroup, sigMesh, sigU, fuoriGroup, fuoriChars = [], subMesh;

async function init() {
  // cover card
  const coverTex = await tl.loadAsync('assets/cover.jpg');
  coverTex.colorSpace = THREE.SRGBColorSpace;
  coverTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const S = 720 / PX;
  coverGroup = new THREE.Group(); coverPivot = new THREE.Group(); coverGroup.add(coverPivot); scene.add(coverGroup);
  const front = new THREE.MeshPhysicalMaterial({ color: 0x000000, emissive: 0xffffff, emissiveMap: coverTex, roughness: 0.34,
    clearcoat: 0.5, clearcoatRoughness: 0.12, specularIntensity: 0.3, envMapIntensity: 0.5 });
  const edge = new THREE.MeshPhysicalMaterial({ color: '#5e0d18', roughness: 0.4, clearcoat: 0.6, clearcoatRoughness: 0.2 });
  const card = new THREE.Mesh(new THREE.BoxGeometry(S, S, 0.035), [edge, edge, edge, edge, front, front]);
  card.castShadow = true;
  coverPivot.add(card);
  const cs = new THREE.Mesh(new THREE.PlaneGeometry(S, S), new THREE.ShadowMaterial({ color: '#1a0006', opacity: 0.55 }));
  cs.position.z = 0.019; cs.receiveShadow = true; coverPivot.add(cs);
  glintMat = new THREE.ShaderMaterial({
    uniforms: { uG: { value: -1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform float uG; varying vec2 vUv;
      void main(){ float d = (vUv.x * 0.8 + vUv.y * 1.2) * 0.5 - uG; float b = exp(-d*d*120.0) * 0.18 + exp(-d*d*2400.0) * 0.22;
        gl_FragColor = vec4(vec3(1.0, 0.92, 0.9) * b, 1.0); }`,
  });
  const glint = new THREE.Mesh(new THREE.PlaneGeometry(S, S), glintMat);
  glint.position.z = 0.02; coverPivot.add(glint);

  // signature (liquid black ink)
  const [sa, sn, sr] = await Promise.all(['sig_alpha', 'sig_normal', 'sig_reveal'].map(n => tl.loadAsync(`assets/${n}.png`)));
  [sa, sn, sr].forEach(t => { t.anisotropy = 8; });
  sigU = { uReveal: { value: 0 }, tReveal: { value: sr } };
  const sigMat = new THREE.MeshPhysicalMaterial({
    color: '#0a090b', roughness: 0.16, metalness: 0.0, normalMap: sn, normalScale: new THREE.Vector2(1.25, 1.25),
    clearcoat: 1.0, clearcoatRoughness: 0.03, clearcoatNormalMap: sn, clearcoatNormalScale: new THREE.Vector2(1.25, 1.25),
    alphaMap: sa, transparent: true, envMapIntensity: 1.9,
  });
  sigMat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, sigU);
    sh.fragmentShader = 'uniform float uReveal; uniform sampler2D tReveal;\n' + sh.fragmentShader.replace('#include <alphamap_fragment>',
      `#include <alphamap_fragment>
       float rv = texture2D(tReveal, vAlphaMapUv).g;
       diffuseColor.a *= 1.0 - smoothstep(uReveal - 0.03, uReveal, rv);`);
  };
  const sw = 3.75, sh = sw * sa.image.height / sa.image.width;
  sigGroup = new THREE.Group(); scene.add(sigGroup);
  sigMesh = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), sigMat);
  sigMesh.position.y = -0.02;
  sigGroup.add(sigMesh);

  // FUORI ORA — extruded 3D type
  const ttf = await new TTFLoader().loadAsync('assets/fonts/Unbounded800_clean.ttf');
  const font = new Font(ttf);
  const faceMat = new THREE.MeshPhysicalMaterial({ color: '#fff1e6', emissive: '#f7e6da', emissiveIntensity: 0.42, roughness: 0.3, clearcoat: 0.5, clearcoatRoughness: 0.12, envMapIntensity: 0.45 });
  const sideMat = new THREE.MeshPhysicalMaterial({ color: '#f2a7b6', emissive: '#5a0f1c', emissiveIntensity: 0.4, roughness: 0.3, clearcoat: 0.5, envMapIntensity: 0.9 });
  fuoriGroup = new THREE.Group(); scene.add(fuoriGroup);
  const text = 'FUORI ORA';
  const res = font.data.resolution;
  let x = 0; const tracking = 0.04;
  const capH = (font.data.glyphs['H'].y_max ?? 0.7 * res) / res;
  for (const ch of text) {
    const adv = font.data.glyphs[ch].ha / res;
    if (ch !== ' ') {
      const geo = new TextGeometry(ch, { font, size: 1, depth: 0.2, curveSegments: 14, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.01, bevelSegments: 3 });
      geo.computeBoundingBox();
      const bb = geo.boundingBox, cx = (bb.min.x + bb.max.x) / 2;
      geo.translate(-cx, -capH / 2, -0.1);
      const m = new THREE.Mesh(geo, [faceMat, sideMat]);
      m.castShadow = true;
      const holder = new THREE.Group(); holder.add(m);
      holder.position.x = x + cx;
      fuoriGroup.add(holder);
      fuoriChars.push({ holder, m, bx: x + cx });
    }
    x += adv + tracking;
  }
  const total = x - tracking;
  fuoriChars.forEach(c => { c.bx -= total / 2; c.holder.position.x = c.bx; });
  fuoriGroup.userData.k = 3.2 / total;
  fuoriGroup.scale.setScalar(fuoriGroup.userData.k);

  // sub line — typewriter mono
  await document.fonts.load('700 40px SpaceMonoB');
  const label = 'SU TUTTE LE PIATTAFORME DIGITALI';
  const cv = document.createElement('canvas'), ctx = cv.getContext('2d');
  const fpx = 52; ctx.font = `700 ${fpx}px SpaceMonoB`;
  const ls = fpx * 0.26; const cw = ctx.measureText('M').width + ls;
  cv.width = Math.ceil(cw * label.length + 8); cv.height = Math.ceil(fpx * 1.5);
  ctx.font = `700 ${fpx}px SpaceMonoB`; ctx.fillStyle = '#ffffff'; ctx.textBaseline = 'middle';
  [...label].forEach((c, i) => ctx.fillText(c, 4 + i * cw, cv.height / 2 + 2));
  const subTex = new THREE.CanvasTexture(cv); subTex.colorSpace = THREE.SRGBColorSpace; subTex.anisotropy = 8;
  const subW = cv.width / 2 / PX * 1.08;
  subMesh = new THREE.Mesh(new THREE.PlaneGeometry(subW, subW * cv.height / cv.width), new THREE.ShaderMaterial({
    uniforms: { map: { value: subTex }, uCut: { value: 0 }, uA: { value: 1 }, uN: { value: label.length }, uCol: { value: new THREE.Color('#f6d9cf') } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform sampler2D map; uniform float uCut, uA, uN; uniform vec3 uCol; varying vec2 vUv;
      void main(){ float a = texture2D(map, vUv).a; float idx = floor(vUv.x * uN);
        if (idx >= floor(uCut * uN + 0.0001)) a = 0.0;
        gl_FragColor = vec4(uCol * a * uA, a * uA); }`,
    transparent: true, depthWrite: false, premultipliedAlpha: true,
  }));
  scene.add(subMesh);
}

// ───────────────────────── per-frame state
const tmpV = new THREE.Vector3();
function update(t) {
  // camera: arrival push-in, then slow dolly + orbit for parallax
  const arrive = easeOutCubic(t / 2.8);
  const live = smooth(1.6, 4.5, t);
  const shakeA = t > T.pop ? 0.07 * Math.exp(-(t - T.pop) * 7) : 0;
  const cx = 0.34 * Math.sin(t * 0.36 - 0.6) * live + shakeA * Math.sin(t * 71);
  const cy = 0.12 + 0.13 * Math.sin(t * 0.29 + 0.4) * live + shakeA * Math.cos(t * 57);
  const cz = lerp(16.2, 14.0, arrive) - 0.5 * easeInOutSine((t - 3) / 12);
  camera.position.set(cx, cy, cz);
  camera.lookAt(cx * 0.35, 0.14 + (cy - 0.12) * 0.3, 0);

  // backdrop
  bgMat.uniforms.uTime.value = t;
  bgMat.uniforms.uFlash.value = t > T.pop ? Math.exp(-(t - T.pop) * 6) : 0;
  grade.uniforms.uTime.value = t;
  grade.uniforms.uFade.value = smooth(0.0, 0.45, t);

  // ambient bubbles
  for (const b of bubbles) {
    const span = b.hh * 2;
    const y = ((b.y0 * span + b.speed * t) % span) - b.hh;
    b.m.position.set(b.x + b.sway * Math.sin(t * 0.9 + b.ph), y, b.z);
    b.m.material.uniforms.uTime.value = t;
    b.m.material.uniforms.uAlpha.value = smooth(0.1, 0.8, t);
  }

  // hero bubble
  const hu = hero.material.uniforms;
  hu.uTime.value = t;
  const popP = clamp((t - T.pop) / 0.1);
  hero.visible = t < T.pop + 0.12;
  hero.scale.setScalar(HERO_R * lerp(0.5, 1.0, easeOutCubic(t / 0.98)) * (1 + 0.04 * popP));
  hero.position.set(HERO_POS.x + 0.05 * Math.sin(t * 2.0), HERO_POS.y - 0.25 * (1 - easeOutCubic(t / 0.98)), HERO_POS.z);
  hu.uPop.value = popP;
  hu.uAlpha.value = smooth(0.0, 0.35, t);

  // droplets + shock ring
  const pa = dropGeo.attributes.position.array, aa = dropGeo.attributes.aA.array, as = dropGeo.attributes.aS.array, ac = dropGeo.attributes.aC.array;
  const hr = HERO_R * 1.04;
  dropData.forEach((d, i) => {
    const lt = t - T.pop - d.delay;
    if (lt <= 0 || lt > d.life) { aa[i] = 0; pa[i * 3] = 0; pa[i * 3 + 1] = -50; pa[i * 3 + 2] = 0; return; }
    const drag = (1 - Math.exp(-lt * 3.2)) / 3.2;
    pa[i * 3] = HERO_POS.x + d.n.x * hr + d.v.x * drag;
    pa[i * 3 + 1] = HERO_POS.y + d.n.y * hr + d.v.y * drag - 1.6 * lt * lt;
    pa[i * 3 + 2] = HERO_POS.z + d.n.z * hr + d.v.z * drag;
    aa[i] = Math.pow(1 - lt / d.life, 1.5);
    as[i] = d.size * (1 - 0.4 * lt / d.life);
    ac[i * 3] = d.c.r; ac[i * 3 + 1] = d.c.g; ac[i * 3 + 2] = d.c.b;
  });
  ['position', 'aA', 'aS', 'aC'].forEach(k => dropGeo.attributes[k].needsUpdate = true);
  const rp = clamp((t - T.pop) / 0.42);
  ring.visible = t > T.pop && rp < 1;
  ring.position.copy(HERO_POS);
  ring.quaternion.copy(camera.quaternion);
  ring.scale.setScalar(HERO_R * lerp(1.0, 2.3, easeOutCubic(rp)));
  ring.material.uniforms.uR.value = 0.5;
  ring.material.uniforms.uA.value = Math.pow(1 - rp, 2) * 0.7;

  // cover card: spins in out of the pop, then floats
  const tc = t - T.cover;
  coverGroup.visible = tc > 0;
  const s = spring(tc, 1.15, 0.5);
  coverGroup.position.set(0, LAYOUT.cover, lerp(1.0, 0, easeOutCubic(tc / 1.0)));
  coverGroup.scale.setScalar(Math.max(0.001, lerp(0.1, 1, s)));
  coverGroup.rotation.set((1 - s) * 0.55, (1 - s) * -2.6, (1 - s) * 0.3);
  coverPivot.rotation.set(0.06 * Math.sin(t * 0.62 + 0.4) * live, 0.12 * Math.sin(t * 0.47 - 0.2) * live, 0.012 * Math.sin(t * 0.53));
  coverPivot.position.y = 0.035 * Math.sin(t * 0.9) * live;
  const sweep = (t0, d) => (t >= t0 && t <= t0 + d) ? lerp(-0.35, 1.35, easeInOutCubic((t - t0) / d)) : -2;
  glintMat.uniforms.uG.value = Math.max(sweep(2.05, 1.1), sweep(7.6, 1.3), sweep(12.4, 1.3));

  // BOLLE — each letter inflates like a blown gum bubble, then floats
  bolleGroup.rotation.set(0.05 * Math.sin(t * 0.38) * live, 0.16 * Math.sin(t * 0.43 + 1.2) * live, 0);
  bolleGroup.position.y = LAYOUT.bolle;
  letterObjs.forEach((o, i) => {
    const ti = t - (T.bolle + i * 0.12);
    o.g.visible = ti > 0;
    if (ti <= 0) return;
    const sc = spring(ti, 1.55, 0.42);
    const inf = spring(ti - 0.03, 2.1, 0.34);
    // playful squeeze-wave through the letters (keeps the hold alive)
    const kick = x => x > 0 && x < 1.6 ? Math.sin(x * 11) * Math.exp(-x * 4.2) : 0;
    const wave = kick(t - (8.3 + i * 0.085)) + kick(t - (12.9 + i * 0.085));
    const breathe = 1 + 0.018 * Math.sin(t * 2.1 + i * 1.3) * smooth(0.8, 1.6, ti) + 0.09 * wave;
    const R = BR * clamp(lerp(0.05, 1, inf), 0.03, 1.25) * breathe;
    o.sausages.forEach(sg => sg.build(R));
    o.pivot.scale.set(Math.max(0.001, sc), Math.max(0.001, lerp(0.2, 1, sc)), Math.max(0.001, sc));
    o.g.position.set(o.baseX, o.baseY + (1 - spring(ti, 1.2, 0.55)) * -0.6 + 0.035 * Math.sin(t * 1.15 + i * 1.4) + 0.16 * Math.max(0, wave), 0);
    o.g.rotation.set(0.05 * Math.sin(t * 0.8 + i), 0.09 * Math.sin(t * 0.7 + i * 0.8) * smooth(0.6, 1.5, ti), o.baseRot + (1 - spring(ti, 1.1, 0.45)) * (i % 2 ? 0.5 : -0.5) + 0.025 * Math.sin(t * 0.9 + i));
  });

  // signature write-on
  const ts = t - T.sig;
  sigGroup.visible = ts > 0;
  sigU.uReveal.value = lerp(-0.01, 1.04, easeInOutSine(ts / 1.35));
  sigGroup.position.set(0, LAYOUT.sig + 0.02 * Math.sin(t * 0.8), 0.45);
  sigGroup.rotation.set(0.08 * Math.sin(t * 0.5) * live, 0.11 * Math.sin(t * 0.41 + 2.0) * live, -0.02);
  sigGroup.scale.setScalar(lerp(0.93, 1, easeOutCubic(ts / 1.6)));

  // FUORI ORA — letters flip up into place
  fuoriGroup.position.set(0, LAYOUT.fuori, 0.55);
  fuoriGroup.rotation.set(0.04 * Math.sin(t * 0.45) * live, 0.07 * Math.sin(t * 0.39 + 0.7) * live, 0);
  fuoriChars.forEach((c, i) => {
    const ti = t - (T.fuori + i * 0.055);
    c.holder.visible = ti > 0;
    const s2 = spring(ti, 1.45, 0.5);
    c.holder.rotation.set((1 - s2) * -1.7, 0, 0);
    c.holder.position.set(c.bx, (1 - s2) * -0.35, (1 - s2) * 0.4);
    c.holder.scale.setScalar(Math.max(0.001, lerp(0.5, 1, Math.min(s2, 1.15))));
  });

  // sub line
  const tsub = t - T.sub;
  subMesh.visible = tsub > 0;
  subMesh.material.uniforms.uCut.value = clamp(tsub / 0.75);
  subMesh.material.uniforms.uA.value = 0.9;
  subMesh.position.set(0, LAYOUT.sub, 0.5);
  subMesh.quaternion.copy(fuoriGroup.quaternion);

  // shadow camera follows nothing — static scene bounds
}

window.renderAt = t => { update(t); composer.render(); };
window.DURATION = DURATION;
init().then(() => { update(0); window.__ready = true; }).catch(e => { console.error('INIT FAIL', e?.stack || e); window.__error = String(e); });
