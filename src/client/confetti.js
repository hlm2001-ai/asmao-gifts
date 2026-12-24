/**
 * Paper confetti that behaves like paper.
 * Each piece is a small bent sheet with its own drag: air stops it face-on and lets it slip edge-on,
 * which is what makes real paper flutter. Pieces land on the cloth, relax flat and keep a soft shadow.
 */
import {
  BufferAttribute, CircleGeometry, Color, CustomBlending, DirectionalLight, DoubleSide, Euler, HemisphereLight, InstancedBufferAttribute, InstancedBufferGeometry,
  InstancedMesh, Matrix4, Mesh, MeshPhysicalMaterial, NoToneMapping, OneFactor, OneMinusSrcAlphaFactor, PerspectiveCamera, PlaneGeometry, Quaternion, Scene,
  ShaderMaterial, Shape, ShapeGeometry, Vector3, WebGLRenderer,
} from 'three';

const COLORS = ['#CC4E0C', '#E9731F', '#FFDD78', '#FFEDB0', '#EBCBA0', '#FFF8E8'];
const COLOR_SHARE = [.24, .17, .22, .13, .14, .10];
const FOIL = '#F3CF86';
// shape, curl along its length, twist, share of the total
const KINDS = [['rect', .5, .1, .27], ['rect', -.9, .25, .26], ['rect', .2, -.3, .21], ['strip', 6.5, 1.6, .05], ['strip', 4.2, -2.2, .05], ['strip', 9.5, 1.1, .04], ['disc', .5, 0, .05], ['heart', .45, .1, .07]];
const GRAVITY = new Vector3(0, -300, -800); // seen from above: down is mostly away from the viewer
const LIGHT = new Vector3(-.42, .62, 1).normalize();
const STEP = 1 / 240;
const smooth = (r) => r * r * (3 - 2 * r);

function sheet(shape) {
  if (shape === 'disc') return new CircleGeometry(.5, 28);
  if (shape === 'strip') return new PlaneGeometry(1, 1, 3, 40);
  if (shape === 'rect') return new PlaneGeometry(1, 1, 4, 10);
  const s = new Shape(); s.moveTo(0, -.5);
  s.bezierCurveTo(-.75, .02, -.5, .5, -.24, .48); s.bezierCurveTo(-.1, .47, 0, .36, 0, .24);
  s.bezierCurveTo(0, .36, .1, .47, .24, .48); s.bezierCurveTo(.5, .5, .75, .02, 0, -.5);
  return new ShapeGeometry(s, 14);
}

/**
 * @param {object} o width/height of the scene, `mouth` (y of the envelope opening), `env` [x,y,w,h], `seal` [x,y,r],
 *   `from` [x0,x1] launch line, `clear` list of [x0,y0,x1,y1] zones where nothing may settle, `pixelRatio`, `count`.
 */
export async function createConfetti(canvas, o) {
  const { width, height, mouth, env, seal, from, clear, count = 330, pixelRatio = 2, seed = 7 } = o;
  let state = seed;
  const random = () => { state = (state + 0x6D2B79F5) | 0; let t = Math.imul(state ^ (state >>> 15), 1 | state); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const between = (a, b) => a + (b - a) * random();
  const bellCurve = () => (random() + random() + random() + random() - 2) * .87;
  const pick = (shares) => { let x = random(); for (let i = 0; i < shares.length; i++) if ((x -= shares[i]) < 0) return i; return 0; };

  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, premultipliedAlpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(pixelRatio); renderer.setSize(width, height, false); renderer.setClearColor(0, 0); renderer.toneMapping = NoToneMapping;
  const DISTANCE = 1500, camera = new PerspectiveCamera(2 * Math.atan(height / 2 / DISTANCE) * 180 / Math.PI, width / height, 50, 4000);
  camera.position.set(width / 2, -height / 2, DISTANCE);
  const scene = new Scene();
  const sun = new DirectionalLight('#fff6e6', 2.7); sun.position.copy(LIGHT).multiplyScalar(1000);
  const warm = new DirectionalLight('#ffd9a0', .5); warm.position.set(900, -300, 300);
  scene.add(sun, warm, new HemisphereLight('#fffdf8', '#dba676', 2));

  // ---- launch
  const pieces = Array.from({ length: count }, () => {
    const kind = pick(KINDS.map((k) => k[3])), shape = KINDS[kind][0], foil = random() < .13;
    const w = shape === 'rect' ? between(8, 12) : shape === 'strip' ? between(4.5, 6.5) : shape === 'disc' ? between(9, 13) : between(13, 18);
    const l = shape === 'rect' ? w * between(1.3, 2) : shape === 'strip' ? between(46, 78) : w;
    const angle = bellCurve() * .85;
    return {
      kind, w, l, foil, color: new Color(foil ? FOIL : COLORS[pick(COLOR_SHARE)]).offsetHSL(0, 0, between(-.025, .025)),
      start: random() < .8 ? between(0, .1) : between(.1, .55),
      p: new Vector3(between(from[0], from[1]), -(mouth + 16), between(1, 8)),
      v: new Vector3(Math.sin(angle), Math.cos(angle), between(.5, 2.1) * between(.5, 1)).normalize().multiplyScalar(between(900, 5600)),
      q: new Quaternion().setFromEuler(new Euler(between(0, 6), between(0, 6), between(0, 6))),
      spin: new Vector3(bellCurve(), bellCurve(), bellCurve() * .5).multiplyScalar(between(14, 30)), flutter: between(5, 11),
      faceDrag: between(.0052, .0085) * (shape === 'strip' ? .9 : 1), edgeDrag: between(.001, .0019), phase: between(0, 6),
      behind: true, landed: false, rest: 0, ground: 0,
    };
  });

  // ---- paper
  const mouthUniform = { value: mouth };
  const meshes = [];
  KINDS.forEach(([shape, curl, twist], kind) => [false, true].forEach((foil) => {
    const own = pieces.filter((p) => p.kind === kind && p.foil === foil);
    if (!own.length) return;
    const geometry = sheet(shape), info = new InstancedBufferAttribute(new Float32Array(own.length * 4), 4);
    geometry.setAttribute('info', info); // width, length, how curled, still behind the envelope
    const material = new MeshPhysicalMaterial({ side: DoubleSide, transparent: true, depthWrite: true, ...(foil ? { roughness: .32, metalness: .42 } : { roughness: .72, sheen: .25, sheenRoughness: .6 }) });
    material.customProgramCacheKey = () => `paper-${kind}-${foil}`;
    material.onBeforeCompile = (shader) => {
      shader.uniforms.mouth = mouthUniform;
      shader.vertexShader = `attribute vec4 info; varying float vBehind; varying float vY;\n${shader.vertexShader}`
        .replace('#include <beginnormal_vertex>', `
          float curl = ${curl.toFixed(3)} * info.z, th = position.y * curl;
          vec3 sheet = vec3(position.x, sin(th) / curl, (1. - cos(th)) / curl), tv = vec3(0., cos(th), sin(th));
          sheet *= vec3(info.x, info.y, info.y);
          float tw = ${twist.toFixed(3)} * position.y; vec3 up = normalize(cross(vec3(1., 0., 0.), tv));
          sheet += up * sheet.x * sin(tw) - vec3(sheet.x * (1. - cos(tw)), 0., 0.);
          vec3 objectNormal = normalize(up * cos(tw) - vec3(sin(tw), 0., 0.));`)
        .replace('#include <begin_vertex>', 'vec3 transformed = sheet; vBehind = info.w;')
        .replace('#include <project_vertex>', '#include <project_vertex>\n vY = -(modelMatrix * instanceMatrix * vec4(transformed, 1.)).y;');
      shader.fragmentShader = `varying float vBehind; varying float vY; uniform float mouth;\n${shader.fragmentShader}`
        .replace('#include <clipping_planes_fragment>', 'if (vBehind > .5 && vY > mouth) discard;');
    };
    const mesh = new InstancedMesh(geometry, material, own.length); mesh.frustumCulled = false;
    own.forEach((piece, i) => { mesh.setColorAt(i, piece.color); Object.assign(piece, { mesh, index: i, info }); });
    scene.add(mesh); meshes.push(mesh);
  }));

  // ---- soft shadows: the footprint of each sheet, blurrier and fainter the higher it flies
  const shadowGeometry = new InstancedBufferGeometry();
  shadowGeometry.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
  shadowGeometry.setIndex([0, 1, 2, 0, 2, 3]); shadowGeometry.instanceCount = count;
  const place = new InstancedBufferAttribute(new Float32Array(count * 4), 4), look = new InstancedBufferAttribute(new Float32Array(count * 4), 4);
  shadowGeometry.setAttribute('place', place); shadowGeometry.setAttribute('look', look);
  const shadowMaterial = new ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false, uniforms: { mouth: mouthUniform }, premultipliedAlpha: true,
    blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
    vertexShader: `attribute vec4 place, look; varying vec2 vAt; varying vec4 vLook; varying vec2 vMouth;
      void main() { vec2 size = look.xy + look.z * 2.2; vAt = position.xy * size; vLook = look; float c = cos(place.w), s = sin(place.w);
        vec2 p = place.xy + vec2(c * vAt.x - s * vAt.y, s * vAt.x + c * vAt.y); vMouth = vec2(-p.y, place.z); gl_Position = projectionMatrix * viewMatrix * vec4(p, 0., 1.); }`,
    fragmentShader: `varying vec2 vAt; varying vec4 vLook; varying vec2 vMouth; uniform float mouth;
      float box(float x, float l, float s) { return .5 * (tanh((x + l) / s * 1.2) - tanh((x - l) / s * 1.2)); }
      void main() { if (vMouth.y > .5 && vMouth.x > mouth) discard;
        float a = max(0., box(vAt.x, vLook.x, vLook.z) * box(vAt.y, vLook.y, vLook.z) * vLook.w - .014); gl_FragColor = vec4(.30 * a, .12 * a, .03 * a, a); }`,
  });
  const shadows = new Mesh(shadowGeometry, shadowMaterial); shadows.frustumCulled = false; shadows.renderOrder = -1; scene.add(shadows);

  // ---- motion
  const groundAt = (x, y) => (Math.hypot(x - seal[0], y - seal[1]) < seal[2] ? 20 : x > env[0] && x < env[0] + env[2] && y > env[1] && y < env[1] + env[3] ? 9 : 0);
  const normal = new Vector3(), along = new Vector3(), axis = new Vector3(), up = new Vector3(), turn = new Quaternion(), flat = new Quaternion();
  let time = 0;
  function step() {
    time += STEP;
    for (const p of pieces) {
      if (time < p.start || p.rest >= 1) continue;
      const thick = Math.min(p.l, 14) * .12 + 1;
      normal.set(0, 0, 1).applyQuaternion(p.q);
      if (!p.landed) {
        const face = p.v.dot(normal), speed = p.v.length(); along.copy(p.v).addScaledVector(normal, -face);
        p.v.addScaledVector(normal, -face * (1 - Math.exp(-p.faceDrag * speed * STEP))).addScaledVector(along, -(1 - Math.exp(-p.edgeDrag * speed * STEP))).addScaledVector(GRAVITY, STEP);
        p.v.x += Math.sin(time * 1.7 + p.phase + p.p.y * .006) * 60 * STEP; p.v.y += Math.cos(time * 1.3 + p.phase * 2) * 40 * STEP;
        const rate = p.spin.length(); p.spin.multiplyScalar(1 + (p.flutter - rate) / Math.max(rate, 1) * 1.5 * STEP);
        p.spin.add(axis.crossVectors(normal, p.v).multiplyScalar(.1 * STEP));
        p.spin.addScaledVector(axis.set(Math.sin(time * 2.3 + p.phase), Math.cos(time * 1.9 + p.phase * 3), Math.sin(time * 1.1 + p.phase * 2) * .4), 14 * STEP);
        p.p.addScaledVector(p.v, STEP);
        const angle = p.spin.length(); p.q.premultiply(turn.setFromAxisAngle(axis.copy(p.spin).divideScalar(angle || 1), angle * STEP)).normalize();
        if (p.behind && -p.p.y < mouth - Math.max(p.l, p.w) * .55) p.behind = false;
        if (p.behind) { if (p.p.z < 1) { p.p.z = 1; p.v.z = Math.abs(p.v.z) * .3; } continue; }
        p.ground = groundAt(p.p.x, -p.p.y);
        if (p.v.z < 0 && p.p.z < p.ground + thick + Math.sqrt(Math.max(0, 1 - normal.z * normal.z)) * p.l * .32) p.landed = true;
      } else {
        const ease = 1 - Math.exp(-STEP * 13), slide = Math.exp(-STEP * 9);
        up.set(0, 0, normal.z < 0 ? -1 : 1); flat.copy(p.q).premultiply(turn.setFromUnitVectors(normal, up)); p.q.slerp(flat, ease);
        p.ground = groundAt(p.p.x, -p.p.y); p.p.z += (p.ground + thick - p.p.z) * ease;
        p.v.x *= slide; p.v.y *= slide; p.p.x += p.v.x * STEP; p.p.y += p.v.y * STEP; p.rest += STEP / 1.2;
      }
    }
  }

  // Rehearse once and leave out the pieces that would settle on a name, the letter or the seal.
  const saved = pieces.map((p) => ({ p: p.p.clone(), v: p.v.clone(), q: p.q.clone(), spin: p.spin.clone() }));
  // It runs in short slices so the page keeps answering touches meanwhile.
  while (time < 6.5) {
    const slice = performance.now();
    while (time < 6.5 && performance.now() - slice < 7) step();
    await new Promise((next) => { setTimeout(next); });
  }
  pieces.forEach((p, i) => {
    const x = p.p.x, y = -p.p.y;
    if (p.behind || clear.some((z) => x > z[0] && x < z[2] && y > z[1] && y < z[3])) p.start = Infinity;
    p.p.copy(saved[i].p); p.v.copy(saved[i].v); p.q.copy(saved[i].q); p.spin.copy(saved[i].spin);
    Object.assign(p, { behind: true, landed: false, rest: 0, ground: 0 });
  });
  time = 0;

  const matrix = new Matrix4(), one = new Vector3(1, 1, 1), none = new Vector3(0, 0, 0), side = new Vector3(), long = new Vector3();
  function draw() {
    pieces.forEach((p, i) => {
      const live = time >= p.start, [shape, curl] = KINDS[p.kind], relax = 1 - (shape === 'strip' ? .72 : .25) * smooth(Math.min(1, p.rest * 2));
      p.mesh.setMatrixAt(p.index, matrix.compose(p.p, p.q, live ? one : none)); p.info.setXYZW(p.index, p.w, p.l, relax, p.behind ? 1 : 0);
      const lift = Math.max(0, p.p.z - p.ground), shift = lift / LIGHT.z, half = curl * relax / 2, reach = Math.abs(Math.sin(half) / half) * .97 + .03;
      side.set(p.w / 2, 0, 0).applyQuaternion(p.q); long.set(0, p.l / 2 * reach, 0).applyQuaternion(p.q);
      const ax = side.x - LIGHT.x * side.z / LIGHT.z, ay = side.y - LIGHT.y * side.z / LIGHT.z, bx = long.x - LIGHT.x * long.z / LIGHT.z, by = long.y - LIGHT.y * long.z / LIGHT.z;
      const xx = ax * ax + bx * bx, yy = ay * ay + by * by, xy = ax * ay + bx * by, mid = (xx + yy) / 2, gap = Math.hypot((xx - yy) / 2, xy);
      place.setXYZW(i, p.p.x - LIGHT.x * shift, p.p.y - LIGHT.y * shift, p.behind ? 1 : 0, .5 * Math.atan2(2 * xy, xx - yy));
      look.setXYZW(i, Math.sqrt(mid + gap), Math.sqrt(Math.max(.05, mid - gap)), 1.5 + lift * .085, live ? .5 * Math.max(0, 1 - lift / 380) ** 1.4 : 0);
    });
    for (const mesh of meshes) { mesh.instanceMatrix.needsUpdate = true; mesh.geometry.attributes.info.needsUpdate = true; }
    place.needsUpdate = look.needsUpdate = true;
    renderer.render(scene, camera);
  }
  draw(); // compiles the shaders before the moment they are needed

  let frame = 0;
  function dispose() {
    cancelAnimationFrame(frame);
    for (const mesh of meshes) { mesh.geometry.dispose(); mesh.material.dispose(); mesh.dispose(); }
    shadowGeometry.dispose(); shadowMaterial.dispose(); renderer.dispose(); renderer.forceContextLoss();
  }
  function play() {
    let last = performance.now();
    const tick = (now) => {
      const until = time + Math.min(.05, (now - last) / 1000); last = now;
      while (time < until) step();
      draw();
      if (time < 7.5) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
  }
  return { play, dispose };
}
