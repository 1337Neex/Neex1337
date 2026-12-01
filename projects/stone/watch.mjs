import * as T from './vendor/three.module.min.js';
import { RoundedBoxGeometry } from './vendor/RoundedBoxGeometry.js';

const STEP = 96;
const PI = Math.PI;
const steel = (color, roughness = .32, metalness = .92) =>
  new T.MeshStandardMaterial({ color, roughness, metalness });

function roundedBlock(width, height, depth, corner) {
  return new RoundedBoxGeometry(width, height, depth, 2, corner);
}

function disc(radius, height, segments = STEP) {
  return new T.CylinderGeometry(radius, radius, height, segments).rotateX(PI / 2);
}

function ring(profile) {
  return new T.LatheGeometry(profile.map(([radius, z]) => new T.Vector2(radius, z)), STEP).rotateX(PI / 2);
}

function texture(size, paint, colorSpace = T.SRGBColorSpace) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  paint(canvas.getContext('2d'), size);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = colorSpace;
  map.anisotropy = 4;
  return map;
}

function add(parent, geometry, material, x = 0, y = 0, z = 0) {
  const mesh = new T.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

function group(parent, z = 0) {
  const item = new T.Group();
  item.position.z = z;
  parent.add(item);
  return item;
}

function instances(parent, geometry, material, transforms) {
  const mesh = new T.InstancedMesh(geometry, material, transforms.length);
  const temp = new T.Object3D();
  transforms.forEach(([x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1], i) => {
    temp.position.set(x, y, z);
    temp.rotation.set(rx, ry, rz);
    temp.scale.set(sx, sy, 1);
    temp.updateMatrix();
    mesh.setMatrixAt(i, temp.matrix);
  });
  parent.add(mesh);
}

function studio(renderer) {
  const booth = new T.Scene();
  booth.background = new T.Color('#42464a');
  const panels = [
    [[-3, 4, 4], [7, 4], 3.1],
    [[5, 2, 1], [1.4, 6], 2.3],
    [[-.4, -3, 4], [5, 3], .84],
    [[1, 2, -4], [6, 3], 2.16],
    [[-4, -.5, -2], [.85, 5], 1.35]
  ];
  for (const [position, size, intensity] of panels) {
    const panel = add(booth, new T.PlaneGeometry(...size), new T.MeshBasicMaterial({
      color: new T.Color('#f4f8ff').multiplyScalar(intensity), side: T.DoubleSide
    }), ...position);
    panel.lookAt(0, 0, 0);
  }
  const generator = new T.PMREMGenerator(renderer);
  const result = generator.fromScene(booth, .07);
  generator.dispose();
  booth.traverse(item => {
    item.geometry?.dispose();
    item.material?.dispose();
  });
  return result;
}

function brushedSteel(color, roughness, map) {
  return new T.MeshPhysicalMaterial({
    color, roughness, roughnessMap: map, metalness: .92, anisotropy: .48,
    clearcoat: .12, clearcoatRoughness: .34
  });
}

function machinedPart(outline, depth, bevel, holes = []) {
  const shape = new T.Shape();
  for (const [i, [x, y]] of outline.entries()) {
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  for (const [x, y, radius] of holes) {
    const hole = new T.Path();
    hole.absarc(x, y, radius, 0, Math.PI * 2, true);
    shape.holes.push(hole);
  }
  return new T.ExtrudeGeometry(shape, {
    depth, bevelThickness: bevel, bevelSize: bevel,
    bevelSegments: 2, curveSegments: 8
  });
}

function lugGeometry() {
  // Each section gives the center and radii of the case shoulder in X/Z.
  const sections = [
    [.80, .675, -.018, .142, .155],
    [.97, .746, -.026, .16, .146],
    [1.14, .773, -.075, .14, .133],
    [1.29, .765, -.124, .111, .106],
    [1.39, .735, -.172, .084, .078],
    [1.43, .713, -.192, .047, .047],
    [1.435, .711, -.196, .002, .002]
  ];
  const positions = [];
  const textureCoordinates = [];
  const indices = [];
  const sides = 24;
  for (const [row, [y, x, z, rx, rz]] of sections.entries()) {
    for (let i = 0; i <= sides; i++) {
      const angle = i / sides * Math.PI * 2;
      const c = Math.cos(angle), s = Math.sin(angle);
      positions.push(x + rx * Math.sign(c) * Math.abs(c) ** .65, y,
        z + rz * Math.sign(s) * Math.abs(s) ** .65);
      textureCoordinates.push(i / sides, row / (sections.length - 1));
      if (row > 0 && i > 0) {
        const current = row * (sides + 1) + i;
        const previous = current - sides - 1;
        indices.push(previous - 1, current - 1, current, previous - 1, current, previous);
      }
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new T.Float32BufferAttribute(textureCoordinates, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function braceletLink(width, length, rise, crossRise) {
  const depth = .148;
  const radius = Math.min(.032, width * .22);
  const geometry = new RoundedBoxGeometry(width, length, depth, 4, radius);
  const positions = geometry.getAttribute('position');
  const normals = geometry.getAttribute('normal');
  const adjustedNormal = new T.Vector3();
  const bendX = crossRise / (width / 2) ** 2;
  const bendY = rise / (length / 2) ** 2;
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i), y = positions.getY(i);
    positions.setZ(i, positions.getZ(i) - bendX * x * x - bendY * y * y);
    const normalZ = normals.getZ(i);
    adjustedNormal.set(
      normals.getX(i) + 2 * bendX * x * normalZ,
      normals.getY(i) + 2 * bendY * y * normalZ,
      normalZ
    ).normalize();
    normals.setXYZ(i, adjustedNormal.x, adjustedNormal.y, adjustedNormal.z);
  }
  return geometry;
}

function makeWatch(scene) {
  const machining = texture(512, (ctx, size) => {
    for (let i = 0; i < size; i++) {
      const shade = Math.round(221 + 10 * Math.sin(i * 5.72) + 7 * Math.cos(i * 2.23));
      ctx.fillStyle = 'rgb(' + shade + ',' + shade + ',' + shade + ')';
      ctx.fillRect(0, i, size, 1);
    }
  }, T.NoColorSpace);
  const gun = brushedSteel('#30363c', .44, machining);
  const linksSatin = brushedSteel('#2a2e34', .48, machining);
  const linksPolished = steel('#262a30', .37);
  const polish = steel('#474d52', .25);
  const edge = steel('#121619', .39);
  const plate = brushedSteel('#939996', .44, machining);
  const silver = steel('#d0d5d5', .24, .82);
  const brass = steel('#97774a', .42);
  const root = group(scene);
  const housing = group(root);
  add(housing, ring([[.97,-.22],[1.14,-.22],[1.20,-.185],[1.235,-.135],[1.252,-.075],[1.252,.135],[1.246,.177],[1.222,.207],[1.16,.227],[.97,.227],[.97,-.22]]), gun);
  add(housing, ring([[1.209,-.175],[1.235,-.14],[1.242,-.12],[1.235,-.118],[1.206,-.165],[1.209,-.175]]), polish);

  const lug = lugGeometry();
  for (const side of [-1, 1]) {
    for (const corner of [-1, 1]) {
      add(housing, lug, gun).scale.set(corner, side, 1);
    }
  }
  const crown = group(housing);
  crown.position.set(1.235, 0, -.025);
  crown.rotation.y = PI / 2;
  add(crown, disc(.104, .09, 48), gun, 0, 0, .04);
  add(crown, ring([[0,.039],[.112,.039],[.131,.057],[.131,.151],[.12,.165],[.097,.169],[0,.169]]), gun);
  add(crown, disc(.095, .009, 48), polish, 0, 0, .171);
  instances(crown, roundedBlock(.017, .016, .083, .004), polish,
    Array.from({ length: 42 }, (_, i) => {
      const a = i / 42 * PI * 2;
      return [Math.cos(a) * .131, Math.sin(a) * .131, .105, 0, 0, a];
    }));

  const bezel = group(root, .27);
  add(bezel, ring([[1.099,-.052],[1.224,-.052],[1.244,-.042],[1.247,-.019],[1.226,.019],[1.195,.045],[1.163,.055],[1.105,.055],[1.091,.038],[1.085,.011],[1.099,-.052]]), gun);
  add(bezel, ring([[1.164,.051],[1.201,.039],[1.223,.025],[1.214,.022],[1.191,.033],[1.164,.047],[1.164,.051]]), polish);
  add(bezel, ring([[1.087,.008],[1.111,.04],[1.122,.043],[1.108,.007],[1.087,.008]]), edge);

  const glass = group(root, .33);
  add(glass, ring([[1.108,-.018],[1.162,-.018],[1.162,.002],[1.142,.015],[1.108,.01],[1.108,-.018]]), edge);
  const crystal = new T.MeshPhysicalMaterial({
    color: '#dfeaff', transparent: true, opacity: .052, metalness: .14,
    roughness: .125, clearcoat: 1, clearcoatRoughness: .13,
    side: T.DoubleSide, depthWrite: false
  });
  add(glass, ring([[0,.036],[.64,.032],[.97,.024],[1.135,.012]]), crystal);
  add(glass, ring([[1.129,-.005],[1.141,0],[1.135,.012]]), crystal);

  const dial = group(root, .19);
  const brushed = texture(768, (ctx, size) => {
    ctx.translate(size / 2, size / 2);
    ctx.fillStyle = '#101216';
    ctx.fillRect(-size / 2, -size / 2, size, size);
    for (let i = 0; i < 2880; i++) {
      const a = i * PI / 1440;
      const gray = Math.round(16 + 15 * Math.pow(Math.abs(Math.cos(a + .7)), 6) + 6 * Math.sin(i * 1.79));
      ctx.strokeStyle = 'rgb(' + gray + ',' + (gray + 2) + ',' + (gray + 5) + ')';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(size * Math.cos(a), size * Math.sin(a));
      ctx.stroke();
    }
  });
  const sunburst = texture(256, (ctx, size) => {
    const image = ctx.createImageData(size, size);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const dx = x - (size - 1) / 2, dy = (size - 1) / 2 - y;
        const r = Math.hypot(dx, dy);
        const i = (y * size + x) * 4;
        image.data[i] = (dx / r * .5 + .5) * 255;
        image.data[i + 1] = (dy / r * .5 + .5) * 255;
        image.data[i + 2] = Math.min(255, r * 62);
        image.data[i + 3] = 255;
      }
    }
    ctx.putImageData(image, 0, 0);
  }, T.NoColorSpace);
  add(dial, disc(1.09, .044), edge);
  add(dial, new T.CircleGeometry(.82, STEP),
    new T.MeshPhysicalMaterial({
      map: brushed, metalness: .64, roughness: .47, anisotropy: .50, anisotropyMap: sunburst
    }), 0, 0, .025);
  add(dial, ring([[.82,.021],[1.085,.021],[1.085,.028],[.82,.034],[.82,.021]]), steel('#272b2f', .48));
  const ticks = [];
  const majorTicks = [];
  const batons = [];
  for (let i = 0; i < 60; i++) {
    const a = i * PI / 30;
    const marks = i % 5 === 0 ? majorTicks : ticks;
    marks.push([Math.sin(a) * 1.041, Math.cos(a) * 1.041, .042, 0, 0, -a]);
    if (i % 5 === 0) batons.push([Math.sin(a) * .9, Math.cos(a) * .9, .057, 0, 0, -a]);
  }
  const ink = new T.MeshBasicMaterial({ color: '#aeb2b2' });
  instances(dial, new T.PlaneGeometry(.009, .032), ink, ticks);
  instances(dial, new T.PlaneGeometry(.013, .044), ink, majorTicks);
  instances(dial, machinedPart([[-.025,-.071],[.025,-.071],[.029,.066],[-.029,.066]], .012, .007), silver, batons);
  add(dial, roundedBlock(.178, .194, .032, .007), polish, 0, -.56, .038);
  add(dial, roundedBlock(.148, .163, .021, .005), edge, 0, -.56, .053);
  const date = texture(128, (ctx, size) => {
    ctx.fillStyle = '#e8e9e4';
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = '#151916';
    ctx.font = '600 96px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('1', 64, 69);
  });
  add(dial, new T.PlaneGeometry(.119, .132), new T.MeshBasicMaterial({ map: date }), 0, -.56, .065);

  const hands = group(root, .265);
  for (const [angle, length, width, z] of [[54, .57, .056, .002],[-55,.79,.041,.024]]) {
    const hand = group(hands, z);
    hand.rotation.z = angle * PI / 180;
    const outline = [[-.02,-.055],[.02,-.055],[width * .57,length * .26],[width * .27,length * .91],
      [0,length],[-width * .27,length * .91],[-width * .57,length * .26]];
    add(hand, machinedPart(outline, .008, .005), silver);
  }
  const second = group(hands, .042);
  second.rotation.z = 171 * PI / 180;
  add(second, machinedPart([[-.014,-.16],[.014,-.16],[.005,.13],[.0025,.94],[-.0025,.94],[-.005,.13]], .004, .002), plate);
  add(hands, disc(.037, .014, 32), polish, 0, 0, .043);
  add(hands, disc(.019, .008, 32), silver, 0, 0, .052);

  const movement = group(root, -.068);
  add(movement, disc(.923, .163), plate);
  add(movement, ring([[.82,-.091],[.927,-.091],[.944,-.066],[.944,.08],[.879,.093],[.82,.07],[.82,-.091]]), silver);
  add(movement, disc(.805, .025), edge, 0, 0, .092);
  const bridge = [[-.76,.12],[-.69,.44],[-.38,.72],[-.012,.78],[.16,.60],
    [.09,.39],[-.04,.34],[-.16,.12],[-.1,-.08],[-.2,-.25],[-.55,-.19],[-.73,-.04]];
  add(movement, machinedPart(bridge, .025, .014, [[-.39,.37,.11],[-.55,.09,.065],[-.26,.59,.033]]), plate, 0, 0, .119);
  const trainBridge = [[.1,-.12],[.21,.08],[.49,.17],[.72,.045],[.72,-.17],[.51,-.52],
    [.36,-.57],[.23,-.46],[.31,-.3],[.33,-.19]];
  add(movement, machinedPart(trainBridge, .019, .014, [[.49,-.25,.11],[.54,-.04,.06]]), plate, 0, 0, .131);
  const battery = group(movement, .112);
  battery.position.set(-.24, -.433, .112);
  add(battery, disc(.272, .033, 64), polish);
  add(battery, disc(.258, .015, 64), plate, 0, 0, .022);
  add(battery, disc(.227, .006, 64), silver, 0, 0, .033);
  add(battery, roundedBlock(.16, .23, .015, .007), plate, -.184, .13, .04).rotation.z = -.42;
  for (const [x,y,r,count] of [[.36,.36,.213,38],[.58,.19,.135,26],[.36,.05,.104,22],[.14,.16,.093,20]]) {
    const teeth = Array.from({ length: count * 4 }, (_, i) => {
      const a = i / (count * 4) * Math.PI * 2;
      const radius = i % 4 === 0 || i % 4 === 3 ? r - .013 : r;
      return [radius * Math.cos(a), radius * Math.sin(a)];
    });
    const holes = Array.from({ length: 5 }, (_, i) => {
      const a = i / 5 * Math.PI * 2;
      return [.57 * r * Math.cos(a), .57 * r * Math.sin(a), .22 * r];
    });
    add(movement, machinedPart(teeth, .018, .001, holes), brass, x, y, .118);
    add(movement, disc(r * .19, .015, 22), polish, x, y, .143);
    add(movement, disc(.012, .015, 16), silver, x, y, .155);
  }
  for (let i = 0; i < 8; i++) {
    const a = (i + .5) * PI / 4;
    const x = .75 * Math.cos(a), y = .75 * Math.sin(a);
    add(movement, disc(.043, .024, 16), silver, x, y, .126);
    add(movement, new T.BoxGeometry(.06, .007, .003), edge, x, y, .14).rotation.z = a;
  }

  const back = group(root, -.236);
  add(back, disc(1.175, .091), gun);
  add(back, disc(.92, .015), brushedSteel('#40464b', .52, machining), 0, 0, -.054);
  add(back, ring([[.92,-.064],[1.11,-.064],[1.125,-.048],[1.1,-.04],[.92,-.04],[.92,-.064]]), polish);
  const toolSlots = Array.from({ length: 6 }, (_, i) => {
    const a = i / 6 * Math.PI * 2;
    return [1.04 * Math.sin(a), 1.04 * Math.cos(a), -.062, 0, 0, -a];
  });
  instances(back, roundedBlock(.115,.035,.012,.004), edge, toolSlots);

  const linkCount = 13;
  const linkStep = .198;
  const firstLink = .59;
  const lastLink = firstLink + (linkCount - 1) * linkStep;
  const wristHeight = 1.94;
  const wristDepth = 1.83;
  const wristCenter = -1.62;
  function braceletHalf(side) {
    const half = group(root);
    const columns = [
      { offsetX: 0, width: .588, material: linksSatin, rise: .047, crossRise: .012 },
      { offsetX: .374, width: .135, material: linksPolished, rise: .041, crossRise: .019, stagger: .5 },
      { offsetX: -.374, width: .135, material: linksPolished, rise: .041, crossRise: .019, stagger: .5 },
      { offsetX: .569, width: .238, material: linksSatin, rise: .046, crossRise: .017 },
      { offsetX: -.569, width: .238, material: linksSatin, rise: .046, crossRise: .017 }
    ];
    for (const { offsetX, width, material, rise, crossRise, stagger = 0 } of columns) {
      const rows = Array.from({ length: linkCount }, (_, index) => {
        const position = index + stagger;
        const angle = firstLink + position * linkStep;
        const taper = 1 - .18 * Math.min(position / 10, 1);
        const y = side * wristHeight * Math.sin(angle);
        const z = wristCenter + wristDepth * Math.cos(angle);
        const tilt = Math.atan2(-wristDepth * Math.sin(angle), wristHeight * Math.cos(angle));
        const spacing = linkStep * Math.hypot(wristHeight * Math.cos(angle), wristDepth * Math.sin(angle));
        // The narrow half-step links nest into the clasp at the very end of each half.
        const length = spacing * (stagger && index === linkCount - 1 ? .62 : .96);
        return [offsetX * taper, y, z, side * tilt, 0, 0, taper, length / .365];
      });
      instances(half, braceletLink(width, .365, rise, crossRise), material, rows);
      if (stagger) {
        const angle = firstLink - .04;
        const attach = add(half, braceletLink(width, .215, .024, crossRise), material, offsetX,
          side * wristHeight * Math.sin(angle), wristCenter + wristDepth * Math.cos(angle));
        attach.rotation.x = side * Math.atan2(-wristDepth * Math.sin(angle), wristHeight * Math.cos(angle));
      }
    }
    const pinGeo = disc(.026, 1.29, 20).rotateY(PI / 2);
    add(half, pinGeo, edge, 0, side * 1.17, -.15);
    const pinRows = Array.from({ length: linkCount - 1 }, (_, index) => {
      const angle = firstLink + (index + .5) * linkStep;
      const taper = 1 - .18 * Math.min((index + .5) / 10, 1);
      return [0, side * wristHeight * Math.sin(angle), wristCenter + wristDepth * Math.cos(angle), 0, 0, 0, taper];
    });
    instances(half, pinGeo, edge, pinRows);
    return half;
  }
  const upper = braceletHalf(1);
  const lower = braceletHalf(-1);
  const clasp = group(root);
  const cover = group(clasp);
  add(cover, roundedBlock(1.08, .58, .138, .043), gun);
  add(cover, roundedBlock(.97, .49, .045, .02), linksSatin, 0, 0, -.061);
  for (const side of [-1, 1]) {
    add(cover, roundedBlock(.082, .17, .091, .016), polish, .557 * side, -.045, .006);
  }
  const blade = machinedPart([[-.35,-.47],[.35,-.47],[.35,.31],[.28,.47],
    [-.28,.47],[-.35,.31]], .029, .011, [[0,.18,.095],[0,-.18,.095]]);
  const claspSteel = plate.clone();
  const darkClasp = new T.Color('#2d3034');
  const hinges = [add(clasp, blade, claspSteel), add(clasp, blade, claspSteel)];
  const pin = disc(.042,.76,32).rotateY(PI / 2);
  const pins = [add(clasp, pin, silver), add(clasp, pin, silver), add(clasp, pin, silver)];
  const a = new T.Vector3(), b = new T.Vector3(), middle = new T.Vector3();
  const direction = new T.Vector3();
  const up = new T.Vector3(0, 1, 0);

  return {
    root,
    arrange(explode, open) {
      glass.position.z = .33 + 2.88 * explode;
      bezel.position.z = .27 + 2.06 * explode;
      hands.position.z = .265 + 1.29 * explode;
      dial.position.z = .19 + .65 * explode;
      movement.position.z = -.068 - .23 * explode;
      back.position.z = -.236 - 1.22 * explode;
      upper.position.y = explode * .28 + open * .14;
      lower.position.y = -upper.position.y;
      upper.position.z = lower.position.z = -explode * .25;
      const hingeAngle = lastLink + .053;
      claspSteel.color.copy(darkClasp).lerp(plate.color, T.MathUtils.smoothstep(open, .12, .78));
      a.set(0, upper.position.y + wristHeight * Math.sin(hingeAngle),
        wristCenter + wristDepth * Math.cos(hingeAngle) + upper.position.z);
      b.set(0, -a.y, a.z);
      middle.set(0, .026, a.z - .72 * open);
      cover.position.copy(middle).z -= .07;
      cover.rotation.x = .28 * open;
      pins[0].position.copy(a);
      pins[1].position.copy(middle);
      pins[2].position.copy(b);
      for (const [i, end] of [a,b].entries()) {
        direction.subVectors(end, middle);
        hinges[i].position.copy(middle).lerp(end, .5);
        const length = direction.length();
        hinges[i].quaternion.setFromUnitVectors(up, direction.multiplyScalar(1 / length));
        hinges[i].scale.y = length / .94;
      }
    },
    claspPosition: middle
  };
}

const renderPoseFields = ['yaw', 'roll', 'zoom', 'x', 'y', 'explode', 'clasp', 'center', 'reading', 'signoff'];

export function createWatch(canvas, onContextLost) {
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  renderer.setClearColor(0, 0);
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.19;
  const scene = new T.Scene();
  const environment = studio(renderer);
  scene.environment = environment.texture;
  scene.environmentIntensity = 1.19;
  const camera = new T.PerspectiveCamera(34, 1, .1, 70);
  const watch = makeWatch(scene);
  const claspTarget = new T.Vector3();
  scene.add(new T.HemisphereLight('#faffff', '#44484d', 1.15));
  const key = new T.DirectionalLight('#fffef8', 1.82);
  scene.add(key);
  const fill = new T.DirectionalLight('#e7eef6', 1.33);
  fill.position.set(4, 3, -5);
  scene.add(fill);
  let aspect = 1;
  let mobile = false;
  let lastExplode;
  let lastClasp;
  let lastFrame;
  let viewportWidth;
  let viewportHeight;
  let pixelRatio;
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    onContextLost();
  });
  canvas.addEventListener('webglcontextrestored', () => location.reload());
  return {
    resize(width, height, narrow) {
      const ratio = Math.min(window.devicePixelRatio, 1.65, Math.sqrt(1700000 / (width * height)));
      if (width === viewportWidth && height === viewportHeight && ratio === pixelRatio && narrow === mobile) return;
      viewportWidth = width;
      viewportHeight = height;
      pixelRatio = ratio;
      mobile = narrow;
      aspect = width / height;
      renderer.setDrawingBufferSize(width, height, pixelRatio);
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
      lastFrame = undefined;
    },
    render(pose, drag, swing, shine) {
      const yaw = pose.yaw + drag.yaw + swing;
      const pitch = pose.pitch + drag.pitch;
      if (lastFrame?.yaw === yaw && lastFrame.pitch === pitch && lastFrame.shine === shine &&
          renderPoseFields.every(field => lastFrame.pose[field] === pose[field])) return;

      if (pose.explode !== lastExplode || pose.clasp !== lastClasp) {
        watch.arrange(pose.explode, pose.clasp);
        lastExplode = pose.explode;
        lastClasp = pose.clasp;
      }
      watch.root.rotation.set(pitch, yaw, pose.roll, 'YXZ');
      const distance = (mobile ? 8.45 : 8.05) / pose.zoom;
      camera.position.set(0, 0, distance);
      const viewHeight = 2 * distance * Math.tan(T.MathUtils.degToRad(camera.fov / 2));
      const viewWidth = viewHeight * aspect;
      const focus = T.MathUtils.smoothstep(pose.clasp, .2, 1);
      const bearing = Math.atan2(Math.sin(pose.yaw), Math.cos(pose.yaw));
      const sideOn = T.MathUtils.smoothstep(Math.abs(bearing), .6, 1.23) * (1 - pose.center);
      const sceneScale = mobile ?
        Math.min(.82, aspect / .72) * (1 - .48 * pose.explode - .33 * pose.clasp - .19 * sideOn * (1 - pose.explode) * (1 - focus)) * (1 - .29 * pose.reading) :
        Math.min(1, aspect / 1.25) * (1 - .08 * focus);
      const scale = T.MathUtils.lerp(sceneScale, Math.min(1, aspect * .355), pose.signoff);
      watch.root.scale.setScalar(scale);
      claspTarget.copy(watch.claspPosition).applyEuler(watch.root.rotation).multiplyScalar(scale);
      const claspOffset = .20 + .16 * Math.max(0, 1 - aspect);
      const mobileOffset = .016 * pose.explode - (.075 + .19 * sideOn) * (1 - pose.explode) * (1 - focus) * (1 - pose.center) +
        claspOffset * focus + pose.x * .18 * pose.reading;
      const mobileY = (-.05 - .065 * focus - .07 * pose.center + .335 * pose.reading) * (1 - pose.signoff);
      watch.root.position.set(
        viewWidth * (mobile ? mobileOffset : pose.x + focus * .095) - claspTarget.x * focus,
        viewHeight * (mobile ? mobileY : pose.y + pose.explode * .055) - claspTarget.y * focus,
        -pose.clasp * .26 - pose.explode * .24
      );
      key.position.set(-3.8 + shine * 3.8, 4.6, 5);
      renderer.render(scene, camera);
      lastFrame = { pose, yaw, pitch, shine };
    }
  };
}
