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

  // --- 《小妖怪的夏天》水墨淡彩整张村落地面（无缝消除格子感，2112x1536） ---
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
      for (let i = 0; i < 160; i++) {
        const bx = rand() * W, by = 120 + rand() * (H - 120);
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

      // 2. 最北边远山青黛水墨层次 (y = 0..175)
      const mist = ctx.createLinearGradient(0, 0, 0, 195);
      mist.addColorStop(0, "#d7e3db");
      mist.addColorStop(0.65, "rgba(225, 232, 214, 0.65)");
      mist.addColorStop(1, "rgba(225, 232, 214, 0)");
      ctx.fillStyle = mist;
      ctx.fillRect(0, 0, W, 195);

      function drawMistyHill(points, fillCol, fadeTop = true) {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(0, 210);
        for (const [px, py] of points) ctx.lineTo(px, py);
        ctx.lineTo(W, 210);
        ctx.closePath();
        const hg = ctx.createLinearGradient(0, 10, 0, 190);
        hg.addColorStop(0, fillCol);
        hg.addColorStop(1, fadeTop ? "rgba(218, 228, 210, 0.0)" : fillCol);
        ctx.fillStyle = hg;
        ctx.fill();
        ctx.restore();
      }
      drawMistyHill([
        [0, 110], [180, 62], [420, 88], [680, 34], [980, 72],
        [1240, 28], [1560, 74], [1820, 46], [2112, 82]
      ], "rgba(104, 134, 140, 0.44)");
      drawMistyHill([
        [0, 145], [260, 96], [560, 128], [880, 84], [1160, 118],
        [1460, 88], [1780, 124], [2112, 95]
      ], "rgba(86, 118, 104, 0.40)");

      // 3. 晕染有机沃场与屋后院场（无生硬矩形边）
      function paintWatercolorEarth(cx, cy, rx, ry, colIn, colOut) {
        ctx.save();
        const g = ctx.createRadialGradient(cx, cy, Math.min(rx, ry) * 0.28, cx, cy, Math.max(rx, ry));
        g.addColorStop(0, colIn);
        g.addColorStop(0.76, colOut);
        g.addColorStop(1, "rgba(206, 170, 114, 0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      // 后院晒场
      paintWatercolorEarth(20 * TILE, 7.6 * TILE, 7.2 * TILE, 5.2 * TILE, "#dcc08e", "rgba(206, 172, 118, 0.85)");
      // 老屋门前主沃场
      paintWatercolorEarth(20.5 * TILE, 15.3 * TILE, 8.8 * TILE, 4.2 * TILE, "#e2c490", "rgba(210, 174, 118, 0.92)");
      // 邻居门前小院
      paintWatercolorEarth(32.5 * TILE, 13.8 * TILE, 4.8 * TILE, 4.0 * TILE, "#dac094", "rgba(202, 170, 120, 0.82)");

      // 4. 顺着可行走网格平滑画出的乡村土路 & 水田田埂
      function paintSoftPath(pts, width, col = "#c7a16e") {
        ctx.save();
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        // 外沿柔晕
        ctx.strokeStyle = "rgba(168, 132, 84, 0.35)";
        ctx.lineWidth = width + 14;
        ctx.beginPath();
        pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
        ctx.stroke();
        // 主土路面
        ctx.strokeStyle = col;
        ctx.lineWidth = width;
        ctx.stroke();
        // 枯笔浅墨边
        ctx.strokeStyle = "rgba(92, 66, 44, 0.34)";
        ctx.lineWidth = 1.6;
        ctx.setLineDash([12, 6, 22, 8]);
        ctx.stroke();
        ctx.restore();
      }
      // 主土路南北向 (x ≈ 20.5*48) + 东西向 (y ≈ 18.5*48)
      paintSoftPath([[20.5 * TILE, 17.5 * TILE], [20.5 * TILE, 30.2 * TILE]], 96, "#caa674");
      paintSoftPath([[12.2 * TILE, 18.5 * TILE], [38.8 * TILE, 18.2 * TILE]], 52, "#c6a16e");
      paintSoftPath([[29.8 * TILE, 17.4 * TILE], [38.8 * TILE, 17.4 * TILE]], 44, "#c6a16e");

      // 5. 水田水塘群（浅青碧色水田反射夏日蓝天 + 干湿田埂）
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
        // 淡淡天光倒影
        const skyRef = ctx.createRadialGradient(x0 + w * 0.4, y0 + h * 0.3, 10, x0 + w * 0.4, y0 + h * 0.4, w * 0.65);
        skyRef.addColorStop(0, "rgba(214, 238, 230, 0.25)");
        skyRef.addColorStop(1, "rgba(214, 238, 230, 0)");
        ctx.fillStyle = skyRef;
        roundRect(ctx, x0, y0, w, h, r);
        ctx.fill();
        // 手绘断续墨线田埂围边
        ctx.strokeStyle = "rgba(68, 52, 36, 0.52)";
        ctx.lineWidth = 2.2;
        ctx.setLineDash([18, 5, 30, 4]);
        ctx.lineDashOffset = seedOff;
        roundRect(ctx, x0 - 2, y0 - 2, w + 4, h + 4, r);
        ctx.stroke();
        ctx.restore();
      }
      // 东西双侧连片梯田（严格避开田埂：y=24, y=29, x=17, x=28, x=3）
      paintPaddyPool(4.1 * TILE, 20.1 * TILE, 12.6 * TILE, 3.7 * TILE, 3);
      paintPaddyPool(4.1 * TILE, 25.1 * TILE, 12.6 * TILE, 3.7 * TILE, 11);
      paintPaddyPool(22.6 * TILE, 20.1 * TILE, 5.2 * TILE, 3.7 * TILE, 7);
      paintPaddyPool(29.1 * TILE, 20.1 * TILE, 7.0 * TILE, 3.7 * TILE, 15);
      paintPaddyPool(22.6 * TILE, 25.1 * TILE, 5.2 * TILE, 3.7 * TILE, 19);
      paintPaddyPool(29.1 * TILE, 25.1 * TILE, 7.0 * TILE, 3.7 * TILE, 23);

      // 6. 弯弯曲曲的小水沟 + 西南大鱼塘（水墨青黛渐变）
      ctx.save();
      const creekPts = [];
      for (let ty = 0; ty <= 21; ty += 0.5) {
        const cx = 10.0 * TILE + Math.sin(ty * 0.42) * 14;
        creekPts.push([cx, ty * TILE]);
      }
      // 湿泥草岸
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.strokeStyle = "rgba(86, 112, 68, 0.72)";
      ctx.lineWidth = 106;
      ctx.beginPath();
      creekPts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
      ctx.stroke();
      // 溪水本体
      ctx.strokeStyle = "#48858e";
      ctx.lineWidth = 76;
      ctx.stroke();
      ctx.strokeStyle = "rgba(176, 224, 226, 0.35)";
      ctx.lineWidth = 28;
      ctx.stroke();
      ctx.restore();

      // 西南大鱼塘 (覆盖 tx 6..13, ty 21..27)
      ctx.save();
      const px = 10.0 * TILE, py = 24.4 * TILE;
      ctx.fillStyle = "rgba(82, 108, 66, 0.75)";
      ctx.beginPath();
      ctx.ellipse(px, py, 4.35 * TILE, 3.55 * TILE, 0, 0, Math.PI * 2);
      ctx.fill();
      const pondG = ctx.createRadialGradient(px, py - 14, 18, px, py, 4.1 * TILE);
      pondG.addColorStop(0, "#2f6b78");
      pondG.addColorStop(0.65, "#42838c");
      pondG.addColorStop(1, "#5c9692");
      ctx.fillStyle = pondG;
      ctx.beginPath();
      ctx.ellipse(px, py, 4.05 * TILE, 3.25 * TILE, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(64, 48, 34, 0.55)";
      ctx.lineWidth = 2.4;
      ctx.stroke();
      ctx.restore();

      // 小水沟木桥 (tx 8.3..11.6, ty 15..17) & 鱼塘木钓台 (tx 13.0..15.3, ty 23.3..25.4)
      function drawWoodenBridge(bx, by, bw, bh, planks) {
        ctx.save();
        ctx.fillStyle = "rgba(28, 36, 48, 0.28)";
        roundRect(ctx, bx + 4, by + 6, bw, bh, 4);
        ctx.fill();
        ctx.fillStyle = "#8a5c39";
        roundRect(ctx, bx, by, bw, bh, 4);
        ctx.fill();
        for (let i = 1; i < planks; i++) {
          const px0 = bx + (bw * i) / planks;
          inkStroke(ctx, [[px0, by + 2], [px0, by + bh - 2]], "rgba(54, 34, 22, 0.55)", 1.5);
        }
        // 上下木栏杆
        ctx.fillStyle = "#694127";
        ctx.fillRect(bx - 2, by - 4, bw + 4, 8);
        ctx.fillRect(bx - 2, by + bh - 4, bw + 4, 8);
        roundRect(ctx, bx, by, bw, bh, 4);
        ctx.strokeStyle = "rgba(54, 34, 22, 0.65)";
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.restore();
      }
      drawWoodenBridge(8.2 * TILE, 15.1 * TILE, 3.5 * TILE, 1.75 * TILE, 9);
      drawWoodenBridge(13.0 * TILE, 23.4 * TILE, 2.3 * TILE, 1.7 * TILE, 6);

      // 7. 东侧乡道柏油公路 (tx 39..42)
      ctx.save();
      ctx.fillStyle = "#bda072";
      ctx.fillRect(38.7 * TILE, 0, 4.6 * TILE, H);
      ctx.fillStyle = "#5c6068";
      ctx.fillRect(39.1 * TILE, 0, 3.8 * TILE, H);
      ctx.fillStyle = "rgba(235, 214, 150, 0.68)";
      for (let y = 16; y < H; y += 64) {
        ctx.fillRect(40.95 * TILE, y, 5, 28);
      }
      inkStroke(ctx, [[39.1 * TILE, 0], [39.1 * TILE, H]], "rgba(56, 46, 40, 0.45)", 2);
      ctx.restore();

      // 8. 全村手绘干笔小草簇、碎石与田埂小黄花点缀
      for (let i = 0; i < 420; i++) {
        const x = rand() * (W - 220);
        const y = 140 + rand() * (H - 160);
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
    const w = 320, h = 230;
    return makeCanvas(w, h, (ctx) => {
      ctx.fillStyle = "rgba(38, 48, 70, 0.24)";
      roundRect(ctx, 14, h - 26, w - 28, 22, 8);
      ctx.fill();
      ctx.fillStyle = "#e6dfd1";
      ctx.fillRect(26, 98, w - 52, 114);
      ctx.fillStyle = "#7c8794";
      ctx.fillRect(26, 168, w - 52, 44);
      ctx.fillStyle = "#485a6a";
      ctx.fillRect(136, 124, 48, 88);
      ctx.fillStyle = "#3f5062";
      ctx.fillRect(58, 124, 44, 40);
      ctx.fillRect(218, 124, 44, 40);
      ctx.fillStyle = "#455362";
      ctx.beginPath();
      ctx.moveTo(8, 105);
      ctx.lineTo(38, 22);
      ctx.lineTo(w - 38, 22);
      ctx.lineTo(w - 8, 105);
      ctx.closePath();
      ctx.fill();
      inkStroke(ctx, [[10, 105], [w - 10, 105]], "rgba(44, 34, 28, 0.55)", 1.8);
    });
  }

  // --- 水墨淡彩树木：柚子树 / 枣树 / 夏树 / 溪边垂柳 / 后院修竹 ---
  function makeTree(kind) {
    const w = 160, h = 184;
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
        trees: {
          pomelo: makeTree("pomelo"),
          jujube: makeTree("jujube"),
          summer: makeTree("summer"),
          willow: makeTree("willow"),
          bamboo: makeTree("bamboo")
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
