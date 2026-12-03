/**
 * 极简无线哑光低模 3D 场景道具构建库（严格遵循 Art Bible：零黑描边、Roughness 0.85~0.95）
 */
const LowPolyProps = (() => {
  const matCache = {};
  function matte(key, colorHex, roughness = 0.90, map = null, emissiveHex = 0x000000, emissiveInt = 0) {
    if (matCache[key]) return matCache[key];
    const m = new THREE.MeshStandardMaterial({
      color: map ? 0xffffff : colorHex,
      map: map || null,
      roughness,
      metalness: 0.0,
      emissive: emissiveHex,
      emissiveIntensity: emissiveInt
    });
    matCache[key] = m;
    return m;
  }

  function addM(parent, geo, mat, pos = [0, 0, 0], rot = [0, 0, 0], cast = true) {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.rotation.set(rot[0], rot[1], rot[2]);
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  // 1. 立体艳红鞭炮竹筐（单点色彩爆点 #D93829）
  function createFirecrackerBasket(parent, pos) {
    const g = new THREE.Group();
    g.position.set(pos[0], pos[1], pos[2]);
    const mBasket = matte('basket', 0xa8814a, 0.94);
    const mRed = matte('firecracker_red', 0xd93829, 0.85);
    const mRed2 = matte('firecracker_red2', 0xc22b20, 0.85);
    addM(g, new THREE.CylinderGeometry(0.36, 0.27, 0.42, 14), mBasket, [0, 0.21, 0]);
    // 筐口一圈编边
    addM(g, new THREE.TorusGeometry(0.36, 0.032, 8, 16), mBasket, [0, 0.42, 0], [Math.PI / 2, 0, 0]);
    // 满满一筐艳红鞭炮筒
    for (let i = 0; i < 16; i++) {
      const ang = i * 2.3999;
      const rad = 0.06 + (i % 4) * 0.065;
      const rx = Math.cos(ang) * rad;
      const rz = Math.sin(ang) * rad;
      addM(
        g,
        new THREE.CylinderGeometry(0.036, 0.036, 0.26, 7),
        i % 2 === 0 ? mRed : mRed2,
        [rx, 0.44 + (i % 3) * 0.02, rz],
        [(Math.sin(i) * 0.35), i * 0.4, (Math.cos(i) * 0.35)]
      );
    }
    parent.add(g);
    return g;
  }

  // 2. 老屋窗下码放的柴火堆（母版 3 左窗下）
  function createFirewoodStack(parent, pos, width = 2.6) {
    const g = new THREE.Group();
    g.position.set(pos[0], pos[1], pos[2]);
    const mBark = matte('log_bark', 0x6b472d, 0.94);
    const mCut = matte('log_cut', 0xb68b5a, 0.92);
    const cols = Math.floor(width / 0.22);
    for (let row = 0; row < 3; row++) {
      const n = cols - row;
      for (let i = 0; i < n; i++) {
        const lx = -(n - 1) * 0.11 + i * 0.22 + (Math.random() - 0.5) * 0.02;
        const ly = 0.10 + row * 0.17;
        addM(g, new THREE.CylinderGeometry(0.085, 0.095, 0.72, 7), i % 3 === 0 ? mCut : mBark, [lx, ly, 0], [Math.PI / 2, 0, (Math.random() - 0.5) * 0.08]);
      }
    }
    parent.add(g);
    return g;
  }

  // 3. 禾场老水井 + 旁放木水桶（母版 3 枣树后方）
  function createStoneWell(parent, pos, stoneTex, woodTex) {
    const g = new THREE.Group();
    g.position.set(pos[0], pos[1], pos[2]);
    const mStone = matte('well_stone', 0x737d8a, 0.92, stoneTex);
    const mDarkWater = matte('well_water', 0x2a3b4e, 0.28);
    const mWood = matte('well_wood', 0x70472c, 0.90, woodTex);
    // 井壁圆柱 + 井口石环
    addM(g, new THREE.CylinderGeometry(0.68, 0.74, 0.85, 14), mStone, [0, 0.425, 0]);
    addM(g, new THREE.TorusGeometry(0.66, 0.09, 8, 16), mStone, [0, 0.86, 0], [Math.PI / 2, 0, 0]);
    addM(g, new THREE.CircleGeometry(0.56, 14), mDarkWater, [0, 0.74, 0], [-Math.PI / 2, 0, 0], false);
    // 旁边红茶木水桶
    addM(g, new THREE.CylinderGeometry(0.24, 0.19, 0.44, 12), mWood, [-0.95, 0.22, 0.28]);
    addM(g, new THREE.TorusGeometry(0.22, 0.018, 6, 12, Math.PI), mWood, [-0.95, 0.44, 0.28]);
    parent.add(g);
    return g;
  }

  // 4. 无线风格化低模果树（柚子树 / 枣树，蓬松手绘哑光块面树冠 + 翠绿青果）
  function createFruitTree(parent, pos, scale = 1.0, fruitColor = 0xaec947) {
    const g = new THREE.Group();
    g.position.set(pos[0], pos[1], pos[2]);
    g.scale.setScalar(scale);
    const mTrunk = matte('tree_trunk', 0x62422a, 0.94);
    const mLeaf1 = matte('leaf_1', 0x4f8d3b, 0.92);
    const mLeaf2 = matte('leaf_2', 0x69ab48, 0.92);
    const mLeaf3 = matte('leaf_3', 0x3e7632, 0.94);
    const mFruit = matte('fruit_' + fruitColor, fruitColor, 0.86);

    // 略带自然弯折的树干与分杈
    addM(g, new THREE.CylinderGeometry(0.16, 0.25, 1.85, 9), mTrunk, [0, 0.92, 0], [0, 0, 0.05]);
    addM(g, new THREE.CylinderGeometry(0.09, 0.14, 1.0, 7), mTrunk, [-0.32, 1.95, 0.1], [0.1, 0, 0.45]);
    addM(g, new THREE.CylinderGeometry(0.09, 0.13, 1.0, 7), mTrunk, [0.35, 1.92, -0.08], [-0.1, 0, -0.42]);

    // 无线蓬松低模团块树冠（柔和哑光，受光面暖绿、背光面自动落冷蓝影）
    const blobs = [
      [0, 2.75, 0, 1.25, mLeaf1],
      [-0.85, 2.45, 0.25, 0.88, mLeaf3],
      [0.92, 2.50, -0.15, 0.92, mLeaf2],
      [0.15, 3.25, -0.15, 0.95, mLeaf2],
      [-0.35, 2.65, -0.75, 0.82, mLeaf3],
      [0.35, 2.40, 0.72, 0.78, mLeaf1]
    ];
    for (const [bx, by, bz, r, mat] of blobs) {
      addM(g, new THREE.IcosahedronGeometry(r, 1), mat, [bx, by, bz]);
    }
    // 挂满翠绿青柚子 / 青枣
    const fruits = [
      [-0.65, 2.15, 0.78], [0.55, 2.25, 0.82], [0.05, 2.65, 1.08],
      [-0.95, 2.45, -0.1], [0.85, 2.10, 0.45], [-0.25, 2.02, 0.95]
    ];
    for (const [fx, fy, fz] of fruits) {
      addM(g, new THREE.SphereGeometry(0.12, 8, 6), mFruit, [fx, fy, fz]);
    }
    parent.add(g);
    return g;
  }

  // 5. 无线低模小鸡（圆润可爱，零黑描边）
  function createChicken3D(parent, pos, rotY = 0) {
    const g = new THREE.Group();
    g.position.set(pos[0], pos[1], pos[2]);
    g.rotation.y = rotY;
    const mBody = matte('chk_body', 0xdca462, 0.92);
    const mComb = matte('chk_comb', 0xcc3828, 0.86);
    const mBeak = matte('chk_beak', 0xe0aa3e, 0.88);
    addM(g, new THREE.SphereGeometry(0.18, 10, 8), mBody, [0, 0.22, 0], [0, 0, 0]);
    g.children[0].scale.set(0.85, 0.82, 1.25);
    addM(g, new THREE.SphereGeometry(0.11, 8, 6), mBody, [0, 0.37, 0.16]);
    addM(g, new THREE.ConeGeometry(0.04, 0.09, 6), mBeak, [0, 0.36, 0.28], [Math.PI / 2, 0, 0]);
    addM(g, new THREE.SphereGeometry(0.045, 6, 5), mComb, [0, 0.48, 0.16]);
    addM(g, new THREE.CylinderGeometry(0.015, 0.015, 0.12, 5), mBeak, [-0.06, 0.06, 0]);
    addM(g, new THREE.CylinderGeometry(0.015, 0.015, 0.12, 5), mBeak, [0.06, 0.06, 0]);
    parent.add(g);
    return g;
  }

  // 6. 柴火厨房红青砖老土灶 + 大黑铁锅 + 厚砖烟囱 + 跳动灶膛火光 + 烧火小凳（严格对齐母版 2！）
  function createEarthStove(parent, pos, brickTex, stoneTex, woodTex) {
    const g = new THREE.Group();
    g.position.set(pos[0], pos[1], pos[2]);
    const mBrick = matte('stove_brick', 0x995544, 0.93, brickTex);
    const mTop = matte('stove_top', 0x7b8085, 0.90, stoneTex);
    const mPot = matte('stove_pot', 0x26282c, 0.48); // 铁锅按 Art Bible 留轻反光
    const mFire = matte('stove_fire', 0xff7b28, 0.4, null, 0xff6a1a, 1.6);
    const mWood = matte('stove_wood', 0x6c442a, 0.90, woodTex);
    const mLid = matte('bamboo_lid', 0xb89458, 0.92);

    // 灶台主体（宽 1.65 x 高 0.88 x 深 2.2）
    addM(g, new THREE.BoxGeometry(1.65, 0.84, 2.15), mBrick, [0, 0.42, 0]);
    // 灶台水泥青石台面
    addM(g, new THREE.BoxGeometry(1.74, 0.10, 2.24), mTop, [0, 0.88, 0]);
    // 大黑铁锅（嵌入式半球 + 锅沿 + 双耳）
    addM(g, new THREE.CylinderGeometry(0.56, 0.38, 0.22, 16), mPot, [-0.08, 0.98, 0.18]);
    addM(g, new THREE.TorusGeometry(0.56, 0.035, 8, 18), mPot, [-0.08, 1.08, 0.18], [Math.PI / 2, 0, 0]);
    // 向上收窄的红青砖厚烟囱（靠右墙向上贯通屋顶）
    addM(g, new THREE.BoxGeometry(1.15, 0.95, 1.05), mBrick, [0.22, 1.38, -0.58]);
    addM(g, new THREE.BoxGeometry(0.85, 0.95, 0.82), mBrick, [0.32, 2.22, -0.58]);
    addM(g, new THREE.BoxGeometry(0.68, 1.35, 0.68), mBrick, [0.38, 3.25, -0.58]);
    // 灶膛口（朝向正南前景 +Z，内有橘红柴火微光！）
    addM(g, new THREE.BoxGeometry(0.56, 0.44, 0.12), matte('stove_hole', 0x241712, 0.95), [-0.05, 0.24, 1.06]);
    addM(g, new THREE.BoxGeometry(0.36, 0.20, 0.16), mFire, [-0.05, 0.14, 1.03], [0, 0, 0], false);
    const fireLight = new THREE.PointLight(0xff8a36, 1.35, 4.2, 1.6);
    fireLight.position.set(-0.05, 0.35, 1.35);
    g.add(fireLight);
    // 墙挂大圆竹锅盖
    addM(g, new THREE.CylinderGeometry(0.38, 0.40, 0.05, 16), mLid, [0.76, 1.85, 0.45], [0, 0, Math.PI / 2]);
    // 灶膛口旁小木烧火凳
    addM(g, new THREE.BoxGeometry(0.46, 0.06, 0.28), mWood, [-0.15, 0.30, 1.62]);
    addM(g, new THREE.BoxGeometry(0.07, 0.28, 0.24), mWood, [-0.32, 0.14, 1.62]);
    addM(g, new THREE.BoxGeometry(0.07, 0.28, 0.24), mWood, [0.02, 0.14, 1.62]);

    parent.add(g);
    return { group: g, fireLight };
  }

  // 7. 柴火厨房左侧深红茶老木碗柜（母版 2 靠左墙）
  function createWoodCupboard(parent, pos, woodTex) {
    const g = new THREE.Group();
    g.position.set(pos[0], pos[1], pos[2]);
    const mWood = matte('cupboard_wood', 0x633e26, 0.90, woodTex);
    const mDark = matte('cupboard_mesh', 0x3b2619, 0.94);
    addM(g, new THREE.BoxGeometry(0.75, 1.82, 1.25), mWood, [0, 0.91, 0]);
    // 上格镂空纱窗门框
    addM(g, new THREE.BoxGeometry(0.06, 0.68, 0.48), mDark, [0.37, 1.34, -0.28]);
    addM(g, new THREE.BoxGeometry(0.06, 0.68, 0.48), mDark, [0.37, 1.34, 0.28]);
    // 顶部摆两个大陶盆
    const mBowl = matte('clay_bowl', 0x8a7d6d, 0.92);
    addM(g, new THREE.CylinderGeometry(0.22, 0.15, 0.16, 12), mBowl, [0, 1.90, -0.28]);
    addM(g, new THREE.CylinderGeometry(0.20, 0.14, 0.15, 12), mBowl, [0, 1.90, 0.28]);
    parent.add(g);
    return g;
  }

  // 8. 柴火厨房右侧远角水泥洗碗池（母版 2）
  function createStoneSink(parent, pos, stoneTex) {
    const g = new THREE.Group();
    g.position.set(pos[0], pos[1], pos[2]);
    const mStone = matte('sink_stone', 0x767f89, 0.92, stoneTex);
    const mTap = matte('sink_tap', 0x565e68, 0.55);
    addM(g, new THREE.BoxGeometry(0.95, 0.82, 0.72), mStone, [0, 0.41, 0]);
    addM(g, new THREE.BoxGeometry(0.76, 0.12, 0.54), matte('sink_in', 0x454e58, 0.9), [0, 0.78, 0]);
    addM(g, new THREE.CylinderGeometry(0.025, 0.025, 0.34, 8), mTap, [0.32, 0.98, 0]);
    parent.add(g);
    return g;
  }

  // 9. 老木八仙方桌 + 小长凳（大厅/厨房）
  function createWoodTable(parent, pos, woodTex, scale = 1.0) {
    const g = new THREE.Group();
    g.position.set(pos[0], pos[1], pos[2]);
    g.scale.setScalar(scale);
    const mWood = matte('table_wood', 0x674027, 0.90, woodTex);
    addM(g, new THREE.BoxGeometry(1.35, 0.09, 1.05), mWood, [0, 0.78, 0]);
    for (const [lx, lz] of [[-0.56, -0.42], [0.56, -0.42], [-0.56, 0.42], [0.56, 0.42]]) {
      addM(g, new THREE.BoxGeometry(0.09, 0.76, 0.09), mWood, [lx, 0.38, lz]);
    }
    parent.add(g);
    return g;
  }

  // 10. 卧室老木床 / 凉席床
  function createBed3D(parent, pos, woodTex, isCoolMat = false) {
    const g = new THREE.Group();
    g.position.set(pos[0], pos[1], pos[2]);
    const mWood = matte('bed_wood', 0x613c24, 0.90, woodTex);
    const mMat = isCoolMat ? matte('cool_mat', 0xc9aa64, 0.92) : matte('bed_quilt', 0x7e6d61, 0.94);
    const mPillow = matte('bed_pillow', 0xded5c2, 0.94);
    if (isCoolMat) {
      addM(g, new THREE.BoxGeometry(1.9, 0.14, 0.96), mMat, [0, 0.46, 0]);
      for (const [lx, lz] of [[-0.84, -0.4], [0.84, -0.4], [-0.84, 0.4], [0.84, 0.4]]) {
        addM(g, new THREE.BoxGeometry(0.08, 0.44, 0.08), mWood, [lx, 0.22, lz]);
      }
      addM(g, new THREE.BoxGeometry(0.36, 0.12, 0.56), mPillow, [-0.66, 0.58, 0]);
    } else {
      addM(g, new THREE.BoxGeometry(1.45, 0.28, 2.05), mMat, [0, 0.48, 0]);
      addM(g, new THREE.BoxGeometry(1.52, 0.14, 2.12), mWood, [0, 0.30, 0]);
      addM(g, new THREE.BoxGeometry(1.52, 1.05, 0.10), mWood, [0, 0.62, -1.04]);
      addM(g, new THREE.BoxGeometry(1.52, 0.65, 0.10), mWood, [0, 0.42, 1.04]);
      addM(g, new THREE.BoxGeometry(0.56, 0.14, 0.34), mPillow, [0, 0.68, -0.74]);
    }
    parent.add(g);
    return g;
  }

  // 11. 竹篱笆段（室外右侧山墙旁鸡圈 + 后院）
  function createBambooFence(parent, startXZ, endXZ, height = 0.88) {
    const g = new THREE.Group();
    const mBam = matte('bamboo_fence', 0xa68952, 0.92);
    const dx = endXZ[0] - startXZ[0];
    const dz = endXZ[1] - startXZ[1];
    const len = Math.hypot(dx, dz);
    const ang = Math.atan2(dx, dz);
    const count = Math.max(2, Math.floor(len / 0.22));
    for (let i = 0; i <= count; i++) {
      const t = i / count;
      const px = startXZ[0] + dx * t;
      const pz = startXZ[1] + dz * t;
      addM(g, new THREE.CylinderGeometry(0.028, 0.032, height, 6), mBam, [px, height * 0.5, pz]);
    }
    // 两条横绑竹竿
    const mx = (startXZ[0] + endXZ[0]) * 0.5;
    const mz = (startXZ[1] + endXZ[1]) * 0.5;
    addM(g, new THREE.BoxGeometry(0.05, 0.05, len), mBam, [mx, height * 0.76, mz], [0, ang, 0]);
    addM(g, new THREE.BoxGeometry(0.05, 0.05, len), mBam, [mx, height * 0.28, mz], [0, ang, 0]);
    parent.add(g);
    return g;
  }

  return {
    matte,
    createFirecrackerBasket,
    createFirewoodStack,
    createStoneWell,
    createFruitTree,
    createChicken3D,
    createEarthStove,
    createWoodCupboard,
    createStoneSink,
    createWoodTable,
    createBed3D,
    createBambooFence
  };
})();
