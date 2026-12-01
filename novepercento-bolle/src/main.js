// novepercento — "BOLLE" — FUORI ORA
// Instagram Story 1080x1920 · v2 "cinematic" — deterministic 3D scene rendered frame-by-frame by render.js
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { TTFLoader } from 'three/addons/loaders/TTFLoader.js';
import { Font } from 'three/addons/loaders/FontLoader.js';
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js';

const Q = new URLSearchParams(location.search);
const SCALE = parseFloat(Q.get('scale') || '1');
const VARIANT = Q.get('bolle') || 'bordeaux';          // 'bordeaux' | 'black' (foil balloons) · 'amor' (stretched condensed) · 'anora' (dry-brush script)
const BALLOONS = VARIANT === 'bordeaux' || VARIANT === 'black';
const PAPER = Q.get('bg') === 'paper';                 // optional scanned book-cloth backdrop (off by default)
const LOGO = VARIANT === 'logo';                       // the official red letterings (novepercento + Bolle)
const BLACK_BG = Q.get('bg') === 'black';
const W = Math.round(1080 * SCALE), H = Math.round(1920 * SCALE);
const DURATION = 15, FPS = 30;

// ───────────────────────── helpers
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const easeOutCubic = t => 1 - Math.pow(1 - clamp(t), 3);
const easeInOutCubic = t => { t = clamp(t); return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
const easeInOutSine = t => -(Math.cos(Math.PI * clamp(t)) - 1) / 2;
const easeInOutQuint = t => { t = clamp(t); return t < .5 ? 16 * t ** 5 : 1 - Math.pow(-2 * t + 2, 5) / 2; };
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

// ───────────────────────── timeline & layout
const FO_BELOW = Q.get('fo') === 'below';              // "fuori ora" written under Bolle instead of a separate finale
const T = FO_BELOW
  ? { pop: 1.05, cover: 1.05, bolle: 2.45, sig: 3.15, exit: 99, fo: 4.35 }
  : { pop: 1.05, cover: 1.05, bolle: 2.45, sig: 3.25, exit: 6.75, fo: 7.85 };
const LAYOUT = LOGO && FO_BELOW
  ? { sig: py2y(368), cover: py2y(800), bolle: 0, logoB: py2y(1262), act1: py2y(945), fo: py2y(1522) }
  : LOGO
  ? { sig: py2y(418), cover: py2y(880), bolle: 0, logoB: py2y(1372), act1: py2y(935), fo: py2y(955) }
  : VARIANT === 'amor'
  ? { sig: py2y(560), cover: py2y(1050), bolle: 0, act1: py2y(935), fo: py2y(955) }
  : VARIANT === 'anora'
  ? { sig: py2y(400), cover: py2y(862), bolle: 0, brush: py2y(1322), act1: py2y(940), fo: py2y(955) }
  : { sig: py2y(440), cover: py2y(905), bolle: py2y(1348), act1: py2y(918), fo: py2y(955) };
const SIZES = FO_BELOW
  ? { cover: 580 / PX, bolle: 570 / PX, sig: 560 / PX, fo: 470 / PX, brush: 650 / PX, nove: 630 / PX, bolleLogo: 580 / PX }
  : { cover: 600 / PX, bolle: 570 / PX, sig: 560 / PX, fo: 870 / PX, brush: 650 / PX, nove: 660 / PX, bolleLogo: 610 / PX };

// ───────────────────────── renderer / camera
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
const pmrem = new THREE.PMREMGenerator(renderer);

function envScene(sky, boxes) {
  const env = new THREE.Scene();
  env.add(new THREE.Mesh(new THREE.SphereGeometry(50, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: { top: { value: new THREE.Color(sky[0]) }, mid: { value: new THREE.Color(sky[1]) }, bot: { value: new THREE.Color(sky[2]) } },
    vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform vec3 top, mid, bot; varying vec3 vP;
      void main(){ float y = vP.y; vec3 c = y > 0. ? mix(mid, top, smoothstep(0., .8, y)) : mix(mid, bot, smoothstep(0., -.6, y)); gl_FragColor = vec4(c, 1.); }`,
  })));
  for (const [w, h, pos, color, k] of boxes) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(...pos); m.lookAt(0, 0, 0); env.add(m);
  }
  return pmrem.fromScene(env, 0.0).texture;
}
// studio env for the balloons / cover (deep burgundy cyc + big softboxes → long glossy streaks)
const studioEnv = envScene(['#1e0a0d', '#3a060e', '#0a0204'], [
  [19, 12, [-13, 13, 15], '#fff4ee', 6.5],   // big key softbox top-left
  [3.2, 26, [17, 1, 7], '#ffe9ec', 4.8],     // tall strip right → vertical streaks
  [1.6, 22, [-17, 0, 4], '#ffe0e6', 2.4],    // thin strip left
  [24, 3, [0, 24, -2], '#ffffff', 1.4],      // top
  [30, 6, [0, -20, 10], '#ff2a44', 0.35],    // red floor bounce
  [4, 22, [-14, -2, -15], '#ffd0dc', 1.8],   // back rim
  [5, 5, [9, 15, 13], '#ffffff', 3.5],       // small card → sparkle
]);
// black-chrome env for the liquid lettering (Romy look): black void + white strips + horizon line
const chromeEnv = envScene(['#030303', '#010101', '#060102'], [
  [22, 4, [0, 20, -2], '#ffffff', 4.0],      // overhead strip → top edges
  [1.6, 30, [19, 0, -1], '#ffffff', 4.5],    // right strip → right edges
  [1.2, 26, [-19, 2, 0], '#ffffff', 3.0],    // left strip
  [44, 0.8, [0, 1, -19], '#ffffff', 2.2],    // horizon line behind
  [30, 2, [0, -19, 3], '#ff4a5e', 0.6],      // faint red floor
]);
scene.environment = studioEnv;

// ───────────────────────── post: motion-blur accumulation → bloom → grade
class AccumRenderPass extends Pass {
  constructor() {
    super(); this.needsSwap = false; this.times = [0];
    this.msaa = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 });
    this.quad = new FullScreenQuad(new THREE.ShaderMaterial({
      uniforms: { tSrc: { value: null }, uW: { value: 1 } },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`,
      fragmentShader: `uniform sampler2D tSrc; uniform float uW; varying vec2 vUv; void main(){ gl_FragColor = min(texture2D(tSrc, vUv), vec4(5.0)) * uW; }`,
      blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
      depthTest: false, depthWrite: false, transparent: true,
    }));
  }
  render(r, writeBuffer, readBuffer) {
    const n = this.times.length, ac = r.autoClear;
    r.setClearColor(0x000000, 0);
    r.setRenderTarget(readBuffer); r.clear();
    for (const t of this.times) {
      update(t);
      r.autoClear = true;
      r.setRenderTarget(this.msaa); r.clear(); r.render(scene, camera);
      this.quad.material.uniforms.tSrc.value = this.msaa.texture;
      this.quad.material.uniforms.uW.value = 1 / n;
      r.autoClear = false;                       // accumulate, don't wipe the previous sub-frames
      r.setRenderTarget(readBuffer); this.quad.render(r);
    }
    r.autoClear = ac;
  }
}
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType }));
composer.setPixelRatio(1);
composer.setSize(W, H);
const accum = new AccumRenderPass();
composer.addPass(accum);
composer.addPass(new UnrealBloomPass(new THREE.Vector2(W / 2, H / 2), 0.2, 0.55, 0.98));
const grade = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uFade: { value: 1 }, uGrain: { value: 0.042 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float uTime, uFade, uGrain; varying vec2 vUv;
    vec3 shoulder(vec3 c){ vec3 k = 0.8 + 0.2 * (1.0 - exp(-(c - 0.8) / 0.2)); return mix(c, k, step(0.8, c)); }
    vec3 toSRGB(vec3 c){ c = max(c, 0.0); return mix(c * 12.92, 1.055 * pow(c, vec3(1.0/2.4)) - 0.055, step(0.0031308, c)); }
    float hash(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
    void main(){
      vec2 d = vUv - 0.5; vec2 e = d * vec2(0.5625, 1.0); float r2 = dot(e, e);
      float ca = 0.005 * r2;
      vec3 col = vec3(texture2D(tDiffuse, vUv - d * ca).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv + d * ca).b);
      col = shoulder(col);
      col *= mix(1.0, 0.58, smoothstep(0.04, 0.4, r2));                 // cinematic vignette
      col = toSRGB(col);
      col = mix(vec3(dot(col, vec3(0.299,0.587,0.114))), col, 0.96);     // a touch of restraint on saturation
      col = col * 0.985 + vec3(0.012, 0.004, 0.006);                     // lifted, warm blacks
      vec2 fc = gl_FragCoord.xy + floor(fract(uTime * 3.17) * 997.0) * vec2(1.0, 1.37);
      float g = hash(fc) + hash(fc + 31.7) - 1.0;
      float l = dot(col, vec3(0.299, 0.587, 0.114));
      col += g * uGrain * (0.5 + 0.6 * (1.0 - l));
      gl_FragColor = vec4(col * uFade, 1.0);
    }`,
});
composer.addPass(grade);

// ───────────────────────── lights
const key = new THREE.DirectionalLight('#fff1ea', 1.5);
key.position.set(-2.6, 3.8, 12);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
Object.assign(key.shadow.camera, { left: -6, right: 6, top: 7, bottom: -7, near: 1, far: 30 });
key.shadow.radius = 26;
key.shadow.blurSamples = 25;
key.shadow.bias = -0.0005;
scene.add(key, key.target);
const rim = new THREE.DirectionalLight('#ff9fb4', 1.1);
rim.position.set(5, 3, -4);
scene.add(rim);

// ───────────────────────── backdrop: dark bordeaux cyclorama with a soft light pool behind the cover
const BG_Z = -2.0;
const bgMat = new THREE.ShaderMaterial({
  uniforms: { uFlash: { value: 0 }, uLight: { value: 1 }, uPool: { value: 0 }, uPaper: { value: PAPER ? 1 : 0 }, tCloth: { value: null }, cA: { value: new THREE.Color(BLACK_BG ? '#1d1214' : '#6e0c18') }, cB: { value: new THREE.Color(BLACK_BG ? '#0c0708' : '#3a060d') }, cC: { value: new THREE.Color(BLACK_BG ? '#020101' : '#120105') }, cP: { value: new THREE.Color('#6e0c18') }, uPoolC: { value: new THREE.Vector2(0, 0) }, uPoolS: { value: new THREE.Vector2(0.42, 0.85) } },
  vertexShader: `varying vec3 vW; varying vec2 vUv; void main(){ vUv = uv; vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
  fragmentShader: `
    uniform float uFlash, uLight, uPool, uPaper; uniform sampler2D tCloth; uniform vec3 cA, cB, cC, cP; uniform vec2 uPoolC, uPoolS; varying vec3 vW; varying vec2 vUv;
    float hash(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
    void main(){
      vec2 p = vW.xy - vec2(-0.1, 0.55);
      float r = length(p * vec2(1.0, 0.68));
      vec3 col = mix(cA, cB, smoothstep(0.0, 2.6, r));
      col = mix(col, cC, smoothstep(2.3, 6.0, r));
      col += cA * 0.32 * exp(-pow(length((vW.xy - vec2(0.0, 2.05)) * vec2(0.55, 1.6)), 2.0));   // soft pool behind the name
      col *= uLight;
      col += cP * uPool * 2.3 * exp(-pow(length((vW.xy - uPoolC) * uPoolS), 2.0)) + cP * uPool * 0.5 * exp(-pow(length((vW.xy - uPoolC) * uPoolS * 0.52), 2.0));   // pool behind "fuori ora"
      if (uPaper > 0.5) {                                                // scanned book-cloth, lit like the cyclorama
        float L = mix(1.0, 0.6, smoothstep(0.0, 2.6, r));
        L = mix(L, 0.22, smoothstep(2.3, 6.0, r));
        L += 0.28 * exp(-pow(length((vW.xy - vec2(0.0, 2.05)) * vec2(0.55, 1.6)), 2.0));
        L *= uLight;
        L += uPool * (2.0 * exp(-pow(length(vW.xy * vec2(0.42, 0.85)), 2.0)) + 0.45 * exp(-pow(length(vW.xy * vec2(0.22, 0.4)), 2.0)));
        col = texture2D(tCloth, vUv).rgb * L * 0.95;
      }
      col += vec3(1.0, 0.5, 0.55) * uFlash * smoothstep(3.0, 0.0, length(vW.xy - vec2(0.0, 0.4))) * 0.22;
      col += (hash(gl_FragCoord.xy) - 0.5) * 0.004;                     // dither against banding
      gl_FragColor = vec4(col, 1.0);
    }`,
});
const BG_W = PAPER ? 6.4 : 18, BG_H = PAPER ? 10.6 : 26, BG_Y = PAPER ? 0.4 : 0;
const bg = new THREE.Mesh(new THREE.PlaneGeometry(BG_W, BG_H), bgMat);
bg.position.set(0, BG_Y, BG_Z);
scene.add(bg);
const bgShadow = new THREE.Mesh(new THREE.PlaneGeometry(BG_W, BG_H), new THREE.ShadowMaterial({ color: '#0c0003', opacity: 0.6 }));
bgShadow.position.set(0, BG_Y, BG_Z + 0.01);
bgShadow.receiveShadow = true;
scene.add(bgShadow);

// ───────────────────────── intro soap bubble (thin-film, window reflections, pop)
const bubbleMat = new THREE.ShaderMaterial({
  uniforms: { uTime: { value: 0 }, uAlpha: { value: 1 }, uPop: { value: 0 }, uPopDir: { value: new THREE.Vector3(0.3, 0.42, 0.86).normalize() } },
  vertexShader: `
    uniform float uTime; varying vec3 vN; varying vec3 vV; varying vec3 vObjN;
    void main(){
      vec3 n = normalize(position);
      float w = sin(n.x*3.1 + uTime*2.1) * sin(n.y*2.7 - uTime*1.7 + 1.3) * sin(n.z*2.3 + uTime*1.4 + 0.4);
      vec3 p = position + n * w * 0.022;
      vObjN = n;
      vec4 wp = modelMatrix * vec4(p, 1.0);
      vN = normalize(mat3(modelMatrix) * n);
      vV = normalize(cameraPosition - wp.xyz);
      gl_Position = projectionMatrix * viewMatrix * wp;
    }`,
  fragmentShader: `
    uniform float uTime, uAlpha, uPop; uniform vec3 uPopDir;
    varying vec3 vN; varying vec3 vV; varying vec3 vObjN;
    vec3 film(float t){ return 0.5 + 0.5 * cos(6.28318 * (vec3(1.0, 0.82, 0.64) * t * 2.3 + vec3(0.0, 0.18, 0.38))); }
    float n3(vec3 p){ return sin(p.x*1.7 + sin(p.y*2.3)) * sin(p.y*1.9 + sin(p.z*2.1)) * sin(p.z*1.5 + sin(p.x*2.7)); }
    float windowMask(vec3 R, vec3 L, vec2 size){
      vec3 Ln = normalize(L); float f = dot(R, Ln); if (f <= 0.0) return 0.0;
      vec3 t1 = normalize(cross(Ln, vec3(0.0, 1.0, 0.0))); vec3 t2 = cross(t1, Ln);
      vec2 uv = vec2(dot(R, t1), dot(R, t2)) / f; vec2 q = abs(uv) / size;
      float box = (1.0 - smoothstep(0.9, 1.0, q.x)) * (1.0 - smoothstep(0.9, 1.0, q.y));
      float bars = smoothstep(0.025, 0.05, q.x) * smoothstep(0.025, 0.05, q.y);
      return box * bars;
    }
    void main(){
      vec3 N = normalize(vN); vec3 V = normalize(vV);
      if (!gl_FrontFacing) N = -N;
      float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);
      float fres = pow(1.0 - ndv, 2.6);
      float th = 0.35 + 0.25 * n3(vObjN * 2.0 + vec3(0.0, uTime * 0.3, 1.7)) - 0.22 * vObjN.y + 0.12 * n3(vObjN * 5.0 - uTime * 0.2);
      vec3 irid = film(th + ndv * 0.45);
      vec3 R = reflect(-V, N);
      float w1 = windowMask(R, vec3(-0.42, 0.55, 0.72), vec2(0.24, 0.17));
      float w2 = windowMask(R, vec3(0.62, -0.30, 0.72), vec2(0.42, 0.10)) * 0.22;
      vec3 col = irid * (0.008 + fres * 0.62) + vec3(1.0, 0.97, 0.95) * (w1 * 1.6 + w2);
      if (uPop > 0.0) {
        float ang = acos(clamp(dot(normalize(vObjN), uPopDir), -1.0, 1.0));
        float hole = uPop * 3.3;
        if (ang < hole) discard;
        col += (irid * 1.2 + 0.4) * exp(-pow((ang - hole) / 0.08, 2.0)) * 1.1;
      }
      gl_FragColor = vec4(col * uAlpha, 1.0);
    }`,
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
});
const hero = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 64), bubbleMat);
hero.renderOrder = 11;
scene.add(hero);
const HERO_R = 1.22, HERO_POS = new THREE.Vector3(0, LAYOUT.cover, 0.4);

const DROPS = 80;
const dropGeo = new THREE.BufferGeometry();
dropGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(DROPS * 3), 3));
dropGeo.setAttribute('aA', new THREE.BufferAttribute(new Float32Array(DROPS), 1));
dropGeo.setAttribute('aS', new THREE.BufferAttribute(new Float32Array(DROPS), 1));
const drops = new THREE.Points(dropGeo, new THREE.ShaderMaterial({
  uniforms: { uH: { value: H } },
  vertexShader: `attribute float aA; attribute float aS; uniform float uH; varying float vA;
    void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = aS * uH * 0.5 / -mv.z; vA = aA; gl_Position = projectionMatrix * mv; }`,
  fragmentShader: `varying float vA;
    void main(){ vec2 p = gl_PointCoord - 0.5; float a = smoothstep(0.5, 0.2, length(p)); gl_FragColor = vec4(vec3(1.0, 0.92, 0.94) * a * vA * 0.9, 1.0); }`,
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
}));
drops.frustumCulled = false;
drops.renderOrder = 12;
scene.add(drops);
const dropData = [];
{
  const R = rng(99), popDir = bubbleMat.uniforms.uPopDir.value;
  for (let i = 0; i < DROPS; i++) {
    const u = R() * 2 - 1, a = R() * Math.PI * 2, s = Math.sqrt(1 - u * u);
    const n = new THREE.Vector3(s * Math.cos(a), u, s * Math.sin(a));
    const away = n.clone().addScaledVector(popDir, -n.dot(popDir)).normalize();
    const v = n.clone().multiplyScalar(lerp(0.3, 1.4, R())).addScaledVector(away, lerp(0.6, 2.2, R()));
    dropData.push({ n, v, life: lerp(0.3, 0.75, R()), size: lerp(0.012, 0.034, R()), delay: n.angleTo(popDir) / Math.PI * 0.1 });
  }
}

// ───────────────────────── Tube: swept, inflatable, growable stroke (balloons + liquid chrome)
function densify(pts, step = 0.004, iters = 6) {
  const P = pts.map(p => new THREE.Vector2(p[0], p[1]));
  const cum = [0]; for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + P[i].distanceTo(P[i - 1]));
  const L = cum[cum.length - 1], n = Math.max(8, Math.ceil(L / step));
  const out = []; let k = 1;
  for (let i = 0; i <= n; i++) {
    const s = L * i / n; while (k < cum.length - 1 && cum[k] < s) k++;
    out.push(P[k - 1].clone().lerp(P[k], (s - cum[k - 1]) / ((cum[k] - cum[k - 1]) || 1)));
  }
  for (let it = 0; it < iters; it++) {
    const c = out.map(v => v.clone());
    for (let i = 1; i < out.length - 1; i++) out[i].set((c[i - 1].x + c[i + 1].x) * .25 + c[i].x * .5, (c[i - 1].y + c[i + 1].y) * .25 + c[i].y * .5);
  }
  return out;
}
function finalize(P) {
  const cum = [0]; for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + P[i].distanceTo(P[i - 1]));
  const T = P.map((_, i) => P[Math.min(P.length - 1, i + 3)].clone().sub(P[Math.max(0, i - 3)]).normalize());
  return { P, T, cum, L: cum[cum.length - 1] };
}
function wobble(P, amp, seed) {   // organic hand-made deviation, perpendicular to the path
  const f = finalize(P);
  return P.map((p, i) => {
    const s = f.cum[i], n = new THREE.Vector2(-f.T[i].y, f.T[i].x);
    const o = amp * (0.6 * Math.sin(s * 7.3 + seed) + 0.4 * Math.sin(s * 17.1 + seed * 2.3)) * smooth(0, 0.05, s) * smooth(0, 0.05, f.L - s);
    return p.clone().addScaledVector(n, o);
  });
}

class Tube {
  constructor(pts, o) {
    this.o = Object.assign({ R: 0.2, zS: 0.75, NT: 72, step: 0.008, capRings: 16, seed: 0, mult: null, bulge: 0.06,
      fan: 0.06, ruffle: 0.0, ruffleF: 95, liquid: 0, tip: 0, wob: 0 }, o);
    let P = densify(pts);
    if (this.o.wob) P = wobble(P, this.o.wob, this.o.seed);
    Object.assign(this, finalize(P));
    this.NB = Math.max(4, Math.ceil(this.L / this.o.step));
    this.NC = this.o.capRings;
    this.NS = this.NB + 1 + 2 * this.NC;
    const NT = this.o.NT, nv = this.NS * (NT + 1);
    this.geo = new THREE.BufferGeometry();
    this.pos = new Float32Array(nv * 3); this.nrm = new Float32Array(nv * 3);
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.geo.setAttribute('normal', new THREE.BufferAttribute(this.nrm, 3));
    const idx = [];
    for (let i = 0; i < this.NS - 1; i++) for (let j = 0; j < NT; j++) {
      const a = i * (NT + 1) + j, b = a + NT + 1;
      idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
    this.geo.setIndex(idx);
    this.key = '';
  }
  at(s) {   // centre + tangent at arc length s ∈ [0, L]
    s = clamp(s, 0, this.L);
    let lo = 0, hi = this.cum.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (this.cum[m] < s) lo = m; else hi = m; }
    const f = (s - this.cum[lo]) / ((this.cum[hi] - this.cum[lo]) || 1);
    return { c: this.P[lo].clone().lerp(this.P[hi], f), t: this.T[lo].clone().lerp(this.T[hi], f).normalize() };
  }
  rad(s, R, sEnd) {
    const o = this.o, u = clamp(s / this.L);
    let m = o.mult ? o.mult(u) : 1;
    m *= 1 + o.bulge * Math.sin(Math.PI * clamp(s / sEnd));
    if (o.liquid) m *= 1 + o.liquid * (0.55 * Math.sin(s * 10.7 + o.seed) + 0.45 * Math.sin(s * 24.3 + o.seed * 2.1));
    if (o.tip) m *= 1 + o.tip * (Math.exp(-((s / 0.07) ** 2)) + Math.exp(-(((sEnd - s) / 0.07) ** 2)));
    return R * m;
  }
  build(R, grow = 1, wk = 1) {
    const key = `${R.toFixed(5)}|${grow.toFixed(4)}|${wk.toFixed(3)}`;
    if (key === this.key) return; this.key = key;
    const o = this.o, NT = o.NT, NC = this.NC, NB = this.NB, NS = this.NS, seed = o.seed;
    const sEnd = Math.max(1e-3, grow * this.L);
    const r0 = this.rad(0, R, sEnd), r1 = this.rad(sEnd, R, sEnd);
    const A = this.at(0), B = this.at(sEnd);
    const rings = [];
    for (let k = 0; k < NS; k++) {
      let c, t, rr, e0, e1, s;
      if (k < NC) {
        const ph = (k / NC) * Math.PI / 2; s = -r0 * Math.cos(ph);
        c = A.c.clone().addScaledVector(A.t, s); t = A.t; rr = r0 * Math.sin(ph);
        e0 = r0 * ph; e1 = 1e9;
      } else if (k <= NC + NB) {
        s = (k - NC) / NB * sEnd; const q = this.at(s); c = q.c; t = q.t; rr = this.rad(s, R, sEnd);
        e0 = r0 * Math.PI / 2 + s; e1 = r1 * Math.PI / 2 + (sEnd - s);
      } else {
        const j = k - (NC + NB), ph = (j / NC) * Math.PI / 2; s = sEnd + r1 * Math.sin(ph);
        c = B.c.clone().addScaledVector(B.t, r1 * Math.sin(ph)); t = B.t; rr = r1 * Math.cos(ph);
        e0 = 1e9; e1 = r1 * (Math.PI / 2 - ph);
      }
      const wz = Math.exp(-((e0 / (1.5 * r0)) ** 2)) + Math.exp(-((e1 / (1.5 * r1)) ** 2));
      rings.push({ c, t, rr, wz, s });
    }
    const grid = [];
    for (let k = 0; k < NS; k++) {
      const { c, t, rr, wz, s } = rings[k], nx = -t.y, ny = t.x, row = [];
      for (let j = 0; j <= NT; j++) {
        const th = (j / NT) * Math.PI * 2, sn = Math.sin(th);
        let r = rr * (1 + o.fan * wk * wz * (0.55 * Math.sin(9 * th + seed * 3) + 0.45 * Math.sin(16 * th + seed * 5)));
        if (o.ruffle) r *= 1 + o.ruffle * wk * Math.exp(-(sn * sn) / 0.02) * Math.sin(s * o.ruffleF + seed * 7 + (Math.cos(th) > 0 ? 0 : 1.7));
        row.push(new THREE.Vector3(c.x + r * Math.cos(th) * nx, c.y + r * Math.cos(th) * ny, o.zS * r * sn));
      }
      grid.push(row);
    }
    const a = new THREE.Vector3(), b = new THREE.Vector3(), n = new THREE.Vector3(), out = new THREE.Vector3();
    for (let i = 0; i < NS; i++) for (let j = 0; j <= NT; j++) {
      const k3 = (i * (NT + 1) + j) * 3, p = grid[i][j];
      this.pos[k3] = p.x; this.pos[k3 + 1] = p.y; this.pos[k3 + 2] = p.z;
      if (i === 0) n.set(-A.t.x, -A.t.y, 0);
      else if (i === NS - 1) n.set(B.t.x, B.t.y, 0);
      else {
        const jp = j === NT ? 1 : j + 1, jm = j === 0 ? NT - 1 : j - 1;
        a.subVectors(grid[i + 1][j], grid[i - 1][j]); b.subVectors(grid[i][jp], grid[i][jm]);
        n.crossVectors(a, b);
        if (n.lengthSq() < 1e-16) n.set(rings[i].t.x, rings[i].t.y, 0).multiplyScalar(i < NS / 2 ? -1 : 1);
        n.normalize();
        out.set(p.x - rings[i].c.x, p.y - rings[i].c.y, p.z);
        if (n.dot(out) < 0) n.negate();
      }
      this.nrm[k3] = n.x; this.nrm[k3 + 1] = n.y; this.nrm[k3 + 2] = n.z;
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.normal.needsUpdate = true;
    this.geo.computeBoundingSphere();
  }
}

const arc = (cx, cy, rx, ry, a0, a1, n = 96) => {
  const p = []; for (let i = 0; i <= n; i++) { const a = lerp(a0, a1, i / n) * Math.PI / 180; p.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]); } return p;
};
const seg = (x0, y0, x1, y1) => [[x0, y0], [x1, y1]];
const poly = (...pts) => pts;
const join = (...parts) => { const o = []; for (const part of parts) for (const q of part) { const l = o[o.length - 1]; if (l && Math.hypot(l[0] - q[0], l[1] - q[1]) < 1e-6) continue; o.push(q); } return o; };

// ───────────────────────── "BOLLE" — fat foil-balloon lettering (pillows pressed together, creases, crinkled seams)
const pillow = u => 0.9 + 0.16 * Math.sin(Math.PI * u);            // fatter in the middle like a sealed balloon segment
const BOLLE_DEF = [
  { w: 0.5, strokes: [
      { p: seg(0, -0.02, 0, 1.02), R: 0.25 },
      { p: join(seg(0.02, 1.0, 0.2, 1.0), arc(0.2, 0.785, 0.21, 0.215, 90, -90), seg(0.2, 0.57, 0.02, 0.57)), R: 0.205 },
      { p: join(seg(0.02, 0.55, 0.25, 0.55), arc(0.25, 0.275, 0.27, 0.275, 90, -90), seg(0.25, 0.0, 0.02, 0.0)), R: 0.235 } ] },
  { w: 0.74, strokes: [
      { p: arc(0.37, 0.5, 0.37, 0.5, 96, 264), R: 0.245 },
      { p: arc(0.37, 0.5, 0.37, 0.5, -84, 84), R: 0.245 } ] },
  { w: 0.38, strokes: [ { p: seg(0, 1.04, 0, 0.02), R: 0.25 }, { p: seg(0.02, 0, 0.4, 0.0), R: 0.215 } ] },
  { w: 0.38, strokes: [ { p: seg(0, 1.04, 0, 0.02), R: 0.25 }, { p: seg(0.02, 0, 0.4, 0.0), R: 0.215 } ] },
  { w: 0.42, strokes: [
      { p: seg(0, -0.02, 0, 1.02), R: 0.25 },
      { p: seg(0.02, 1.02, 0.42, 1.02), R: 0.2 },
      { p: seg(0.02, 0.51, 0.32, 0.51), R: 0.175 },
      { p: seg(0.02, 0.0, 0.44, 0.0), R: 0.21 } ] },
];
const bolleMat = VARIANT === 'black'
  ? new THREE.MeshPhysicalMaterial({ color: '#0b0a0c', roughness: 0.1, clearcoat: 1, clearcoatRoughness: 0.03, envMap: chromeEnv, envMapIntensity: 1.5 })
  : new THREE.MeshPhysicalMaterial({ color: '#8e0e1c', roughness: 0.13, metalness: 0.0, clearcoat: 1.0, clearcoatRoughness: 0.025, envMapIntensity: 1.55 });
const bolleGroup = new THREE.Group();
scene.add(bolleGroup);
const bolleLetters = [];
{
  const overlap = 0.13, ROT = [-0.07, 0.045, -0.05, 0.065, -0.04], DY = [0.02, 0.035, -0.03, 0.02, -0.01], DZ = [0.03, -0.02, 0.04, -0.03, 0.02], SC = [1.05, 1.02, 0.96, 1.01, 0.97];
  let cursor = 0;
  if (BALLOONS) BOLLE_DEF.forEach((L, i) => {
    const g = new THREE.Group(), pivot = new THREE.Group(); g.add(pivot);
    const tubes = L.strokes.map((st, k) => {
      const tb = new Tube(st.p, { R: st.R, zS: 0.74, NT: 84, step: 0.007, capRings: 18, seed: i * 7 + k * 1.7 + 0.5, mult: pillow, bulge: 0.0, fan: 0.08, ruffle: 0.014, ruffleF: 83, wob: 0.018 });
      const mesh = new THREE.Mesh(tb.geo, bolleMat);
      mesh.castShadow = true; mesh.frustumCulled = false;
      mesh.position.set(-L.w / 2, -0.5, 0);
      pivot.add(mesh);
      tb.base = st.R;
      return tb;
    });
    g.position.set(cursor + L.w / 2, DY[i], DZ[i]);
    g.rotation.z = ROT[i];
    bolleGroup.add(g);
    bolleLetters.push({ g, pivot, tubes, baseX: cursor + L.w / 2, baseY: DY[i], baseZ: DZ[i], baseRot: ROT[i], sc: SC[i] });
    cursor += L.w + 0.5 - overlap;
  });
  const total = cursor - (0.5 - overlap);
  bolleLetters.forEach(o => { o.baseX -= total / 2; o.g.position.x = o.baseX; });
  bolleGroup.userData.k = SIZES.bolle / (total + 0.5);
}
bolleGroup.scale.setScalar(bolleGroup.userData.k);

// ───────────────────────── async assets: cover + chrome scripts (signature, "fuori ora")
const tl = new THREE.TextureLoader();
let coverGroup, coverPivot, coverFront, coverShadow, glintMat, sig, fo, amor, brush, bl;
const coverU = { uBlur: { value: 0 } };
const scriptMats = [];

// liquid-chrome script: real 3D (displaced heightfield) + write-on with a tapering, closed ink tip
async function makeScript(prefix, inkWidth, segX, depthK) {
  const [a, n, h, r] = await Promise.all(['alpha', 'normal', 'height', 'reveal'].map(k => tl.loadAsync(`assets/${prefix}_${k}.png`)));
  [a, n, h, r].forEach(t => { t.anisotropy = 8; });
  const U = { uReveal: { value: 0 }, tReveal: { value: r }, uTaper: { value: 0.06 } };
  const w = inkWidth / 0.9, hh = w * a.image.height / a.image.width;
  const mat = new THREE.MeshPhysicalMaterial({
    color: '#9c9ca0', metalness: 1.0, roughness: 0.09, normalMap: n, normalScale: new THREE.Vector2(1.4, 1.4),
    displacementMap: h, displacementScale: w * depthK, alphaMap: a, transparent: true, envMap: chromeEnv, envMapIntensity: 1.05,
  });
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = 'uniform float uReveal; uniform float uTaper; uniform sampler2D tReveal;\n' + sh.vertexShader.replace('#include <displacementmap_vertex>',
      `#ifdef USE_DISPLACEMENTMAP
         float rvv = texture2D(tReveal, vDisplacementMapUv).g;
         float tap = 1.0 - smoothstep(uReveal - uTaper, uReveal, rvv);
         transformed += normalize(objectNormal) * (texture2D(displacementMap, vDisplacementMapUv).x * displacementScale + displacementBias) * tap;
       #endif`);
    sh.fragmentShader = 'uniform float uReveal; uniform sampler2D tReveal;\n' + sh.fragmentShader.replace('#include <alphamap_fragment>',
      `#include <alphamap_fragment>
       float rv = texture2D(tReveal, vAlphaMapUv).g;
       diffuseColor.a *= 1.0 - smoothstep(uReveal - 0.02, uReveal, rv);`);
  };
  scriptMats.push(mat);
  const group = new THREE.Group(), pivot = new THREE.Group();
  group.add(pivot); scene.add(group);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, hh, segX, Math.round(segX * hh / w)), mat);
  mesh.position.y = -0.03 * hh;
  mesh.castShadow = false;
  pivot.add(mesh);
  return { group, pivot, mesh, U };
}

// official lettering render → real relief (displaced), original shading kept as emission, moving clear-coat reflections,
// optional write-on (tapering ink tip) and mip-based defocus (uBlur) for rack-focus moments
async function makeLogo(prefix, width, segX, depthK, withReveal) {
  const keys = ['color', 'alpha', 'height', 'normal'].concat(withReveal ? ['reveal'] : []);
  const [c, a, h, n, r] = await Promise.all(keys.map(k => tl.loadAsync(`assets/logos/${prefix}_${k}.png`)));
  c.colorSpace = THREE.SRGBColorSpace;
  [c, a, h, n, r].forEach(t => { if (t) t.anisotropy = 8; });
  const U = { uReveal: { value: withReveal ? 0 : 2 }, tReveal: { value: r || a }, uTaper: { value: 0.06 }, uBlur: { value: 0 }, uInflate: { value: 1 } };
  const w = width, hh = w * c.image.height / c.image.width;
  const mat = new THREE.MeshPhysicalMaterial({
    color: 0x000000, emissive: 0xffffff, emissiveMap: c, alphaMap: a, transparent: true,
    displacementMap: h, displacementScale: w * depthK, roughness: 0.4, specularIntensity: 0.0,
    clearcoat: 0.75, clearcoatRoughness: 0.05, clearcoatNormalMap: n, clearcoatNormalScale: new THREE.Vector2(1, 1), envMapIntensity: 0.6,
  });
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = 'uniform float uReveal; uniform float uTaper; uniform float uInflate; uniform sampler2D tReveal;\n' + sh.vertexShader.replace('#include <displacementmap_vertex>',
      `#ifdef USE_DISPLACEMENTMAP
         float rvv = texture2D(tReveal, vDisplacementMapUv).g;
         float tap = 1.0 - smoothstep(uReveal - uTaper, uReveal, rvv);
         transformed += normalize(objectNormal) * (texture2D(displacementMap, vDisplacementMapUv).x * displacementScale) * tap * uInflate;
       #endif`);
    sh.fragmentShader = 'uniform float uReveal; uniform float uBlur; uniform sampler2D tReveal;\n' + sh.fragmentShader
      .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance *= texture(emissiveMap, vEmissiveMapUv, uBlur).rgb;`)
      .replace('#include <alphamap_fragment>',
        `diffuseColor.a *= texture(alphaMap, vAlphaMapUv, uBlur).g;
         float rv = texture2D(tReveal, vAlphaMapUv).g;
         diffuseColor.a *= 1.0 - smoothstep(uReveal - 0.02, uReveal, rv);`);
  };
  scriptMats.push(mat);
  const group = new THREE.Group(), pivot = new THREE.Group();
  group.add(pivot); scene.add(group);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, hh, segX, Math.round(segX * hh / w)), mat);
  pivot.add(mesh);
  return { group, pivot, mesh, U, mat };
}

async function init() {
  const coverTex = await tl.loadAsync('assets/cover.jpg');
  coverTex.colorSpace = THREE.SRGBColorSpace;
  coverTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const S = SIZES.cover;
  coverGroup = new THREE.Group(); coverPivot = new THREE.Group(); coverGroup.add(coverPivot); scene.add(coverGroup);
  coverFront = new THREE.MeshPhysicalMaterial({ color: 0x000000, emissive: 0xffffff, emissiveMap: coverTex, roughness: 0.3,
    clearcoat: 0.45, clearcoatRoughness: 0.1, specularIntensity: 0.25, envMapIntensity: 0.45 });
  coverFront.onBeforeCompile = sh => {                     // rack focus on the artwork
    Object.assign(sh.uniforms, coverU);
    sh.fragmentShader = 'uniform float uBlur;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>',
      `totalEmissiveRadiance *= texture(emissiveMap, vEmissiveMapUv, uBlur).rgb;`);
  };
  const edge = new THREE.MeshPhysicalMaterial({ color: '#3a0710', roughness: 0.4, clearcoat: 0.5, clearcoatRoughness: 0.2 });
  const card = new THREE.Mesh(new THREE.BoxGeometry(S, S, 0.03), [edge, edge, edge, edge, coverFront, coverFront]);
  card.castShadow = true;
  coverPivot.add(card);
  coverShadow = new THREE.Mesh(new THREE.PlaneGeometry(S, S), new THREE.ShadowMaterial({ color: '#0c0003', opacity: 0.5 }));
  coverShadow.position.z = 0.017; coverShadow.receiveShadow = true; coverPivot.add(coverShadow);
  glintMat = new THREE.ShaderMaterial({
    uniforms: { uG: { value: -2 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform float uG; varying vec2 vUv;
      void main(){ float d = (vUv.x * 0.75 + vUv.y * 1.25) * 0.5 - uG; float b = exp(-d*d*90.0) * 0.12 + exp(-d*d*2200.0) * 0.16;
        gl_FragColor = vec4(vec3(1.0, 0.93, 0.9) * b, 1.0); }`,
  });
  const glint = new THREE.Mesh(new THREE.PlaneGeometry(S, S), glintMat);
  glint.position.z = 0.018; coverPivot.add(glint);

  if (PAPER) {
    const cloth = await tl.loadAsync('assets/cloth.jpg');
    cloth.colorSpace = THREE.SRGBColorSpace; cloth.anisotropy = renderer.capabilities.getMaxAnisotropy();
    bgMat.uniforms.tCloth.value = cloth;
  }

  // ALT A — "AMOR": stretched condensed grotesk printed over the cover
  if (VARIANT === 'amor') {
    const font = new Font(await new TTFLoader().loadAsync('assets/fonts/Antonio700_clean.ttf'));
    const word = [...'BOLLE'];
    const geos = word.map(ch => { const g = new TextGeometry(ch, { font, size: 1, depth: 1, curveSegments: 18, bevelEnabled: false }); g.computeBoundingBox(); return g; });
    const widths = geos.map(g => g.boundingBox.max.x - g.boundingBox.min.x);
    const capH = geos[0].boundingBox.max.y - geos[0].boundingBox.min.y;
    const tW = 0.92 * S, gap = 0.02 * S, tH = 0.84 * S;
    const sx = (tW - gap * (word.length - 1)) / widths.reduce((a, b) => a + b, 0), sy = tH / capH;
    const front = new THREE.MeshBasicMaterial({ color: '#d80000' });
    const side = new THREE.MeshStandardMaterial({ color: '#7a0000', roughness: 0.5 });
    amor = { letters: [], front, red: new THREE.Color('#d80000') };
    let x = -tW / 2;
    geos.forEach((g, i) => {
      const bb = g.boundingBox;
      g.translate(-(bb.min.x + bb.max.x) / 2, -geos[0].boundingBox.min.y, 0);
      g.scale(sx, sy, 0.022);
      const m = new THREE.Mesh(g, [front, side]); m.castShadow = true;
      const holder = new THREE.Group(); holder.add(m);
      const cx = x + widths[i] * sx / 2;
      holder.position.set(cx, -tH / 2 - 0.01 * S, 0.02);
      coverPivot.add(holder);
      amor.letters.push({ holder, cx, bottom: -tH / 2 - 0.01 * S, h: tH });
      x += widths[i] * sx + gap;
    });
  }

  // ALT B — "Anora": dry-brush red script painted across the bottom of the cover
  if (VARIANT === 'anora') {
    const [bc, br] = await Promise.all(['brush_color', 'brush_reveal'].map(n => tl.loadAsync(`assets/${n}.png`)));
    bc.colorSpace = THREE.SRGBColorSpace; bc.anisotropy = 8;
    const U = { uReveal: { value: 0 }, tReveal: { value: br } };
    const mat = new THREE.MeshBasicMaterial({ map: bc, transparent: true, depthWrite: false });
    mat.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, U);
      sh.fragmentShader = 'uniform float uReveal; uniform sampler2D tReveal;\n' + sh.fragmentShader.replace('#include <map_fragment>',
        `#include <map_fragment>
         float rvb = texture2D(tReveal, vMapUv).r;
         diffuseColor.a *= 1.0 - smoothstep(uReveal - 0.025, uReveal, rvb);`);
    };
    const bw = SIZES.brush / 0.92, bh = bw * bc.image.height / bc.image.width;
    const group = new THREE.Group(); scene.add(group);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(bw, bh), mat); mesh.renderOrder = 5;
    group.add(mesh);
    brush = { group, U };
  }

  if (LOGO) {
    sig = await makeLogo('nove', SIZES.nove, 560, 0.0103 * 1.1, true);
    bl = await makeLogo('bolle', SIZES.bolleLogo, 420, 0.134 * 0.42, false);
    bl.mesh.renderOrder = 6;
  } else sig = await makeScript('sig', SIZES.sig, 520, 0.0102 * 1.2);
  fo = await makeScript('fo', SIZES.fo, 760, 0.0135 * 1.35);
  fo.mesh.material.color.set('#c4c4c8'); fo.mesh.material.envMapIntensity = 1.3;
}

// ───────────────────────── per-frame state (pure function of t)
const envRot = new THREE.Euler();
const easeInCubic = t => Math.pow(clamp(t), 3);
function update(t) {
  const live = smooth(2.2, 4.5, t);

  // CAMERA — act 1: macro on the bubble → pull-back reveal → drift · act 2: push-in, tilt with the released balloons, settle on "fuori ora"
  const pull = easeInOutQuint((t - 0.95) / 3.4);
  const d1 = easeInOutSine((t - 4.3) / 4.0);
  const shake = t > T.pop ? 0.025 * Math.exp(-(t - T.pop) * 9) : 0;
  let cz = lerp(lerp(9.8, 9.2, easeInOutSine(t / 1.05)), 14.1, pull) - 0.35 * d1;
  let cx = lerp(-0.12, 0.0, pull) + 0.22 * d1;
  let ty = lerp(LAYOUT.cover, LAYOUT.act1, pull);
  let cy = ty + lerp(0.05, 0.1, pull);
  const e = easeInOutCubic((t - (T.exit - 0.2)) / 2.1);
  const lift = Math.sin(Math.PI * clamp((t - T.exit) / 2.0)) * 0.5;
  const h2 = easeInOutSine((t - 8.7) / 6.3);
  cz = lerp(cz, 13.2, e) - (FO_BELOW ? 0.3 : 0.75) * h2;
  cx = lerp(cx, 0.0, e) + 0.22 * h2;
  ty = lerp(ty, 0.0, e) + lift;
  cy = lerp(cy, 0.06, e) + lift * 0.35 + 0.05 * h2;
  camera.position.set(cx + shake * Math.sin(t * 83), cy + shake * Math.cos(t * 61), cz);
  camera.lookAt(cx * 0.3, ty, 0);
  camera.rotateZ(lerp(-0.035, 0, pull) + 0.012 * Math.sin(Math.PI * clamp((t - T.exit) / 2.2)));

  // light travels across every glossy surface; two fast light-sweeps over the chrome in the finale
  const sweepRot = FO_BELOW ? 0.9 * easeInOutCubic((t - 7.4) / 1.6) + 0.9 * easeInOutCubic((t - 11.4) / 1.6)
    : 0.95 * easeInOutCubic((t - 10.3) / 1.5) + 0.95 * easeInOutCubic((t - 13.0) / 1.5);
  envRot.set(0.05 * Math.sin(t * 0.2), lerp(-0.25, 0.55, easeInOutSine(t / 15)) + sweepRot, 0);
  scene.environmentRotation.copy(envRot);
  scriptMats.forEach(m => m.envMapRotation.copy(envRot));
  if (VARIANT === 'black') bolleMat.envMapRotation.copy(envRot);

  // backdrop: act-1 light dims as the scene empties, a pool opens behind "fuori ora"
  const out = smooth(T.exit, T.exit + 1.3, t);
  bgMat.uniforms.uFlash.value = t > T.pop ? Math.exp(-(t - T.pop) * 7) : 0;
  bgMat.uniforms.uLight.value = lerp(1.0, 0.42, out);
  bgMat.uniforms.uPool.value = FO_BELOW ? 0.55 * smooth(T.fo - 0.2, T.fo + 1.6, t) : smooth(T.fo - 0.4, T.fo + 1.6, t);
  if (FO_BELOW) { bgMat.uniforms.uPoolC.value.set(0, LAYOUT.fo); bgMat.uniforms.uPoolS.value.set(0.62, 2.1); }
  bgShadow.material.opacity = 0.6 * (1 - out);
  grade.uniforms.uTime.value = t;
  grade.uniforms.uFade.value = smooth(0.0, 0.6, t);

  // HERO BUBBLE
  const popP = clamp((t - T.pop) / 0.09);
  hero.visible = t < T.pop + 0.1;
  bubbleMat.uniforms.uTime.value = t;
  bubbleMat.uniforms.uPop.value = popP;
  bubbleMat.uniforms.uAlpha.value = smooth(0.0, 0.5, t);
  hero.scale.setScalar(HERO_R * lerp(0.82, 1.0, easeOutCubic(t / 1.05)) * (1 + 0.03 * popP));
  hero.position.set(HERO_POS.x + 0.03 * Math.sin(t * 1.7), HERO_POS.y - 0.12 * (1 - easeOutCubic(t / 1.05)), HERO_POS.z);
  const pa = dropGeo.attributes.position.array, aa = dropGeo.attributes.aA.array, as = dropGeo.attributes.aS.array;
  dropData.forEach((d, i) => {
    const lt = t - T.pop - d.delay;
    if (lt <= 0 || lt > d.life) { aa[i] = 0; pa[i * 3 + 1] = -50; return; }
    const drag = (1 - Math.exp(-lt * 3.6)) / 3.6, hr = HERO_R * 1.03;
    pa[i * 3] = HERO_POS.x + d.n.x * hr + d.v.x * drag;
    pa[i * 3 + 1] = HERO_POS.y + d.n.y * hr + d.v.y * drag - 1.4 * lt * lt;
    pa[i * 3 + 2] = HERO_POS.z + d.n.z * hr + d.v.z * drag;
    aa[i] = Math.pow(1 - lt / d.life, 1.6);
    as[i] = d.size;
  });
  ['position', 'aA', 'aS'].forEach(k => dropGeo.attributes[k].needsUpdate = true);

  // COVER — born from the pop (half-flip), then sinks back into the dark
  const tc = t - T.cover;
  const ce = easeInCubic((t - T.exit - 0.15) / 1.25);
  coverGroup.visible = tc > 0 && ce < 1;
  const s = spring(tc, 0.85, 0.74);
  coverGroup.position.set(0.25 * ce, LAYOUT.cover + 0.4 * ce, lerp(HERO_POS.z, 0, easeOutCubic(tc / 1.3)) - 7.5 * ce);
  coverGroup.scale.setScalar(Math.max(0.001, lerp(0.22, 1, s)));
  coverGroup.rotation.set((1 - s) * 0.4 - 0.55 * ce, (1 - s) * -Math.PI + 0.45 * ce, (1 - s) * 0.12 + 0.1 * ce);
  coverFront.emissiveIntensity = 1 - 0.9 * Math.pow(ce, 0.7);
  if (amor) {                                         // letters stretch up from the baseline · at the exit they snap shut upwards
    amor.front.color.copy(amor.red).multiplyScalar(coverFront.emissiveIntensity);
    amor.letters.forEach((L, i) => {
      const ti = t - (T.bolle + i * 0.075), tx = t - (T.exit - 0.1 + i * 0.045);
      const sIn = spring(ti, 1.6, 0.6), sOut = easeInCubic(tx / 0.4);
      L.holder.visible = ti > 0 && sOut < 1;
      if (!L.holder.visible) return;
      const sy = tx > 0 ? 1 - sOut : Math.max(0.001, sIn);
      L.holder.scale.set(1 + 0.35 * (1 - clamp(sIn)) + 0.2 * sOut, Math.max(0.001, sy), 1);
      L.holder.position.set(L.cx, L.bottom + (tx > 0 ? L.h * (1 - sy) : 0), 0.02 + 0.35 * (1 - clamp(sIn)));
    });
  }
  if (brush) {                                        // painted on in one gesture · wiped off at the exit
    const tb = t - (T.bolle + 0.05), tx = t - T.exit;
    const rIn = easeInOutSine(tb / 1.0), rOut = easeInOutSine(tx / 0.55);
    brush.group.visible = tb > 0 && rOut < 1;
    brush.U.uReveal.value = Math.min(lerp(-0.02, 1.03, rIn), lerp(1.03, -0.03, rOut));
    const k = easeOutCubic(tb / 1.7);
    brush.group.position.set(0.04, LAYOUT.brush + 0.012 * Math.sin(t * 0.8) + 0.3 * rOut, lerp(0.05, 0.42, k));
    brush.group.rotation.set(0.03 * Math.sin(t * 0.45) * live, lerp(-0.4, 0, k) + 0.05 * Math.sin(t * 0.36 + 0.5) * live, lerp(0.05, 0, k));
    brush.group.scale.setScalar(lerp(1.14, 1, k));
  }
  coverShadow.material.opacity = 0.5 * (1 - ce);
  coverPivot.rotation.set(0.035 * Math.sin(t * 0.5 + 0.4) * live, 0.07 * Math.sin(t * 0.37 - 0.2) * live, 0);
  coverPivot.position.y = 0.02 * Math.sin(t * 0.7) * live;
  const sweep = (t0, d) => (t >= t0 && t <= t0 + d) ? lerp(-0.35, 1.35, easeInOutCubic((t - t0) / d)) : -2;
  glintMat.uniforms.uG.value = FO_BELOW ? Math.max(sweep(6.4, 1.4), sweep(10.4, 1.5)) : sweep(5.0, 1.4);

  // BOLLE — foil balloons inflate one by one (crumpled → taut) … then are let go and float up out of frame
  bolleGroup.position.set(0, LAYOUT.bolle, 0.5);
  bolleGroup.rotation.set(0.03 * Math.sin(t * 0.33) * live, 0.1 * Math.sin(t * 0.29 + 1.0) * live, 0);
  bolleLetters.forEach((o, i) => {
    const ti = t - (T.bolle + i * 0.1);
    const tx = t - (T.exit + [0.1, 0.0, 0.16, 0.06, 0.2][i]);
    o.g.visible = ti > 0 && tx < 1.9;
    if (!o.g.visible) return;
    const inf = spring(ti, 1.5, 0.42);
    const sc = spring(ti + 0.05, 1.25, 0.52);
    const breathe = 1 + 0.01 * Math.sin(t * 1.6 + i * 1.3) * smooth(1.2, 2.2, ti);
    const wk = 1 + 3.2 * Math.pow(1 - clamp(inf), 2);
    o.tubes.forEach(tb => tb.build(tb.base * clamp(lerp(0.12, 1, inf), 0.05, 1.15) * breathe, 1, wk));
    o.pivot.scale.setScalar(Math.max(0.001, lerp(0.45, 1, sc) * o.sc));
    const up = tx > 0 ? 5.8 * tx * tx + 0.5 * tx : 0;                         // released: accelerating rise
    const sway = tx > 0 ? 0.35 * tx * Math.sin(tx * 3.2 + i * 1.9) : 0;
    o.g.position.set(o.baseX + sway, o.baseY + (1 - sc) * -0.4 + 0.012 * Math.sin(t * 0.9 + i * 1.4) + up, o.baseZ + (tx > 0 ? 0.6 * tx * (i % 2 ? 1 : -0.6) : 0));
    o.g.rotation.set(0.02 * Math.sin(t * 0.6 + i) + (tx > 0 ? 0.25 * tx : 0), 0.04 * Math.sin(t * 0.5 + i * 0.8) * live + (tx > 0 ? (i % 2 ? 0.9 : -0.9) * tx * tx : 0),
      o.baseRot + (1 - sc) * (i % 2 ? 0.32 : -0.32) + (tx > 0 ? (i % 2 ? -0.35 : 0.35) * tx : 0));
  });

  // OFFICIAL "Bolle" — blown out of the kid's gum bubble on the cover: it inflates and flies into place; at the exit it is let go
  if (bl) {
    const S = SIZES.cover;
    const tb = t - T.bolle, tx = t - (T.exit + 0.05);
    bl.group.visible = tb > 0 && tx < 1.9;
    if (bl.group.visible) {
      const travel = easeInOutCubic(tb / 1.2);
      const sc = spring(tb, 0.95, 0.66), inf = spring(tb - 0.12, 1.25, 0.42);
      const sx0 = -0.225 * S, sy0 = LAYOUT.cover - 0.357 * S;
      const up = tx > 0 ? 5.2 * tx * tx + 0.35 * tx : 0;
      bl.group.position.set(lerp(sx0, 0, travel) + (tx > 0 ? 0.25 * tx * Math.sin(tx * 2.6) : 0),
        lerp(sy0, LAYOUT.logoB, travel) + 0.22 * Math.sin(Math.PI * travel) + 0.012 * Math.sin(t * 0.85) * live + up,
        lerp(0.06, 0.45, travel) + 0.9 * Math.sin(Math.PI * travel) + (tx > 0 ? 1.4 * tx : 0));
      bl.group.scale.setScalar(Math.max(0.001, lerp(0.14, 1, sc)));
      bl.group.rotation.set(0.035 * Math.sin(t * 0.5) * live + (tx > 0 ? 0.3 * tx : 0),
        lerp(-0.55, 0, travel) + 0.07 * Math.sin(t * 0.34 + 0.8) * live + (tx > 0 ? -0.5 * tx * tx : 0),
        lerp(0.22, 0, sc) + (tx > 0 ? 0.25 * tx : 0));
      bl.U.uInflate.value = clamp(lerp(0.0, 1.0, inf), 0, 1.3) * (1 + 0.06 * Math.sin(t * 1.7) * smooth(4.0, 5.5, t));   // breathes like a gum bubble
      bl.U.uBlur.value = tx > 0 ? clamp(tx * 2.6, 0, 3.5) : 0;
    }
  }
  if (coverGroup) coverU.uBlur.value = 3.2 * (1 - easeOutCubic((t - T.cover) / 1.0));

  // SIGNATURE — swings in while it writes; at the exit the ink retracts
  const ts = t - T.sig;
  const sOut = easeInOutSine((t - T.exit) / 0.75);
  sig.group.visible = ts > 0 && sOut < 1;
  sig.U.uReveal.value = Math.min(lerp(-0.01, 1.04, easeInOutSine(ts / 1.5)), lerp(1.04, -0.03, sOut));
  const sIn = easeOutCubic(ts / 1.9);
  sig.group.position.set(0, LAYOUT.sig + 0.01 * Math.sin(t * 0.6) + 0.25 * sOut, lerp(-0.5, 0.25, sIn));
  sig.group.rotation.set(0.04 * Math.sin(t * 0.4) * live, lerp(-0.45, 0, sIn) + 0.06 * Math.sin(t * 0.33 + 2.0) * live, -0.015);
  sig.group.scale.setScalar(lerp(0.9, 1, sIn));

  // FUORI ORA — alone: written in 3D liquid chrome while it swings round to face us
  const tf = t - T.fo;
  fo.group.visible = tf > 0;
  fo.U.uReveal.value = lerp(-0.01, 1.04, easeInOutSine(tf / 1.75));
  const fIn = easeOutCubic((tf + 0.1) / 2.7);
  fo.group.position.set(lerp(0.35, 0, fIn), LAYOUT.fo + 0.015 * Math.sin(t * 0.7), lerp(-1.3, 0.3, fIn));
  fo.group.rotation.set(lerp(-0.2, 0, fIn) + 0.03 * Math.sin(t * 0.45) * smooth(9.5, 11, t),
    lerp(0.85, 0, fIn) + 0.07 * Math.sin(t * 0.37 + 0.6) * smooth(9.5, 11, t), lerp(0.06, -0.02, fIn));
  fo.group.scale.setScalar(lerp(0.9, 1, fIn));
}

window.renderAt = t => {
  const N = (t > 0.95 && t < 3.0) || (t > T.exit - 0.1 && t < T.fo + 0.8) ? 4 : (t >= 3.0 && t < 4.9) || (t >= T.fo + 0.8 && t < T.fo + 2.4) ? 2 : 1;
  const shutter = 0.5 / FPS;
  accum.times = N === 1 ? [t] : Array.from({ length: N }, (_, k) => t + (k / (N - 1) - 0.5) * shutter);
  composer.render();
  grade.uniforms.uTime.value = t;
};
window.DURATION = DURATION;
init().then(() => { update(0); window.__ready = true; }).catch(e => { console.error('INIT FAIL', e?.stack || e); window.__error = String(e); });
