/**
 * 毛笔枯笔墨线 + 宣纸噪点程序化纸片贴图工厂（阶段一白模用）
 */
const BrushTextures = (() => {
  const INK = '#1f1812';

  function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }

  function addPaperGrain(ctx, w, h, strength = 14) {
    const img = ctx.getImageData(0, 0, w, h);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 20) continue;
      const n = (Math.random() - 0.5) * strength;
      d[i] = Math.max(0, Math.min(255, d[i] + n));
      d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
      d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n));
    }
    ctx.putImageData(img, 0, 0);
  }

  function brushStrokePath(ctx, drawPathFn, width = 4, color = INK) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let pass = 0; pass < 2; pass++) {
      ctx.lineWidth = pass === 0 ? width : width * 0.55;
      ctx.globalAlpha = pass === 0 ? 0.92 : 0.45;
      ctx.translate(pass === 0 ? 0 : 1.0, pass === 0 ? 0 : -0.8);
      ctx.beginPath();
      drawPathFn(ctx);
      ctx.stroke();
    }
    ctx.restore();
  }

  function toTexture(canvas, repeatX = 1, repeatY = 1) {
    const tex = new THREE.CanvasTexture(canvas);
    tex.encoding = THREE.sRGBEncoding;
    if (repeatX > 1 || repeatY > 1) {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(repeatX, repeatY);
    }
    tex.needsUpdate = true;
    return tex;
  }

  function createCharacter(opts) {
    const { body, skin, hair, accent, label } = opts;
    const w = 140, h = 210;
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');
    const cx = w * 0.5;

    // 腿
    for (const dir of [-1, 1]) {
      const lx = cx + dir * 16;
      ctx.fillStyle = skin;
      ctx.beginPath();
      ctx.roundRect(lx - 7, 152, 14, 46, 5);
      ctx.fill();
      brushStrokePath(ctx, (g) => g.roundRect(lx - 7, 152, 14, 46, 5), 4);
      // 布鞋
      ctx.fillStyle = '#2a221b';
      ctx.beginPath();
      ctx.ellipse(lx + dir * 2, 198, 12, 6, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // 上衣/衣身（毛笔略带手绘弧度）
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(cx - 26, 86);
    ctx.quadraticCurveTo(cx - 42, 126, cx - 36, 162);
    ctx.quadraticCurveTo(cx, 170, cx + 36, 162);
    ctx.quadraticCurveTo(cx + 42, 126, cx + 26, 86);
    ctx.closePath();
    ctx.fill();
    brushStrokePath(ctx, (g) => {
      g.moveTo(cx - 26, 86);
      g.quadraticCurveTo(cx - 42, 126, cx - 36, 162);
      g.quadraticCurveTo(cx, 170, cx + 36, 162);
      g.quadraticCurveTo(cx + 42, 126, cx + 26, 86);
      g.closePath();
    }, 5);

    // 领口/衣襟细线
    if (accent) {
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.ellipse(cx, 94, 15, 7, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // 头
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.arc(cx, 54, 28, 0, Math.PI * 2);
    ctx.fill();
    brushStrokePath(ctx, (g) => g.arc(cx, 54, 28, 0, Math.PI * 2), 5);

    // 头发/发髻
    ctx.fillStyle = hair;
    ctx.beginPath();
    ctx.arc(cx, 44, 27, Math.PI * 1.02, Math.PI * 1.98);
    ctx.quadraticCurveTo(cx, 38, cx - 27, 44);
    ctx.fill();
    if (label === 'grandma') {
      ctx.beginPath();
      ctx.arc(cx + 22, 34, 11, 0, Math.PI * 2);
      ctx.fill();
      brushStrokePath(ctx, (g) => g.arc(cx + 22, 34, 11, 0, Math.PI * 2), 3.5);
    }
    brushStrokePath(ctx, (g) => g.arc(cx, 44, 27, Math.PI * 1.02, Math.PI * 1.98), 4.5);

    // 简洁豆豆眼（有神态）
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(cx - 9, 55, 3, 0, Math.PI * 2);
    ctx.arc(cx + 9, 55, 3, 0, Math.PI * 2);
    ctx.fill();
    // 淡淡腮红
    ctx.fillStyle = 'rgba(204, 96, 78, 0.28)';
    ctx.beginPath();
    ctx.arc(cx - 15, 62, 5, 0, Math.PI * 2);
    ctx.arc(cx + 15, 62, 5, 0, Math.PI * 2);
    ctx.fill();

    addPaperGrain(ctx, w, h, 18);
    return toTexture(c);
  }

  function createFirecrackerBasket() {
    const w = 150, h = 128;
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');

    // 艳红鞭炮堆（暗屋视觉亮点）
    for (let i = 0; i < 18; i++) {
      const rx = 38 + (i % 6) * 14 + (Math.random() - 0.5) * 4;
      const ry = 30 + Math.floor(i / 6) * 11 + (Math.random() - 0.5) * 4;
      ctx.fillStyle = i % 2 === 0 ? '#cc261f' : '#e03528';
      ctx.beginPath();
      ctx.roundRect(rx, ry, 10, 26, 3);
      ctx.fill();
      brushStrokePath(ctx, (g) => g.roundRect(rx, ry, 10, 26, 3), 2.2);
    }

    // 竹筐身
    ctx.fillStyle = '#9c7844';
    ctx.beginPath();
    ctx.moveTo(22, 54);
    ctx.lineTo(128, 54);
    ctx.lineTo(114, 118);
    ctx.lineTo(36, 118);
    ctx.closePath();
    ctx.fill();
    // 竹编纹
    ctx.strokeStyle = 'rgba(52, 34, 14, 0.45)';
    ctx.lineWidth = 2;
    for (let y = 66; y < 114; y += 11) {
      ctx.beginPath();
      ctx.moveTo(28, y);
      ctx.lineTo(122, y);
      ctx.stroke();
    }
    brushStrokePath(ctx, (g) => {
      g.moveTo(22, 54);
      g.lineTo(128, 54);
      g.lineTo(114, 118);
      g.lineTo(36, 118);
      g.closePath();
    }, 5);

    addPaperGrain(ctx, w, h, 18);
    return toTexture(c);
  }

  function createFurniture(kind) {
    const w = 180, h = 130;
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');

    if (kind === 'table') {
      ctx.fillStyle = '#5a3922';
      ctx.fillRect(20, 32, 140, 24);
      ctx.fillStyle = '#462a18';
      ctx.fillRect(30, 56, 16, 62);
      ctx.fillRect(134, 56, 16, 62);
      ctx.fillRect(46, 78, 88, 10);
      brushStrokePath(ctx, (g) => {
        g.rect(20, 32, 140, 24);
        g.rect(30, 56, 16, 62);
        g.rect(134, 56, 16, 62);
      }, 4.5);
    } else if (kind === 'wood_bed') {
      // 老式架子木床
      ctx.fillStyle = '#452a19';
      ctx.fillRect(16, 14, 18, 104);
      ctx.fillRect(146, 28, 16, 90);
      ctx.fillStyle = '#6c4932';
      ctx.fillRect(34, 56, 112, 32);
      ctx.fillStyle = '#8b6a4e';
      ctx.fillRect(34, 48, 112, 16);
      brushStrokePath(ctx, (g) => {
        g.rect(16, 14, 18, 104);
        g.rect(146, 28, 16, 90);
        g.rect(34, 56, 112, 32);
      }, 4.5);
    } else if (kind === 'cool_bed') {
      // 凉席竹床
      ctx.fillStyle = '#c8aa66';
      ctx.fillRect(18, 56, 144, 24);
      ctx.fillStyle = '#7c5d30';
      ctx.fillRect(26, 80, 12, 36);
      ctx.fillRect(142, 80, 12, 36);
      // 枕头
      ctx.fillStyle = '#d9cfb8';
      ctx.beginPath();
      ctx.roundRect(26, 42, 32, 16, 6);
      ctx.fill();
      brushStrokePath(ctx, (g) => {
        g.rect(18, 56, 144, 24);
        g.rect(26, 80, 12, 36);
        g.rect(142, 80, 12, 36);
        g.roundRect(26, 42, 32, 16, 6);
      }, 4);
    } else if (kind === 'stove') {
      // 烧柴火大灶台
      ctx.fillStyle = '#4d4640';
      ctx.fillRect(18, 44, 144, 74);
      // 大黑铁锅
      ctx.fillStyle = '#1e1c1b';
      ctx.beginPath();
      ctx.ellipse(68, 44, 34, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      // 灶膛微弱橘红火光
      ctx.fillStyle = '#e06c28';
      ctx.beginPath();
      ctx.arc(68, 102, 16, Math.PI, 0);
      ctx.fill();
      brushStrokePath(ctx, (g) => {
        g.rect(18, 44, 144, 74);
        g.ellipse(68, 44, 34, 14, 0, 0, Math.PI * 2);
      }, 4.5);
    } else if (kind === 'rack') {
      // 农具/农药木架
      ctx.fillStyle = '#533d29';
      ctx.fillRect(24, 18, 12, 102);
      ctx.fillRect(144, 18, 12, 102);
      ctx.fillRect(24, 42, 132, 10);
      ctx.fillRect(24, 78, 132, 10);
      // 瓶罐/工具剪影
      ctx.fillStyle = '#5d7c58';
      ctx.fillRect(46, 20, 18, 22);
      ctx.fillStyle = '#8b6a3e';
      ctx.fillRect(88, 16, 24, 26);
      ctx.fillStyle = '#6c7278';
      ctx.fillRect(54, 54, 28, 24);
      brushStrokePath(ctx, (g) => {
        g.rect(24, 18, 12, 102);
        g.rect(144, 18, 12, 102);
        g.rect(24, 42, 132, 10);
        g.rect(24, 78, 132, 10);
      }, 4);
    } else {
      // 澡房大木盆
      ctx.fillStyle = '#7a5938';
      ctx.beginPath();
      ctx.ellipse(90, 56, 56, 20, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(36, 56, 108, 46);
      ctx.fillStyle = '#5e7e86';
      ctx.beginPath();
      ctx.ellipse(90, 56, 46, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      brushStrokePath(ctx, (g) => {
        g.ellipse(90, 56, 56, 20, 0, 0, Math.PI * 2);
        g.moveTo(36, 56);
        g.lineTo(36, 102);
        g.lineTo(144, 102);
        g.lineTo(144, 56);
      }, 4.5);
    }

    addPaperGrain(ctx, w, h, 16);
    return toTexture(c);
  }

  function createPomeloTree() {
    const w = 260, h = 300;
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');

    // 树干
    ctx.fillStyle = '#5c4028';
    ctx.beginPath();
    ctx.moveTo(116, 140);
    ctx.quadraticCurveTo(112, 220, 102, 288);
    ctx.lineTo(156, 288);
    ctx.quadraticCurveTo(146, 220, 144, 140);
    ctx.closePath();
    ctx.fill();
    brushStrokePath(ctx, (g) => {
      g.moveTo(116, 140);
      g.quadraticCurveTo(112, 220, 102, 288);
      g.lineTo(156, 288);
      g.quadraticCurveTo(146, 220, 144, 140);
    }, 6);

    // 团块毛笔绿冠
    const blobs = [
      [130, 106, 82, '#3d7432'],
      [78, 126, 52, '#316228'],
      [182, 124, 56, '#48823a'],
      [130, 70, 58, '#528e40']
    ];
    for (const [bx, by, r, col] of blobs) {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(bx, by, r, 0, Math.PI * 2);
      ctx.fill();
      brushStrokePath(ctx, (g) => g.arc(bx, by, r, 0, Math.PI * 2), 5.5);
    }

    // 挂着青柚子
    const pomelos = [[94, 120], [156, 96], [134, 144], [176, 134]];
    for (const [px, py] of pomelos) {
      ctx.fillStyle = '#a9c445';
      ctx.beginPath();
      ctx.arc(px, py, 13, 0, Math.PI * 2);
      ctx.fill();
      brushStrokePath(ctx, (g) => g.arc(px, py, 13, 0, Math.PI * 2), 3);
    }

    addPaperGrain(ctx, w, h, 20);
    return toTexture(c);
  }

  function createRiceCluster() {
    const w = 130, h = 115;
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');
    for (let i = 0; i < 9; i++) {
      const x0 = 24 + i * 10;
      const lean = (i - 4) * 7;
      ctx.strokeStyle = i % 2 === 0 ? '#4d8e2e' : '#65a838';
      ctx.lineWidth = 4.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x0, h - 4);
      ctx.quadraticCurveTo(x0 + lean * 0.4, h * 0.45, x0 + lean, 16 + (i % 3) * 10);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(28, 42, 16, 0.65)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
    addPaperGrain(ctx, w, h, 14);
    return toTexture(c);
  }

  function createChicken() {
    const w = 96, h = 88;
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#e5d4b0';
    ctx.beginPath();
    ctx.ellipse(52, 54, 24, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(30, 36, 13, 0, Math.PI * 2);
    ctx.fill();
    // 鸡冠
    ctx.fillStyle = '#c83428';
    ctx.beginPath();
    ctx.arc(28, 22, 6, 0, Math.PI * 2);
    ctx.fill();
    brushStrokePath(ctx, (g) => {
      g.ellipse(52, 54, 24, 18, 0, 0, Math.PI * 2);
      g.arc(30, 36, 13, 0, Math.PI * 2);
    }, 3.5);
    addPaperGrain(ctx, w, h, 14);
    return toTexture(c);
  }

  function createGroundTexture(baseHex, patchHex, repeat = 4) {
    const w = 256, h = 256;
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 42; i++) {
      ctx.fillStyle = patchHex;
      ctx.globalAlpha = 0.12 + Math.random() * 0.12;
      ctx.beginPath();
      ctx.ellipse(
        Math.random() * w,
        Math.random() * h,
        14 + Math.random() * 34,
        10 + Math.random() * 24,
        Math.random() * Math.PI,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }
    ctx.globalAlpha = 1.0;
    addPaperGrain(ctx, w, h, 20);
    return toTexture(c, repeat, repeat);
  }

  function createDistantHills() {
    const w = 1024, h = 256;
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');
    // 远山第一层（淡青灰）
    ctx.fillStyle = '#87a896';
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.quadraticCurveTo(160, 72, 340, 128);
    ctx.quadraticCurveTo(540, 44, 740, 118);
    ctx.quadraticCurveTo(890, 68, w, 136);
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();
    // 远山第二层（青绿近丘）
    ctx.fillStyle = '#5c8c58';
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.quadraticCurveTo(130, 138, 280, 168);
    ctx.quadraticCurveTo(460, 110, 660, 164);
    ctx.quadraticCurveTo(840, 124, w, 178);
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();
    // 毛笔淡淡山脊线
    brushStrokePath(ctx, (g) => {
      g.moveTo(0, 185);
      g.quadraticCurveTo(130, 138, 280, 168);
      g.quadraticCurveTo(460, 110, 660, 164);
      g.quadraticCurveTo(840, 124, w, 178);
    }, 3.5, 'rgba(32, 46, 30, 0.45)');
    addPaperGrain(ctx, w, h, 14);
    return toTexture(c);
  }

  function createDoorLabel(text) {
    const w = 220, h = 64;
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');
    ctx.fillStyle = 'rgba(244, 235, 214, 0.90)';
    ctx.beginPath();
    ctx.roundRect(6, 6, w - 12, h - 12, 10);
    ctx.fill();
    brushStrokePath(ctx, (g) => g.roundRect(6, 6, w - 12, h - 12, 10), 4);
    ctx.fillStyle = '#241a12';
    ctx.font = 'bold 26px "Microsoft YaHei", "PingFang SC", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, w * 0.5, h * 0.52);
    return toTexture(c);
  }

  return {
    createCharacter,
    createFirecrackerBasket,
    createFurniture,
    createPomeloTree,
    createRiceCluster,
    createChicken,
    createGroundTexture,
    createDistantHills,
    createDoorLabel
  };
})();
