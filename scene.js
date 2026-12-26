let scene, camera, renderer, raycaster; // Three.js 核心物件
let movingEntities = []; // NPC 行人與動物
let fountainDrops = []; // 噴泉水滴
let flagMeshes = []; // 五國國旗
let floatingLanterns = []; // 慶典燈籠
let garlandBulbs = []; // 彩燈燈泡
let fireworks = []; // 煙火池
let swimmingFish = []; // 海面游魚
let swimmingDucks = []; // 水上鴨子
let obstacles = []; // 不可穿越障礙物
let bridgeSegments = []; // 橋梁段資料
let groundHitMeshes = []; // 可點擊地面與橋面
let stampStations = []; // 五國集章點
let starPoints, waterMesh, skyDome; // 背景與水面
let islandInfos = []; // 六座島嶼資訊

let playerState = null; // 玩家物件與導航狀態
let gameStarted = false; // 是否已按下開始玩

const FIREWORK_PALETTE = [0xff595e, 0xffca3a, 0x8ac926, 0x1982c4, 0xff99c8, 0xfef9ef]; // 煙火配色

function createCapsuleMesh(radius, length, material) { // 相容 Three.js r128 膠囊
  const group = new THREE.Group();
  const cyl = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, Math.max(0.05, length), 12), material);
  group.add(cyl);
  const capTop = new THREE.Mesh(new THREE.SphereGeometry(radius, 12, 10), material);
  capTop.position.y = length * 0.5; group.add(capTop);
  const capBot = new THREE.Mesh(new THREE.SphereGeometry(radius, 12, 10), material);
  capBot.position.y = -length * 0.5; group.add(capBot);
  group.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return group;
}

function createCuteCharacter(opts) { // 大頭可愛比例膠囊角色
  const shirtColor = opts.shirtColor || 0x4ea8de;
  const hairColor = opts.hairColor || 0x3b281e;
  const skinColor = 0xffdec7;
  const pantsColor = 0x2b3a55;

  const root = new THREE.Group();
  const pivot = new THREE.Group();
  root.add(pivot);

  const shirtMat = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.65 });
  const hairMat = new THREE.MeshStandardMaterial({ color: hairColor, roughness: 0.75 });
  const skinMat = new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.6 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: pantsColor, roughness: 0.8 });

  const torso = createCapsuleMesh(0.28, 0.32, shirtMat);
  torso.position.y = 0.78;
  pivot.add(torso);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.48, 0);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.56, 18, 16), skinMat);
  head.castShadow = true; headGroup.add(head);

  const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.58, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.62), hairMat);
  hairCap.rotation.x = -0.18; hairCap.castShadow = true; headGroup.add(hairCap);

  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x1b1b1b });
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), eyeMat); eyeL.position.set(-0.19, 0.02, 0.51); headGroup.add(eyeL);
  const eyeR = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), eyeMat); eyeR.position.set(0.19, 0.02, 0.51); headGroup.add(eyeR);

  if (opts.hasHat) {
    const hatMat = new THREE.MeshStandardMaterial({ color: opts.hatColor || 0xffbe0b, roughness: 0.5 });
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.08, 16), hatMat); brim.position.y = 0.36; brim.castShadow = true; headGroup.add(brim);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.44, 0.34, 16), hatMat); crown.position.y = 0.55; crown.castShadow = true; headGroup.add(crown);
  }
  pivot.add(headGroup);

  if (opts.hasBackpack) {
    const bagMat = new THREE.MeshStandardMaterial({ color: opts.bagColor || 0xf77f00, roughness: 0.7 });
    const bag = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.5, 0.28), bagMat);
    bag.position.set(0, 0.84, -0.34); bag.castShadow = true; pivot.add(bag);
  }

  const armL = new THREE.Group(); armL.position.set(-0.38, 0.96, 0);
  const armLMesh = createCapsuleMesh(0.1, 0.36, skinMat); armLMesh.position.y = -0.22; armL.add(armLMesh); pivot.add(armL);

  const armR = new THREE.Group(); armR.position.set(0.38, 0.96, 0);
  const armRMesh = createCapsuleMesh(0.1, 0.36, skinMat); armRMesh.position.y = -0.22; armR.add(armRMesh); pivot.add(armR);

  const legL = new THREE.Group(); legL.position.set(-0.16, 0.54, 0);
  const legLMesh = createCapsuleMesh(0.115, 0.34, pantsMat); legLMesh.position.y = -0.22; legL.add(legLMesh); pivot.add(legL);

  const legR = new THREE.Group(); legR.position.set(0.16, 0.54, 0);
  const legRMesh = createCapsuleMesh(0.115, 0.34, pantsMat); legRMesh.position.y = -0.22; legR.add(legRMesh); pivot.add(legR);

  let pigPet = null;
  if (opts.hasPig) {
    pigPet = createPigPet();
    pigPet.position.set(-1.1, 0, -1.1);
    scene.add(pigPet);
  }

  root.userData = { armL, armR, legL, legR, pivot, pigPet, walkPhase: Math.random() * Math.PI * 2 };
  return root;
}

function createPigPet() { // 跟隨的小豬寵物
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0xffa6c9, roughness: 0.6 });
  const body = createCapsuleMesh(0.28, 0.42, mat); body.rotation.x = Math.PI / 2; body.position.y = 0.36; g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.27, 12, 12), mat); head.position.set(0, 0.45, 0.42); head.castShadow = true; g.add(head);
  const snout = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.12, 10), new THREE.MeshStandardMaterial({ color: 0xff7aa2 })); snout.rotation.x = Math.PI / 2; snout.position.set(0, 0.42, 0.68); g.add(snout);
  return g;
}

function drawRoundedRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath();
}

function createNameSprite(name) { // 玩家頭頂暱稱
  const canvas = document.createElement('canvas'); canvas.width = 320; canvas.height = 76;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = 'rgba(20, 12, 38, 0.88)'; drawRoundedRectPath(ctx, 10, 10, 300, 56, 20); ctx.fill();
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 4; ctx.stroke();
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 32px "Noto Sans TC", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(name || '玩家', 160, 40);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(canvas), transparent: true, depthTest: false }));
  sprite.scale.set(2.2, 0.55, 1); sprite.position.set(0, 2.35, 0);
  return sprite;
}

function spawnPlayerCharacter(config) { // 玩家角色放大 2 倍
  if (playerState) {
    scene.remove(playerState.mesh);
    if (playerState.mesh.userData.pigPet) scene.remove(playerState.mesh.userData.pigPet);
  }
  const shirtHex = parseInt((config.shirtColor || '#4ea8de').replace('#', ''), 16);
  const hairHex = parseInt((config.hairColor || '#3b281e').replace('#', ''), 16);

  const mesh = createCuteCharacter({
    shirtColor: shirtHex, hairColor: hairHex,
    hasHat: !!config.hasHat, hatColor: 0xffd166,
    hasBackpack: !!config.hasBackpack, bagColor: 0xff7700,
    hasPig: !!config.hasPig
  });
  mesh.scale.set(2, 2, 2);
  mesh.add(createNameSprite(config.nickname || '玩家'));
  if (mesh.userData.pigPet) mesh.userData.pigPet.scale.set(1.5, 1.5, 1.5);
  mesh.position.set(0, 0, 5.2);
  scene.add(mesh);

  playerState = { mesh, nickname: config.nickname || '玩家', waypoints: [], speed: 0.16, radius: 1.2, isMoving: false };
  gameStarted = true;
}

function createStripeTexture() {
  const canvas = document.createElement('canvas'); canvas.width = 256; canvas.height = 256;
  const ctx = canvas.getContext('2d'); ctx.fillStyle = '#ff66b2'; ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = '#1a1a1a';
  for (let i = -256; i < 512; i += 64) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + 32, 0); ctx.lineTo(i - 224, 256); ctx.lineTo(i - 256, 256); ctx.closePath(); ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(3, 1);
  return tex;
}

function createFlagTexture(country) {
  const canvas = document.createElement('canvas'); canvas.width = 300; canvas.height = 200;
  const ctx = canvas.getContext('2d'); const w = canvas.width, h = canvas.height;
  if (country === 'Japan') {
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#bc002d'; ctx.beginPath(); ctx.arc(w / 2, h / 2, h * 0.3, 0, Math.PI * 2); ctx.fill();
  } else if (country === 'Korea') {
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#cd2e3a'; ctx.beginPath(); ctx.arc(w / 2, h / 2, h * 0.24, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#0047a0'; ctx.beginPath(); ctx.arc(w / 2, h / 2, h * 0.24, 0, Math.PI); ctx.fill();
  } else if (country === 'Egypt') {
    ctx.fillStyle = '#ce1126'; ctx.fillRect(0, 0, w, h / 3);
    ctx.fillStyle = '#fff'; ctx.fillRect(0, h / 3, w, h / 3);
    ctx.fillStyle = '#000'; ctx.fillRect(0, (h * 2) / 3, w, h / 3);
  } else if (country === 'Singapore') {
    ctx.fillStyle = '#ef3340'; ctx.fillRect(0, 0, w, h / 2);
    ctx.fillStyle = '#fff'; ctx.fillRect(0, h / 2, w, h / 2);
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(76, 50, 24, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ef3340'; ctx.beginPath(); ctx.arc(86, 50, 20, 0, Math.PI * 2); ctx.fill();
  } else if (country === 'France') {
    ctx.fillStyle = '#0055a4'; ctx.fillRect(0, 0, w / 3, h);
    ctx.fillStyle = '#fff'; ctx.fillRect(w / 3, 0, w / 3, h);
    ctx.fillStyle = '#ef4135'; ctx.fillRect((w * 2) / 3, 0, w / 3, h);
  }
  return new THREE.CanvasTexture(canvas);
}

function createLabelTexture(text) {
  const canvas = document.createElement('canvas'); canvas.width = 256; canvas.height = 72;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = 'rgba(26, 15, 46, 0.88)'; ctx.fillRect(0, 0, 256, 72);
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 5; ctx.strokeRect(4, 4, 248, 64);
  ctx.fillStyle = '#fff8eb'; ctx.font = 'bold 34px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 38);
  return new THREE.CanvasTexture(canvas);
}

function createSkyDome() {
  const canvas = document.createElement('canvas'); canvas.width = 32; canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0.0, '#160d2e'); grad.addColorStop(0.45, '#462266'); grad.addColorStop(0.78, '#c85a7c'); grad.addColorStop(1.0, '#ff9f68');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, 32, 512);
  skyDome = new THREE.Mesh(new THREE.SphereGeometry(680, 32, 24), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(canvas), side: THREE.BackSide, fog: false }));
  scene.add(skyDome);
}

function createStarField() {
  const count = 420; const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const theta = Math.random() * Math.PI * 2, phi = Math.random() * Math.PI * 0.42, r = 420 + Math.random() * 140;
    positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = r * Math.cos(phi) + 40;
    positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  starPoints = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xfff3d1, size: 3.2, transparent: true, opacity: 0.85, fog: false }));
  scene.add(starPoints);
}

function createPolygonShape(sides, radius) {
  const s = new THREE.Shape();
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2 - Math.PI / 2;
    const x = Math.cos(a) * radius, y = Math.sin(a) * radius;
    if (i === 0) s.moveTo(x, y); else s.lineTo(x, y);
  }
  s.closePath(); return s;
}

function createStarShape(points, outerR, innerR) {
  const s = new THREE.Shape(); const total = points * 2;
  for (let i = 0; i < total; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = (i / total) * Math.PI * 2 - Math.PI / 2;
    const x = Math.cos(a) * r, y = Math.sin(a) * r;
    if (i === 0) s.moveTo(x, y); else s.lineTo(x, y);
  }
  s.closePath(); return s;
}

function normalizeExtrudeUV(geo, height, uvScale) {
  const pos = geo.attributes.position, norm = geo.attributes.normal, uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    if (Math.abs(norm.getY(i)) < 0.5) uv.setXY(i, (pos.getX(i) + pos.getZ(i)) * uvScale, pos.getY(i) / height);
  }
  uv.needsUpdate = true;
}

function createIslandMesh(shapeType, radius, height, platformMats) {
  let shape;
  if (shapeType === 'square') shape = createPolygonShape(4, radius * 1.18);
  else if (shapeType === 'circle') { shape = new THREE.Shape(); shape.absarc(0, 0, radius, 0, Math.PI * 2, false); }
  else if (shapeType === 'hexagon') shape = createPolygonShape(6, radius * 1.05);
  else if (shapeType === 'triangle') shape = createPolygonShape(3, radius * 1.35);
  else shape = createStarShape(5, radius * 1.18, radius * 0.72);

  const geo = new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false, curveSegments: 28 });
  geo.rotateX(Math.PI / 2); normalizeExtrudeUV(geo, height, 0.14);
  const mesh = new THREE.Mesh(geo, platformMats);
  mesh.castShadow = true; mesh.receiveShadow = true;
  groundHitMeshes.push(mesh);
  return mesh;
}

function buildStampStation(country, x, z) { // 五國集章考題柱
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.35, 0.35, 16), new THREE.MeshStandardMaterial({ color: 0xffd166, metalness: 0.7, roughness: 0.3 }));
  base.position.y = 0.175; g.add(base);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.35, 0.08, 8, 24), new THREE.MeshStandardMaterial({ color: 0x00f5d4, emissive: 0x00f5d4, emissiveIntensity: 1.6 }));
  ring.rotation.x = Math.PI / 2; ring.position.y = 0.15; g.add(ring);
  const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.65, 0), new THREE.MeshStandardMaterial({ color: 0xffd166, emissive: 0xff9f1c, emissiveIntensity: 1.5 }));
  orb.position.y = 2.2; g.add(orb);
  g.position.set(x, 0, z);
  scene.add(g);
  stampStations.push({ country, x, z, orb, ring, triggerRadius: 4.5 });
}

function initScene(w, h) {
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x3a245e);
  scene.fog = new THREE.Fog(0x3a245e, 140, 420);

  camera = new THREE.PerspectiveCamera(45, w / h, 0.1, 1600);
  raycaster = new THREE.Raycaster();

  renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(w, h);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.2;
  document.body.appendChild(renderer.domElement);

  createSkyDome();
  createStarField();

  scene.add(new THREE.AmbientLight(0x9a88d4, 0.5));
  scene.add(new THREE.HemisphereLight(0xffbe88, 0x4a357a, 0.95));

  const dirLight = new THREE.DirectionalLight(0xff9666, 1.5);
  dirLight.position.set(55, 50, 40); dirLight.castShadow = true;
  dirLight.shadow.mapSize.set(2048, 2048);
  const d = 95;
  dirLight.shadow.camera.left = -d; dirLight.shadow.camera.right = d; dirLight.shadow.camera.top = d; dirLight.shadow.camera.bottom = -d;
  scene.add(dirLight);

  waterMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1050, 1050, 48, 48),
    new THREE.MeshStandardMaterial({ color: 0x33ccff, roughness: 0.16, metalness: 0.28, transparent: true, opacity: 0.88 })
  );
  waterMesh.rotation.x = -Math.PI / 2; waterMesh.position.y = -1.2; waterMesh.receiveShadow = true;
  scene.add(waterMesh);

  const stripeTex = createStripeTexture();
  const grassMat = new THREE.MeshStandardMaterial({ color: 0x67b36f, roughness: 0.85 });
  const sandMat = new THREE.MeshStandardMaterial({ color: 0xe6c280, roughness: 0.9 });
  const sideMat = new THREE.MeshStandardMaterial({ map: stripeTex, roughness: 0.6 });

  const islandHeight = 3, mainRadius = 10.2;
  const mainIsland = createIslandMesh('circle', mainRadius, islandHeight, [grassMat, sideMat]);
  scene.add(mainIsland);
  islandInfos.push({ center: new THREE.Vector3(0, 0, 0), radius: mainRadius, shape: 'circle', country: 'Main' });

  buildFestivalGarlandRing(mainRadius + 0.8, 0.2, 24);

  const branchConfigs = [
    { shape: 'square', country: 'Japan', label: 'JAPAN', topMat: grassMat, subR: 8.6, overlap: 2.4 },
    { shape: 'circle', country: 'Korea', label: 'KOREA', topMat: grassMat, subR: 9.6, overlap: 2.2 },
    { shape: 'hexagon', country: 'Egypt', label: 'EGYPT', topMat: sandMat, subR: 8.8, overlap: 2.4 },
    { shape: 'triangle', country: 'Singapore', label: 'SINGAPORE', topMat: grassMat, subR: 5.4, overlap: 3.8 },
    { shape: 'star', country: 'France', label: 'FRANCE', topMat: grassMat, subR: 7.6, overlap: 2.6 }
  ];

  const branchRadius = 10.2, orbitDist = 35.5;
  for (let i = 0; i < branchConfigs.length; i++) {
    const cfg = branchConfigs[i];
    const theta = (i / branchConfigs.length) * Math.PI * 2 - Math.PI / 2;
    const center = new THREE.Vector3(Math.cos(theta) * orbitDist, 0, Math.sin(theta) * orbitDist);

    const subIsland = createIslandMesh(cfg.shape, branchRadius, islandHeight, [cfg.topMat, sideMat]);
    subIsland.position.copy(center); scene.add(subIsland);
    islandInfos.push({ center, radius: cfg.subR, shape: cfg.shape, country: cfg.country });

    buildBridgeBetween(islandInfos[0].center, center, mainRadius, cfg.subR, cfg.overlap);
    buildCountryLandmark(cfg.country, center.x, center.z);
    buildFlagPole(cfg.country, center.x + 4.8, 0, center.z - 3.6);
    buildIslandSign(cfg.label, center.x, 0, center.z + 5.6);
    buildStampStation(cfg.country, center.x - 3.6, center.z + 3.2);
  }

  buildFloatingLanterns(26);
  initFireworks(6);
  spawnSwimmingFish(22);
  spawnSwimmingDucks(14);

  buildTree(-4.8, 0, -4.8, false);
  buildTree(4.8, 0, -4.8, true);
  buildFountain(0, 0, 0);

  spawnMovingEntities();
}

function addObstacle(x, z, radius) { obstacles.push({ x, z, radius }); }

function buildBridgeBetween(startPos, endPos, startRadius, endRadius, overlap = 1.5) {
  const dir = new THREE.Vector3().subVectors(endPos, startPos);
  const totalDist = dir.length();
  const unitDir = dir.clone().normalize();
  const bridgeLen = Math.max(5, totalDist - startRadius - endRadius + overlap * 2);
  const centerDist = (startRadius - overlap) + bridgeLen * 0.5;
  const center = startPos.clone().addScaledVector(unitDir, centerDist);

  const bridgeGroup = new THREE.Group();
  const deck = new THREE.Mesh(new THREE.BoxGeometry(bridgeLen, 0.55, 4.4), new THREE.MeshStandardMaterial({ color: 0xc2956e, roughness: 0.9 }));
  deck.position.y = -0.275; deck.castShadow = true; deck.receiveShadow = true; bridgeGroup.add(deck);
  groundHitMeshes.push(deck);

  const railMat = new THREE.MeshStandardMaterial({ color: 0xff7700, roughness: 0.4 });
  for (let zSide of [-2.05, 2.05]) {
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(bridgeLen, 0.2, 0.2), railMat); topRail.position.set(0, 1.15, zSide); bridgeGroup.add(topRail);
    const spanPosts = Math.max(3, Math.floor(bridgeLen / 2.2));
    for (let i = 0; i <= spanPosts; i++) {
      const px = -bridgeLen / 2 + (bridgeLen / spanPosts) * i;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 1.25, 8), railMat); post.position.set(px, 0.62, zSide); bridgeGroup.add(post);
    }
  }
  const archMat = new THREE.MeshStandardMaterial({ color: 0xffd166, metalness: 0.5, roughness: 0.35 });
  for (const ax of [-bridgeLen * 0.28, bridgeLen * 0.28]) {
    const arch = new THREE.Mesh(new THREE.TorusGeometry(2.15, 0.11, 8, 20, Math.PI), archMat); arch.position.set(ax, 1.1, 0); arch.rotation.y = Math.PI / 2; bridgeGroup.add(arch);
    for (let b = 0; b < 5; b++) {
      const ang = ((b + 0.5) / 5) * Math.PI;
      const col = FIREWORK_PALETTE[b % FIREWORK_PALETTE.length];
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 1.8 }));
      bulb.position.set(ax, 1.1 + Math.sin(ang) * 2.15, Math.cos(ang) * 2.15);
      bulb.userData = { phase: b * 0.7 }; bridgeGroup.add(bulb); garlandBulbs.push(bulb);
    }
  }
  bridgeGroup.position.copy(center); bridgeGroup.rotation.y = -Math.atan2(unitDir.z, unitDir.x); scene.add(bridgeGroup);

  const entry = startPos.clone().addScaledVector(unitDir, startRadius - overlap * 0.5);
  const exit = endPos.clone().addScaledVector(unitDir, -(endRadius - overlap * 0.5));
  bridgeSegments.push({ entry, exit, halfWidth: 2.0 });
}

function buildCountryLandmark(country, cx, cz) {
  if (country === 'Japan') {
    const torii = new THREE.Group(); const red = new THREE.MeshStandardMaterial({ color: 0xd62828 }); const blk = new THREE.MeshStandardMaterial({ color: 0x222222 });
    const p1 = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.36, 4.6, 10), red); p1.position.set(-1.8, 2.3, 0); p1.castShadow = true; torii.add(p1);
    const p2 = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.36, 4.6, 10), red); p2.position.set(1.8, 2.3, 0); p2.castShadow = true; torii.add(p2);
    const b1 = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.42, 0.48), red); b1.position.set(0, 4.6, 0); torii.add(b1);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.22, 0.65), blk); cap.position.set(0, 4.9, 0); torii.add(cap);
    torii.position.set(cx, 0, cz - 1.5); scene.add(torii);
    addObstacle(cx - 1.8, cz - 1.5, 0.6); addObstacle(cx + 1.8, cz - 1.5, 0.6);
  } else if (country === 'Korea') {
    const pav = new THREE.Group(); const wood = new THREE.MeshStandardMaterial({ color: 0x8b4513 }); const roof = new THREE.MeshStandardMaterial({ color: 0x2b6cb0, flatShading: true });
    const fl = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.4, 0.5, 8), new THREE.MeshStandardMaterial({ color: 0xcbd5e1 })); fl.position.y = 0.25; pav.add(fl);
    const rf = new THREE.Mesh(new THREE.ConeGeometry(4.2, 2.2, 8), roof); rf.position.y = 4.2; rf.castShadow = true; pav.add(rf);
    pav.position.set(cx, 0, cz - 1.0); scene.add(pav); addObstacle(cx, cz - 1.0, 3.0);
  } else if (country === 'Egypt') {
    const pyr = new THREE.Mesh(new THREE.ConeGeometry(4.8, 5.6, 4), new THREE.MeshStandardMaterial({ color: 0xd4a349, flatShading: true }));
    pyr.position.set(cx - 0.8, 2.8, cz - 1.0); pyr.rotation.y = Math.PI / 4; pyr.castShadow = true; scene.add(pyr); addObstacle(cx - 0.8, cz - 1.0, 3.4);
  } else if (country === 'Singapore') {
    const pool = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.4, 0.45, 16), new THREE.MeshStandardMaterial({ color: 0x4cc9f0, transparent: true, opacity: 0.85 }));
    pool.position.set(cx, 0.22, cz); scene.add(pool); addObstacle(cx, cz, 3.2);
    const mer = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.9, 3.0, 10), new THREE.MeshStandardMaterial({ color: 0xf8fafc })); mer.position.set(cx, 1.5, cz); scene.add(mer);
  } else if (country === 'France') {
    const tw = new THREE.Group(); const iron = new THREE.MeshStandardMaterial({ color: 0x6d5d4e, metalness: 0.65, roughness: 0.4 });
    const b1 = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 3.1, 3.1, 4), iron); b1.position.y = 1.55; b1.rotation.y = Math.PI / 4; tw.add(b1);
    const sp = new THREE.Mesh(new THREE.ConeGeometry(0.55, 3.8, 4), iron); sp.position.y = 6.8; sp.rotation.y = Math.PI / 4; tw.add(sp);
    tw.position.set(cx, 0, cz); scene.add(tw); addObstacle(cx, cz, 2.5);
  }
}

function buildCustomTree(x, y, z, colorHex) {
  const t = new THREE.Group();
  const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.45, 2.6, 7), new THREE.MeshStandardMaterial({ color: 0x6b4423 })); tr.position.y = 1.3; tr.castShadow = true; t.add(tr);
  const s1 = new THREE.Mesh(new THREE.IcosahedronGeometry(1.4, 0), new THREE.MeshStandardMaterial({ color: colorHex, flatShading: true })); s1.position.set(0, 2.9, 0); s1.castShadow = true; t.add(s1);
  t.position.set(x, y, z); scene.add(t); addObstacle(x, z, 1.1);
}

function buildTree(x, y, z, isPurple) { buildCustomTree(x, y, z, isPurple ? 0x9b4dca : 0x3ca34d); }

function buildFountain(x, y, z) {
  const g = new THREE.Group(); const stone = new THREE.MeshStandardMaterial({ color: 0xd9d9d9 }); const water = new THREE.MeshStandardMaterial({ color: 0x4cc9f0, transparent: true, opacity: 0.85 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(3.0, 3.2, 0.8, 16), stone); base.position.y = 0.4; g.add(base);
  const pool = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 0.65, 16), water); pool.position.y = 0.45; g.add(pool);
  for (let i = 0; i < 12; i++) { const d = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), water); d.userData = { angle: (i / 12) * Math.PI * 2, phase: Math.random() * Math.PI * 2 }; g.add(d); fountainDrops.push(d); }
  g.position.set(x, y, z); scene.add(g); addObstacle(x, z, 3.2);
}

function buildFlagPole(country, x, y, z) {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 6.4, 10), new THREE.MeshStandardMaterial({ color: 0xe5e7eb, metalness: 0.85 })); pole.position.y = 3.2; g.add(pole);
  const flagGeo = new THREE.PlaneGeometry(2.7, 1.78, 14, 8);
  const flag = new THREE.Mesh(flagGeo, new THREE.MeshStandardMaterial({ map: createFlagTexture(country), side: THREE.DoubleSide })); flag.position.set(1.35, 5.4, 0); g.add(flag);
  flag.userData = { basePositions: flagGeo.attributes.position.array.slice(), phase: Math.random() * Math.PI * 2 }; flagMeshes.push(flag);
  g.position.set(x, y, z); scene.add(g); addObstacle(x, z, 0.5);
}

function buildIslandSign(label, x, y, z) {
  const b = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.8, 0.14), new THREE.MeshBasicMaterial({ map: createLabelTexture(label) })); b.position.set(x, 1.45, z); scene.add(b);
  addObstacle(x, z, 1.0);
}

function buildFestivalGarlandRing(radius, y, count) {
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2; const col = FIREWORK_PALETTE[i % FIREWORK_PALETTE.length];
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 1.8 }));
    bulb.position.set(Math.cos(a) * radius, y + 0.5, Math.sin(a) * radius); bulb.userData = { phase: i * 0.45 };
    scene.add(bulb); garlandBulbs.push(bulb);
  }
}

function buildFloatingLanterns(count) {
  const colors = [0xff7b54, 0xffb26b, 0xffd56f, 0xff5e7e];
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + Math.random() * 0.2, dist = 54 + Math.random() * 48, col = colors[i % colors.length];
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.55, 1.5, 10), new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 1.4 }));
    const baseY = -0.8 + Math.random() * 6.5; body.position.set(Math.cos(a) * dist, baseY, Math.sin(a) * dist);
    body.userData = { baseY, speed: 0.8 + Math.random() * 0.9, amp: 0.4 + Math.random() * 0.6, phase: Math.random() * Math.PI * 2 };
    scene.add(body); floatingLanterns.push(body);
  }
}

function initFireworks(count) {
  for (let i = 0; i < count; i++) {
    const col = FIREWORK_PALETTE[i % FIREWORK_PALETTE.length];
    const rocket = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 8), new THREE.MeshBasicMaterial({ color: 0xfff3b0, fog: false })); scene.add(rocket);
    const sparkCount = 44, sparkPos = new Float32Array(sparkCount * 3), sparkVel = [];
    for (let s = 0; s < sparkCount; s++) {
      const u = Math.random(), v = Math.random(), theta = u * Math.PI * 2, phi = Math.acos(2 * v - 1), sp = 14 + Math.random() * 14;
      sparkVel.push(new THREE.Vector3(Math.sin(phi) * Math.cos(theta) * sp, Math.cos(phi) * sp, Math.sin(phi) * Math.sin(theta) * sp));
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
    const sparks = new THREE.Points(g, new THREE.PointsMaterial({ color: col, size: 3.4, transparent: true, opacity: 0, fog: false })); scene.add(sparks);
    fireworks.push({ rocket, sparks, sparkVel, origin: new THREE.Vector3(), burstHeight: 38, timer: (i / count) * 3.6, cycle: 3.6 });
  }
  resetFirework(fireworks[0]);
}

function resetFirework(fw) {
  const a = Math.random() * Math.PI * 2, dist = 62 + Math.random() * 40;
  fw.origin.set(Math.cos(a) * dist, 0, Math.sin(a) * dist); fw.burstHeight = 34 + Math.random() * 24; fw.timer = 0;
  fw.rocket.visible = true; fw.rocket.position.copy(fw.origin); fw.sparks.position.set(fw.origin.x, fw.burstHeight, fw.origin.z);
  fw.sparks.material.color.setHex(FIREWORK_PALETTE[Math.floor(Math.random() * FIREWORK_PALETTE.length)]); fw.sparks.material.opacity = 0;
}

function spawnSwimmingFish(count) {
  const cols = [0xff9f1c, 0xffbf69, 0x2ec4b6, 0xff5d8f, 0x4cc9f0];
  for (let i = 0; i < count; i++) {
    const g = new THREE.Group(), mat = new THREE.MeshStandardMaterial({ color: cols[i % cols.length] });
    const body = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.5, 8), mat); body.rotation.x = Math.PI / 2; g.add(body);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.65, 4), mat); tail.rotation.x = -Math.PI / 2; tail.position.z = -0.95; g.add(tail);
    g.userData = { tail, orbitR: 22 + Math.random() * 56, speed: (0.14 + Math.random() * 0.16) * (i % 2 ? 1 : -1), angle: Math.random() * Math.PI * 2, depth: -1.15 + Math.random() * 0.35, phase: Math.random() * Math.PI * 2 };
    scene.add(g); swimmingFish.push(g);
  }
}

function spawnSwimmingDucks(count) {
  for (let i = 0; i < count; i++) {
    const g = new THREE.Group(), mat = new THREE.MeshStandardMaterial({ color: i % 3 === 0 ? 0xf8fafc : 0xffd166 });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.55, 10, 8), mat); body.scale.set(0.85, 0.72, 1.35); body.position.y = 0.25; g.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), mat); head.position.set(0, 0.68, 0.52); g.add(head);
    const beak = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.34), new THREE.MeshStandardMaterial({ color: 0xff7b00 })); beak.position.set(0, 0.63, 0.86); g.add(beak);
    g.userData = { orbitR: 19 + Math.random() * 48, speed: (0.09 + Math.random() * 0.08) * (i % 2 ? 1 : -1), angle: Math.random() * Math.PI * 2, phase: Math.random() * Math.PI * 2 };
    scene.add(g); swimmingDucks.push(g);
  }
}

function spawnMovingEntities() {
  const palette = [0xff595e, 0x1982c4, 0x8ac926, 0xffca3a, 0x9b5de5, 0xf15bb5];
  const hairs = [0x2b1d16, 0x6f4e37, 0xd4a373, 0x111111];
  const [b1, b2, b3, b4, b5] = [1, 2, 3, 4, 5].map(i => islandInfos[i].center);
  const npcSpecs = [
    [new THREE.Vector3(-5, 0, 2), new THREE.Vector3(5, 0, 2), true, true, true],
    [b1.clone().add(new THREE.Vector3(-3, 0, 1)), b1.clone().add(new THREE.Vector3(3, 0, -1)), false, true, true],
    [b2.clone().add(new THREE.Vector3(-3, 0, -1)), b2.clone().add(new THREE.Vector3(3, 0, 1)), true, false, false],
    [b3.clone().add(new THREE.Vector3(-2, 0, 2)), b3.clone().add(new THREE.Vector3(2, 0, -2)), false, false, true],
    [b4.clone().add(new THREE.Vector3(-2, 0, 1)), b4.clone().add(new THREE.Vector3(2, 0, -1)), true, true, false],
    [b5.clone().add(new THREE.Vector3(-3, 0, -1)), b5.clone().add(new THREE.Vector3(3, 0, 1)), false, true, false]
  ];
  npcSpecs.forEach(([s, e, hasHat, hasBackpack, hasPig], idx) => {
    const npc = createCuteCharacter({ shirtColor: palette[idx % palette.length], hairColor: hairs[idx % hairs.length], hasHat, hasBackpack, hasPig });
    scene.add(npc);
    movingEntities.push({ mesh: npc, start: s, end: e, speed: 0.0024 + idx * 0.0002, progress: Math.random(), dir: 1, radius: 0.65 });
  });
}

function getIslandIndexAt(pos) {
  for (let i = 0; i < islandInfos.length; i++) {
    const info = islandInfos[i];
    if (Math.hypot(pos.x - info.center.x, pos.z - info.center.z) <= info.radius + 1.0) return i;
  }
  return -1;
}

function closestPointOnBridge(pos) {
  let best = null, bestDist = Infinity;
  for (const seg of bridgeSegments) {
    const ab = new THREE.Vector3().subVectors(seg.exit, seg.entry);
    const lenSq = ab.lengthSq(); if (lenSq < 0.001) continue;
    const t = Math.max(0, Math.min(1, ((pos.x - seg.entry.x) * ab.x + (pos.z - seg.entry.z) * ab.z) / lenSq));
    const px = seg.entry.x + ab.x * t, pz = seg.entry.z + ab.z * t;
    const d = Math.hypot(pos.x - px, pos.z - pz);
    if (d <= seg.halfWidth + 0.5 && d < bestDist) { bestDist = d; best = new THREE.Vector3(px, 0, pz); }
  }
  return best;
}

function clampToWalkableSurface(pos) { // 嚴格限制角色只能走在島上或橋上，絕不走水面
  if (getIslandIndexAt(pos) !== -1) return pos;
  const onBridge = closestPointOnBridge(pos);
  if (onBridge) return onBridge;
  let nearest = islandInfos[0].center.clone(), minD = Infinity;
  for (const info of islandInfos) {
    const dx = pos.x - info.center.x, dz = pos.z - info.center.z;
    const dist = Math.hypot(dx, dz) || 0.001;
    const edge = new THREE.Vector3(info.center.x + (dx / dist) * (info.radius * 0.85), 0, info.center.z + (dz / dist) * (info.radius * 0.85));
    const dEdge = Math.hypot(pos.x - edge.x, pos.z - edge.z);
    if (dEdge < minD) { minD = dEdge; nearest = edge; }
  }
  return nearest;
}

function setPlayerDestinationFromScreen(nx, ny) {
  if (!gameStarted || !playerState) return;
  camera.updateMatrixWorld();
  raycaster.setFromCamera(new THREE.Vector2(nx, ny), camera);
  const hits = raycaster.intersectObjects(groundHitMeshes, true);
  if (!hits.length) return;

  const target = hits[0].point.clone(); target.y = 0;
  const targetIsland = getIslandIndexAt(target);
  const onBridge = closestPointOnBridge(target);
  if (targetIsland === -1 && !onBridge) return; // 點到水面不走

  const curIsland = getIslandIndexAt(playerState.mesh.position);
  const wps = [];
  if (curIsland !== -1 && targetIsland !== -1 && curIsland !== targetIsland) {
    if (curIsland === 0) { const seg = bridgeSegments[targetIsland - 1]; wps.push(seg.entry.clone(), seg.exit.clone()); }
    else if (targetIsland === 0) { const seg = bridgeSegments[curIsland - 1]; wps.push(seg.exit.clone(), seg.entry.clone()); }
    else { const sA = bridgeSegments[curIsland - 1], sB = bridgeSegments[targetIsland - 1]; wps.push(sA.exit.clone(), sA.entry.clone(), sB.entry.clone(), sB.exit.clone()); }
  }
  wps.push(target);
  playerState.waypoints = wps;
}

function resolveCharacterCollisions(pos, radius) {
  for (const obs of obstacles) {
    const dx = pos.x - obs.x, dz = pos.z - obs.z, dist = Math.hypot(dx, dz), minD = radius + obs.radius;
    if (dist < minD && dist > 0.0001) { pos.x = obs.x + (dx / dist) * minD; pos.z = obs.z + (dz / dist) * minD; }
  }
  for (const m of movingEntities) {
    const dx = pos.x - m.mesh.position.x, dz = pos.z - m.mesh.position.z, dist = Math.hypot(dx, dz), minD = radius + (m.radius || 0.6);
    if (dist < minD && dist > 0.0001) { pos.x += (dx / dist) * (minD - dist) * 0.5; pos.z += (dz / dist) * (minD - dist) * 0.5; }
  }
}

function animateLimbs(userData, time, speedFactor) {
  if (!userData || !userData.legL) return;
  const swing = Math.sin(time * 9.5 + userData.walkPhase) * 0.65 * speedFactor;
  userData.legL.rotation.x = swing; userData.legR.rotation.x = -swing;
  userData.armL.rotation.x = -swing * 0.85; userData.armR.rotation.x = swing * 0.85;
  if (userData.pivot) userData.pivot.position.y = Math.abs(Math.sin(time * 9.5 + userData.walkPhase)) * 0.08 * speedFactor;
}

function updateSceneFog(viewSize) {
  if (!scene || !scene.fog) return;
  scene.fog.near = Math.max(140, viewSize * 2.4);
  scene.fog.far = Math.max(420, viewSize * 6.5);
}

function checkNearbyStampStation() { // 檢查玩家是否走到五國集章點附近
  if (!gameStarted || !playerState) return null;
  const p = playerState.mesh.position;
  for (const st of stampStations) {
    if (Math.hypot(p.x - st.x, p.z - st.z) <= st.triggerRadius) return st.country;
  }
  return null;
}

function updateScene(time) {
  const dt = Math.min(0.05, Math.max(0.001, (updateScene._last ? time - updateScene._last : 0.016)));
  updateScene._last = time;

  waterMesh.position.y = -1.2 + Math.sin(time * 1.5) * 0.08;
  if (starPoints) starPoints.rotation.y = time * 0.015;

  for (const st of stampStations) {
    st.orb.rotation.y = time * 1.6;
    st.orb.position.y = 2.2 + Math.sin(time * 2.4) * 0.25;
  }

  for (const f of swimmingFish) {
    const d = f.userData; d.angle += d.speed * dt;
    f.position.set(Math.cos(d.angle) * d.orbitR, waterMesh.position.y + d.depth * 0.25, Math.sin(d.angle) * d.orbitR);
    f.lookAt(Math.cos(d.angle + Math.sign(d.speed) * 0.05) * d.orbitR, f.position.y, Math.sin(d.angle + Math.sign(d.speed) * 0.05) * d.orbitR);
    if (d.tail) d.tail.rotation.y = Math.sin(time * 14 + d.phase) * 0.45;
  }
  for (const dk of swimmingDucks) {
    const d = dk.userData; d.angle += d.speed * dt;
    dk.position.set(Math.cos(d.angle) * d.orbitR, waterMesh.position.y + 0.05 + Math.sin(time * 4.5 + d.phase) * 0.06, Math.sin(d.angle) * d.orbitR);
    dk.lookAt(Math.cos(d.angle + Math.sign(d.speed) * 0.05) * d.orbitR, dk.position.y, Math.sin(d.angle + Math.sign(d.speed) * 0.05) * d.orbitR);
  }
  for (const l of floatingLanterns) { l.position.y = l.userData.baseY + Math.sin(time * l.userData.speed + l.userData.phase) * l.userData.amp; }
  for (const b of garlandBulbs) { b.material.emissiveIntensity = 1.0 + Math.sin(time * 4.5 + b.userData.phase) * 0.9; }

  for (const fw of fireworks) {
    fw.timer += dt; if (fw.timer >= fw.cycle) resetFirework(fw);
    if (fw.timer < 1.15) fw.rocket.position.y = fw.origin.y + (fw.timer / 1.15) * fw.burstHeight;
    else {
      fw.rocket.visible = false; const age = fw.timer - 1.15, life = fw.cycle - 1.15, pos = fw.sparks.geometry.attributes.position;
      for (let i = 0; i < fw.sparkVel.length; i++) { const v = fw.sparkVel[i]; pos.setXYZ(i, v.x * age, v.y * age - 4.9 * age * age, v.z * age); }
      pos.needsUpdate = true; fw.sparks.material.opacity = Math.max(0, 1 - age / life);
    }
  }

  for (const fl of flagMeshes) {
    const pos = fl.geometry.attributes.position, base = fl.userData.basePositions, ph = fl.userData.phase;
    for (let i = 0; i < pos.count; i++) {
      const bx = base[i * 3], by = base[i * 3 + 1], f = Math.max(0, (bx + 1.35) / 2.7);
      pos.setXYZ(i, bx, by, Math.sin(time * 5.2 - bx * 2.2 + ph) * 0.24 * f);
    }
    pos.needsUpdate = true;
  }

  for (const dr of fountainDrops) {
    const t = (time * 1.8 + dr.userData.phase) % 1, r = t * 2.1;
    dr.position.set(Math.cos(dr.userData.angle) * r, 2.5 + Math.sin(t * Math.PI) * 1.35 - t * 1.9, Math.sin(dr.userData.angle) * r);
  }

  for (const m of movingEntities) {
    m.progress += m.speed * m.dir;
    if (m.progress >= 1) { m.progress = 1; m.dir = -1; } else if (m.progress <= 0) { m.progress = 0; m.dir = 1; }
    m.mesh.position.lerpVectors(m.start, m.end, m.progress);
    resolveCharacterCollisions(m.mesh.position, m.radius);
    m.mesh.lookAt(m.dir === 1 ? m.end : m.start);
    animateLimbs(m.mesh.userData, time, 1);
    if (m.mesh.userData.pigPet) {
      const back = new THREE.Vector3(0, 0, -1.6).applyQuaternion(m.mesh.quaternion).add(m.mesh.position);
      m.mesh.userData.pigPet.position.lerp(back, 0.08);
      m.mesh.userData.pigPet.lookAt(m.mesh.position);
    }
  }

  if (gameStarted && playerState) {
    let movingFactor = 0;
    if (playerState.waypoints.length > 0) {
      const wp = playerState.waypoints[0];
      const delta = new THREE.Vector3().subVectors(wp, playerState.mesh.position); delta.y = 0;
      if (delta.length() < 0.45) {
        playerState.waypoints.shift();
      } else {
        delta.normalize();
        playerState.mesh.position.addScaledVector(delta, playerState.speed);
        if (!closestPointOnBridge(playerState.mesh.position)) resolveCharacterCollisions(playerState.mesh.position, playerState.radius);
        playerState.mesh.position.copy(clampToWalkableSurface(playerState.mesh.position));
        playerState.mesh.lookAt(wp.x, playerState.mesh.position.y, wp.z);
        movingFactor = 1;
      }
    }
    animateLimbs(playerState.mesh.userData, time, movingFactor);
    const pig = playerState.mesh.userData.pigPet;
    if (pig) {
      const followPos = clampToWalkableSurface(new THREE.Vector3(0, 0, -2.1).applyQuaternion(playerState.mesh.quaternion).add(playerState.mesh.position));
      pig.position.lerp(followPos, 0.1);
      pig.lookAt(playerState.mesh.position.x, pig.position.y, playerState.mesh.position.z);
    }
  }
}