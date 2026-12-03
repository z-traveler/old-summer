/**
 * 《临澧的夏天》阶段一 3D 无线哑光白盒实机（全面对齐 docs/art_direction_bible.md 三联视觉母版）
 * 核心特性：
 *   - 8 张通用手绘哑光无缝贴图 + 零黑描边 3D 低模建筑与家具 + Blender 4.3.2 导出 3D 人物 (.glb)
 *   - 三联母版精确空间拓扑：
 *       母版 1（视角 2 老门由内向外）：暗冷蓝紫堂屋门厅 + 双开铁环老木门 + 门槛暖金光毯与3D红鞭炮筐 + 门外沃场绿田积雨云
 *       母版 2（视角 1 柴火厨房单间）：外露深木梁椽天窗金光柱 + 浮尘粒子 + 右侧红青砖老土灶与跳动灶火 + 左侧老木碗柜 + 单扇右内开后门直望后院柚子树
 *       母版 3（视角 3A 室外望老屋）：独立三开间青瓦挑檐老屋 + 对称双窗 + 左窗下柴火堆 + 左水沟 + 右旁竹篱笆鸡圈 + 禾场晒谷席 + 枣树与老水井 + 积雨云远山
 *   - 四时段冷暖互补电影光影（清晨青蓝 / 正午冷蓝紫 / 黄昏紫罗兰蓝+琥珀橘金 / 夜晚清澈黛蓝+暖黄钨丝灯）
 */
(async function () {
  const DEFAULT_TIME = {
    start_day: 1,
    month: 8,
    start_hour: 12,
    start_minute: 0,
    sleep_warn_minutes: 1290,
    sleep_force_minutes: 1320,
    game_minutes_per_real_second: 1.0
  };

  let timeCfg = DEFAULT_TIME;
  try {
    const res = await fetch('../data/world_config.json');
    if (res.ok) {
      const ext = await res.json();
      if (ext.time) {
        timeCfg = Object.assign({}, DEFAULT_TIME, ext.time);
        // 默认以正午 12:00 开场最直观呈现冷蓝紫暗部与暖金主光的高反差母版光影
        timeCfg.start_hour = 12;
        timeCfg.start_minute = 0;
      }
    }
  } catch (_) {}

  // --- DOM ---
  const canvas = document.getElementById('game-canvas');
  const joyCanvas = document.getElementById('joy-canvas');
  const joyCtx = joyCanvas.getContext('2d');
  const elFade = document.getElementById('scene-fade');
  const elRoomTitle = document.getElementById('room-title');
  const elRoomHint = document.getElementById('room-hint');
  const elCalDate = document.getElementById('cal-date');
  const elCalClock = document.getElementById('cal-clock');
  const elInteractBtn = document.getElementById('interact-btn');
  const elDialogueBox = document.getElementById('dialogue-box');
  const elDialogueText = document.getElementById('dialogue-text');
  const elDialogueTip = document.getElementById('dialogue-tip');
  const btnPause = document.getElementById('btn-pause');

  // --- Three.js 渲染器 ---
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x9ec6d4);
  scene.fog = new THREE.FogExp2(0xa6ced1, 0.008);

  const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.15, 140);

  function onResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    joyCanvas.width = w;
    joyCanvas.height = h;
  }
  window.addEventListener('resize', onResize);
  onResize();

  // --- 全局 8 张手绘哑光贴图库 ---
  const texWood = MatteTextures.oldWood(2, 2);
  const texPlaster = MatteTextures.plasterWall(3, 1);
  const texBrick = MatteTextures.mixedBrick(2, 2);
  const texTile = MatteTextures.roofTile(7, 3);
  const texStone = MatteTextures.stoneFlag(4, 4);
  const texEarth = MatteTextures.earthCourtyard(5, 3);
  const texGrain = MatteTextures.goldenGrain(3, 2);
  const texMeadow = MatteTextures.greenMeadow(7, 7);
  const texSkyHills = MatteTextures.summerSkyHills();
  const texRice = MatteTextures.linelessRiceCluster();

  const matWood = new THREE.MeshStandardMaterial({ map: texWood, roughness: 0.90, metalness: 0 });
  const matDarkWood = new THREE.MeshStandardMaterial({ map: texWood, color: 0xb8a392, roughness: 0.92, metalness: 0 });
  const matPlaster = new THREE.MeshStandardMaterial({ map: texPlaster, roughness: 0.94, metalness: 0 });
  const matStone = new THREE.MeshStandardMaterial({ map: texStone, roughness: 0.92, metalness: 0 });
  const matTile = new THREE.MeshStandardMaterial({ map: texTile, roughness: 0.90, metalness: 0 });
  const matEarth = new THREE.MeshStandardMaterial({ map: texEarth, roughness: 0.95, metalness: 0 });
  const matGrain = new THREE.MeshStandardMaterial({ map: texGrain, roughness: 0.90, metalness: 0 });
  const matMeadow = new THREE.MeshStandardMaterial({ map: texMeadow, roughness: 0.94, metalness: 0 });

  // --- 全局主光（冷暖互补） ---
  const hemiLight = new THREE.HemisphereLight(0x6b94b8, 0x424b54, 0.72);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xfffbf0, 1.95);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 1;
  sunLight.shadow.camera.far = 70;
  const dCam = 25;
  sunLight.shadow.camera.left = -dCam;
  sunLight.shadow.camera.right = dCam;
  sunLight.shadow.camera.top = dCam;
  sunLight.shadow.camera.bottom = -dCam;
  sunLight.shadow.bias = -0.0006;
  scene.add(sunLight);
  scene.add(sunLight.target);

  // --- 场景注册表 ---
  const scenes = {};
  const swayNodes = [];
  let stoveFireLight = null;
  let kitchenDust = null;

  function registerScene(id, meta) {
    const group = new THREE.Group();
    group.visible = false;
    scene.add(group);
    scenes[id] = {
      id,
      group,
      colliders: [],
      walkGround: null,
      bounds: meta.bounds,
      indoor: meta.indoor,
      title: meta.title,
      hint: meta.hint,
      lamps: [],
      portals: [],
      interactables: [],
      camHeight: meta.camHeight || 6.0,
      camDist: meta.camDist || 6.8,
      dimFactor: meta.dimFactor !== undefined ? meta.dimFactor : 1.0
    };
    return scenes[id];
  }

  function addBox(sc, pos, size, colorOrMat, isCollider = false, cast = true, parentOverride = null) {
    const geo = new THREE.BoxGeometry(size[0], size[1], size[2]);
    const mat = (colorOrMat instanceof THREE.Material)
      ? colorOrMat
      : new THREE.MeshStandardMaterial({ color: colorOrMat, roughness: 0.92, metalness: 0.0 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    (parentOverride || sc.group).add(mesh);
    if (isCollider) {
      sc.colliders.push({
        minX: pos[0] - size[0] * 0.5,
        maxX: pos[0] + size[0] * 0.5,
        minZ: pos[2] - size[2] * 0.5,
        maxZ: pos[2] + size[2] * 0.5
      });
    }
    return mesh;
  }

  function addRiceCard(sc, pos, w, h, facePosZ = false, parentOverride = null) {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshStandardMaterial({ map: texRice, transparent: true, alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.92 })
    );
    mesh.position.set(pos[0], h * 0.5, pos[2]);
    if (facePosZ) mesh.rotation.y = Math.PI;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    (parentOverride || sc.group).add(mesh);
    return mesh;
  }

  function addDoorPortal(sc, opts) {
    sc.portals.push(opts);
    const isWE = opts.wallSide === 'W' || opts.wallSide === 'E';
    const mw = isWE ? 0.85 : 1.7;
    const mh = isWE ? 1.55 : 0.85;
    const pad = new THREE.Mesh(
      new THREE.PlaneGeometry(mw, mh),
      new THREE.MeshBasicMaterial({ color: opts.matColor || 0xf4e3b8, transparent: true, opacity: 0.36, side: THREE.DoubleSide })
    );
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(opts.pos[0], 0.06, opts.pos[1]);
    (opts.parent || sc.group).add(pad);

    if (sc.indoor && opts.wallSide !== 'S' && !opts.noDefaultFrame) {
      if (opts.wallSide === 'N') {
        addBox(sc, [opts.pos[0], 1.25, opts.pos[1] - 0.25], [1.6, 2.35, 0.16], 0x1c2230, false, false);
        addBox(sc, [opts.pos[0], 2.45, opts.pos[1] - 0.22], [1.85, 0.20, 0.24], matDarkWood, false, false);
      } else if (opts.wallSide === 'W') {
        addBox(sc, [opts.pos[0] - 0.25, 1.25, opts.pos[1]], [0.16, 2.35, 1.5], 0x1c2230, false, false);
        addBox(sc, [opts.pos[0] - 0.22, 2.45, opts.pos[1]], [0.24, 0.20, 1.75], matDarkWood, false, false);
      } else if (opts.wallSide === 'E') {
        addBox(sc, [opts.pos[0] + 0.25, 1.25, opts.pos[1]], [0.16, 2.35, 1.5], 0x1c2230, false, false);
        addBox(sc, [opts.pos[0] + 0.22, 2.45, opts.pos[1]], [0.24, 0.20, 1.75], matDarkWood, false, false);
      }
    }

    if (opts.label) {
      const labelTex = MatteTextures.warmDoorTag(opts.label);
      const sp = new THREE.Mesh(
        new THREE.PlaneGeometry(1.25, 0.34),
        new THREE.MeshBasicMaterial({ map: labelTex, transparent: true, side: THREE.DoubleSide })
      );
      let lx = opts.pos[0], ly = 2.68, lz = opts.pos[1];
      if (opts.wallSide === 'S') { ly = 0.55; lz = opts.pos[1] - 0.15; }
      else if (opts.wallSide === 'N') { lz = opts.pos[1] - 0.10; }
      else if (opts.wallSide === 'W') { lx = opts.pos[0] + 0.52; }
      else if (opts.wallSide === 'E') { lx = opts.pos[0] - 0.52; }
      sp.position.set(lx, ly, lz);
      (opts.parent || sc.group).add(sp);
    }
  }

  function buildRoomShell(sc, w, d, wallMat, floorMat, lampIntensity = 0.72) {
    const hw = w * 0.5;
    const hd = d * 0.5;
    const h = 3.0;
    const t = 0.28;
    sc.walkGround = addBox(sc, [0, -0.25, 0], [w + 4, 0.5, d + 4], new THREE.MeshBasicMaterial({ visible: false }), false, false);
    addBox(sc, [0, 0.02, 0], [w, 0.04, d], floorMat, false, false);
    addBox(sc, [0, h * 0.5, -hd], [w + t, h, t], wallMat, true);
    addBox(sc, [-hw, h * 0.5, 0], [t, h, d + t], wallMat, true);
    addBox(sc, [hw, h * 0.5, 0], [t, h, d + t], wallMat, true);
    addBox(sc, [0, 0.14, hd], [w + t, 0.28, t], matDarkWood, false, false);

    const lamp = new THREE.PointLight(0xffc56b, lampIntensity, Math.max(w, d) * 2.0, 1.35);
    lamp.position.set(0, 3.1, 0);
    sc.group.add(lamp);
    sc.lamps.push(lamp);
  }

  // =========================================================
  // 场景 1：outdoor（精准融合 母版 1 视角 2“老门由内向外” + 母版 3 视角 3A“室外土路望三开间青瓦老屋” + 视角 3B 水田）
  // =========================================================
  const scOut = registerScene('outdoor', {
    indoor: false,
    title: '室外 · 门前沃场（视角 3）',
    hint: '走上石阶进正门直接回大厅；向下走入水田',
    bounds: { minX: -12.2, maxX: 11.4, minZ: -0.6, maxZ: 22.5 },
    camHeight: 3.4,
    camDist: 14.8
  });

  scOut.walkGround = addBox(scOut, [0, -0.25, 10], [60, 0.5, 64], matMeadow, false, false);

  // --- A. 母版 1：昏暗冷蓝紫堂屋门厅（Z ∈ [-2.4, 2.0]，仅在视角 2“出老屋”时显示！） ---
  const doorwayInteriorGroup = new THREE.Group();
  scOut.group.add(doorwayInteriorGroup);
  addBox(scOut, [0, 0.03, -0.2], [11.6, 0.06, 4.4], matStone, false, false, doorwayInteriorGroup);
  addBox(scOut, [0, 3.15, -0.2], [11.6, 0.25, 4.4], matDarkWood, false, false, doorwayInteriorGroup);
  // 门厅顶深木梁椽
  for (const bx of [-2.4, -1.2, 0, 1.2, 2.4]) {
    addBox(scOut, [bx, 2.98, -0.1], [0.16, 0.20, 4.2], matDarkWood, false, false, doorwayInteriorGroup);
  }
  addBox(scOut, [-5.6, 1.6, -0.2], [0.28, 3.2, 4.4], matPlaster, false, false, doorwayInteriorGroup);
  addBox(scOut, [5.6, 1.6, -0.2], [0.28, 3.2, 4.4], matPlaster, false, false, doorwayInteriorGroup);

  // 两扇向内敞开的厚重老木大门 + 铜铁门环（母版 1 标志元素）
  const ringMat = LowPolyProps.matte('door_ring', 0x3a322d, 0.55);
  for (const side of [-1, 1]) {
    const leaf = new THREE.Group();
    leaf.position.set(side * 1.28, 1.25, 1.48);
    leaf.rotation.y = side * -0.22;
    addBox(scOut, [0, 0, 0], [0.12, 2.42, 1.08], matWood, false, true, leaf);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.018, 6, 14), ringMat);
    ring.position.set(side * -0.07, -0.12, -0.22);
    ring.rotation.y = Math.PI / 2;
    leaf.add(ring);
    doorwayInteriorGroup.add(leaf);
  }

  // 门内斜射暖金阳光块 + 3D 立体艳红鞭炮竹筐 + 右侧老木方桌 + 门框垂挂红鞭炮（对齐母版 1！）
  const doorSunPatch = new THREE.Mesh(
    new THREE.PlaneGeometry(2.65, 1.75),
    new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  doorSunPatch.rotation.x = -Math.PI / 2;
  doorSunPatch.position.set(0.1, 0.07, 1.18);
  doorwayInteriorGroup.add(doorSunPatch);
  LowPolyProps.createFirecrackerBasket(doorwayInteriorGroup, [0.95, 0.06, 1.45]); // 画面左下侧阳光边红鞭炮筐
  LowPolyProps.createWoodTable(doorwayInteriorGroup, [-2.25, 0.06, 0.25], texWood, 0.9); // 右侧老木方桌
  // 门框垂挂一串红鞭炮
  for (let i = 0; i < 6; i++) {
    addBox(scOut, [-1.05, 2.35 - i * 0.12, 1.92], [0.06, 0.09, 0.06], 0xd93829, false, false, doorwayInteriorGroup);
  }
  const doorInnerLamp = new THREE.PointLight(0x526b94, 0.75, 7.5, 1.4); // 门内冷蓝紫补光强化 HDR 对比
  doorInnerLamp.position.set(0, 2.6, -0.4);
  doorwayInteriorGroup.add(doorInnerLamp);

  // --- B. 母版 3：独立单栋三开间青瓦挑檐老屋正立面（无左右偏房） ---
  // 正面三开间泛暖旧白灰墙（Z = 2.0，中央 X ∈ [-1.25, 1.25] 敞开双开老门）
  addBox(scOut, [-3.85, 1.72, 2.0], [5.2, 3.45, 0.36], matPlaster, true);
  addBox(scOut, [3.85, 1.72, 2.0], [5.2, 3.45, 0.36], matPlaster, true);
  addBox(scOut, [0, 3.00, 2.0], [2.52, 0.90, 0.36], matPlaster, false);
  // 底部灰青勒脚墙裙
  addBox(scOut, [-3.85, 0.55, 2.18], [5.22, 1.10, 0.06], 0x86837c, false, false);
  addBox(scOut, [3.85, 0.55, 2.18], [5.22, 1.10, 0.06], 0x86837c, false, false);
  // 深红茶老木大门框 + 高木门槛
  addBox(scOut, [-1.28, 1.32, 2.0], [0.22, 2.64, 0.44], matDarkWood, true);
  addBox(scOut, [1.28, 1.32, 2.0], [0.22, 2.64, 0.44], matDarkWood, true);
  addBox(scOut, [0, 2.58, 2.0], [2.78, 0.22, 0.46], matDarkWood, false);
  addBox(scOut, [0, 0.14, 2.0], [2.50, 0.24, 0.34], matWood, false);

  // 左右对称两扇深木格栅老木窗（严格对齐母版 3）
  for (const wx of [-4.05, 4.05]) {
    addBox(scOut, [wx, 1.88, 2.20], [1.45, 1.22, 0.10], matDarkWood, false);
    addBox(scOut, [wx, 1.88, 2.24], [1.22, 0.98, 0.06], 0x262a35, false, false);
    // 竖木格栅条
    for (const gx of [-0.36, -0.12, 0.12, 0.36]) {
      addBox(scOut, [wx + gx, 1.88, 2.27], [0.05, 0.98, 0.04], matDarkWood, false, false);
    }
    addBox(scOut, [wx, 1.88, 2.27], [1.22, 0.05, 0.04], matDarkWood, false, false);
  }

  // 仅在视角 3A/3B 显示的完整老屋挑檐廊柱、青瓦双坡大顶、柴火堆、左水沟、右竹篱笆鸡圈、枣树水井！
  const houseExteriorGroup = new THREE.Group();
  scOut.group.add(houseExteriorGroup);

  // 老屋左右山墙与后墙
  addBox(scOut, [-6.45, 1.72, -2.0], [0.32, 3.45, 8.2], matPlaster, true, true, houseExteriorGroup);
  addBox(scOut, [6.45, 1.72, -2.0], [0.32, 3.45, 8.2], matPlaster, true, true, houseExteriorGroup);
  addBox(scOut, [0, 1.72, -6.0], [13.2, 3.45, 0.32], matPlaster, true, true, houseExteriorGroup);
  // 宽大红茶木挑檐廊架（两根标志性粗红茶木廊柱 + 青石柱础 + 挑檐横梁！）
  for (const cx of [-2.25, 2.25]) {
    addBox(scOut, [cx, 1.72, 3.25], [0.24, 3.05, 0.24], matWood, true, true, houseExteriorGroup);
    addBox(scOut, [cx, 0.28, 3.25], [0.36, 0.24, 0.36], matStone, false, true, houseExteriorGroup);
  }
  addBox(scOut, [0, 3.18, 3.25], [13.0, 0.24, 0.24], matWood, false, true, houseExteriorGroup);
  // 双坡青瓦垄大屋顶（前坡深深挑出覆盖整个廊下台阶！）
  const slopeFront = new THREE.Mesh(new THREE.BoxGeometry(14.2, 0.26, 6.2), matTile);
  slopeFront.position.set(0, 4.18, 0.72);
  slopeFront.rotation.x = 0.30;
  slopeFront.castShadow = true;
  slopeFront.receiveShadow = true;
  houseExteriorGroup.add(slopeFront);
  const slopeBack = new THREE.Mesh(new THREE.BoxGeometry(14.2, 0.26, 5.4), matTile);
  slopeBack.position.set(0, 4.18, -4.35);
  slopeBack.rotation.x = -0.30;
  slopeBack.castShadow = true;
  slopeBack.receiveShadow = true;
  houseExteriorGroup.add(slopeBack);
  addBox(scOut, [0, 5.05, -2.0], [14.3, 0.30, 0.42], 0x3b4452, false, true, houseExteriorGroup);

  // 正门门洞清澈冷蓝紫深暗空间（对齐母版 3 标志性蓝紫门洞！）
  addBox(scOut, [0, 1.35, 0.9], [3.6, 2.75, 1.9], 0x1f2640, false, false, houseExteriorGroup);
  const doorBlueGlow = new THREE.PointLight(0x4b5da8, 0.8, 3.2, 1.5);
  doorBlueGlow.position.set(0, 1.3, 1.5);
  houseExteriorGroup.add(doorBlueGlow);
  // 室外敞开双木门板（贴门洞两侧）
  addBox(scOut, [-1.52, 1.30, 2.22], [0.55, 2.48, 0.09], matWood, false, true, houseExteriorGroup);
  addBox(scOut, [1.52, 1.30, 2.22], [0.55, 2.48, 0.09], matWood, false, true, houseExteriorGroup);

  // 【母版 3 硬拓扑 1】：贯通石台阶最左（左窗下）码放立体柴火堆！
  LowPolyProps.createFirewoodStack(houseExteriorGroup, [-4.35, 0.20, 2.62], 3.1);
  // 右窗下台阶边一抹艳红辣椒/红鞭炮单点爆点
  addBox(scOut, [2.75, 0.28, 2.72], [1.15, 0.16, 0.58], 0xd93829, false, true, houseExteriorGroup);

  // 【母版 3 硬拓扑 2】：老屋左侧（-X）青草小水沟 + 邻居家老屋院墙远景
  const waterMat = new THREE.MeshStandardMaterial({ color: 0x5c8fa8, roughness: 0.22, metalness: 0.08 });
  addBox(scOut, [-8.9, 0.03, 5.5], [1.55, 0.06, 18.0], waterMat, true, false, houseExteriorGroup);
  addBox(scOut, [-8.05, 0.16, 5.5], [0.24, 0.30, 18.0], matStone, false, true, houseExteriorGroup);
  // 左邻居家白墙青瓦剪影（远景）
  addBox(scOut, [-14.2, 1.5, -1.5], [5.4, 3.0, 5.6], matPlaster, false, true, houseExteriorGroup);
  addBox(scOut, [-14.2, 3.35, -1.5], [5.9, 0.5, 6.2], matTile, false, true, houseExteriorGroup);
  addBox(scOut, [-11.4, 0.9, 2.0], [2.4, 1.8, 0.28], matPlaster, false, true, houseExteriorGroup);

  // 【母版 3 硬拓扑 3】：老屋右侧山墙外侧旁（+X，不侵占老屋正面禾场！）竹篱笆大鸡圈 + 两只 3D 低模小鸡
  LowPolyProps.createBambooFence(houseExteriorGroup, [6.7, 3.6], [11.2, 3.6], 0.85);
  LowPolyProps.createBambooFence(houseExteriorGroup, [11.2, 3.6], [11.2, -3.5], 0.85);
  LowPolyProps.createBambooFence(houseExteriorGroup, [6.7, -3.5], [11.2, -3.5], 0.85);
  LowPolyProps.createChicken3D(houseExteriorGroup, [8.1, 0.02, 1.6], 0.6);
  LowPolyProps.createChicken3D(houseExteriorGroup, [9.3, 0.02, 0.8], -1.1);
  // 右后方葱郁树林剪影
  LowPolyProps.createFruitTree(houseExteriorGroup, [9.2, 0, -5.8], 1.55, 0x7cb64a);
  LowPolyProps.createFruitTree(houseExteriorGroup, [5.8, 0, -7.2], 1.45, 0x6ea844);

  // 【母版 3 硬拓扑 4】：禾场右下近土路为枣树，枣树后方为青石老水井 + 红茶木水桶！
  LowPolyProps.createStoneWell(houseExteriorGroup, [6.85, 0.03, 7.65], texStone, texWood);
  LowPolyProps.createFruitTree(houseExteriorGroup, [8.65, 0.03, 9.55], 1.15, 0xa8c644);

  // 屋后远山 + 大朵盛夏积雨云背景幕（面向视角 3A 相机 -Z 处）
  const backSkyHills = new THREE.Mesh(
    new THREE.PlaneGeometry(76, 26),
    new THREE.MeshBasicMaterial({ map: texSkyHills, side: THREE.DoubleSide })
  );
  backSkyHills.position.set(0, 11.2, -26.0);
  houseExteriorGroup.add(backSkyHills);

  // --- C. 贯通石台阶、暖灰禾场（沃场）、偏左卷边竹席晒谷、横向土路与绿油油水田 ---
  addBox(scOut, [0, 0.10, 2.95], [13.0, 0.22, 1.95], matStone, false, true);
  addBox(scOut, [0, 0.05, 4.05], [2.6, 0.12, 0.42], matStone, false, true); // 正门前出挑踏步

  // 宽阔暖灰沃场
  addBox(scOut, [0.4, 0.015, 7.25], [16.8, 0.03, 6.8], matEarth, false, false);
  // 禾场偏左卷边竹席金黄晒谷堆（母版 3 偏左 10% 色彩爆点！）
  addBox(scOut, [-3.65, 0.05, 7.2], [4.6, 0.06, 3.0], matGrain, false, true);
  addBox(scOut, [-5.98, 0.11, 7.2], [0.16, 0.16, 3.05], 0xc49c56, false, true); // 竹席卷边
  addBox(scOut, [-1.32, 0.11, 7.2], [0.16, 0.16, 3.05], 0xc49c56, false, true);

  // 禾场前接横向暖褐泥土路 + 低矮路缘石块
  addBox(scOut, [0, 0.012, 11.4], [30.0, 0.025, 2.4], 0xa59277, false, false);
  for (const sx of [-6.5, -4.2, -1.8, 1.8, 4.2, 6.2]) {
    addBox(scOut, [sx, 0.08, 10.55], [0.85, 0.16, 0.24], matStone, false, true);
  }

  // 门外连片高饱和绿油油水田 + 蜿蜒泥巴田埂（视角 2 和视角 3B 的盛夏水田！）
  const paddyMat = new THREE.MeshStandardMaterial({ map: MatteTextures.greenMeadow(5, 5), color: 0xbef592, roughness: 0.78 });
  addBox(scOut, [-7.2, 0.02, 19.6], [12.6, 0.04, 14.0], paddyMat, false, false);
  addBox(scOut, [7.2, 0.02, 19.6], [12.6, 0.04, 14.0], paddyMat, false, false);
  addBox(scOut, [0, 0.05, 19.6], [1.65, 0.08, 14.2], matEarth, false, false);

  // 门前远方盛夏积雨云远山背景（面向 +Z 方向的视角 2 老门望出去 & 视角 3B 水田！）
  const frontSkyHills = new THREE.Mesh(
    new THREE.PlaneGeometry(66, 24),
    new THREE.MeshBasicMaterial({ map: texSkyHills, side: THREE.DoubleSide })
  );
  frontSkyHills.position.set(0, 10.5, 31.0);
  frontSkyHills.rotation.y = Math.PI;
  scOut.group.add(frontSkyHills);

  // 无线水彩稻穗群
  for (const rz of [13.2, 14.8, 16.4, 18.2, 20.0, 21.8, 23.4]) {
    for (const rx of [-11.2, -8.8, -6.4, -4.0, -2.0, 2.0, 4.0, 6.4, 8.8, 11.2]) {
      const sp = addRiceCard(scOut, [rx + Math.sin(rz * 1.7 + rx) * 0.45, 0, rz], 1.45, 1.22, true);
      swayNodes.push({ mesh: sp, phase: rx * 0.6 + rz * 0.4 });
    }
  }

  scOut.interactables.push(
    { id: 'grain_pile', label: '沃场晒谷席', pos: [-3.65, 7.2], radius: 2.6, lines: ['卷边竹席上摊着金黄稻谷，散发着盛夏晒热的稻草香。（阶段二接入晒谷与雷雨抢收）'] },
    { id: 'stone_well', label: '老水井与枣树', pos: [6.85, 7.65], radius: 2.5, lines: ['枣树阴凉后面的青石老水井，夏天打一桶井水能把西瓜冰得透心凉。'] },
    { id: 'firewood', label: '窗下柴火堆', pos: [-4.35, 3.0], radius: 2.2, lines: ['左窗下码得整整齐齐的干柴火，是爷爷一捆一捆砍回来留着给厨房大灶烧的。'] }
  );

  // =========================================================
  // 场景 1B：backyard（后门独立无遮挡鸡圈与柚子树 · 3D 无线哑光版）
  // =========================================================
  const scBackyard = registerScene('backyard', {
    indoor: false,
    title: '室外 · 后门鸡圈与柚子树',
    hint: '独立后院无遮挡；大柚子树挂满青柚子，几只鸡在树下刨土，南面后门回柴火厨房',
    bounds: { minX: -6.0, maxX: 6.0, minZ: -5.2, maxZ: 3.3 },
    camHeight: 5.8,
    camDist: 7.8
  });
  scBackyard.walkGround = addBox(scBackyard, [0, -0.25, -2.0], [36, 0.5, 32], matMeadow, false, false);
  addBox(scBackyard, [0, 0.02, -1.0], [12.8, 0.04, 9.0], matEarth, false, false);
  LowPolyProps.createBambooFence(scBackyard.group, [-6.3, 3.4], [-6.3, -5.5], 0.92);
  LowPolyProps.createBambooFence(scBackyard.group, [6.3, 3.4], [6.3, -5.5], 0.92);
  LowPolyProps.createBambooFence(scBackyard.group, [-6.3, -5.5], [6.3, -5.5], 0.92);
  addBox(scBackyard, [0.0, 0.12, 3.55], [12.8, 0.24, 0.24], matStone, false, false);
  addBox(scBackyard, [0.0, 0.15, 3.55], [1.9, 0.26, 0.34], matWood, false, false);
  const bySky = new THREE.Mesh(new THREE.PlaneGeometry(46, 18), new THREE.MeshBasicMaterial({ map: texSkyHills }));
  bySky.position.set(0, 7.6, -18.5);
  scBackyard.group.add(bySky);

  LowPolyProps.createFruitTree(scBackyard.group, [-2.2, 0.03, -2.5], 1.25, 0xaec947);
  LowPolyProps.createChicken3D(scBackyard.group, [1.4, 0.03, -1.7], 0.5);
  LowPolyProps.createChicken3D(scBackyard.group, [2.6, 0.03, -2.9], -1.2);
  LowPolyProps.createChicken3D(scBackyard.group, [0.3, 0.03, -3.2], 2.1);

  addDoorPortal(scBackyard, { pos: [0.0, 3.05], radius: 0.95, to: 'kitchen', spawn: [-1.2, -1.9], label: '↓ 回柴火厨房', matColor: 0xf4e3b8, wallSide: 'S' });
  scBackyard.interactables.push(
    { id: 'pomelo_tree', label: '老柚子树与鸡圈', pos: [-2.2, -2.5], radius: 2.7, lines: ['厨房后门外的老柚子树，枝头挂满圆滚滚的青柚子，三只鸡在树下刨土。'] }
  );

  // =========================================================
  // 场景 2：hall（视角 1 · 正方形大厅单间 · 3D 无线哑光版）
  // =========================================================
  const scHall = registerScene('hall', {
    indoor: true,
    title: '室内 · 正方形大厅（视角 1）',
    hint: '动森式单间视角；南面出老门体验“由内向外”母版 1，左/右/北五门切入各房间',
    bounds: { minX: -3.5, maxX: 3.5, minZ: -3.5, maxZ: 3.6 },
    camHeight: 7.0,
    camDist: 8.6,
    dimFactor: 0.95
  });
  buildRoomShell(scHall, 7.6, 7.6, matPlaster, matStone, 0.62);

  addBox(scHall, [0, 0.08, 3.8], [2.4, 0.16, 0.34], matWood, false, false);
  const doorLightRugMat = new THREE.MeshBasicMaterial({ color: 0xffd98a, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false });
  const doorLightRug = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 3.5), doorLightRugMat);
  doorLightRug.rotation.x = -Math.PI / 2;
  doorLightRug.position.set(0.0, 0.055, 2.0);
  scHall.group.add(doorLightRug);

  const doorBounceLight = new THREE.SpotLight(0xffe7b3, 2.2, 11.0, Math.PI / 3.0, 0.6, 1.2);
  doorBounceLight.position.set(0.0, 2.5, 4.8);
  const doorBounceTarget = new THREE.Object3D();
  doorBounceTarget.position.set(0.0, 0.0, -1.0);
  scHall.group.add(doorBounceLight);
  scHall.group.add(doorBounceTarget);
  doorBounceLight.target = doorBounceTarget;

  addDoorPortal(scHall, { pos: [0.0, 3.35], radius: 0.78, to: 'outdoor', spawn: [0.0, 1.05], outdoorCam: 'doorway_out', label: '↓ 出老门', matColor: 0xe6f2b5, wallSide: 'S' });
  addDoorPortal(scHall, { pos: [-3.3, 1.3], radius: 0.85, to: 'bedroom', spawn: [2.1, 0.4], label: '← 卧室', wallSide: 'W' });
  addDoorPortal(scHall, { pos: [-3.3, -1.6], radius: 0.85, to: 'pesticide_room', spawn: [1.8, 0.2], label: '← 农药农具房', wallSide: 'W' });
  addDoorPortal(scHall, { pos: [-0.6, -3.3], radius: 0.9, to: 'kitchen', spawn: [-0.4, 2.0], label: '↑ 柴火厨房', wallSide: 'N' });
  addDoorPortal(scHall, { pos: [3.3, 1.3], radius: 0.85, to: 'tool_room', spawn: [-2.1, 0.4], label: '农具房 →', wallSide: 'E' });
  addDoorPortal(scHall, { pos: [3.3, -1.6], radius: 0.85, to: 'bath_chicken', spawn: [-1.8, 0.2], label: '澡房鸡窝 →', wallSide: 'E' });

  LowPolyProps.createWoodTable(scHall.group, [0.1, 0.02, -1.0], texWood, 1.1);
  LowPolyProps.createFirecrackerBasket(scHall.group, [0.55, 0.02, 1.05]);

  scHall.interactables.push(
    { id: 'grandma', label: '奶奶（扎鞭炮）', pos: [1.5, 0.7], radius: 1.9, lines: ['奶奶：大热天刚回来莫到处乱跑咯，把汗擦干！', '奶奶：你爷爷在右边农具房里，去右边前门找他拿虫网，中午回大厅帮我搭把手扎几盘鞭炮。'] },
    { id: 'firecracker_basket', label: '红鞭炮筐', pos: [0.55, 1.05], radius: 1.6, lines: ['竹筐里满满一筐大红色鞭炮纸筒，暗冷老屋里最扎眼的一抹朱红。（阶段二接入扎鞭炮小游戏）'] }
  );

  // =========================================================
  // 场景 3：kitchen（母版 2 精确还原：深木梁椽天窗金光柱 + 右侧红青砖土灶 + 左侧老木碗柜 + 单扇右内开后门望后院柚子树！）
  // =========================================================
  const scKitchen = registerScene('kitchen', {
    indoor: true,
    title: '室内 · 柴火厨房（母版 2）',
    hint: '深木梁椽天窗金光柱、右侧红青砖老土灶、左侧木碗柜、远墙偏左单扇右内开后门望柚子树',
    bounds: { minX: -3.2, maxX: 3.1, minZ: -3.1, maxZ: 3.1 },
    camHeight: 4.1,
    camDist: 6.9,
    dimFactor: 0.72
  });

  // 独立建厨房外壳：北墙偏左开真正敞开的后门洞，门外直接做阳光后院透景（母版 2 核心视觉！）
  scKitchen.walkGround = addBox(scKitchen, [0, -0.25, 0], [10, 0.5, 10], new THREE.MeshBasicMaterial({ visible: false }), false, false);
  addBox(scKitchen, [0, 0.02, 0], [7.2, 0.04, 6.8], matStone, false, false); // 青石板地
  // 左右实墙 + 南边低门槛
  addBox(scKitchen, [-3.6, 1.8, 0], [0.28, 3.6, 7.0], matPlaster, true);
  addBox(scKitchen, [3.6, 1.8, 0], [0.28, 3.6, 7.0], matPlaster, true);
  addBox(scKitchen, [0, 0.14, 3.4], [7.4, 0.28, 0.28], matDarkWood, false, false);
  // 北墙（Z = -3.4）偏左开后门洞 X ∈ [-2.05, -0.65]（紧靠左侧木碗柜旁！）
  addBox(scKitchen, [-2.85, 1.8, -3.4], [1.65, 3.6, 0.28], matPlaster, true);
  addBox(scKitchen, [1.50, 1.8, -3.4], [4.35, 3.6, 0.28], matPlaster, true);
  addBox(scKitchen, [-1.35, 3.05, -3.4], [1.45, 1.15, 0.28], matPlaster, false);
  // 普通单扇右内开木后门（门框 + 单扇木门向右内侧敞开！）
  addBox(scKitchen, [-2.08, 1.25, -3.38], [0.14, 2.48, 0.34], matDarkWood, false);
  addBox(scKitchen, [-0.62, 1.25, -3.38], [0.14, 2.48, 0.34], matDarkWood, false);
  addBox(scKitchen, [-1.35, 2.48, -3.38], [1.60, 0.16, 0.36], matDarkWood, false);
  const openBackDoorLeaf = new THREE.Mesh(new THREE.BoxGeometry(0.10, 2.38, 1.22), matWood);
  openBackDoorLeaf.position.set(-0.56, 1.22, -2.75);
  openBackDoorLeaf.rotation.y = -0.18; // 右内开！
  openBackDoorLeaf.castShadow = true;
  scKitchen.group.add(openBackDoorLeaf);

  // 透过敞开后门直接望见的阳光后院透景（亮暖石板 + 2 只小鸡 + 挂青柚子的大柚子树 + 晴空远山！）
  const kYardPreview = new THREE.Group();
  scKitchen.group.add(kYardPreview);
  addBox(scKitchen, [-1.35, 0.02, -5.6], [5.2, 0.04, 4.2], new THREE.MeshBasicMaterial({ map: texEarth }), false, false, kYardPreview);
  const kSkyCard = new THREE.Mesh(new THREE.PlaneGeometry(11.0, 6.2), new THREE.MeshBasicMaterial({ map: texSkyHills }));
  kSkyCard.position.set(-1.35, 2.6, -8.8);
  kYardPreview.add(kSkyCard);
  LowPolyProps.createFruitTree(kYardPreview, [-0.45, 0.04, -5.8], 0.92, 0xb8d448);
  LowPolyProps.createChicken3D(kYardPreview, [-1.65, 0.04, -4.7], 0.6);
  LowPolyProps.createChicken3D(kYardPreview, [-1.05, 0.04, -4.9], -0.8);
  const kBackDoorLight = new THREE.SpotLight(0xfff4d2, 2.4, 8.0, Math.PI / 3.2, 0.6, 1.4);
  kBackDoorLight.position.set(-1.35, 2.2, -4.6);
  const kBackTarget = new THREE.Object3D();
  kBackTarget.position.set(-1.35, 0.0, -1.6);
  scKitchen.group.add(kBackDoorLight);
  scKitchen.group.add(kBackTarget);
  kBackDoorLight.target = kBackTarget;

  // 外露深红茶木梁椽斜坡屋顶骨架 + 中央方形亮瓦天窗（母版 2 灵魂结构！）
  for (const bx of [-3.2, -1.8, -0.4, 1.0, 2.4]) {
    const rafter = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.18, 6.4), matDarkWood);
    rafter.position.set(bx, 3.65, -0.6);
    rafter.rotation.x = 0.14;
    scKitchen.group.add(rafter);
  }
  addBox(scKitchen, [0, 3.42, -2.5], [7.2, 0.22, 0.22], matDarkWood, false, false);
  addBox(scKitchen, [0, 3.72, -0.5], [7.2, 0.22, 0.22], matDarkWood, false, false);
  // 方形发亮天窗开口
  const skylightGlassMat = new THREE.MeshBasicMaterial({ color: 0xfff8de, side: THREE.DoubleSide });
  const skylightGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 1.18), skylightGlassMat);
  skylightGlass.position.set(0.35, 3.75, -0.95);
  skylightGlass.rotation.x = Math.PI / 2 + 0.14;
  scKitchen.group.add(skylightGlass);

  // 两层手绘加色暖金体积光柱 + 锐利方形暖金地面光斑 + 飘动浮尘微粒（Art Bible 规范：零 Raymarching 性能负担）
  const beamMatOuter = new THREE.MeshBasicMaterial({ color: 0xffe49c, transparent: true, opacity: 0.15, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false });
  const beamMatInner = new THREE.MeshBasicMaterial({ color: 0xfff3c4, transparent: true, opacity: 0.20, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false });
  const skylightBeam = new THREE.Group();
  const outerCone = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 1.38, 4.1, 4, 1, true), beamMatOuter);
  const innerCone = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 1.05, 4.1, 4, 1, true), beamMatInner);
  outerCone.rotation.y = Math.PI / 4;
  innerCone.rotation.y = Math.PI / 4;
  skylightBeam.add(outerCone, innerCone);
  skylightBeam.position.set(-0.05, 1.92, -0.35);
  skylightBeam.rotation.z = 0.20;
  skylightBeam.rotation.x = 0.16;
  scKitchen.group.add(skylightBeam);

  const skylightPatchMat = new THREE.MeshBasicMaterial({ color: 0xffd578, transparent: true, opacity: 0.62, blending: THREE.AdditiveBlending, depthWrite: false });
  const skylightPatch = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 1.55), skylightPatchMat);
  skylightPatch.rotation.x = -Math.PI / 2;
  skylightPatch.position.set(-0.35, 0.06, 0.25);
  scKitchen.group.add(skylightPatch);

  // 光柱里的轻浮尘粒子
  const dustGeo = new THREE.BufferGeometry();
  const dustPos = new Float32Array(42 * 3);
  for (let i = 0; i < 42; i++) {
    dustPos[i * 3 + 0] = -0.3 + (Math.random() - 0.5) * 1.3;
    dustPos[i * 3 + 1] = 0.3 + Math.random() * 3.1;
    dustPos[i * 3 + 2] = -0.2 + (Math.random() - 0.5) * 1.3;
  }
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  kitchenDust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: 0xfff1be, size: 0.055, transparent: true, opacity: 0.65, blending: THREE.AdditiveBlending }));
  scKitchen.group.add(kitchenDust);

  // 厨房暖灯（夜晚点亮）
  const kLamp = new THREE.PointLight(0xffc56b, 0.45, 9.5, 1.4);
  kLamp.position.set(0.2, 3.0, 0.4);
  scKitchen.group.add(kLamp);
  scKitchen.lamps.push(kLamp);

  // 【母版 2 精确家具布置】：
  // 1) 右侧中景红青砖老土灶（灶膛朝右下前景 + 跳动灶火 + 烧火小凳）+ 右侧近景柴火堆
  const stoveObj = LowPolyProps.createEarthStove(scKitchen.group, [2.45, 0.04, 0.25], texBrick, texStone, texWood);
  stoveFireLight = stoveObj.fireLight;
  LowPolyProps.createFirewoodStack(scKitchen.group, [2.55, 0.04, 2.35], 1.1);
  // 2) 右侧远角水泥洗碗池
  LowPolyProps.createStoneSink(scKitchen.group, [2.45, 0.04, -2.55], texStone);
  // 3) 左侧靠左墙深红茶老木碗柜 + 左近景小木桌
  LowPolyProps.createWoodCupboard(scKitchen.group, [-3.02, 0.04, -1.65], texWood);
  LowPolyProps.createWoodTable(scKitchen.group, [-2.75, 0.04, 1.25], texWood, 0.78);

  addDoorPortal(scKitchen, { pos: [-0.4, 3.05], radius: 0.85, to: 'hall', spawn: [-0.6, -2.2], label: '↓ 回大厅', wallSide: 'S' });
  addDoorPortal(scKitchen, { pos: [-1.35, -3.05], radius: 0.85, to: 'backyard', spawn: [0.0, 1.9], label: '↑ 后门鸡圈', matColor: 0xe6f2b5, wallSide: 'N', noDefaultFrame: true });
  scKitchen.interactables.push(
    { id: 'stove', label: '红青砖老土灶', pos: [1.55, 0.55], radius: 2.2, lines: ['红青砖砌的老土灶，灶膛橘火跳着，头顶天窗正斜打下一束暖金光柱。奶奶每天在这炒着卖相一言难尽的菜。'] },
    { id: 'cupboard', label: '老木碗柜', pos: [-2.4, -1.65], radius: 1.9, lines: ['深红茶老木碗柜，纱窗格子门里放着碗筷和奶奶舍不得扔的旧搪瓷盆。'] }
  );

  // =========================================================
  // 场景 4～7：卧室、农药房、右农具房、右上澡房（全部升级为 3D 无线哑光家具）
  // =========================================================
  const scBed = registerScene('bedroom', {
    indoor: true, title: '室内 · 左边卧室（视角 1）',
    hint: '两张老木床，中间前面摆着夏天睡的凉席床；右边门回大厅',
    bounds: { minX: -3.1, maxX: 3.1, minZ: -2.7, maxZ: 2.7 },
    camHeight: 5.8, camDist: 6.8, dimFactor: 0.85
  });
  buildRoomShell(scBed, 6.8, 6.0, matPlaster, matStone, 0.65);
  addDoorPortal(scBed, { pos: [2.9, 0.4], radius: 0.85, to: 'hall', spawn: [-2.3, 1.3], label: '回大厅 →', wallSide: 'E' });
  LowPolyProps.createBed3D(scBed.group, [-1.85, 0.04, -1.45], texWood, false);
  LowPolyProps.createBed3D(scBed.group, [0.45, 0.04, -1.45], texWood, false);
  LowPolyProps.createBed3D(scBed.group, [-0.65, 0.04, 1.05], texWood, true);
  LowPolyProps.createWoodCupboard(scBed.group, [-2.95, 0.04, 0.95], texWood);
  scBed.interactables.push(
    { id: 'cool_bed', label: '凉席床', pos: [-0.65, 1.05], radius: 2.0, lines: ['摆在两张老木床前面的凉席床，睡上去凉丝丝的。（阶段二接入写《暑假手账》与睡觉存档）'] },
    { id: 'old_cabinet', label: '老木柜', pos: [-2.3, 0.95], radius: 1.8, lines: ['老木柜抽屉缝里好像夹着一张发黄的黑白照片。（阶段二接入擦灰翻旧物特写）'] }
  );

  const scPest = registerScene('pesticide_room', {
    indoor: true, title: '室内 · 左上角农药与农具房（视角 1）',
    hint: '昏暗杂物间，大人叮嘱莫乱碰农药瓶；右边门回大厅',
    bounds: { minX: -2.6, maxX: 2.6, minZ: -2.4, maxZ: 2.4 },
    camHeight: 5.6, camDist: 6.2, dimFactor: 0.62
  });
  buildRoomShell(scPest, 5.8, 5.4, matPlaster, matStone, 0.42);
  addDoorPortal(scPest, { pos: [2.4, 0.2], radius: 0.85, to: 'hall', spawn: [-2.3, -1.6], label: '回大厅 →', wallSide: 'E' });
  LowPolyProps.createWoodCupboard(scPest.group, [-2.3, 0.04, -1.2], texWood);
  LowPolyProps.createFirewoodStack(scPest.group, [0.4, 0.04, -1.8], 1.6);
  scPest.interactables.push(
    { id: 'pest_shelf', label: '旧农具与杂物箱', pos: [-1.5, -1.2], radius: 2.0, lines: ['昏暗木柜旁压着一只旧布袋，里面有奶奶当年在鞭炮厂的旧物。（阶段二接入翻旧物）'] }
  );

  const scTool = registerScene('tool_room', {
    indoor: true, title: '室内 · 右边农具房（视角 1）',
    hint: '大厅右侧独立房间，爷爷在里面修农具；左边门回大厅',
    bounds: { minX: -2.9, maxX: 2.9, minZ: -2.6, maxZ: 2.6 },
    camHeight: 5.8, camDist: 6.8, dimFactor: 0.88
  });
  buildRoomShell(scTool, 6.4, 5.8, matPlaster, matStone, 0.65);
  addDoorPortal(scTool, { pos: [-2.7, 0.4], radius: 0.85, to: 'hall', spawn: [2.3, 1.3], label: '← 回大厅', wallSide: 'W' });
  LowPolyProps.createWoodTable(scTool.group, [1.8, 0.04, -1.5], texWood, 0.95);
  LowPolyProps.createFirewoodStack(scTool.group, [-0.5, 0.04, -2.0], 1.8);
  scTool.interactables.push(
    { id: 'grandpa', label: '爷爷（修农具）', pos: [0.4, -0.2], radius: 2.1, lines: ['爷爷：（温和地笑了笑，手里的蒲扇轻轻摇着）回来啦，坐火车累不累？', '爷爷：捉虫网和竹钓竿都放在架子上了，想去沃场水田抓虫就拿去。'] }
  );

  const scBath = registerScene('bath_chicken', {
    indoor: true, title: '室内 · 右上角澡房兼鸡窝（视角 1）',
    hint: '冲凉的大木盆，角落里也是晚上鸡睡觉的地方；左边门回大厅',
    bounds: { minX: -2.6, maxX: 2.6, minZ: -2.4, maxZ: 2.4 },
    camHeight: 5.6, camDist: 6.2, dimFactor: 0.78
  });
  buildRoomShell(scBath, 5.8, 5.4, matPlaster, matStone, 0.55);
  addDoorPortal(scBath, { pos: [-2.4, 0.2], radius: 0.85, to: 'hall', spawn: [2.3, -1.6], label: '← 回大厅', wallSide: 'W' });
  // 3D 大木澡盆 + 角落两只 3D 小鸡
  const bathTub = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.56, 0.62, 16), matWood);
  bathTub.position.set(1.15, 0.34, -1.15);
  bathTub.castShadow = true;
  scBath.group.add(bathTub);
  LowPolyProps.createChicken3D(scBath.group, [-0.6, 0.04, -1.5], 0.8);
  LowPolyProps.createChicken3D(scBath.group, [0.1, 0.04, -1.8], -0.4);
  scBath.interactables.push(
    { id: 'bath_tub', label: '澡房木盆与鸡窝', pos: [0.8, -1.1], radius: 2.0, lines: ['傍晚疯跑一身汗和泥巴后冲凉的地方，角落里还窝着两只打盹的鸡。'] }
  );

  // =========================================================
  // 主角容器 + Blender 4.3.2 导出 3D 人物 (.glb) 加载
  // =========================================================
  const playerGroup = new THREE.Group();
  playerGroup.position.set(0.0, 0.0, 1.35);
  scene.add(playerGroup);

  const char3D = { player: null, grandma: null, grandpa: null };
  function collectCharJoints(root) {
    const j = {};
    root.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
        if (o.isSkinnedMesh) o.frustumCulled = false;
      }
      if (['BodyPivot', 'Head', 'Arm_L', 'Arm_R', 'Leg_L', 'Leg_R', 'PalmFan'].includes(o.name)) {
        j[o.name] = { node: o, basePos: o.position.clone(), baseRot: o.rotation.clone() };
      }
    });
    return j;
  }

  function playCharClip(ch, name, fade = 0.18) {
    if (!ch || !ch.mixer || !ch.actions) return;
    const next = ch.actions[name] || ch.actions.Idle || Object.values(ch.actions)[0];
    if (!next || ch.activeAction === next) return;
    next.reset().setEffectiveTimeScale(1).setEffectiveWeight(1).play();
    if (ch.activeAction) {
      ch.activeAction.crossFadeTo(next, fade, false);
    }
    ch.activeAction = next;
  }

  if (typeof THREE.GLTFLoader === 'function') {
    const gltfLoader = new THREE.GLTFLoader();
    gltfLoader.load('../assets/models/characters/girl.glb', (gltf) => {
      const m = gltf.scene;
      playerGroup.add(m);
      let mixer = null, actions = null;
      if (gltf.animations && gltf.animations.length > 0) {
        mixer = new THREE.AnimationMixer(m);
        actions = {};
        for (const clip of gltf.animations) {
          actions[clip.name] = mixer.clipAction(clip);
        }
      }
      char3D.player = { root: m, joints: collectCharJoints(m), yaw: 0, mixer, actions, activeAction: null };
      if (mixer) playCharClip(char3D.player, 'Idle', 0.01);
    });
    gltfLoader.load('../assets/models/characters/grandma.glb', (gltf) => {
      const m = gltf.scene;
      m.position.set(1.5, 0.04, 0.7);
      m.rotation.y = -0.35;
      scHall.group.add(m);
      char3D.grandma = { root: m, joints: collectCharJoints(m) };
    });
    gltfLoader.load('../assets/models/characters/grandpa.glb', (gltf) => {
      const m = gltf.scene;
      m.position.set(0.4, 0.04, -0.2);
      m.rotation.y = -0.25;
      scTool.group.add(m);
      char3D.grandpa = { root: m, joints: collectCharJoints(m) };
    });
  }

  const flashlight = new THREE.SpotLight(0xffd68a, 0, 13, Math.PI / 5.2, 0.5, 1.2);
  flashlight.position.set(0, 0.95, 0);
  const flashTarget = new THREE.Object3D();
  flashTarget.position.set(0, 0.2, 3.0);
  playerGroup.add(flashlight);
  playerGroup.add(flashTarget);
  flashlight.target = flashTarget;

  const clickMarker = new THREE.Mesh(
    new THREE.RingGeometry(0.24, 0.34, 28),
    new THREE.MeshBasicMaterial({ color: 0x5a4435, transparent: true, opacity: 0.6, side: THREE.DoubleSide })
  );
  clickMarker.rotation.x = -Math.PI / 2;
  clickMarker.position.y = 0.08;
  clickMarker.visible = false;
  scene.add(clickMarker);

  // --- 游戏状态 ---
  const state = {
    currentSceneId: 'hall',
    outdoorCamMode: 'yard_house',
    transitioning: false,
    doorCooldown: 0,
    month: timeCfg.month || 8,
    day: timeCfg.start_day || 1,
    minutes: (timeCfg.start_hour || 12) * 60 + (timeCfg.start_minute || 0),
    rate: timeCfg.game_minutes_per_real_second || 1.0,
    timeScale: 1.0,
    paused: false,
    bobT: 0,
    moveAngle: 0,
    clickTarget: null,
    joyVec: new THREE.Vector2(0, 0),
    keys: {},
    latchedBasis: null,
    nearby: null,
    dialogueLines: [],
    dialogueIdx: 0,
    dialogueOpen: false,
    sleepWarned: false
  };

  function getActiveScene() { return scenes[state.currentSceneId]; }

  function getCameraBasisXZ() {
    const fwd = new THREE.Vector3();
    camera.getWorldDirection(fwd);
    fwd.y = 0;
    if (fwd.lengthSq() < 0.0001) fwd.set(0, 0, -1);
    fwd.normalize();
    const right = new THREE.Vector3(-fwd.z, 0, fwd.x).normalize();
    return { fwd, right };
  }

  function snapCameraToDesired() {
    const desired = getCamDesired();
    camera.position.copy(desired.pos);
    camera.lookAt(desired.look);
  }

  function applySceneVisibility() {
    for (const id of Object.keys(scenes)) {
      scenes[id].group.visible = (id === state.currentSceneId);
    }
    if (state.currentSceneId === 'outdoor') {
      const inDoorway = state.outdoorCamMode === 'doorway_out';
      doorwayInteriorGroup.visible = inDoorway;
      houseExteriorGroup.visible = !inDoorway;
    }
    const sc = getActiveScene();
    if (sc.indoor || state.currentSceneId === 'backyard') {
      elRoomTitle.textContent = sc.title;
      elRoomHint.textContent = sc.hint;
    }
    updateLighting();
  }

  function switchOutdoorCameraMode(newMode) {
    if (state.outdoorCamMode === newMode) return;
    if (hasActiveDirectionalInput()) state.latchedBasis = getCameraBasisXZ();
    state.outdoorCamMode = newMode;
    state.clickTarget = null;
    clickMarker.visible = false;
    applySceneVisibility();
    snapCameraToDesired();
  }

  function triggerSceneTransition(targetId, spawnXZ, outdoorCamOverride = null) {
    if (state.transitioning || !scenes[targetId]) return;
    state.transitioning = true;
    state.clickTarget = null;
    clickMarker.visible = false;
    state.joyVec.set(0, 0);
    state.latchedBasis = null;
    elFade.classList.add('active');

    setTimeout(() => {
      state.currentSceneId = targetId;
      if (targetId === 'outdoor' && outdoorCamOverride) {
        state.outdoorCamMode = outdoorCamOverride;
      }
      playerGroup.position.set(spawnXZ[0], 0.04, spawnXZ[1]);
      applySceneVisibility();
      snapCameraToDesired();
      checkWorldInteractions();

      setTimeout(() => {
        elFade.classList.remove('active');
        state.transitioning = false;
        state.doorCooldown = 0.75;
      }, 80);
    }, 240);
  }

  // --- Art Bible 四时段冷暖互补电影光影矩阵 ---
  const cA = new THREE.Color();
  const cB = new THREE.Color();
  function lerpColor(hexA, hexB, t) {
    return cA.setHex(hexA).lerp(cB.setHex(hexB), t).clone();
  }

  function updateLighting() {
    const sc = getActiveScene();
    const hour = state.minutes / 60.0;
    const dayT = Math.max(0, Math.min(1, (hour - 6.0) / 13.0));
    const elev = Math.sin(dayT * Math.PI);
    const sunX = 24 * Math.cos(dayT * Math.PI);
    const sunY = Math.max(5.0, 26 * elev);
    const sunZ = 12 + 6 * (1 - elev);
    sunLight.position.set(sunX, sunY, sunZ);
    sunLight.target.position.set(0, 0, 5);

    let sunCol, sunE, ambSky, ambGnd, fogCol, ambE, lampE = 0, beamAlpha = 0;

    if (hour < 9.5) {
      // 清晨：乳白微暖 #FFF6E5 + 通透晨雾青蓝 #7DA6C4
      const t = Math.max(0, Math.min(1, (hour - 6.5) / 3.0));
      sunCol = lerpColor(0xfff6e5, 0xfffaf0, t);
      sunE = 1.45 + 0.35 * t;
      ambSky = lerpColor(0x7da6c4, 0x769ec0, t);
      ambGnd = lerpColor(0x4b5c6e, 0x455364, t);
      fogCol = lerpColor(0xd9eceb, 0xb8dcd9, t);
      ambE = 0.72;
      beamAlpha = 0.14 + 0.08 * t;
    } else if (hour < 15.0) {
      // 正午：微过曝白金暖光 #FFFBF0 + 清澈冷蓝紫 #6B94B8 / #424B54
      const t = Math.max(0, Math.min(1, (hour - 9.5) / 5.5));
      const peak = Math.sin(t * Math.PI);
      sunCol = lerpColor(0xfffaf0, 0xfffbf0, peak);
      sunE = 1.85 + 0.35 * peak;
      ambSky = lerpColor(0x729bbd, 0x6b94b8, peak);
      ambGnd = lerpColor(0x45505e, 0x424b54, peak);
      fogCol = lerpColor(0xb2d8da, 0xa6ced1, peak);
      ambE = 0.76;
      beamAlpha = 0.20 + 0.12 * peak;
    } else if (hour < 19.2) {
      // 黄昏：滚烫琥珀橘金 #FF9E57 + 通透紫罗兰蓝 #5D5A87 + 蜜桃橙粉雾 #F2A47E
      const t = Math.max(0, Math.min(1, (hour - 15.0) / 4.2));
      sunCol = lerpColor(0xfff2d6, 0xff9e57, t);
      sunE = 1.95 - 0.55 * t;
      ambSky = lerpColor(0x6b94b8, 0x5d5a87, t);
      ambGnd = lerpColor(0x424b54, 0x433c63, t);
      fogCol = lerpColor(0xa6ced1, 0xf2a47e, t);
      ambE = 0.72 - 0.12 * t;
      beamAlpha = 0.22 * (1 - t * 0.65);
      lampE = Math.max(0, (hour - 17.5) / 1.7) * 1.4;
    } else {
      // 夜晚：柔弱月白淡青 #7B9BC2 + 清澈黛蓝 #253754 + 暖黄钨丝灯 #FFC56B
      const t = Math.max(0, Math.min(1, (hour - 19.2) / 1.2));
      sunCol = lerpColor(0x8ba2c8, 0x7b9bc2, t);
      sunE = 0.60 - 0.15 * t;
      ambSky = lerpColor(0x3a486e, 0x253754, t);
      ambGnd = lerpColor(0x26314c, 0x1a263b, t);
      fogCol = lerpColor(0x2e3b5c, 0x1d2c44, t);
      ambE = 0.52;
      beamAlpha = 0;
      lampE = 2.15;
    }

    if (sc.indoor) {
      // 室内深冷蓝紫暗部（绝不黑灰发泥）
      const bgHex = (hour >= 16.5 && hour < 19.2) ? 0x222036 : 0x18202e;
      scene.background.setHex(bgHex);
      scene.fog.color.setHex(bgHex);
      scene.fog.density = 0.003;
      sunLight.color.copy(sunCol);
      sunLight.intensity = sunE * 0.28 * sc.dimFactor;
      hemiLight.color.copy(ambSky);
      hemiLight.groundColor.copy(ambGnd);
      hemiLight.intensity = 0.62 * sc.dimFactor;

      const finalLamp = Math.max(lampE, 0.58 * sc.dimFactor);
      sc.lamps.forEach((l) => (l.intensity = finalLamp));

      if (state.currentSceneId === 'hall') {
        const dayFactor = hour < 19.2 ? Math.max(0.22, elev) : 0.0;
        doorBounceLight.intensity = dayFactor * 2.4;
        doorBounceLight.color.copy(sunCol);
        doorLightRug.visible = dayFactor > 0.05;
        doorLightRugMat.opacity = dayFactor * 0.36;
        doorLightRugMat.color.copy(sunCol);
      }
      if (state.currentSceneId === 'kitchen') {
        skylightBeam.visible = beamAlpha > 0.01;
        skylightPatch.visible = beamAlpha > 0.01;
        if (kitchenDust) kitchenDust.visible = beamAlpha > 0.01;
        skylightGlassMat.color.copy(hour < 19.2 ? sunCol : new THREE.Color(0x283b5c));
        beamMatOuter.color.copy(sunCol);
        beamMatOuter.opacity = beamAlpha * 0.68;
        beamMatInner.color.copy(sunCol);
        beamMatInner.opacity = beamAlpha * 0.92;
        skylightPatchMat.color.copy(sunCol);
        skylightPatchMat.opacity = beamAlpha * 2.15;
        const shiftX = (dayT - 0.5) * 0.95;
        skylightBeam.position.set(-0.05 + shiftX * 0.55, 1.92, -0.35);
        skylightBeam.rotation.z = 0.22 - (dayT - 0.5) * 0.35;
        skylightPatch.position.set(-0.35 + shiftX, 0.06, 0.25);
        kBackDoorLight.intensity = hour < 19.2 ? 2.4 : 0.35;
        kBackDoorLight.color.copy(sunCol);
      }
      flashlight.intensity = 0.0;
    } else {
      scene.background.copy(fogCol);
      scene.fog.color.copy(fogCol);
      scene.fog.density = 0.0075;
      sunLight.color.copy(sunCol);
      sunLight.intensity = sunE;
      hemiLight.color.copy(ambSky);
      hemiLight.groundColor.copy(ambGnd);
      hemiLight.intensity = ambE;
      doorSunPatch.visible = hour < 19.2;
      doorSunPatch.material.color.copy(sunCol);
      flashlight.intensity = hour >= 19.2 ? 3.2 : 0.0;
    }
  }

  function formatClock(totalMin) {
    const mInt = Math.floor(totalMin);
    const hh = String(Math.floor(mInt / 60) % 24).padStart(2, '0');
    const mm = String(mInt % 60).padStart(2, '0');
    const h = totalMin / 60;
    const period = h < 9 ? '清晨' : h < 11.5 ? '上午' : h < 14.5 ? '正午' : h < 17 ? '下午' : h < 19.2 ? '黄昏' : '夜晚';
    return `${period} ${hh}:${mm}`;
  }

  // --- 碰撞移动 ---
  function moveWithCollision(dx, dz) {
    const sc = getActiveScene();
    const r = 0.34;
    const b = sc.bounds;
    const tryMove = (nx, nz) => {
      if (nx < b.minX || nx > b.maxX || nz < b.minZ || nz > b.maxZ) return false;
      for (const w of sc.colliders) {
        const cx = Math.max(w.minX, Math.min(nx, w.maxX));
        const cz = Math.max(w.minZ, Math.min(nz, w.maxZ));
        if ((nx - cx) * (nx - cx) + (nz - cz) * (nz - cz) < r * r) return false;
      }
      return true;
    };

    const px = playerGroup.position.x;
    const pz = playerGroup.position.z;
    if (tryMove(px + dx, pz + dz)) {
      playerGroup.position.x = px + dx;
      playerGroup.position.z = pz + dz;
    } else if (tryMove(px + dx, pz)) {
      playerGroup.position.x = px + dx;
    } else if (tryMove(px, pz + dz)) {
      playerGroup.position.z = pz + dz;
    }

    if (state.currentSceneId === 'outdoor') {
      const onStep = playerGroup.position.z >= 1.95 && playerGroup.position.z <= 4.1 && Math.abs(playerGroup.position.x) <= 6.4;
      playerGroup.position.y = onStep ? 0.22 : 0.04;
    } else {
      playerGroup.position.y = 0.04;
    }
  }

  // --- 视角流转、门传送与交互检测 ---
  function checkWorldInteractions() {
    const sc = getActiveScene();
    const px = playerGroup.position.x;
    const pz = playerGroup.position.z;

    if (state.currentSceneId === 'outdoor' && !state.transitioning) {
      if (state.outdoorCamMode === 'doorway_out') {
        elRoomTitle.textContent = '老屋门口 · 由内向外（母版 1 / 视角 2）';
        elRoomHint.textContent = '暗蓝紫老屋门内望暖金沃场绿田；向前（W）跨门槛下台阶到沃场，向后（S）退回大厅';
        if (pz > 4.25) {
          switchOutdoorCameraMode('yard_house');
        } else if (state.doorCooldown <= 0 && pz < 0.35) {
          triggerSceneTransition('hall', [0.0, 1.45]);
          return;
        }
      } else if (state.outdoorCamMode === 'yard_house') {
        elRoomTitle.textContent = '室外 · 三开间青瓦老屋（母版 3 / 视角 3）';
        elRoomHint.textContent = '走上台阶进正门直接回大厅（不经视角 2）；向下走去水田';
        if (pz > 12.2) {
          switchOutdoorCameraMode('field_view');
        } else if (state.doorCooldown <= 0 && Math.abs(px) < 1.4 && pz <= 2.75) {
          triggerSceneTransition('hall', [0.0, 1.45]);
          return;
        }
      } else if (state.outdoorCamMode === 'field_view') {
        elRoomTitle.textContent = '室外 · 绿油油的水田（视角 3）';
        elRoomHint.textContent = '眼前是连片水田与盛夏积雨云远山；向后（S）走回沃场看老屋';
        if (pz < 11.0) {
          switchOutdoorCameraMode('yard_house');
        }
      }
    }

    if (!state.transitioning && state.doorCooldown <= 0 && !state.dialogueOpen) {
      for (const p of sc.portals) {
        if (Math.hypot(px - p.pos[0], pz - p.pos[1]) <= p.radius) {
          triggerSceneTransition(p.to, p.spawn, p.outdoorCam || null);
          return;
        }
      }
    }

    let best = null;
    let bestD = 999;
    for (const item of sc.interactables) {
      const d = Math.hypot(px - item.pos[0], pz - item.pos[1]);
      if (d <= item.radius && d < bestD) {
        bestD = d;
        best = item;
      }
    }
    state.nearby = best;
    if (best && !state.dialogueOpen && !state.transitioning) {
      elInteractBtn.textContent = `查看：${best.label}`;
      elInteractBtn.classList.remove('hidden');
    } else {
      elInteractBtn.classList.add('hidden');
    }
  }

  // --- 对话 ---
  function openDialogue(lines) {
    if (!lines || !lines.length) return;
    state.dialogueLines = lines;
    state.dialogueIdx = 0;
    state.dialogueOpen = true;
    state.clickTarget = null;
    clickMarker.visible = false;
    elInteractBtn.classList.add('hidden');
    elDialogueBox.classList.remove('hidden');
    renderDialogue();
  }

  function renderDialogue() {
    elDialogueText.textContent = state.dialogueLines[state.dialogueIdx];
    elDialogueTip.textContent = state.dialogueIdx < state.dialogueLines.length - 1 ? '轻点或按空格继续' : '轻点或按空格关闭';
  }

  function handleInteract() {
    if (state.transitioning) return;
    if (state.dialogueOpen) {
      state.dialogueIdx++;
      if (state.dialogueIdx >= state.dialogueLines.length) {
        state.dialogueOpen = false;
        elDialogueBox.classList.add('hidden');
        checkWorldInteractions();
      } else {
        renderDialogue();
      }
      return;
    }
    if (state.nearby) openDialogue(state.nearby.lines);
  }

  elInteractBtn.addEventListener('click', (e) => { e.stopPropagation(); handleInteract(); });
  elDialogueBox.addEventListener('click', (e) => { e.stopPropagation(); handleInteract(); });

  // --- 调试栏（含一键直达母版场景：厨房 / 沃场） ---
  document.getElementById('debug-bar').addEventListener('click', (e) => {
    const btn = e.target.closest('button');
    if (!btn) return;
    e.stopPropagation();
    const act = btn.dataset.act;
    if (act === 'pause') {
      state.paused = !state.paused;
      btnPause.classList.toggle('active', state.paused);
      btnPause.textContent = state.paused ? '继续' : '暂停';
    } else if (act === 'scale') {
      state.paused = false;
      btnPause.classList.remove('active');
      btnPause.textContent = '暂停';
      state.timeScale = parseFloat(btn.dataset.val);
      document.querySelectorAll('#debug-bar button[data-act="scale"]').forEach((b) => b.classList.toggle('active', b === btn));
    } else if (act === 'jump') {
      state.minutes = parseFloat(btn.dataset.val) * 60;
      state.sleepWarned = state.minutes >= timeCfg.sleep_warn_minutes;
      updateLighting();
    } else if (act === 'goto') {
      if (btn.dataset.val === 'kitchen') {
        triggerSceneTransition('kitchen', [-0.2, 0.4]);
      } else if (btn.dataset.val === 'yard') {
        triggerSceneTransition('outdoor', [0.0, 8.6], 'yard_house');
      }
    }
  });

  // --- 操控输入 ---
  function hasActiveDirectionalInput() {
    const k = state.keys;
    const kb = k['a'] || k['d'] || k['w'] || k['s'] || k['arrowleft'] || k['arrowright'] || k['arrowup'] || k['arrowdown'];
    return !!(kb || state.joyVec.length() > 0.08);
  }

  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    state.keys[k] = true;
    if (k === 'e' || k === ' ') {
      e.preventDefault();
      handleInteract();
    }
  });
  window.addEventListener('keyup', (e) => {
    state.keys[e.key.toLowerCase()] = false;
    if (!hasActiveDirectionalInput()) state.latchedBasis = null;
  });

  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  let pointerId = null, downPos = null, draggingJoy = false;
  let joyOrigin = { x: 0, y: 0 }, joyCurr = { x: 0, y: 0 };
  const JOY_R = 68;

  function drawJoystick() {
    joyCtx.clearRect(0, 0, joyCanvas.width, joyCanvas.height);
    if (!draggingJoy) return;
    joyCtx.save();
    joyCtx.beginPath();
    joyCtx.arc(joyOrigin.x, joyOrigin.y, JOY_R, 0, Math.PI * 2);
    joyCtx.fillStyle = 'rgba(244, 237, 224, 0.16)';
    joyCtx.fill();
    joyCtx.lineWidth = 2.5;
    joyCtx.strokeStyle = 'rgba(90, 68, 53, 0.55)';
    joyCtx.stroke();
    joyCtx.beginPath();
    joyCtx.arc(joyCurr.x, joyCurr.y, 22, 0, Math.PI * 2);
    joyCtx.fillStyle = 'rgba(58, 43, 34, 0.55)';
    joyCtx.fill();
    joyCtx.restore();
  }

  function tapGround(clientX, clientY) {
    if (state.dialogueOpen || state.transitioning) return;
    const sc = getActiveScene();
    if (!sc.walkGround) return;
    ndc.x = (clientX / window.innerWidth) * 2 - 1;
    ndc.y = -(clientY / window.innerHeight) * 2 + 1;
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObject(sc.walkGround, false);
    if (hits.length > 0) {
      const p = hits[0].point;
      state.clickTarget = new THREE.Vector3(p.x, 0, p.z);
      clickMarker.position.set(p.x, 0.12, p.z);
      clickMarker.visible = true;
    }
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (state.dialogueOpen) { handleInteract(); return; }
    if (state.transitioning || pointerId !== null) return;
    pointerId = e.pointerId;
    downPos = { x: e.clientX, y: e.clientY };
    joyOrigin = { x: e.clientX, y: e.clientY };
    joyCurr = { x: e.clientX, y: e.clientY };
    draggingJoy = false;
  });

  window.addEventListener('pointermove', (e) => {
    if (e.pointerId !== pointerId || !downPos || state.transitioning) return;
    const dx = e.clientX - downPos.x;
    const dy = e.clientY - downPos.y;
    if (!draggingJoy) {
      if (downPos.x <= window.innerWidth * 0.55 && Math.hypot(dx, dy) > 16) {
        draggingJoy = true;
        state.clickTarget = null;
        clickMarker.visible = false;
      } else { return; }
    }
    let ox = e.clientX - joyOrigin.x;
    let oy = e.clientY - joyOrigin.y;
    const len = Math.hypot(ox, oy);
    if (len > JOY_R) { ox = (ox / len) * JOY_R; oy = (oy / len) * JOY_R; }
    joyCurr = { x: joyOrigin.x + ox, y: joyOrigin.y + oy };
    state.joyVec.set(ox / JOY_R, oy / JOY_R);
    drawJoystick();
  });

  function releasePointer(e) {
    if (e.pointerId !== pointerId) return;
    if (!draggingJoy && downPos && Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y) < 18) {
      tapGround(e.clientX, e.clientY);
    }
    pointerId = null;
    downPos = null;
    draggingJoy = false;
    state.joyVec.set(0, 0);
    if (!hasActiveDirectionalInput()) state.latchedBasis = null;
    drawJoystick();
  }
  window.addEventListener('pointerup', releasePointer);
  window.addEventListener('pointercancel', releasePointer);

  // --- 核心机位计算（对齐三张封板母版构图） ---
  function getCamDesired() {
    const sc = getActiveScene();

    if (state.currentSceneId === 'outdoor') {
      if (state.outdoorCamMode === 'doorway_out') {
        // 母版 1：昏暗门厅内，完整框住双开铁环老门、门内暖金光毯与红鞭炮筐、正对沃场绿田与积雨云
        return {
          pos: new THREE.Vector3(playerGroup.position.x * 0.14, 1.85, -1.95),
          look: new THREE.Vector3(playerGroup.position.x * 0.2, 1.30, 12.0)
        };
      }
      if (state.outdoorCamMode === 'yard_house') {
        // 母版 3：正面土路微平视三开间青瓦挑檐老屋（左水沟柴火堆 + 偏左晒谷席 + 右鸡圈枣树水井 + 屋后积雨云）
        return {
          pos: new THREE.Vector3(playerGroup.position.x * 0.28, 3.15, 16.2),
          look: new THREE.Vector3(playerGroup.position.x * 0.22, 2.05, 2.2)
        };
      }
      // 水田远眺
      return {
        pos: new THREE.Vector3(playerGroup.position.x * 0.85, 5.4, playerGroup.position.z - 7.4),
        look: new THREE.Vector3(playerGroup.position.x * 0.85, 1.4, playerGroup.position.z + 6.5)
      };
    }

    if (state.currentSceneId === 'kitchen') {
      // 母版 2：柴火厨房电影平视微俯机位（同时框进头顶木梁天窗光柱、右侧红青砖土灶、左侧木碗柜、远墙偏左后门柚子树！）
      return {
        pos: new THREE.Vector3(playerGroup.position.x * 0.22, 2.25, 4.95),
        look: new THREE.Vector3(playerGroup.position.x * 0.18, 1.55, -2.6)
      };
    }

    if (sc.indoor) {
      return {
        pos: new THREE.Vector3(playerGroup.position.x * 0.35, sc.camHeight, playerGroup.position.z * 0.35 + sc.camDist),
        look: new THREE.Vector3(playerGroup.position.x * 0.4, 0.75, playerGroup.position.z * 0.35 - 0.5)
      };
    }

    return {
      pos: new THREE.Vector3(playerGroup.position.x * 0.45, sc.camHeight, playerGroup.position.z * 0.45 + sc.camDist),
      look: new THREE.Vector3(playerGroup.position.x * 0.45, 1.05, playerGroup.position.z * 0.45 - 1.4)
    };
  }

  // --- 启动 ---
  applySceneVisibility();
  snapCameraToDesired();
  checkWorldInteractions();

  const clock = new THREE.Clock();
  function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.05);
    const tNow = clock.elapsedTime;
    if (state.doorCooldown > 0) state.doorCooldown = Math.max(0, state.doorCooldown - dt);

    if (!state.paused && !state.dialogueOpen && !state.transitioning) {
      state.minutes += dt * state.rate * state.timeScale;
      if (state.minutes >= timeCfg.sleep_warn_minutes && !state.sleepWarned) {
        state.sleepWarned = true;
        openDialogue(['天已经很黑了（21:30），眼皮有点打架，该回左边卧室的凉席床睡觉了。']);
      }
      if (state.minutes >= timeCfg.sleep_force_minutes) {
        state.minutes = timeCfg.sleep_force_minutes;
      }
      updateLighting();
    }
    elCalDate.textContent = `${state.month}月${state.day}日`;
    elCalClock.textContent = formatClock(state.minutes);

    // 厨房灶火微跳 + 天窗浮尘轻飘
    if (state.currentSceneId === 'kitchen') {
      if (stoveFireLight) stoveFireLight.intensity = 1.25 + Math.sin(tNow * 9.0) * 0.18 + Math.sin(tNow * 14.3) * 0.10;
      if (kitchenDust && kitchenDust.visible) {
        kitchenDust.rotation.y = Math.sin(tNow * 0.3) * 0.12;
        kitchenDust.position.y = Math.sin(tNow * 0.7) * 0.06;
      }
    }

    // 移动计算
    let sx = 0, sy = 0, worldMoveX = 0, worldMoveZ = 0;
    const sc = getActiveScene();

    if (!state.dialogueOpen && !state.transitioning) {
      if (state.keys['a'] || state.keys['arrowleft']) sx -= 1;
      if (state.keys['d'] || state.keys['arrowright']) sx += 1;
      if (state.keys['w'] || state.keys['arrowup']) sy -= 1;
      if (state.keys['s'] || state.keys['arrowdown']) sy += 1;

      if (sx !== 0 || sy !== 0) {
        state.clickTarget = null;
        clickMarker.visible = false;
      } else if (state.joyVec.length() > 0.08) {
        sx = state.joyVec.x;
        sy = state.joyVec.y;
      }

      if (sx !== 0 || sy !== 0) {
        const basis = state.latchedBasis || getCameraBasisXZ();
        worldMoveX = basis.fwd.x * (-sy) + basis.right.x * sx;
        worldMoveZ = basis.fwd.z * (-sy) + basis.right.z * sx;
      } else if (state.clickTarget) {
        const dx = state.clickTarget.x - playerGroup.position.x;
        const dz = state.clickTarget.z - playerGroup.position.z;
        if (Math.hypot(dx, dz) < 0.25) {
          state.clickTarget = null;
          clickMarker.visible = false;
        } else {
          worldMoveX = dx;
          worldMoveZ = dz;
        }
      }
    }

    const mLen = Math.hypot(worldMoveX, worldMoveZ);
    const isRunning = !!state.keys['shift'];
    if (mLen > 0.05) {
      const baseSpeed = (sc.indoor || state.outdoorCamMode === 'doorway_out') ? 3.5 : 4.4;
      const speed = isRunning ? baseSpeed * 1.45 : baseSpeed;
      const nx = worldMoveX / Math.max(1, mLen);
      const nz = worldMoveZ / Math.max(1, mLen);
      moveWithCollision(nx * speed * dt, nz * speed * dt);

      state.bobT += dt * 11;
      state.moveAngle = Math.atan2(nx, nz);
      flashTarget.position.set(Math.sin(state.moveAngle) * 4.0, 0.2, Math.cos(state.moveAngle) * 4.0);

      if (char3D.player) {
        let diff = state.moveAngle - char3D.player.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        char3D.player.yaw += diff * Math.min(1, dt * 12);
        char3D.player.root.rotation.y = char3D.player.yaw;
        if (char3D.player.mixer) {
          playCharClip(char3D.player, isRunning ? 'Running' : 'Walking', 0.16);
        } else {
          const j = char3D.player.joints;
          const swing = Math.sin(state.bobT) * 0.48;
          if (j.Leg_L) j.Leg_L.node.rotation.x = j.Leg_L.baseRot.x + swing;
          if (j.Leg_R) j.Leg_R.node.rotation.x = j.Leg_R.baseRot.x - swing;
          if (j.Arm_L) j.Arm_L.node.rotation.x = j.Arm_L.baseRot.x - swing * 0.85;
          if (j.Arm_R) j.Arm_R.node.rotation.x = j.Arm_R.baseRot.x + swing * 0.85;
          if (j.BodyPivot) j.BodyPivot.node.position.y = j.BodyPivot.basePos.y + Math.abs(Math.sin(state.bobT)) * 0.03;
        }
      }
    } else if (char3D.player) {
      if (char3D.player.mixer) {
        playCharClip(char3D.player, 'Idle', 0.2);
      } else {
        const j = char3D.player.joints;
        const k = Math.min(1, dt * 10);
        if (j.Leg_L) j.Leg_L.node.rotation.x += (j.Leg_L.baseRot.x - j.Leg_L.node.rotation.x) * k;
        if (j.Leg_R) j.Leg_R.node.rotation.x += (j.Leg_R.baseRot.x - j.Leg_R.node.rotation.x) * k;
        if (j.Arm_L) j.Arm_L.node.rotation.x += (j.Arm_L.baseRot.x - j.Arm_L.node.rotation.x) * k;
        if (j.Arm_R) j.Arm_R.node.rotation.x += (j.Arm_R.baseRot.x - j.Arm_R.node.rotation.x) * k;
        if (j.BodyPivot) j.BodyPivot.node.position.y = j.BodyPivot.basePos.y + Math.sin(tNow * 2.4) * 0.012;
      }
    }
    if (char3D.player && char3D.player.mixer) {
      char3D.player.mixer.update(dt);
    }

    if (char3D.grandma && char3D.grandma.joints.BodyPivot) {
      const j = char3D.grandma.joints;
      j.BodyPivot.node.position.y = j.BodyPivot.basePos.y + Math.sin(tNow * 2.0) * 0.01;
      if (j.Head) j.Head.node.rotation.y = Math.sin(tNow * 0.8) * 0.08;
    }
    if (char3D.grandpa && char3D.grandpa.joints.BodyPivot) {
      const j = char3D.grandpa.joints;
      j.BodyPivot.node.position.y = j.BodyPivot.basePos.y + Math.sin(tNow * 1.8 + 1.0) * 0.01;
      if (j.PalmFan) j.PalmFan.node.rotation.z = j.PalmFan.baseRot.z + Math.sin(tNow * 2.8) * 0.20;
    }

    if (state.currentSceneId === 'outdoor' || state.currentSceneId === 'backyard') {
      const now = performance.now() * 0.0018;
      for (const item of swayNodes) {
        item.mesh.rotation.z = Math.sin(now + item.phase) * 0.065;
      }
    }

    const desired = getCamDesired();
    camera.position.lerp(desired.pos, Math.min(1, dt * 5.0));
    camera.lookAt(desired.look);

    checkWorldInteractions();
    renderer.render(scene, camera);
  }

  animate();
})();
