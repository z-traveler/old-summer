(function () {
  "use strict";

  const TILE = 48;

  function makeCanvas(w, h, drawFn) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d");
    drawFn(ctx, w, h);
    return c;
  }

  function rngSeed(seed) {
    let s = (seed >>> 0) || 1;
    return function () {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  // 极细枯笔茶墨抖动描边（《小妖怪的夏天》干笔淡彩勾线质感）
  function inkStroke(ctx, pts, col = "rgba(62, 44, 30, 0.62)", lw = 1.6) {
    if (pts.length < 2) return;
    ctx.save();
    ctx.strokeStyle = col;
    ctx.lineWidth = lw;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) {
      ctx.lineTo(pts[i][0], pts[i][1]);
    }
    ctx.stroke();
    ctx.restore();
  }

  // 熟宣纸纤维平铺纹理（256x256）
  function makePaperGrain() {
    return makeCanvas(256, 256, (ctx, w, h) => {
      const rand = rngSeed(9911);
      ctx.fillStyle = "#f5ebd5";
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 650; i++) {
        const x = rand() * w, y = rand() * h;
        const len = 4 + rand() * 16;
        const ang = rand() * Math.PI * 2;
        ctx.strokeStyle = rand() > 0.5 ? "rgba(182, 158, 120, 0.14)" : "rgba(255, 250, 240, 0.18)";
        ctx.lineWidth = 0.8 + rand() * 0.9;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
        ctx.stroke();
      }
      for (let i = 0; i < 45; i++) {
        ctx.fillStyle = "rgba(196, 174, 138, 0.08)";
        ctx.beginPath();
        ctx.arc(rand() * w, rand() * h, 10 + rand() * 24, 0, Math.PI * 2);
        ctx.fill();
      }
    });
  }

  // --- 室内保留的 48x48 图块 ---
  function makeStoneTile(variant) {
    return makeCanvas(TILE, TILE, (ctx, w, h) => {
      const rand = rngSeed(709 + variant * 31);
      ctx.fillStyle = "#626a75";
      ctx.fillRect(0, 0, w, h);
      const slabs = [
        [2, 2, 22, 20], [26, 2, 20, 20],
        [2, 24, 15, 22], [19, 24, 27, 22]
      ];
      for (const [sx, sy, sw, sh] of slabs) {
        const tone = 108 + Math.floor((rand() - 0.5) * 16);
        ctx.fillStyle = `rgb(${tone}, ${tone + 5}, ${tone + 12})`;
        roundRect(ctx, sx, sy, sw, sh, 2);
        ctx.fill();
        ctx.strokeStyle = "rgba(52, 46, 40, 0.25)";
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    });
  }

  function makeWoodTile(variant) {
    return makeCanvas(TILE, TILE, (ctx, w, h) => {
      const rand = rngSeed(881 + variant * 17);
      ctx.fillStyle = "#7a5236";
      ctx.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 12) {
        ctx.fillStyle = rand() > 0.5 ? "#875c3d" : "#744c31";
        ctx.fillRect(0, y, w, 11);
        ctx.fillStyle = "rgba(56, 34, 20, 0.45)";
        ctx.fillRect(0, y + 11, w, 1);
        ctx.fillStyle = "rgba(176, 132, 92, 0.18)";
        ctx.fillRect(4 + rand() * 14, y + 4, 16, 1.5);
      }
    });
  }

  function makeWallTile() {
    return makeCanvas(TILE, TILE, (ctx, w) => {
      ctx.fillStyle = "#3c2a20";
      ctx.fillRect(0, 0, w, 10);
      ctx.fillStyle = "#dcd1be";
      ctx.fillRect(0, 10, w, 24);
      ctx.fillStyle = "#958e84";
      ctx.fillRect(0, 34, w, 14);
      ctx.fillStyle = "rgba(56, 40, 28, 0.25)";
      ctx.fillRect(0, 33, w, 2);
    });
  }

  // --- 《小妖怪的夏天》水墨淡彩整张村落地面（对齐真实布局，无鱼塘与东侧公路） ---
  function buildVillageGround(map) {
    const W = map.width * TILE;
    const H = map.height * TILE;
    return makeCanvas(W, H, (ctx) => {
      const rand = rngSeed(200508);

      // 1. 熟宣暖米白基底 + 矿物质青绿盛夏草坡水彩底色
      const baseGrad = ctx.createLinearGradient(0, 0, 0, H);
      baseGrad.addColorStop(0.0, "#dce4c8");
      baseGrad.addColorStop(0.14, "#86a766");
      baseGrad.addColorStop(0.55, "#749a56");
      baseGrad.addColorStop(1.0, "#668c4c");
      ctx.fillStyle = baseGrad;
      ctx.fillRect(0, 0, W, H);

      // 柔和晕染大块草色明暗变化
      for (let i = 0; i < 200; i++) {
        const bx = rand() * W, by = 110 + rand() * (H - 110);
        const rx = 50 + rand() * 130, ry = 35 + rand() * 85;
        const g = ctx.createRadialGradient(bx, by, 4, bx, by, rx);
        if (rand() > 0.45) {
          g.addColorStop(0, "rgba(156, 188, 98, 0.26)");
          g.addColorStop(1, "rgba(156, 188, 98, 0)");
        } else {
          g.addColorStop(0, "rgba(68, 106, 62, 0.22)");
          g.addColorStop(1, "rgba(68, 106, 62, 0)");
        }
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(bx, by, rx, ry, rand() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      }

      // 2. 最北边远山青黛水墨层次
      const mist = ctx.createLinearGradient(0, 0, 0, 180);
      mist.addColorStop(0, "#d7e3db");
      mist.addColorStop(0.65, "rgba(225, 232, 214, 0.65)");
      mist.addColorStop(1, "rgba(225, 232, 214, 0)");
      ctx.fillStyle = mist;
      ctx.fillRect(0, 0, W, 180);

      function drawMistyHill(normPts, fillCol) {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(0, 190);
        for (const [nx, py] of normPts) ctx.lineTo(nx * W, py);
        ctx.lineTo(W, 190);
        ctx.closePath();
        const hg = ctx.createLinearGradient(0, 10, 0, 175);
        hg.addColorStop(0, fillCol);
        hg.addColorStop(1, "rgba(218, 228, 210, 0.0)");
        ctx.fillStyle = hg;
        ctx.fill();
        ctx.restore();
      }
      drawMistyHill([
        [0, 96], [0.10, 52], [0.22, 80], [0.35, 32], [0.48, 66],
        [0.62, 28], [0.76, 68], [0.89, 44], [1.0, 76]
      ], "rgba(104, 134, 140, 0.44)");
      drawMistyHill([
        [0, 130], [0.13, 86], [0.28, 114], [0.43, 76], [0.57, 108],
        [0.72, 80], [0.87, 112], [1.0, 88]
      ], "rgba(86, 118, 104, 0.40)");

      // 3. 北排三户门前沃场与屋后通道（晕染无硬边）
      function paintWatercolorEarth(cx, cy, rx, ry, colIn, colOut) {
        ctx.save();
        const g = ctx.createRadialGradient(cx, cy, Math.min(rx, ry) * 0.30, cx, cy, Math.max(rx, ry));
        g.addColorStop(0, colIn);
        g.addColorStop(0.76, colOut);
        g.addColorStop(1, "rgba(206, 170, 114, 0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      // 屋后连通通道
      paintWatercolorEarth(23.5 * TILE, 3.0 * TILE, 8.8 * TILE, 2.0 * TILE, "#d8bd8b", "rgba(206, 172, 118, 0.72)");
      // 左邻居家沃场 (tx 2..12, ty 9..15)
      paintWatercolorEarth(7.0 * TILE, 12.2 * TILE, 5.8 * TILE, 3.8 * TILE, "#dec28e", "rgba(206, 170, 118, 0.88)");
      // 奶奶家主沃场 (tx 16..27, ty 9..15)
      paintWatercolorEarth(21.8 * TILE, 12.3 * TILE, 6.8 * TILE, 3.9 * TILE, "#e4c892", "rgba(212, 176, 120, 0.94)");
      // 右邻居家沃场 (tx 45..54, ty 9..15)
      paintWatercolorEarth(49.8 * TILE, 12.2 * TILE, 5.5 * TILE, 3.8 * TILE, "#dcc090", "rgba(204, 170, 118, 0.88)");

      // 4. 两条纵向窄间隔绿篱/浅水沟（左邻居与奶奶家之间、菜地与右邻居之间）
      function paintDividerStrip(xMid) {
        ctx.save();
        ctx.fillStyle = "rgba(62, 98, 56, 0.72)";
        roundRect(ctx, xMid - 20, 3.0 * TILE, 40, 12.6 * TILE, 14);
        ctx.fill();
        ctx.fillStyle = "rgba(96, 142, 74, 0.65)";
        for (let y = 3.4 * TILE; y <= 15.0 * TILE; y += 26) {
          ctx.beginPath();
          ctx.arc(xMid + Math.sin(y) * 5, y, 16, 0, Math.PI * 2);
          ctx.fill();
        }
        inkStroke(ctx, [[xMid - 14, 3.2 * TILE], [xMid - 14, 15.4 * TILE]], "rgba(56, 46, 34, 0.42)", 1.3);
        inkStroke(ctx, [[xMid + 14, 3.2 * TILE], [xMid + 14, 15.4 * TILE]], "rgba(56, 46, 34, 0.42)", 1.3);
        ctx.restore();
      }
      paintDividerStrip(14.0 * TILE);
      paintDividerStrip(43.5 * TILE);

      // 5. 农家菜地（偏屋与鸡圈右侧，tx 34.2..41.8, ty 4.2..15.2）
      ctx.save();
      ctx.fillStyle = "#6e563f";
      roundRect(ctx, 34.2 * TILE, 4.2 * TILE, 7.6 * TILE, 11.0 * TILE, 8);
      ctx.fill();
      // 菜地竹围边细线
      ctx.strokeStyle = "rgba(92, 68, 42, 0.62)";
      ctx.lineWidth = 2.4;
      roundRect(ctx, 34.2 * TILE, 4.2 * TILE, 7.6 * TILE, 11.0 * TILE, 8);
      ctx.stroke();
      // 4 列分垄种菜（青菜、辣椒、紫茄子）
      for (let col = 0; col < 4; col++) {
        const bx = (34.6 + col * 1.75) * TILE;
        ctx.fillStyle = "#5c4530";
        roundRect(ctx, bx, 6.3 * TILE, 1.35 * TILE, 8.4 * TILE, 5);
        ctx.fill();
        for (let vy = 6.8 * TILE; vy < 14.3 * TILE; vy += 24) {
          ctx.fillStyle = (col + Math.floor(vy)) % 2 === 0 ? "#4d8a45" : "#62a34e";
          ctx.beginPath();
          ctx.arc(bx + 18, vy, 11, 0, Math.PI * 2);
          ctx.arc(bx + 44, vy + 4, 10, 0, Math.PI * 2);
          ctx.fill();
          if (col === 1 && Math.floor(vy) % 3 === 0) {
            ctx.fillStyle = "#d94030";
            ctx.beginPath(); ctx.arc(bx + 32, vy + 2, 3.2, 0, Math.PI * 2); ctx.fill();
          } else if (col === 2 && Math.floor(vy) % 3 === 0) {
            ctx.fillStyle = "#6b3878";
            ctx.beginPath(); ctx.ellipse(bx + 30, vy + 3, 3.4, 5.2, 0.2, 0, Math.PI * 2); ctx.fill();
          }
        }
      }
      ctx.restore();

      // 6. 竹篱笆鸡圈地面与北/左/右三面篱笆（南面正门竹篱作为 Y 排序前景道具单独绘制）
      ctx.save();
      const cx0 = 27.7 * TILE, cy0 = 10.0 * TILE, cw = 4.0 * TILE, ch = 5.2 * TILE;
      ctx.fillStyle = "#c8a472";
      roundRect(ctx, cx0, cy0, cw, ch, 8);
      ctx.fill();
      ctx.strokeStyle = "#8f6b3c";
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(cx0, cy0 + ch);
      ctx.lineTo(cx0, cy0);
      ctx.lineTo(cx0 + cw, cy0);
      ctx.lineTo(cx0 + cw, cy0 + ch);
      ctx.stroke();
      for (let fx = cx0 + 8; fx <= cx0 + cw - 8; fx += 14) {
        ctx.fillStyle = "#a67f48";
        ctx.fillRect(fx, cy0 - 6, 4, 14);
      }
      for (let fy = cy0 + 8; fy <= cy0 + ch - 8; fy += 16) {
        ctx.fillStyle = "#9b7440";
        ctx.fillRect(cx0 - 2, fy, 6, 10);
        ctx.fillRect(cx0 + cw - 4, fy, 6, 10);
      }
      ctx.restore();

      // 7. 横向主土路 + 纵向南下土路 + 菜地两侧小路（使用 flat butt 端帽避免十字路口凸起包边）
      function paintSoftPath(pts, width, col = "#c7a16e", drawCenterDash = false) {
        ctx.save();
        ctx.lineCap = "butt";
        ctx.lineJoin = "round";
        ctx.strokeStyle = "rgba(168, 132, 84, 0.32)";
        ctx.lineWidth = width + 12;
        ctx.beginPath();
        pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
        ctx.stroke();
        ctx.strokeStyle = col;
        ctx.lineWidth = width;
        ctx.stroke();
        if (drawCenterDash) {
          ctx.strokeStyle = "rgba(92, 66, 44, 0.24)";
          ctx.lineWidth = 1.4;
          ctx.setLineDash([12, 8]);
          ctx.stroke();
        }
        ctx.restore();
      }
      // 先画田埂与分支小路，再画主土路盖缝，避免十字路口压线！
      paintSoftPath([[1.5 * TILE, 23.5 * TILE], [54.5 * TILE, 23.5 * TILE]], 32, "#97915c");
      paintSoftPath([[1.5 * TILE, 28.5 * TILE], [54.5 * TILE, 28.5 * TILE]], 32, "#97915c");
      for (const rx of [1.5, 10.5, 32.5, 43.5, 54.5]) {
        paintSoftPath([[rx * TILE, 17.6 * TILE], [rx * TILE, 28.8 * TILE]], 28, "#97915c");
      }
      paintSoftPath([[33.5 * TILE, 3.5 * TILE], [33.5 * TILE, 16.5 * TILE]], 36, "#c29c6a");
      paintSoftPath([[42.5 * TILE, 3.5 * TILE], [42.5 * TILE, 16.5 * TILE]], 36, "#c29c6a");
      paintSoftPath([[33.2 * TILE, 3.5 * TILE], [42.8 * TILE, 3.5 * TILE]], 32, "#c29c6a");
      // 南下纵向主土路 (tx 19..21，平接横向土路)
      paintSoftPath([[20.5 * TILE, 17.5 * TILE], [20.5 * TILE, H]], 116, "#caa674", false);
      // 东西贯通主土路 (ty 16..17，最后铺设盖住接缝)
      paintSoftPath([[0, 16.9 * TILE], [W, 16.9 * TILE]], 88, "#caa674", false);

      // 8. 精确绘制南半区 10 块水田（直接读取 map.paddyBlocks，保证与碰撞 100% 重合）
      function paintPaddyPool(x0, y0, w, h, seedOff) {
        ctx.save();
        const r = 10;
        const g = ctx.createLinearGradient(x0, y0, x0, y0 + h);
        g.addColorStop(0, "#629b8e");
        g.addColorStop(0.55, "#4c867c");
        g.addColorStop(1, "#3f746c");
        ctx.fillStyle = g;
        roundRect(ctx, x0, y0, w, h, r);
        ctx.fill();
        const skyRef = ctx.createRadialGradient(x0 + w * 0.4, y0 + h * 0.3, 10, x0 + w * 0.4, y0 + h * 0.4, w * 0.65);
        skyRef.addColorStop(0, "rgba(214, 238, 230, 0.25)");
        skyRef.addColorStop(1, "rgba(214, 238, 230, 0)");
        ctx.fillStyle = skyRef;
        roundRect(ctx, x0, y0, w, h, r);
        ctx.fill();
        ctx.strokeStyle = "rgba(68, 52, 36, 0.52)";
        ctx.lineWidth = 2.2;
        ctx.setLineDash([18, 5, 30, 4]);
        ctx.lineDashOffset = seedOff;
        roundRect(ctx, x0 - 2, y0 - 2, w + 4, h + 4, r);
        ctx.stroke();
        ctx.restore();
      }
      (map.paddyBlocks || []).forEach(([bx, by, bw, bh], idx) => {
        paintPaddyPool(bx * TILE + 4, by * TILE + 4, bw * TILE - 8, bh * TILE - 8, idx * 7);
      });

      // 9. 全村手绘干笔小草簇、碎石与田埂小黄花点缀
      for (let i = 0; i < 520; i++) {
        const x = rand() * W;
        const y = 110 + rand() * (H - 130);
        const tx = Math.floor(x / TILE), ty = Math.floor(y / TILE);
        const ch = (map.grid[ty] && map.grid[ty][tx]) || "G";
        if (ch === "G") {
          inkStroke(ctx, [[x, y], [x - 3, y - 6]], "rgba(52, 82, 42, 0.55)", 1.3);
          inkStroke(ctx, [[x + 3, y], [x + 6, y - 5]], "rgba(52, 82, 42, 0.50)", 1.3);
          if (rand() > 0.80) {
            ctx.fillStyle = rand() > 0.5 ? "#f7e38d" : "#faf3e3";
            ctx.beginPath();
            ctx.arc(x + 2, y - 5, 2.6, 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (ch === "E" || ch === "D") {
          ctx.fillStyle = rand() > 0.5 ? "rgba(116, 86, 56, 0.28)" : "rgba(246, 232, 200, 0.25)";
          ctx.beginPath();
          ctx.arc(x, y, 1.5 + rand() * 1.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    });
  }

  // --- 水墨淡彩三开间青瓦老屋 ---
  function makeOldHouseExterior() {
    const w = 576, h = 296;
    const base = makeCanvas(w, h, (ctx) => {
      // 柔和靛青投影
      ctx.fillStyle = "rgba(38, 48, 70, 0.26)";
      roundRect(ctx, 18, h - 30, w - 36, 28, 12);
      ctx.fill();

      // 青石台阶与屋檐石台
      ctx.fillStyle = "#9fa5ad";
      roundRect(ctx, 26, h - 46, w - 52, 22, 3);
      ctx.fill();
      ctx.fillStyle = "#b5bbc2";
      roundRect(ctx, 240, h - 26, 96, 20, 3);
      ctx.fill();
      inkStroke(ctx, [[242, h - 16], [334, h - 16]], "rgba(56, 46, 40, 0.45)", 1.4);

      // 泛暖老白灰墙 + 青灰防潮墙裙 + 水渍晕染
      ctx.fillStyle = "#ebe0ca";
      ctx.fillRect(36, 120, w - 72, 132);
      ctx.fillStyle = "#8f8d84";
      ctx.fillRect(36, 200, w - 72, 52);
      ctx.fillStyle = "rgba(148, 130, 102, 0.22)";
      ctx.fillRect(58, 128, 48, 66);
      ctx.fillRect(466, 132, 54, 58);

      // 深红茶木廊柱与横梁
      ctx.fillStyle = "#5c3924";
      ctx.fillRect(36, 120, w - 72, 13);
      for (const px of [44, 196, 366, 518]) {
        ctx.fillStyle = "#6c432b";
        ctx.fillRect(px, 126, 14, 128);
        ctx.fillStyle = "#a2a7ae";
        ctx.fillRect(px - 2, 246, 18, 9);
      }

      // 中央敞开双开老门（深靛蓝门内幽暗 + 铁门环 + 红鞭炮串）
      ctx.fillStyle = "#1f2738";
      ctx.fillRect(248, 142, 80, 110);
      ctx.fillStyle = "#70472e";
      ctx.fillRect(228, 142, 24, 108);
      ctx.fillRect(324, 142, 24, 108);
      ctx.strokeStyle = "#342216";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(243, 198, 4.5, 0, Math.PI * 2);
      ctx.arc(333, 198, 4.5, 0, Math.PI * 2);
      ctx.stroke();

      // 对称老木格栅窗
      for (const wx of [96, 412]) {
        ctx.fillStyle = "#4d2f1d";
        ctx.fillRect(wx - 4, 154, 76, 62);
        ctx.fillStyle = "#263042";
        ctx.fillRect(wx + 2, 160, 64, 50);
        ctx.fillStyle = "#5c3924";
        for (let g = 14; g < 60; g += 16) ctx.fillRect(wx + g, 160, 4, 50);
        ctx.fillRect(wx + 2, 183, 64, 4);
      }

      // 左窗下柴火堆 + 右窗下红辣椒垫
      for (let i = 0; i < 12; i++) {
        ctx.fillStyle = i % 2 === 0 ? "#8a5f3c" : "#6d482b";
        ctx.beginPath();
        ctx.arc(72 + (i % 6) * 11, 244 - Math.floor(i / 6) * 8, 5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = "#ce3f2e";
      roundRect(ctx, 414, 234, 64, 14, 6);
      ctx.fill();

      // 门口吊挂艳红鞭炮
      ctx.fillStyle = "#d93829";
      for (let i = 0; i < 6; i++) ctx.fillRect(318, 144 + i * 9, 6, 6);

      // 微翘青黛水墨瓦顶（干笔勾出飞檐与瓦垄）
      const roofGrad = ctx.createLinearGradient(0, 20, 0, 130);
      roofGrad.addColorStop(0, "#4c5c6b");
      roofGrad.addColorStop(1, "#35414f");
      ctx.fillStyle = roofGrad;
      ctx.beginPath();
      ctx.moveTo(8, 128);
      ctx.quadraticCurveTo(34, 76, 52, 22);
      ctx.lineTo(w - 52, 22);
      ctx.quadraticCurveTo(w - 34, 76, w - 8, 128);
      ctx.closePath();
      ctx.fill();

      for (let rx = 28; rx < w - 28; rx += 16) {
        ctx.fillStyle = rx % 32 === 0 ? "rgba(104, 122, 140, 0.36)" : "rgba(38, 48, 58, 0.38)";
        ctx.fillRect(rx, 28, 8, 95);
      }
      // 屋脊与极细枯笔屋檐线
      ctx.fillStyle = "#2b3540";
      roundRect(ctx, 48, 16, w - 96, 11, 4);
      ctx.fill();
      inkStroke(ctx, [[10, 128], [w - 10, 128]], "rgba(42, 32, 26, 0.65)", 2);
    });

    const glow = makeCanvas(w, h, (ctx) => {
      ctx.fillStyle = "rgba(255, 200, 96, 0.82)";
      for (const wx of [98, 414]) ctx.fillRect(wx, 160, 64, 50);
      ctx.fillStyle = "rgba(255, 204, 110, 0.56)";
      ctx.fillRect(250, 146, 76, 104);
    });
    return { base, glow };
  }

  function makeNeighborHouse() {
    const w = 420, h = 230;
    return makeCanvas(w, h, (ctx) => {
      ctx.fillStyle = "rgba(38, 48, 70, 0.24)";
      roundRect(ctx, 16, h - 26, w - 32, 22, 8);
      ctx.fill();
      ctx.fillStyle = "#e6dfd1";
      ctx.fillRect(30, 98, w - 60, 114);
      ctx.fillStyle = "#7c8794";
      ctx.fillRect(30, 168, w - 60, 44);
      ctx.fillStyle = "#485a6a";
      ctx.fillRect(184, 124, 52, 88);
      ctx.fillStyle = "#3f5062";
      ctx.fillRect(74, 124, 50, 40);
      ctx.fillRect(296, 124, 50, 40);
      ctx.fillStyle = "#455362";
      ctx.beginPath();
      ctx.moveTo(10, 105);
      ctx.lineTo(44, 22);
      ctx.lineTo(w - 44, 22);
      ctx.lineTo(w - 10, 105);
      ctx.closePath();
      ctx.fill();
      inkStroke(ctx, [[12, 105], [w - 12, 105]], "rgba(44, 34, 28, 0.55)", 1.8);
    });
  }

  // 紧贴奶奶家正屋右侧的青瓦偏屋
  function makeSideHouse() {
    const w = 196, h = 236;
    return makeCanvas(w, h, (ctx) => {
      ctx.fillStyle = "rgba(38, 48, 70, 0.24)";
      roundRect(ctx, 6, h - 26, w - 16, 22, 8);
      ctx.fill();
      ctx.fillStyle = "#e5dac4";
      ctx.fillRect(8, 106, w - 24, 112);
      ctx.fillStyle = "#8a887e";
      ctx.fillRect(8, 174, w - 24, 44);
      // 正面小木门与窗
      ctx.fillStyle = "#5c3a25";
      ctx.fillRect(42, 134, 42, 84);
      ctx.fillStyle = "#3a4959";
      ctx.fillRect(114, 138, 36, 36);
      // 斜坡青瓦屋顶
      ctx.fillStyle = "#3f4d5b";
      ctx.beginPath();
      ctx.moveTo(2, 112);
      ctx.lineTo(14, 22);
      ctx.lineTo(w - 22, 28);
      ctx.lineTo(w - 4, 112);
      ctx.closePath();
      ctx.fill();
      for (let rx = 18; rx < w - 18; rx += 15) {
        ctx.fillStyle = rx % 30 === 0 ? "rgba(104, 122, 140, 0.30)" : "rgba(38, 48, 58, 0.35)";
        ctx.fillRect(rx, 30, 7, 78);
      }
      inkStroke(ctx, [[4, 112], [w - 6, 112]], "rgba(44, 34, 28, 0.60)", 1.8);
    });
  }

  // --- 水墨淡彩树木：柚子树 / 枣树 / 夏树 / 溪边垂柳 / 后院修竹 ---
  function makeTree(kind) {
    const w = 160, h = 184;
    if (kind === "broadleaf") {
      // 大堂乌阔叶植物丛（芭蕉/高大深绿阔叶灌木）
      const trunk = makeCanvas(w, h, (ctx) => {
        ctx.fillStyle = "rgba(32, 44, 64, 0.24)";
        ctx.beginPath();
        ctx.ellipse(80, 168, 34, 11, 0, 0, Math.PI * 2);
        ctx.fill();
        for (const [bx, tilt] of [[72, -5], [80, 0], [88, 6]]) {
          ctx.strokeStyle = "#52783e";
          ctx.lineWidth = 6;
          ctx.beginPath();
          ctx.moveTo(bx, 168);
          ctx.lineTo(bx + tilt, 108);
          ctx.stroke();
        }
      });
      const canopy = makeCanvas(w, h, (ctx) => {
        const fronds = [
          [50, 96, -0.75], [110, 96, 0.75],
          [44, 72, -0.45], [116, 72, 0.45],
          [62, 54, -0.22], [98, 54, 0.22],
          [80, 44, 0]
        ];
        fronds.forEach(([fx, fy, ang], i) => {
          ctx.save();
          ctx.translate(fx, fy);
          ctx.rotate(ang);
          ctx.fillStyle = i % 2 === 0 ? "#3f7d40" : "#589c4c";
          ctx.beginPath();
          ctx.ellipse(0, 0, 13, 30, 0, 0, Math.PI * 2);
          ctx.fill();
          inkStroke(ctx, [[0, -24], [0, 24]], "rgba(40, 66, 36, 0.45)", 1.1);
          ctx.restore();
        });
      });
      return { trunk, canopy };
    }
    if (kind === "bamboo") {
      const trunk = makeCanvas(w, h, (ctx) => {
        ctx.fillStyle = "rgba(32, 44, 64, 0.22)";
        ctx.beginPath();
        ctx.ellipse(80, 168, 30, 10, 0, 0, Math.PI * 2);
        ctx.fill();
        for (const [bx, lean] of [[66, -6], [78, 2], [90, 8], [72, -2]]) {
          ctx.strokeStyle = "#5f8849";
          ctx.lineWidth = 4.5;
          ctx.beginPath();
          ctx.moveTo(bx, 168);
          ctx.quadraticCurveTo(bx + lean * 0.5, 118, bx + lean, 74);
          ctx.stroke();
          // 竹节
          ctx.strokeStyle = "rgba(46, 68, 36, 0.65)";
          ctx.lineWidth = 1.6;
          for (let jy = 148; jy > 80; jy -= 22) {
            ctx.beginPath();
            ctx.moveTo(bx + lean * 0.3 - 3, jy);
            ctx.lineTo(bx + lean * 0.3 + 3, jy);
            ctx.stroke();
          }
        }
      });
      const canopy = makeCanvas(w, h, (ctx) => {
        const rand = rngSeed(414);
        for (let i = 0; i < 48; i++) {
          const lx = 44 + rand() * 72;
          const ly = 22 + rand() * 76;
          ctx.save();
          ctx.translate(lx, ly);
          ctx.rotate((rand() - 0.5) * 1.6);
          ctx.fillStyle = rand() > 0.45 ? "rgba(92, 146, 72, 0.85)" : "rgba(62, 108, 56, 0.85)";
          ctx.beginPath();
          ctx.ellipse(0, 0, 12, 3.2, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      });
      return { trunk, canopy };
    }

    if (kind === "willow") {
      const trunk = makeCanvas(w, h, (ctx) => {
        ctx.fillStyle = "rgba(32, 44, 64, 0.25)";
        ctx.beginPath();
        ctx.ellipse(80, 168, 38, 13, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#6d4d36";
        ctx.beginPath();
        ctx.moveTo(64, 168);
        ctx.quadraticCurveTo(70, 124, 68, 92);
        ctx.lineTo(88, 92);
        ctx.quadraticCurveTo(86, 126, 94, 168);
        ctx.closePath();
        ctx.fill();
        inkStroke(ctx, [[65, 166], [69, 98]], "rgba(48, 34, 24, 0.55)", 1.5);
      });
      const canopy = makeCanvas(w, h, (ctx) => {
        const puffs = [[52, 68, 34], [104, 70, 32], [80, 44, 38], [80, 74, 38]];
        puffs.forEach(([px, py, r], i) => {
          ctx.fillStyle = i % 2 === 0 ? "rgba(98, 152, 82, 0.88)" : "rgba(74, 124, 68, 0.86)";
          ctx.beginPath();
          ctx.arc(px, py, r, 0, Math.PI * 2);
          ctx.fill();
        });
        // 垂柳长丝绦
        for (let sx = 34; sx <= 126; sx += 9) {
          const drop = 118 + Math.sin(sx * 0.2) * 26;
          ctx.strokeStyle = sx % 18 === 0 ? "rgba(128, 180, 96, 0.78)" : "rgba(76, 124, 68, 0.72)";
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(sx, 64);
          ctx.quadraticCurveTo(sx + 6, (64 + drop) * 0.5, sx + 2, drop);
          ctx.stroke();
        }
      });
      return { trunk, canopy };
    }

    const trunk = makeCanvas(w, h, (ctx) => {
      ctx.fillStyle = "rgba(32, 42, 62, 0.25)";
      ctx.beginPath();
      ctx.ellipse(80, 168, 36, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#6e4b34";
      ctx.beginPath();
      ctx.moveTo(67, 168);
      ctx.quadraticCurveTo(72, 128, 70, 96);
      ctx.lineTo(90, 96);
      ctx.quadraticCurveTo(88, 128, 93, 168);
      ctx.closePath();
      ctx.fill();
      inkStroke(ctx, [[68, 166], [71, 102]], "rgba(46, 32, 22, 0.52)", 1.5);
    });

    const canopy = makeCanvas(w, h, (ctx) => {
      const cols = kind === "pomelo"
        ? ["#3f7942", "#518f4b", "#6ea85c"]
        : kind === "jujube"
          ? ["#487e42", "#5d954e", "#79b05c"]
          : ["#437948", "#569051", "#70a860"];
      const puffs = [[50, 78, 35], [108, 80, 34], [80, 52, 40], [58, 100, 27], [102, 98, 27], [80, 82, 38]];
      puffs.forEach(([px, py, r], i) => {
        ctx.fillStyle = cols[i % cols.length];
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.fillStyle = "rgba(186, 228, 120, 0.36)";
      ctx.beginPath();
      ctx.arc(72, 44, 24, 0, Math.PI * 2);
      ctx.fill();
      if (kind === "pomelo") {
        for (const [fx, fy] of [[54, 84], [84, 68], [104, 88], [72, 98]]) {
          ctx.fillStyle = "#cbdd64";
          ctx.beginPath();
          ctx.arc(fx, fy, 5.4, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (kind === "jujube") {
        for (const [fx, fy] of [[56, 80], [92, 74], [78, 94], [106, 90]]) {
          ctx.fillStyle = "#b84834";
          ctx.beginPath();
          ctx.arc(fx, fy, 3.4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    });
    return { trunk, canopy };
  }

  // --- 新增室外乡土小景道具 ---
  function makeOutdoorProp(kind) {
    if (kind === "courtyard_wall") {
      return makeCanvas(44, 176, (ctx) => {
        ctx.fillStyle = "rgba(34, 42, 62, 0.22)";
        ctx.fillRect(10, 12, 26, 160);
        ctx.fillStyle = "#d4cbb8";
        ctx.fillRect(10, 10, 20, 156);
        ctx.fillStyle = "#8a877d";
        ctx.fillRect(10, 118, 20, 48);
        ctx.fillStyle = "#485462";
        ctx.fillRect(6, 6, 28, 12);
        inkStroke(ctx, [[10, 10], [10, 166], [30, 166], [30, 10]], "rgba(58, 44, 34, 0.45)", 1.4);
      });
    }
    if (kind === "cowpea_trellis") {
      return makeCanvas(104, 88, (ctx) => {
        ctx.fillStyle = "rgba(34, 42, 60, 0.20)";
        ctx.fillRect(10, 68, 84, 14);
        ctx.strokeStyle = "#8f6f42";
        ctx.lineWidth = 3;
        for (const x of [16, 52, 88]) {
          ctx.beginPath(); ctx.moveTo(x, 74); ctx.lineTo(x + 4, 14); ctx.stroke();
        }
        ctx.beginPath(); ctx.moveTo(12, 22); ctx.lineTo(94, 22); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(10, 46); ctx.lineTo(92, 46); ctx.stroke();
        for (const [vx, vy] of [[24, 28], [44, 34], [64, 24], [78, 40], [34, 52], [68, 56]]) {
          ctx.fillStyle = "#4f8d48";
          ctx.beginPath(); ctx.arc(vx, vy, 11, 0, Math.PI * 2); ctx.fill();
        }
      });
    }
    if (kind === "chicken_coop_front") {
      return makeCanvas(192, 34, (ctx) => {
        ctx.fillStyle = "rgba(32, 38, 54, 0.22)";
        ctx.fillRect(6, 22, 180, 8);
        ctx.strokeStyle = "#8f6b3c";
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(6, 12); ctx.lineTo(186, 12);
        ctx.moveTo(6, 22); ctx.lineTo(186, 22);
        ctx.stroke();
        for (let x = 8; x <= 182; x += 12) {
          ctx.fillStyle = (x > 80 && x < 112) ? "#b58e52" : "#9c7440";
          ctx.fillRect(x, 4, 5, 24);
        }
      });
    }
    if (kind === "bamboo_fence") {
      return makeCanvas(128, 44, (ctx) => {
        ctx.strokeStyle = "#a6844e";
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(4, 16); ctx.lineTo(124, 16); ctx.moveTo(4, 28); ctx.lineTo(124, 28); ctx.stroke();
        for (let x = 8; x <= 120; x += 14) {
          ctx.fillStyle = "#916d3e";
          ctx.fillRect(x, 8, 5, 30);
        }
      });
    }
    if (kind === "water_vat") {
      return makeCanvas(46, 50, (ctx) => {
        ctx.fillStyle = "rgba(32, 38, 54, 0.26)";
        ctx.beginPath(); ctx.ellipse(23, 42, 16, 6, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#6b4228";
        ctx.beginPath(); ctx.ellipse(23, 28, 15, 14, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#437782";
        ctx.beginPath(); ctx.ellipse(23, 18, 11, 5, 0, 0, Math.PI * 2); ctx.fill();
      });
    }
    if (kind === "wood_bench") {
      return makeCanvas(76, 36, (ctx) => {
        ctx.fillStyle = "rgba(32, 38, 54, 0.24)";
        ctx.fillRect(10, 22, 56, 10);
        ctx.fillStyle = "#623d25";
        ctx.fillRect(14, 18, 6, 12);
        ctx.fillRect(56, 18, 6, 12);
        ctx.fillStyle = "#855636";
        roundRect(ctx, 8, 10, 60, 10, 3);
        ctx.fill();
      });
    }
    // lotus_pad
    return makeCanvas(56, 42, (ctx) => {
      ctx.fillStyle = "#4c8a56";
      ctx.beginPath();
      ctx.moveTo(28, 22);
      ctx.arc(28, 22, 16, 0.25, Math.PI * 1.9);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#f2b8c2";
      ctx.beginPath(); ctx.ellipse(38, 15, 5, 7, -0.2, 0, Math.PI * 2); ctx.fill();
    });
  }

  function makeGrainMat() {
    return makeCanvas(132, 84, (ctx) => {
      ctx.fillStyle = "rgba(40, 44, 58, 0.22)";
      roundRect(ctx, 8, 12, 116, 66, 6); ctx.fill();
      ctx.fillStyle = "#b98e52";
      roundRect(ctx, 6, 8, 116, 66, 4); ctx.fill();
      ctx.fillStyle = "#ebb946";
      roundRect(ctx, 14, 14, 100, 52, 4); ctx.fill();
      ctx.fillStyle = "rgba(255, 232, 130, 0.48)";
      for (let i = 0; i < 24; i++) ctx.fillRect(20 + (i * 19) % 86, 18 + (i * 13) % 42, 5, 2);
      ctx.strokeStyle = "#6e4628";
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(90, 56); ctx.lineTo(122, 22); ctx.stroke();
    });
  }

  function makeStoneWell() {
    return makeCanvas(76, 80, (ctx) => {
      ctx.fillStyle = "rgba(34, 42, 60, 0.28)";
      ctx.beginPath(); ctx.ellipse(38, 66, 30, 12, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#67727d";
      ctx.beginPath();
      ctx.ellipse(38, 54, 24, 14, 0, 0, Math.PI);
      ctx.lineTo(14, 34);
      ctx.ellipse(38, 34, 24, 11, 0, Math.PI, 0, true);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#8a95a0";
      ctx.beginPath(); ctx.ellipse(38, 34, 24, 11, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#264e5a";
      ctx.beginPath(); ctx.ellipse(38, 34, 16, 7, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#8c5d38";
      ctx.fillRect(54, 50, 14, 14);
      ctx.fillStyle = "#634024";
      ctx.fillRect(54, 48, 14, 3);
    });
  }

  function makeFirecrackerBasket() {
    return makeCanvas(58, 56, (ctx) => {
      ctx.fillStyle = "rgba(28, 32, 48, 0.30)";
      ctx.beginPath(); ctx.ellipse(29, 46, 22, 8, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#a87e4c";
      ctx.beginPath(); ctx.ellipse(29, 36, 19, 12, 0, 0, Math.PI * 2); ctx.fill();
      for (let i = 0; i < 11; i++) {
        ctx.fillStyle = i % 2 === 0 ? "#d93829" : "#c62c1e";
        ctx.save();
        ctx.translate(18 + (i * 4.2) % 24, 26 + (i % 3) * 3);
        ctx.rotate((i - 5) * 0.14);
        ctx.fillRect(-2.5, -7, 5, 13);
        ctx.fillStyle = "#f2d692";
        ctx.fillRect(-1, -9, 2, 2);
        ctx.restore();
      }
    });
  }

  function makeBrickStove() {
    return makeCanvas(138, 108, (ctx) => {
      ctx.fillStyle = "rgba(24, 28, 42, 0.32)";
      roundRect(ctx, 10, 74, 120, 26, 6); ctx.fill();
      ctx.fillStyle = "#7a534a";
      ctx.fillRect(88, 6, 32, 72);
      ctx.fillStyle = "#a45340";
      roundRect(ctx, 14, 38, 108, 54, 4); ctx.fill();
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 6; c++) {
          ctx.fillStyle = (r + c) % 3 === 0 ? "#6c737c" : "#b35b46";
          ctx.fillRect(18 + c * 17, 44 + r * 11, 14, 8);
        }
      }
      ctx.fillStyle = "#9da3ab";
      ctx.fillRect(10, 34, 114, 10);
      ctx.fillStyle = "#26282e";
      ctx.beginPath(); ctx.ellipse(52, 34, 26, 11, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#484d56";
      ctx.beginPath(); ctx.ellipse(52, 33, 20, 7, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ff822e";
      roundRect(ctx, 26, 66, 22, 24, 8); ctx.fill();
    });
  }

  function makeFurniture(kind) {
    if (kind === "cupboard") {
      return makeCanvas(76, 104, (ctx) => {
        ctx.fillStyle = "rgba(24, 26, 40, 0.28)";
        ctx.fillRect(8, 86, 60, 14);
        ctx.fillStyle = "#5c3923";
        roundRect(ctx, 10, 14, 56, 80, 3); ctx.fill();
        ctx.fillStyle = "#70472c";
        ctx.fillRect(15, 22, 21, 32);
        ctx.fillRect(40, 22, 21, 32);
        ctx.fillRect(15, 58, 46, 28);
        ctx.fillStyle = "#8a4b34";
        ctx.fillRect(20, 6, 18, 9);
        ctx.fillStyle = "#e6dfd2";
        ctx.fillRect(44, 7, 14, 7);
      });
    }
    if (kind === "table") {
      return makeCanvas(92, 68, (ctx) => {
        ctx.fillStyle = "rgba(24, 28, 42, 0.25)";
        roundRect(ctx, 8, 44, 76, 18, 4); ctx.fill();
        ctx.fillStyle = "#623d26";
        ctx.fillRect(14, 34, 8, 22);
        ctx.fillRect(70, 34, 8, 22);
        ctx.fillStyle = "#7c4e32";
        roundRect(ctx, 8, 12, 76, 28, 3); ctx.fill();
        ctx.fillStyle = "#916040";
        ctx.fillRect(12, 15, 68, 18);
      });
    }
    if (kind === "cool_bed" || kind === "wood_bed") {
      const isCool = kind === "cool_bed";
      return makeCanvas(74, 106, (ctx) => {
        ctx.fillStyle = "rgba(24, 28, 42, 0.24)";
        roundRect(ctx, 6, 14, 62, 86, 4); ctx.fill();
        ctx.fillStyle = "#5d3923";
        roundRect(ctx, 8, 8, 58, 88, 4); ctx.fill();
        ctx.fillStyle = isCool ? "#d5b97b" : "#9c554c";
        roundRect(ctx, 13, 24, 48, 66, 3); ctx.fill();
        ctx.fillStyle = "#f2ead8";
        roundRect(ctx, 18, 14, 38, 14, 4); ctx.fill();
      });
    }
    if (kind === "bath_tub") {
      return makeCanvas(76, 68, (ctx) => {
        ctx.fillStyle = "rgba(24, 28, 42, 0.26)";
        ctx.beginPath(); ctx.ellipse(38, 50, 32, 13, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#7f5233";
        ctx.beginPath(); ctx.ellipse(38, 34, 28, 16, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#488694";
        ctx.beginPath(); ctx.ellipse(38, 31, 22, 11, 0, 0, Math.PI * 2); ctx.fill();
      });
    }
    return makeCanvas(86, 76, (ctx) => {
      ctx.fillStyle = "#69442b";
      ctx.fillRect(12, 12, 62, 8);
      ctx.fillRect(16, 16, 6, 48);
      ctx.fillRect(64, 16, 6, 48);
      ctx.fillStyle = "#a77f4d";
      ctx.fillRect(28, 14, 4, 52);
      ctx.fillRect(46, 14, 4, 52);
      ctx.fillStyle = "#6c7680";
      ctx.fillRect(22, 56, 16, 8);
      ctx.fillStyle = "#c2a168";
      ctx.beginPath(); ctx.arc(58, 54, 10, 0, Math.PI * 2); ctx.fill();
    });
  }

  function makeChicken(frame) {
    return makeCanvas(34, 34, (ctx) => {
      ctx.fillStyle = "rgba(32, 38, 54, 0.24)";
      ctx.beginPath(); ctx.ellipse(17, 29, 9, 4, 0, 0, Math.PI * 2); ctx.fill();
      const bob = frame === 1 ? 2 : 0;
      ctx.fillStyle = "#efe7d2";
      ctx.beginPath(); ctx.ellipse(16, 20 + bob, 9, 7, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(23, 13 + bob, 4.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#d93a2b";
      ctx.beginPath(); ctx.arc(23, 8 + bob, 2.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#e69e2c";
      ctx.fillRect(27, 13 + bob, 4, 2);
    });
  }

  function makeNpcSprite(kind) {
    return makeCanvas(84, 112, (ctx) => {
      ctx.fillStyle = "rgba(26, 32, 52, 0.30)";
      ctx.beginPath(); ctx.ellipse(42, 102, 18, 6.5, 0, 0, Math.PI * 2); ctx.fill();
      if (kind === "grandpa") {
        ctx.fillStyle = "#2b3242";
        ctx.fillRect(31, 66, 10, 34); ctx.fillRect(43, 66, 10, 34);
        ctx.fillStyle = "#e8e0ce";
        roundRect(ctx, 29, 32, 26, 36, 6); ctx.fill();
        ctx.fillStyle = "#9b6b4b";
        ctx.fillRect(23, 38, 7, 26); ctx.fillRect(54, 38, 7, 24);
        ctx.beginPath(); ctx.arc(42, 20, 12, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#cfd2d6";
        ctx.beginPath(); ctx.arc(42, 15, 11.5, Math.PI, 0); ctx.fill();
        ctx.fillStyle = "#c4a362";
        ctx.beginPath(); ctx.ellipse(63, 62, 9, 11, 0.3, 0, Math.PI * 2); ctx.fill();
      } else if (kind === "brother") {
        ctx.fillStyle = "#2f333a";
        ctx.fillRect(32, 66, 9, 26); ctx.fillRect(43, 66, 9, 26);
        ctx.fillStyle = "#a16e49";
        ctx.fillRect(33, 88, 7, 12); ctx.fillRect(44, 88, 7, 12);
        ctx.fillStyle = "#2d4c72";
        roundRect(ctx, 30, 35, 24, 33, 5); ctx.fill();
        ctx.fillStyle = "#a16e49";
        ctx.beginPath(); ctx.arc(42, 23, 11.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#2a2320";
        ctx.beginPath(); ctx.arc(42, 18, 11, Math.PI, 0); ctx.fill();
        ctx.strokeStyle = "#b08b4a";
        ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.moveTo(22, 68); ctx.lineTo(68, 6); ctx.stroke();
      } else {
        ctx.fillStyle = "#363b42";
        ctx.fillRect(32, 66, 9, 34); ctx.fillRect(43, 66, 9, 34);
        ctx.fillStyle = "#6b889c";
        roundRect(ctx, 29, 34, 26, 34, 6); ctx.fill();
        ctx.fillStyle = "#e8eff2";
        for (const [fx, fy] of [[36, 44], [46, 52], [38, 60]]) {
          ctx.beginPath(); ctx.arc(fx, fy, 2.2, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = "#c99b76";
        ctx.beginPath(); ctx.arc(42, 21, 11.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#8a8f96";
        ctx.beginPath(); ctx.arc(42, 16, 11, Math.PI, 0); ctx.fill();
        ctx.fillStyle = "#b58b4e";
        roundRect(ctx, 52, 58, 16, 14, 4); ctx.fill();
      }
      inkStroke(ctx, [[30, 36], [30, 68]], "rgba(62, 44, 32, 0.35)", 1.1);
      inkStroke(ctx, [[54, 36], [54, 68]], "rgba(62, 44, 32, 0.35)", 1.1);
    });
  }

  let _atlas = null;
  window.WorldTiles = {
    TILE,
    buildVillageGround,
    getAtlas() {
      if (_atlas) return _atlas;
      _atlas = {
        stone: [0, 1, 2].map(makeStoneTile),
        wood: [0, 1].map(makeWoodTile),
        wall: [makeWallTile()],
        paperGrain: makePaperGrain(),
        house: makeOldHouseExterior(),
        neighbor_house: makeNeighborHouse(),
        side_house: makeSideHouse(),
        trees: {
          pomelo: makeTree("pomelo"),
          jujube: makeTree("jujube"),
          summer: makeTree("summer"),
          willow: makeTree("willow"),
          bamboo: makeTree("bamboo"),
          broadleaf: makeTree("broadleaf")
        },
        props: {
          grain_mat: makeGrainMat(),
          stone_well: makeStoneWell(),
          firecracker_basket: makeFirecrackerBasket(),
          brick_stove: makeBrickStove(),
          cupboard: makeFurniture("cupboard"),
          table: makeFurniture("table"),
          cool_bed: makeFurniture("cool_bed"),
          wood_bed: makeFurniture("wood_bed"),
          bath_tub: makeFurniture("bath_tub"),
          tool_rack: makeFurniture("tool_rack"),
          courtyard_wall: makeOutdoorProp("courtyard_wall"),
          cowpea_trellis: makeOutdoorProp("cowpea_trellis"),
          chicken_coop_front: makeOutdoorProp("chicken_coop_front"),
          bamboo_fence: makeOutdoorProp("bamboo_fence"),
          water_vat: makeOutdoorProp("water_vat"),
          wood_bench: makeOutdoorProp("wood_bench"),
          lotus_pad: makeOutdoorProp("lotus_pad")
        },
        chickens: [makeChicken(0), makeChicken(1)],
        npcs: {
          grandpa: makeNpcSprite("grandpa"),
          brother: makeNpcSprite("brother"),
          neighbor_grandma: makeNpcSprite("neighbor_grandma")
        }
      };
      return _atlas;
    }
  };
})();
