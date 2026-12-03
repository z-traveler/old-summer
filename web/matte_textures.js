/**
 * 《临澧的夏天》8 张通用手绘哑光无缝贴图库 + 积雨云远山背景（严格遵循 Art Bible）
 * 规则：
 *   - 零纯黑描边，固有色明度 V 严控 25%~88%
 *   - 全局材质 Roughness 0.85~0.95 锁死哑光手绘块面质感
 */
const MatteTextures = (() => {
  function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }

  function addPainterlyGrain(ctx, w, h, strength = 12) {
    const img = ctx.getImageData(0, 0, w, h);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 10) continue;
      const n = (Math.random() - 0.5) * strength;
      d[i] = Math.max(0, Math.min(255, d[i] + n));
      d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
      d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n));
    }
    ctx.putImageData(img, 0, 0);
  }

  function toTex(canvas, rx = 1, ry = 1) {
    const tex = new THREE.CanvasTexture(canvas);
    tex.encoding = THREE.sRGBEncoding;
    if (rx !== 1 || ry !== 1) {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(rx, ry);
    }
    tex.needsUpdate = true;
    return tex;
  }

  // 1. 深红茶老木（#6B442A ~ #825435，保留温润木质，绝不下探死黑）
  function oldWood(rx = 2, ry = 2) {
    const w = 256, h = 256;
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#6c452b';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 36; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#7d5234' : '#583721';
      ctx.globalAlpha = 0.25 + Math.random() * 0.25;
      const x = Math.random() * w;
      ctx.fillRect(x, 0, 4 + Math.random() * 14, h);
    }
    // 淡淡木板拼缝（暖深赭，非纯黑）
    ctx.globalAlpha = 0.45;
    ctx.fillStyle = '#472b19';
    for (const sx of [64, 128, 192]) ctx.fillRect(sx, 0, 2, h);
    ctx.globalAlpha = 1;
    addPainterlyGrain(ctx, w, h, 14);
    return toTex(c, rx, ry);
  }

  // 2. 泛暖旧白灰墙（封顶暖米纸色 #E5DDD0，底部泛暖旧斑驳，绝不用纯白）
  function plasterWall(rx = 2, ry = 1) {
    const w = 256, h = 256;
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#dfd7c8');
    g.addColorStop(0.7, '#d5cbb8');
    g.addColorStop(1, '#c3b69f');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) {
      ctx.fillStyle = i % 3 === 0 ? '#c7baa3' : (i % 3 === 1 ? '#ebe4d6' : '#b7aa94');
      ctx.globalAlpha = 0.14 + Math.random() * 0.14;
      ctx.beginPath();
      ctx.ellipse(Math.random() * w, Math.random() * h, 18 + Math.random() * 38, 12 + Math.random() * 26, Math.random() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    addPainterlyGrain(ctx, w, h, 12);
    return toTex(c, rx, ry);
  }

  // 3. 红青混砌老砖（柴火厨房土灶与厚砖烟囱核心材质）
  function mixedBrick(rx = 2, ry = 2) {
    const w = 256, h = 256;
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#9b9286'; // 柔和灰浆缝
    ctx.fillRect(0, 0, w, h);
    const rows = 8, cols = 4;
    const bh = h / rows, bw = w / cols;
    const brickPalette = ['#9e513e', '#8e4838', '#a85d47', '#676e78', '#757a80', '#8b5748'];
    for (let r = 0; r < rows; r++) {
      const off = (r % 2) * (bw * 0.5);
      for (let col = -1; col <= cols; col++) {
        const bx = col * bw + off + 2;
        const by = r * bh + 2;
        ctx.fillStyle = brickPalette[(r * 5 + col * 3 + 12) % brickPalette.length];
        ctx.fillRect(bx, by, bw - 4, bh - 4);
        // 轻微笔触高光
        ctx.fillStyle = 'rgba(244, 232, 212, 0.10)';
        ctx.fillRect(bx + 2, by + 2, bw - 10, 5);
      }
    }
    addPainterlyGrain(ctx, w, h, 14);
    return toTex(c, rx, ry);
  }

  // 4. 青瓦片（纵向瓦垄起伏，带冷蓝灰底色）
  function roofTile(rx = 6, ry = 3) {
    const w = 256, h = 256;
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#485260';
    ctx.fillRect(0, 0, w, h);
    const cols = 8;
    const cw = w / cols;
    for (let i = 0; i < cols; i++) {
      const gx = ctx.createLinearGradient(i * cw, 0, (i + 1) * cw, 0);
      gx.addColorStop(0, '#3a4352');
      gx.addColorStop(0.45, '#626f80');
      gx.addColorStop(1, '#3c4554');
      ctx.fillStyle = gx;
      ctx.fillRect(i * cw, 0, cw, h);
    }
    // 横向叠瓦片节
    ctx.fillStyle = 'rgba(34, 42, 54, 0.38)';
    for (let y = 0; y < h; y += 32) {
      ctx.fillRect(0, y, w, 3);
    }
    addPainterlyGrain(ctx, w, h, 10);
    return toTex(c, rx, ry);
  }

  // 5. 青石板地（冷青灰大石板拼缝，厨房与台阶核心地材）
  function stoneFlag(rx = 3, ry = 3) {
    const w = 256, h = 256;
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#454e5c';
    ctx.fillRect(0, 0, w, h);
    const palette = ['#647080', '#5a6676', '#6d7785', '#5d6875', '#737c86'];
    const rows = 4;
    const rh = h / rows;
    for (let r = 0; r < rows; r++) {
      let x = (r % 2 === 0) ? 0 : -36;
      let idx = r * 7;
      while (x < w) {
        const sw = 58 + ((idx * 23) % 44);
        ctx.fillStyle = palette[idx % palette.length];
        ctx.fillRect(x + 2, r * rh + 2, sw - 4, rh - 4);
        ctx.fillStyle = 'rgba(220, 230, 240, 0.08)';
        ctx.fillRect(x + 4, r * rh + 4, sw - 12, 8);
        x += sw;
        idx++;
      }
    }
    addPainterlyGrain(ctx, w, h, 14);
    return toTex(c, rx, ry);
  }

  // 6. 暖灰夯土 / 沃场地（低饱和高呼吸感）
  function earthCourtyard(rx = 4, ry = 3) {
    const w = 256, h = 256;
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#d6c8ad';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 45; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#e1d5bc' : '#c5b598';
      ctx.globalAlpha = 0.18 + Math.random() * 0.16;
      ctx.beginPath();
      ctx.ellipse(Math.random() * w, Math.random() * h, 18 + Math.random() * 44, 12 + Math.random() * 28, Math.random() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    addPainterlyGrain(ctx, w, h, 12);
    return toTex(c, rx, ry);
  }

  // 7. 金黄晒谷 / 干稻草（10% 单点色彩爆点 #F0B941）
  function goldenGrain(rx = 3, ry = 2) {
    const w = 256, h = 256;
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#eab642';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 180; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#f4cb63' : '#d69d2c';
      ctx.globalAlpha = 0.45;
      ctx.fillRect(Math.random() * w, Math.random() * h, 10 + Math.random() * 14, 3);
    }
    ctx.globalAlpha = 1;
    addPainterlyGrain(ctx, w, h, 14);
    return toTex(c, rx, ry);
  }

  // 8. 嫩绿草地 / 水田底色
  function greenMeadow(rx = 6, ry = 6) {
    const w = 256, h = 256;
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#6da948';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 48; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#84bd55' : '#56913a';
      ctx.globalAlpha = 0.22 + Math.random() * 0.16;
      ctx.beginPath();
      ctx.ellipse(Math.random() * w, Math.random() * h, 18 + Math.random() * 40, 14 + Math.random() * 28, Math.random() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    addPainterlyGrain(ctx, w, h, 12);
    return toTex(c, rx, ry);
  }

  // 无线水彩远山 + 盛夏大朵积雨云背景板（完美呼应三张母版的青蓝晴空大白云！）
  function summerSkyHills() {
    const w = 1024, h = 512;
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');

    // 天空渐变
    const sky = ctx.createLinearGradient(0, 0, 0, h * 0.72);
    sky.addColorStop(0, '#5a9be0');
    sky.addColorStop(0.55, '#8bc2eb');
    sky.addColorStop(1, '#cfe7ee');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // 标志性大朵盛夏积雨云（受光暖乳白 + 底部冷蓝灰影，无线柔和块面）
    const cloudShadow = '#c3d7ea';
    const cloudLit = '#faf6ec';
    const clouds = [
      [512, 168, 120], [420, 200, 88], [608, 198, 92], [350, 232, 66], [684, 230, 72],
      [180, 224, 78], [110, 245, 58], [250, 248, 56],
      [836, 216, 80], [912, 238, 62], [768, 244, 54]
    ];
    for (const [cx, cy, r] of clouds) {
      ctx.fillStyle = cloudShadow;
      ctx.beginPath();
      ctx.arc(cx, cy + 12, r, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const [cx, cy, r] of clouds) {
      ctx.fillStyle = cloudLit;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.94, 0, Math.PI * 2);
      ctx.fill();
    }

    // 远山层 1（淡雾青蓝）
    ctx.fillStyle = '#89b4b8';
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.quadraticCurveTo(180, 245, 390, 315);
    ctx.quadraticCurveTo(610, 220, 820, 305);
    ctx.quadraticCurveTo(940, 265, w, 310);
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();

    // 远山层 2（柔和青绿湘北低丘）
    ctx.fillStyle = '#6c9f74';
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.quadraticCurveTo(140, 320, 320, 368);
    ctx.quadraticCurveTo(540, 305, 760, 365);
    ctx.quadraticCurveTo(910, 325, w, 365);
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();

    // 近景淡绿树林带
    ctx.fillStyle = '#5a8e56';
    ctx.fillRect(0, 415, w, h - 415);
    addPainterlyGrain(ctx, w, h, 8);
    return toTex(c, 1, 1);
  }

  // 无线水彩稻穗透明卡片（无黑描边！）
  function linelessRiceCluster() {
    const w = 128, h = 112;
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');
    for (let i = 0; i < 11; i++) {
      const x0 = 18 + i * 9;
      const lean = (i - 5) * 6.5;
      ctx.strokeStyle = i % 3 === 0 ? '#65ab3c' : (i % 3 === 1 ? '#80c248' : '#4f9134');
      ctx.lineWidth = 4.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x0, h - 2);
      ctx.quadraticCurveTo(x0 + lean * 0.45, h * 0.46, x0 + lean, 12 + (i % 3) * 10);
      ctx.stroke();
    }
    return toTex(c, 1, 1);
  }

  // 极简暖茶单线门牌（呼应方案 B UI：暖纸底 #F4EDE0 + 暖焦墨字 #3A2B22，无黑粗框）
  function warmDoorTag(text) {
    const w = 220, h = 58;
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');
    ctx.fillStyle = 'rgba(244, 237, 224, 0.90)';
    ctx.beginPath();
    ctx.roundRect(6, 6, w - 12, h - 12, 10);
    ctx.fill();
    ctx.strokeStyle = '#5a4435';
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.fillStyle = '#3a2b22';
    ctx.font = 'bold 24px "Microsoft YaHei", "PingFang SC", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, w * 0.5, h * 0.52);
    return toTex(c, 1, 1);
  }

  return {
    oldWood,
    plasterWall,
    mixedBrick,
    roofTile,
    stoneFlag,
    earthCourtyard,
    goldenGrain,
    greenMeadow,
    summerSkyHills,
    linelessRiceCluster,
    warmDoorTag
  };
})();
