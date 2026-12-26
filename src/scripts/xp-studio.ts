// The desk is generated in Three.js on demand. +Z is the front of the monitor, Y=0 the worktop.
import {
  BoxGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  Color,
  CylinderGeometry,
  DirectionalLight,
  Group,
  HemisphereLight,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  PerspectiveCamera,
  PlaneGeometry,
  PointLight,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  SRGBColorSpace,
  TorusGeometry,
  TubeGeometry,
  Vector3,
  WebGLRenderer,
  type BufferGeometry,
  type Material,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { editor, keyLegends, paint, wood } from './studio-textures';

const smooth = (lo: number, hi: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - lo) / (hi - lo)));
  return t * t * (3 - 2 * t);
};

export async function createStudio(stage: HTMLElement, context: WebGL2RenderingContext, signal: AbortSignal) {
  const canvas = stage.querySelector('canvas')!;
  const img = stage.querySelector('img')!;
  await img.decode();
  if (signal.aborted) return;
  const renderer = new WebGLRenderer({ canvas, context, alpha: true });
  const small = matchMedia('(max-width:820px), (pointer:coarse)').matches;
  const scene = new Scene();
  const camera = new PerspectiveCamera(36, 1, 0.1, 60);
  const textures: CanvasTexture[] = [];
  function map(source: HTMLCanvasElement) {
    const tex = new CanvasTexture(source);
    tex.colorSpace = SRGBColorSpace;
    tex.anisotropy = 2;
    textures.push(tex);
    return tex;
  }
  const materials = new Map<number, MeshStandardMaterial>();
  function finish(color: number) {
    if (!materials.has(color))
      materials.set(color, new MeshStandardMaterial({ color, roughness: 0.52, metalness: 0.18 }));
    return materials.get(color)!;
  }
  const ash = 0x38393e,
    dark = 0x17181c,
    black = 0x08090b,
    aluminum = 0x86878b,
    cream = 0xe1dac9,
    orange = 0xf56228;
  const warm = new MeshBasicMaterial({ color: 0xffb471 });
  const light = new MeshBasicMaterial({ color: 0xffedc7 });
  function mesh(
    geometry: BufferGeometry,
    material: number | Material,
    x: number,
    y: number,
    z: number,
    parent: Object3D = scene,
  ) {
    const m = new Mesh(geometry, typeof material === 'number' ? finish(material) : material);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  }
  function box(
    w: number,
    h: number,
    d: number,
    r: number,
    material: number | Material,
    x: number,
    y: number,
    z: number,
    parent?: Object3D,
  ) {
    return mesh(r ? new RoundedBoxGeometry(w, h, d, 1, r) : new BoxGeometry(w, h, d), material, x, y, z, parent);
  }
  function rod(r: number, h: number, mat: number | Material, x: number, y: number, z: number) {
    return mesh(new CylinderGeometry(r, r, h, 24), mat, x, y, z);
  }
  function wire(points: number[][], r: number, color: number) {
    const line = new CatmullRomCurve3(points.map(([x, y, z]) => new Vector3(x, y, z)));
    mesh(new TubeGeometry(line, points.length * 3, r, 6), color, 0, 0, 0);
  }
  // Repeated parts such as keys and vents share a single draw per profile.
  function batch(geo: BufferGeometry, count: number, parent: Object3D = scene) {
    const parts = new InstancedMesh(geo, finish(0xffffff), count);
    parts.count = 0;
    parent.add(parts);
    const helper = new Object3D();
    return (color: number, x: number, y: number, z: number, w = 1, h = 1, d = 1, rz = 0, ry = 0) => {
      helper.position.set(x, y, z);
      helper.scale.set(w, h, d);
      helper.rotation.set(0, ry, rz);
      helper.updateMatrix();
      parts.setMatrixAt(parts.count, helper.matrix);
      parts.setColorAt(parts.count++, new Color(color));
    };
  }
  const slat = batch(new BoxGeometry(1, 1, 1), 90);
  const top = new MeshStandardMaterial({ map: map(wood()), roughness: 0.8 });
  box(8, 0.29, 4.2, 0.1, 0x78422c, 0, -0.15, 0);
  const surface = mesh(new PlaneGeometry(7.92, 4.12), top, 0, 0.002, 0);
  surface.rotation.x = -Math.PI / 2;
  box(7.77, 0.12, 3.93, 0.055, dark, 0, -0.32, 0);
  // Steel trestles and recessed apron.
  for (const side of [-1, 1]) {
    const x = side * 3.34;
    box(0.36, 0.96, 3.28, 0.06, ash, x, -0.81, 0.04);
    box(0.38, 0.16, 3.68, 0.06, dark, x, -1.29, 0.04);
    for (let i = 0; i < 6; i++) slat(dark, x, -0.57 - i * 0.083, 1.69, 0.22, 0.025, 0.01);
  }
  box(6.5, 0.69, 0.12, 0.05, dark, 0, -0.69, -1.31);
  const mat = box(5.55, 0.055, 1.93, 0.027, 0x25252a, 0.03, 0.036, 1.005);
  mat.scale.y = 0.85;
  box(5.27, 0.15, 1.38, 0.063, 0x653725, -0.36, 0.485, -1.06);
  for (const x of [-2.7, 1.96]) box(0.15, 0.46, 1.19, 0.04, dark, x, 0.24, -1.07);
  box(4.58, 0.032, 0.05, 0.014, warm, -0.36, 0.409, -0.45);
  // Monitor on a raised shelf, with a diffuse LED bar over the top edge.
  const screenX = -0.4,
    screenY = 2.49,
    screenZ = -0.83;
  box(1.54, 0.07, 0.84, 0.03, ash, screenX, 0.597, -1.03);
  box(0.32, 1.55, 0.23, 0.05, ash, screenX, 1.36, -1.16);
  box(4.82, 3.11, 0.19, 0.09, aluminum, screenX, screenY, -0.957);
  box(4.8, 3.09, 0.121, 0.058, black, screenX, screenY, -0.904);
  box(4.65, 0.063, 0.035, 0.014, ash, screenX, 1.015, -0.837);
  box(0.074, 0.014, 0.024, 0, light, 1.765, 1.017, -0.81);
  box(0.42, 0.17, 0.41, 0.045, ash, screenX, 4.055, -0.92);
  box(2.94, 0.108, 0.132, 0.05, dark, screenX, 4.112, -0.684);
  box(2.75, 0.028, 0.045, 0.012, light, screenX, 4.077, -0.63);
  const display = new PlaneGeometry(4.62, 2.8875);
  // Slide the browser over the editor without overlapping two sets of text.
  const reveal = { value: 0 };
  const screen = new ShaderMaterial({
    uniforms: {
      reveal,
      source: { value: map(editor()) },
      website: { value: map(paint(1280, 800, (c) => c.drawImage(img, 0, 0, 1280, 800))) },
    },
    vertexShader: `
      varying vec2 coord;
      void main() {
        coord = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      varying vec2 coord;
      uniform float reveal;
      uniform sampler2D source, website;
      void main() {
        float edge = 1.025 - 1.05 * reveal;
        vec3 back = texture2D(source, coord).rgb;
        vec3 front = texture2D(website, coord).rgb;
        float seam = coord.x - edge;
        vec3 pixel = mix(back, front, smoothstep(-.002,.002,seam));
        pixel += vec3(.94,.36,.11) * (1. - smoothstep(.001,.004,abs(seam)));
        gl_FragColor = vec4(pixel, 1.);
        #include <colorspace_fragment>
      }`,
  });
  mesh(display, screen, screenX, screenY, screenZ);

  // Compact workstation tower, with a slatted warm-metal front and two illuminated fans behind glass.
  const tx = 2.988;
  box(1.51, 3.19, 2.77, 0.097, ash, tx, 1.695, -0.56);
  box(1.438, 3.07, 0.09, 0.04, black, tx, 1.69, 0.84);
  box(0.19, 3.01, 0.098, 0.028, 0x484345, tx + 0.61, 1.69, 0.9);
  for (let i = 0; i < 14; i++)
    slat(i % 3 === 0 ? 0x965733 : 0xb57749, tx - 0.63 + i * 0.081, 1.69, 0.916, 0.044, 2.94, 0.055);
  mesh(new TorusGeometry(0.052, 0.012, 6, 20), light, tx + 0.605, 2.93, 0.956);
  for (const y of [2.65, 2.5]) slat(black, tx + 0.605, y, 0.957, 0.103, 0.055, 0.02);
  box(0.035, 2.88, 2.51, 0.015, black, 2.225, 1.706, -0.568);
  const rotors: Group[] = [];
  for (const y of [0.98, 2.4]) {
    const z = -0.41;
    const fan = rod(0.648, 0.071, dark, 2.2, y, z);
    fan.rotation.z = Math.PI / 2;
    for (const [r, tube, led] of [
      [0.579, 0.04, warm],
      [0.501, 0.012, light],
      [0.18, 0.014, warm],
    ] as const) {
      const ring = mesh(new TorusGeometry(r, tube, 6, 48), led, 2.131, y, z);
      ring.rotation.y = Math.PI / 2;
    }
    const hub = rod(0.16, 0.15, ash, 2.15, y, z);
    hub.rotation.z = Math.PI / 2;
    const rotor = new Group();
    rotor.position.set(2.15, y, z);
    rotors.push(rotor);
    scene.add(rotor);
    for (let n = 0; n < 10; n++) {
      const a = (n * Math.PI) / 5;
      const blade = box(0.028, 0.31, 0.106, 0.012, ash, 0, 0.34 * Math.cos(a), 0.34 * Math.sin(a), rotor);
      blade.rotation.x = a + 0.38;
    }
  }
  box(
    0.012,
    2.94,
    2.53,
    0,
    new MeshBasicMaterial({ color: 0x9099ad, transparent: true, opacity: 0.104, depthWrite: false }),
    2.06,
    1.685,
    -0.55,
  );
  for (const x of [2.5, 3.48]) box(0.25, 0.15, 2.53, 0.031, black, x, 0.086, -0.56);
  for (let i = 0; i < 18; i++) slat(dark, tx, 3.295, -1.58 + i * 0.104, 1.1, 0.005, 0.046);

  // A mechanical 65% keyboard, including different key widths and a coiled cable.
  const keys = new Group();
  keys.position.set(-0.49, 0.175, 1.075);
  keys.rotation.x = 0.085;
  scene.add(keys);
  box(3.59, 0.193, 1.196, 0.072, aluminum, 0, 0, 0, keys);
  box(3.53, 0.111, 1.14, 0.033, black, 0, 0.058, 0, keys);
  const cap = batch(new RoundedBoxGeometry(0.196, 0.133, 0.194, 1, 0.026), 80, keys);
  const rows = [
    [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2, 1],
    [1.44, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.56, 1],
    [1.67, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2.33, 1],
    [2.05, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.95, 1, 1],
    [1.25, 1.25, 1.25, 6.25, 1, 1, 1, 1, 1, 1],
  ];
  rows.forEach((row, j) => {
    let start = -8;
    for (const [i, u] of row.entries()) {
      const accent = (i === 0 && j === 0) || (j === 2 && u > 2);
      const color = accent ? orange : i === 0 || i >= row.length - 2 || (j === 4 && u < 2) ? 0x565861 : cream;
      cap(color, (start + u * 0.5) * 0.216, 0.161, (j - 2) * 0.215, u + (u - 1) * 0.09);
      start += u;
    }
  });
  const letters = mesh(
    new PlaneGeometry(3.456, 1.075),
    new MeshBasicMaterial({ map: map(keyLegends()), transparent: true }),
    0,
    0.231,
    0,
    keys,
  );
  letters.rotation.x = -Math.PI / 2;
  const cord = [
    [-1.46, 0.19, 0.55],
    [-1.49, 0.098, 0.28],
    [-1.67, 0.092, 0.21],
  ];
  for (let i = 0; i < 84; i++) cord.push([-1.68 - i * 0.008, 0.12 + 0.06 * Math.sin(i), 0.2 + 0.055 * Math.cos(i)]);
  cord.push([-2.48, 0.07, 0.08], [-2.2, 0.044, -0.43], [-1.72, 0.07, -1.27]);
  wire(cord, 0.019, dark);
  const mouse = mesh(new SphereGeometry(1, 24, 15), 0xd3cebf, 1.905, 0.137, 1.04);
  mouse.scale.set(0.35, 0.245, 0.549);
  mouse.rotation.y = -0.115;
  const wheel = rod(0.079, 0.07, dark, 1.93, 0.337, 0.838);
  wheel.rotation.z = Math.PI / 2;
  wire(
    [
      [1.96, 0.19, 0.512],
      [1.94, 0.315, 0.695],
      [1.91, 0.385, 1.01],
    ],
    0.009,
    ash,
  );

  // One ceramic mug and a small desk plant keep the scene lived in.
  const cupX = -3.13;
  rod(0.46, 0.057, dark, cupX, 0.039, 0.81);
  mesh(new CylinderGeometry(0.351, 0.289, 0.69, 40), cream, cupX, 0.412, 0.81);
  rod(0.315, 0.012, 0x351e11, cupX, 0.763, 0.81);
  const lip = mesh(new TorusGeometry(0.335, 0.022, 7, 40), cream, cupX, 0.762, 0.81);
  lip.rotation.x = Math.PI / 2;
  mesh(new TorusGeometry(0.197, 0.049, 8, 28), cream, cupX - 0.336, 0.446, 0.81);
  const potX = -3.403;
  mesh(new CylinderGeometry(0.426, 0.319, 0.635, 32), 0xb9b5a9, potX, 0.341, -0.979);
  rod(0.388, 0.04, 0x2c1a13, potX, 0.651, -0.979);
  const leaves = batch(new SphereGeometry(1, 9, 9), 26);
  for (let n = 0; n < 26; n++) {
    const a = n * 2.39996,
      t = 0.17 + n / 30;
    leaves(
      [0x336347, 0x82944d, 0x568155, 0x456b4e][n % 4],
      potX + 0.33 * t * Math.cos(a),
      1.32 - 0.39 * t,
      -0.98 - 0.33 * t * Math.sin(a),
      0.112,
      0.64 - 0.12 * t,
      0.052,
      -t * 1.12,
      a,
    );
  }

  // Contact shadows on the desk pad. Their footprints stay fixed as the viewer moves.
  const shade = map(
    paint(128, 128, (c) => {
      const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
      g.addColorStop(0, '#000f');
      g.addColorStop(0.62, '#000a');
      g.addColorStop(1, '#0000');
      c.fillStyle = g;
      c.fillRect(0, 0, 128, 128);
    }),
  );
  const shadow = new MeshBasicMaterial({ map: shade, transparent: true, depthWrite: false });
  for (const [x, y, z, w, d] of [
    [-0.45, 0.068, 1.12, 4.9, 1.91],
    [1.92, 0.068, 1.06, 1.12, 1.56],
    [-0.4, 0.564, -1.14, 2.38, 1.27],
  ]) {
    const plane = mesh(new PlaneGeometry(w, d), shadow, x, y, z);
    plane.rotation.x = -Math.PI / 2;
  }
  const key = new DirectionalLight(0xffe4c5, 2.3);
  key.position.set(-4, 7, 3);
  const rim = new DirectionalLight(0xb9dfff, 3.15);
  rim.position.set(3, 3, -4);
  const bar = new PointLight(0xffbb7c, 6, 5, 2);
  bar.position.set(-0.4, 3.89, -0.18);
  const lamp = new PointLight(0xff853b, 1.4, 3, 2);
  lamp.position.set(-0.26, 0.29, -0.24);
  const spill = new PointLight(0xff8340, 1.65, 3, 2);
  spill.position.set(1.88, 1.36, 0.48);
  scene.add(new HemisphereLight(0xe7efff, 0xbe8267, 1.1), key, rim, bar, lamp, spill);
  let disposed = false,
    width = 0,
    slow = 0,
    quality = 1;
  function dispose() {
    if (disposed) return;
    disposed = true;
    stage.classList.remove('has-gl');
    const geometries = new Set<BufferGeometry>(),
      finishes = new Set<Material>();
    scene.traverse((node) => {
      if (node instanceof Mesh) {
        geometries.add(node.geometry);
        finishes.add(node.material);
        if (node instanceof InstancedMesh) node.dispose();
      }
    });
    for (const resource of [...geometries, ...finishes, ...textures]) resource.dispose();
    renderer.dispose();
  }
  canvas.addEventListener('webglcontextlost', dispose, { signal });
  signal.addEventListener('abort', dispose, { once: true });
  const aim = new Vector3();
  function draw(p: number, x: number, y: number, enter: number) {
    if (disposed) return;
    const w = canvas.clientWidth;
    if (!w) return;
    if (w !== width) {
      width = w;
      renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.4 : 1.6) * quality);
      renderer.setSize(w, w, false);
    }
    const start = performance.now();
    const approach = smooth(0.04, 0.93, p);
    const left = 1 - approach;
    const yaw = (-0.47 + 0.074 * x - 0.065 * (1 - enter)) * left;
    const pitch = (0.411 + 0.054 * y + 0.035 * (1 - enter)) * left;
    const finalWidth = img.clientWidth / w;
    const end = 4.62 / (2 * Math.tan(Math.PI / 10) * finalWidth);
    const distance = (15.37 + 0.5 * (1 - enter)) * left + end * approach;
    aim.set(screenX * approach, 1.32 * left + screenY * approach, screenZ * approach);
    camera.position
      .set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch))
      .multiplyScalar(distance)
      .add(aim);
    camera.lookAt(aim);
    reveal.value = smooth(0.28, 0.69, p);
    for (const rotor of rotors) rotor.rotation.x = 2 * (enter - 1) + 3 * p;
    bar.intensity = 2 + 4 * enter;
    renderer.render(scene, camera);
    stage.classList.add('has-gl');
    if (performance.now() - start > 25 && ++slow > 5 && quality > 0.66) {
      quality *= 0.8;
      width = slow = 0;
    }
  }
  return { draw };
}
