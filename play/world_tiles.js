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

  // --- 无线厚涂电影插画风村落地面（暖黄盛夏阳光 vs 清透冷蓝紫阴影，对齐真实布局） ---
  function buildVillageGround(map) {
    const W = map.width * TILE;
    const H = map.height * TILE;
    return makeCanvas(W, H, (ctx) => {
      const rand = rngSeed(200508);

      function dabBrush(x, y, rx, ry, rot, col) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(rot);
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      function paintRoughPoly(x0, y0, w, h, jitter, col) {
        ctx.save();
        ctx.fillStyle = col;
        ctx.beginPath();
        const pts = [
          [x0 + (rand() - 0.5) * jitter, y0 + (rand() - 0.5) * jitter],
          [x0 + w * 0.5, y0 + (rand() - 0.5) * jitter],
          [x0 + w + (rand() - 0.5) * jitter, y0 + (rand() - 0.5) * jitter],
          [x0 + w + (rand() - 0.5) * jitter, y0 + h * 0.5],
          [x0 + w + (rand() - 0.5) * jitter, y0 + h + (rand() - 0.5) * jitter],
          [x0 + w * 0.5, y0 + h + (rand() - 0.5) * jitter],
          [x0 + (rand() - 0.5) * jitter, y0 + h + (rand() - 0.5) * jitter],
          [x0 + (rand() - 0.5) * jitter, y0 + h * 0.5]
        ];
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      function paintCoolShadow(x, y, w, h, r, alpha = 0.24) {
        ctx.save();
        ctx.fillStyle = `rgba(58, 66, 112, ${alpha})`;
        roundRect(ctx, x, y, w, h, r);
        ctx.fill();
        ctx.restore();
      }

      // 1. 盛夏向阳草坡厚涂基底（暖黄绿受光 -> 中调油绿 -> 荫凉青苔绿）
      const baseGrad = ctx.createLinearGradient(0, 0, 0, H);
      baseGrad.addColorStop(0.0, "#a8c460");
      baseGrad.addColorStop(0.22, "#92b853");
      baseGrad.addColorStop(0.60, "#82aa4c");
      baseGrad.addColorStop(1.0, "#6d9442");
      ctx.fillStyle = baseGrad;
      ctx.fillRect(0, 0, W, H);

      // 320 笔厚涂草坪笔触，形成丰富起伏的肌理
      for (let i = 0; i < 320; i++) {
        const bx = rand() * W;
        const by = 90 + rand() * (H - 90);
        const rx = 28 + rand() * 88;
        const ry = 14 + rand() * 44;
        const pick = rand();
        const col = pick > 0.55
          ? "rgba(196, 218, 102, 0.28)"
          : pick > 0.22
            ? "rgba(128, 174, 72, 0.22)"
            : "rgba(64, 96, 68, 0.20)";
        dabBrush(bx, by, rx, ry, (rand() - 0.5) * 1.4, col);
      }

      // 2. 最北边温暖夏雾远山灌木林带（y = 0..145）
      const haze = ctx.createLinearGradient(0, 0, 0, 150);
      haze.addColorStop(0, "rgba(196, 220, 152, 0.72)");
      haze.addColorStop(0.65, "rgba(162, 196, 118, 0.36)");
      haze.addColorStop(1, "rgba(162, 196, 118, 0)");
      ctx.fillStyle = haze;
      ctx.fillRect(0, 0, W, 150);

      function drawSumHills(normPts, fillCol) {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(0, 155);
        for (const [nx, py] of normPts) ctx.lineTo(nx * W, py);
        ctx.lineTo(W, 155);
        ctx.closePath();
        const hg = ctx.createLinearGradient(0, 10, 0, 150);
        hg.addColorStop(0, fillCol);
        hg.addColorStop(1, "rgba(168, 198, 114, 0)");
        ctx.fillStyle = hg;
        ctx.fill();
        ctx.restore();
      }
      drawSumHills([
        [0, 86], [0.12, 46], [0.25, 72], [0.39, 30], [0.54, 62],
        [0.68, 28], [0.82, 64], [0.94, 42], [1.0, 68]
      ], "rgba(116, 148, 112, 0.36)");
      drawSumHills([
        [0, 112], [0.16, 74], [0.33, 98], [0.50, 66], [0.66, 94],
        [0.84, 72], [1.0, 86]
      ], "rgba(86, 126, 78, 0.42)");

      // 3. 北排三户门前沃场与屋后通道
      function paintEarthYard(x0, y0, w, h, mainCol, sunCol, edgeCol) {
        ctx.save();
        // 外沿微晕草土过渡
        paintRoughPoly(x0 - 8, y0 - 6, w + 16, h + 12, 12, "rgba(176, 148, 86, 0.38)");
        paintRoughPoly(x0, y0, w, h, 8, edgeCol);
        paintRoughPoly(x0 + 10, y0 + 8, w - 20, h - 16, 10, mainCol);
        // 中心向阳暖亮区
        const sg = ctx.createRadialGradient(x0 + w * 0.46, y0 + h * 0.48, 20, x0 + w * 0.5, y0 + h * 0.5, Math.max(w, h) * 0.62);
        sg.addColorStop(0, sunCol);
        sg.addColorStop(1, "rgba(244, 218, 160, 0)");
        ctx.fillStyle = sg;
        roundRect(ctx, x0, y0, w, h, 14);
        ctx.fill();
        // 细碎夯土厚涂笔触（柔和低对比，避免椭圆斑点感）
        for (let i = 0; i < 110; i++) {
          const dx = x0 + 14 + rand() * (w - 28);
          const dy = y0 + 12 + rand() * (h - 24);
          dabBrush(dx, dy, 12 + rand() * 26, 6 + rand() * 14, rand() * Math.PI,
            rand() > 0.45 ? "rgba(255, 240, 200, 0.16)" : "rgba(182, 138, 82, 0.13)");
        }
        ctx.restore();
      }

      // 屋后沙土连通小路 (tx 16..33.4, ty 2.2..3.8)
      paintEarthYard(16.0 * TILE, 2.3 * TILE, 17.4 * TILE, 1.5 * TILE, "#dfbc82", "rgba(242, 212, 152, 0.55)", "#c89f64");
      // 左邻居家夯土沃场 (tx 1.9..12.6, ty 9.0..15.8)
      paintEarthYard(1.9 * TILE, 9.0 * TILE, 10.7 * TILE, 6.8 * TILE, "#ead09a", "rgba(250, 232, 190, 0.72)", "#d5ae72");
      // 右邻居家夯土沃场 (tx 44.8..54.5, ty 9.0..15.8)
      paintEarthYard(44.8 * TILE, 9.0 * TILE, 9.7 * TILE, 6.8 * TILE, "#e8cc96", "rgba(248, 228, 184, 0.68)", "#d2ab70");

      // 奶奶家主沃场 (tx 16.0..27.4, ty 9.0..15.8)：夯土底 + 手铺错落暖灰米黄石板
      paintEarthYard(16.0 * TILE, 9.0 * TILE, 11.4 * TILE, 6.8 * TILE, "#e2c48c", "rgba(248, 226, 178, 0.65)", "#cca46c");
      const slabPal = ["#f0ddb4", "#e5cca0", "#d9be92", "#dfd2b4", "#ecd6a8"];
      const sx0 = 16.5 * TILE, sx1 = 26.8 * TILE, sy0 = 9.2 * TILE, sy1 = 15.3 * TILE;
      for (let ry = sy0, rIdx = 0; ry < sy1 - 12; ry += 32, rIdx++) {
        const rowOff = (rIdx % 2) * 20;
        for (let rx = sx0 - rowOff; rx < sx1 - 16; rx += 46) {
          const sw = 38 + Math.floor(rand() * 10);
          const sh = 26 + Math.floor(rand() * 5);
          const cx = Math.max(sx0, rx);
          const cw = Math.min(sx1 - cx, sw);
          if (cw < 18) continue;
          // 跳过边缘风化露土带，让石板自然融入土院
          if ((cx < sx0 + 28 || rx > sx1 - 46 || ry > sy1 - 36) && rand() > 0.55) continue;
          const sCol = slabPal[Math.floor(rand() * slabPal.length)];
          ctx.save();
          ctx.fillStyle = "rgba(128, 106, 78, 0.34)";
          roundRect(ctx, cx - 1, ry - 1, cw + 2, sh + 2, 4);
          ctx.fill();
          ctx.fillStyle = sCol;
          roundRect(ctx, cx, ry, cw, sh, 3.5);
          ctx.fill();
          // 石板左上高光面
          ctx.fillStyle = "rgba(255, 248, 226, 0.30)";
          ctx.fillRect(cx + 2, ry + 1.5, cw - 6, 3);
          ctx.restore();
        }
      }
      // 奶奶家沃场西南/东南缘矮石坎，中间留宽石板出口连向横土路
      function paintLowCurb(xStart, xEnd, yBase) {
        for (let bx = xStart; bx < xEnd; bx += 22) {
          paintCoolShadow(bx + 3, yBase + 4, 20, 12, 4, 0.24);
          ctx.fillStyle = rand() > 0.5 ? "#9fa095" : "#878b84";
          roundRect(ctx, bx, yBase, 18 + rand() * 5, 11 + rand() * 3, 4);
          ctx.fill();
          ctx.fillStyle = "rgba(236, 232, 212, 0.35)";
          ctx.fillRect(bx + 2, yBase + 1.5, 12, 3);
        }
      }
      paintLowCurb(16.1 * TILE, 20.6 * TILE, 15.65 * TILE);
      paintLowCurb(23.5 * TILE, 27.3 * TILE, 15.65 * TILE);

      // 屋檐投向三处沃场的冷蓝紫阴影（左上往右下斜射）
      paintCoolShadow(2.2 * TILE, 8.85 * TILE, 8.6 * TILE, 24, 6, 0.24);
      paintCoolShadow(16.4 * TILE, 9.0 * TILE, 11.1 * TILE, 26, 6, 0.22);
      paintCoolShadow(27.5 * TILE, 8.9 * TILE, 3.8 * TILE, 22, 6, 0.22);
      paintCoolShadow(45.1 * TILE, 8.85 * TILE, 8.6 * TILE, 24, 6, 0.24);

      // 4. 两条纵向窄间隔绿篱（左邻与奶奶家之间、菜地与右邻之间，错落不规则灌木簇 + 冷蓝紫影）
      function paintDividerStrip(xMid) {
        ctx.save();
        paintCoolShadow(xMid - 8, 3.2 * TILE, 34, 12.6 * TILE, 14, 0.24);
        // 连续深绿底层
        for (let y = 3.2 * TILE; y <= 15.4 * TILE; y += 11 + rand() * 9) {
          dabBrush(xMid + (rand() - 0.5) * 14, y, 13 + rand() * 9, 12 + rand() * 7, rand() * 2, "#386036");
        }
        // 中层错落叶团
        for (let y = 3.2 * TILE; y <= 15.4 * TILE; y += 9 + rand() * 10) {
          dabBrush(xMid - 3 + (rand() - 0.5) * 14, y - 2, 10 + rand() * 7, 8 + rand() * 6, rand() * 2,
            rand() > 0.45 ? "#5a903e" : "#497d38");
        }
        // 左上向阳散碎亮黄绿叶面
        for (let y = 3.3 * TILE; y <= 15.2 * TILE; y += 10 + rand() * 12) {
          dabBrush(xMid - 7 + (rand() - 0.5) * 10, y - 4, 6 + rand() * 6, 5 + rand() * 4, rand() * 2, "#a8ca50");
        }
        ctx.restore();
      }
      paintDividerStrip(14.0 * TILE);
      paintDividerStrip(43.5 * TILE);

      // 5. 农家菜地（偏屋与鸡圈右侧，tx 34.2..41.8, ty 4.2..15.2）
      ctx.save();
      paintCoolShadow(34.35 * TILE, 4.35 * TILE, 7.65 * TILE, 11.0 * TILE, 8, 0.22);
      paintRoughPoly(34.2 * TILE, 4.2 * TILE, 7.6 * TILE, 11.0 * TILE, 4, "#735339");
      ctx.strokeStyle = "#b58d52";
      ctx.lineWidth = 3.2;
      roundRect(ctx, 34.2 * TILE, 4.2 * TILE, 7.6 * TILE, 11.0 * TILE, 7);
      ctx.stroke();

      // 北段葱绿菜畦 (ty 4.5..6.0)
      for (let r = 0; r < 2; r++) {
        const ry = (4.55 + r * 0.78) * TILE;
        paintRoughPoly(34.55 * TILE, ry, 6.9 * TILE, 0.56 * TILE, 3, "#5a412c");
        for (let vx = 34.8 * TILE; vx < 41.2 * TILE; vx += 14 + rand() * 8) {
          const vy = ry + 11 + (rand() - 0.5) * 4;
          dabBrush(vx, vy + 2, 8 + rand() * 4, 6 + rand() * 3, rand(), "#467d39");
          dabBrush(vx - 2, vy - 1, 5 + rand() * 3, 4 + rand() * 2, rand(), "#8cb844");
          if (rand() > 0.74) {
            ctx.fillStyle = "#f9f3d8";
            ctx.beginPath(); ctx.arc(vx + 3, vy - 2, 2.0, 0, Math.PI * 2); ctx.fill();
          }
        }
      }

      // 南段 4 列纵垄（多叶簇菜丛 + 辣椒茄子）
      for (let col = 0; col < 4; col++) {
        const bx = (34.6 + col * 1.75) * TILE;
        paintRoughPoly(bx, 6.35 * TILE, 1.35 * TILE, 8.35 * TILE, 3, "#60442e");
        ctx.fillStyle = "rgba(154, 116, 78, 0.36)";
        ctx.fillRect(bx + 6, 6.45 * TILE, 1.15 * TILE, 8.1 * TILE);
        for (let vy = 6.7 * TILE; vy < 14.35 * TILE; vy += 17 + rand() * 8) {
          const cxL = bx + 18 + (rand() - 0.5) * 5;
          const cxR = bx + 44 + (rand() - 0.5) * 5;
          dabBrush(cxL + 4, vy + 5, 11 + rand() * 4, 8, rand(), "rgba(52, 46, 76, 0.30)");
          dabBrush(cxR + 4, vy + 7, 10 + rand() * 4, 7, rand(), "rgba(52, 46, 76, 0.30)");
          for (let sub = 0; sub < 2; sub++) {
            const ox = (sub - 0.5) * 7;
            const oy = (rand() - 0.5) * 6;
            dabBrush(cxL + ox, vy + oy, 7 + rand() * 4, 5 + rand() * 3, rand(), "#3b7034");
            dabBrush(cxL + ox - 2, vy + oy - 2, 5 + rand() * 3, 4 + rand() * 2, rand(), (col + sub) % 2 === 0 ? "#66a342" : "#9dc44a");
            dabBrush(cxR + ox, vy + oy + 2, 7 + rand() * 3, 5 + rand() * 3, rand(), "#447a3a");
            dabBrush(cxR + ox - 2, vy + oy, 5 + rand() * 3, 4 + rand() * 2, rand(), "#7db646");
          }
          if (col === 1 && rand() > 0.62) {
            ctx.fillStyle = "#dc3d2a";
            ctx.beginPath(); ctx.ellipse(bx + 26 + rand() * 14, vy + 3, 2.5, 4.2, 0.2, 0, Math.PI * 2); ctx.fill();
          } else if (col === 2 && rand() > 0.60) {
            ctx.fillStyle = "#5c266c";
            ctx.beginPath(); ctx.ellipse(bx + 25 + rand() * 14, vy + 4, 3.4, 5.6, 0.15, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = "rgba(182, 128, 204, 0.65)";
            ctx.beginPath(); ctx.arc(bx + 30, vy + 2, 1.3, 0, Math.PI * 2); ctx.fill();
          }
        }
      }
      ctx.restore();

      // 6. 竹篱笆鸡圈地面与北/左/右三面篱笆（暖尘土 + 刨土纹理 + 围栏冷影）
      ctx.save();
      const cx0 = 27.7 * TILE, cy0 = 10.0 * TILE, cw = 4.0 * TILE, ch = 5.2 * TILE;
      paintCoolShadow(cx0 + 5, cy0 + 5, cw, ch, 8, 0.22);
      ctx.fillStyle = "#d8b074";
      roundRect(ctx, cx0, cy0, cw, ch, 8);
      ctx.fill();
      for (let i = 0; i < 42; i++) {
        dabBrush(cx0 + 14 + rand() * (cw - 28), cy0 + 14 + rand() * (ch - 28),
          8 + rand() * 14, 5 + rand() * 8, rand() * Math.PI,
          rand() > 0.5 ? "rgba(196, 152, 90, 0.42)" : "rgba(244, 214, 152, 0.36)");
      }
      // 零星稻草碎末
      ctx.strokeStyle = "#eed18a";
      ctx.lineWidth = 1.4;
      for (let i = 0; i < 28; i++) {
        const sx = cx0 + 16 + rand() * (cw - 32);
        const sy = cy0 + 16 + rand() * (ch - 32);
        const a = rand() * Math.PI;
        ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + Math.cos(a) * 8, sy + Math.sin(a) * 8); ctx.stroke();
      }
      // 北/左内阴影带
      paintCoolShadow(cx0 + 3, cy0 + 3, cw - 6, 14, 4, 0.18);
      paintCoolShadow(cx0 + 3, cy0 + 3, 12, ch - 6, 4, 0.16);
      // 北/左/右竹篱笆
      ctx.strokeStyle = "#966c3a";
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(cx0, cy0 + ch);
      ctx.lineTo(cx0, cy0);
      ctx.lineTo(cx0 + cw, cy0);
      ctx.lineTo(cx0 + cw, cy0 + ch);
      ctx.stroke();
      for (let fx = cx0 + 8; fx <= cx0 + cw - 8; fx += 14) {
        ctx.fillStyle = "#b88e50";
        ctx.fillRect(fx, cy0 - 6, 4, 14);
      }
      for (let fy = cy0 + 8; fy <= cy0 + ch - 8; fy += 16) {
        ctx.fillStyle = "#ad8348";
        ctx.fillRect(cx0 - 2, fy, 6, 10);
        ctx.fillRect(cx0 + cw - 4, fy, 6, 10);
      }
      ctx.restore();

      // 7. 泥土田埂 + 横向主土路 + 纵向南下土路 + 菜地小径（无锯齿虚线、暖金高光路面）
      function paintOchreRoad(pts, width, colMain, colLight, isRidge = false) {
        ctx.save();
        ctx.lineCap = "butt";
        ctx.lineJoin = "round";
        // 草土柔边过渡
        ctx.strokeStyle = isRidge ? "rgba(116, 146, 62, 0.55)" : "rgba(176, 140, 78, 0.42)";
        ctx.lineWidth = width + 14;
        ctx.beginPath();
        pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
        ctx.stroke();
        // 主土路面
        ctx.strokeStyle = colMain;
        ctx.lineWidth = width;
        ctx.stroke();
        // 中心向阳暖亮受光带
        ctx.strokeStyle = colLight;
        ctx.lineWidth = width * 0.46;
        ctx.stroke();
        ctx.restore();
      }
      // 先画田埂与菜地小路
      paintOchreRoad([[1.5 * TILE, 23.5 * TILE], [54.5 * TILE, 23.5 * TILE]], 32, "#a88b53", "rgba(218, 190, 128, 0.45)", true);
      paintOchreRoad([[1.5 * TILE, 28.5 * TILE], [54.5 * TILE, 28.5 * TILE]], 32, "#a88b53", "rgba(218, 190, 128, 0.45)", true);
      for (const rx of [1.5, 10.5, 32.5, 43.5, 54.5]) {
        paintOchreRoad([[rx * TILE, 17.6 * TILE], [rx * TILE, 28.8 * TILE]], 28, "#a88b53", "rgba(218, 190, 128, 0.45)", true);
      }
      paintOchreRoad([[33.5 * TILE, 3.5 * TILE], [33.5 * TILE, 16.5 * TILE]], 36, "#d7a158", "rgba(244, 210, 142, 0.55)");
      paintOchreRoad([[42.5 * TILE, 3.5 * TILE], [42.5 * TILE, 16.5 * TILE]], 36, "#d7a158", "rgba(244, 210, 142, 0.55)");
      paintOchreRoad([[33.2 * TILE, 3.5 * TILE], [42.8 * TILE, 3.5 * TILE]], 32, "#d7a158", "rgba(244, 210, 142, 0.55)");
      // 南下纵向主土路 (tx 19..21，平接横向土路下缘避免压过横路)
      paintOchreRoad([[20.5 * TILE, 17.75 * TILE], [20.5 * TILE, H]], 116, "#dfa85f", "#f0ca82");
      for (let i = 0; i < 90; i++) {
        const x = 19.6 * TILE + rand() * (1.8 * TILE);
        const y = 17.9 * TILE + rand() * (H - 18.0 * TILE);
        dabBrush(x, y, 3 + rand() * 5, 10 + rand() * 20, (rand() - 0.5) * 0.2,
          rand() > 0.45 ? "rgba(252, 232, 178, 0.22)" : "rgba(184, 126, 64, 0.16)");
      }
      // 东西贯通主土路 (ty 16..17，最后铺设干净盖住丁字接缝)
      paintOchreRoad([[0, 16.9 * TILE], [W, 16.9 * TILE]], 88, "#dfa85f", "#f0ca82");
      for (let i = 0; i < 180; i++) {
        const x = rand() * W;
        const y = 16.25 * TILE + rand() * (1.3 * TILE);
        dabBrush(x, y, 8 + rand() * 20, 2.5 + rand() * 4, (rand() - 0.5) * 0.15,
          rand() > 0.45 ? "rgba(252, 232, 178, 0.24)" : "rgba(184, 126, 64, 0.16)");
      }

      // 横土路南缘靠水田边生长的自然灌木丛（簇状参差分布，不再像等距串珠）
      for (const [s0, s1] of [[2.2, 9.6], [11.3, 18.6], [22.4, 31.6], [33.4, 42.6], [44.4, 53.6]]) {
        for (let sx = s0 * TILE; sx < s1 * TILE; sx += 24 + rand() * 26) {
          const sy = 18.18 * TILE + (rand() - 0.5) * 9;
          const sz = 0.75 + rand() * 0.6;
          dabBrush(sx + 6, sy + 7, 14 * sz, 7 * sz, 0, "rgba(54, 64, 104, 0.25)");
          dabBrush(sx - 4, sy + 2, 10 * sz, 7 * sz, rand(), "#427638");
          dabBrush(sx + 5, sy + 1, 9 * sz, 6 * sz, rand(), "#4e843c");
          dabBrush(sx - 2, sy - 2, 8 * sz, 5 * sz, rand(), "#94c048");
        }
      }

      // 8. 精确绘制南半区 10 块向阳黄绿水田（柔和色块过渡 + 禾苗笔触，无波点椭圆）
      function paintSunlitPaddy(x0, y0, w, h) {
        ctx.save();
        const r = 9;
        // 水面天空倒影与阴影斜向渐变
        const wg = ctx.createLinearGradient(x0, y0, x0 + w * 0.7, y0 + h);
        wg.addColorStop(0.0, "#4e7b66");
        wg.addColorStop(0.32, "#6c9880");
        wg.addColorStop(0.70, "#b8cea2");
        wg.addColorStop(1.0, "#dce4c2");
        ctx.fillStyle = wg;
        roundRect(ctx, x0, y0, w, h, r);
        ctx.fill();

        ctx.save();
        roundRect(ctx, x0, y0, w, h, r);
        ctx.clip();
        // 大块柔和云影水面反光
        for (let c = 0; c < 4; c++) {
          const rx = x0 + (0.25 + rand() * 0.60) * w;
          const ry = y0 + (0.22 + rand() * 0.60) * h;
          dabBrush(rx, ry, 34 + rand() * 48, 18 + rand() * 22, -0.22, "rgba(240, 246, 222, 0.34)");
        }
        // 大块向阳暖黄绿 / 荫凉翠绿水稻底晕（软边融合，无规则点阵）
        for (let b = 0; b < 32; b++) {
          const rx = x0 + rand() * w;
          const ry = y0 + rand() * h;
          const sunF = ((rx - x0) / w) * 0.45 + ((ry - y0) / h) * 0.55;
          dabBrush(rx, ry, 28 + rand() * 34, 16 + rand() * 18, (rand() - 0.5) * 0.4,
            sunF > 0.44 ? "rgba(176, 212, 68, 0.34)" : "rgba(78, 134, 52, 0.32)");
        }
        // 北/西田埂落入水中的冷蓝紫倒影带
        paintCoolShadow(x0 - 4, y0 - 4, w + 8, 20, 0, 0.28);
        paintCoolShadow(x0 - 4, y0 - 4, 16, h + 8, 0, 0.24);

        // 细密短促的水稻禾苗垂直笔触
        ctx.lineWidth = 1.6;
        for (let gy = y0 + 14; gy < y0 + h - 8; gy += 16) {
          for (let gx = x0 + 12; gx < x0 + w - 10; gx += 16) {
            const jx = gx + (rand() - 0.5) * 9;
            const jy = gy + (rand() - 0.5) * 7;
            const sunFactor = ((jx - x0) / w) * 0.45 + ((jy - y0) / h) * 0.55;
            ctx.strokeStyle = sunFactor > 0.44 ? "rgba(178, 214, 70, 0.72)" : "rgba(88, 142, 54, 0.70)";
            ctx.beginPath();
            ctx.moveTo(jx, jy + 5);
            ctx.lineTo(jx - 2, jy - 6);
            ctx.moveTo(jx + 3, jy + 5);
            ctx.lineTo(jx + 4, jy - 5);
            ctx.stroke();
          }
        }
        ctx.restore();

        // 自然草土田埂边缘柔框（无黑虚线）
        ctx.strokeStyle = "rgba(86, 108, 48, 0.55)";
        ctx.lineWidth = 2.6;
        roundRect(ctx, x0, y0, w, h, r);
        ctx.stroke();
        ctx.restore();
      }
      (map.paddyBlocks || []).forEach(([bx, by, bw, bh]) => {
        paintSunlitPaddy(bx * TILE + 4, by * TILE + 4, bw * TILE - 8, bh * TILE - 8);
      });

      // 9. 全村向阳草叶点缀与暖尘石粒
      for (let i = 0; i < 480; i++) {
        const x = rand() * W;
        const y = 100 + rand() * (H - 120);
        const tx = Math.floor(x / TILE), ty = Math.floor(y / TILE);
        const ch = (map.grid[ty] && map.grid[ty][tx]) || "G";
        if (ch === "G") {
          dabBrush(x, y, 3.5, 1.5, -0.4, rand() > 0.5 ? "rgba(188, 218, 92, 0.55)" : "rgba(62, 98, 48, 0.45)");
          if (rand() > 0.84) {
            ctx.fillStyle = rand() > 0.5 ? "#fbe996" : "#fff8e8";
            ctx.beginPath(); ctx.arc(x + 2, y - 3, 2.3, 0, Math.PI * 2); ctx.fill();
          }
        } else if (ch === "E" || ch === "D") {
          ctx.fillStyle = rand() > 0.5 ? "rgba(154, 108, 60, 0.25)" : "rgba(255, 242, 206, 0.34)";
          ctx.beginPath(); ctx.arc(x, y, 1.4 + rand() * 1.8, 0, Math.PI * 2); ctx.fill();
        }
      }
    });
  }

  // --- 厚涂湖南小青瓦坡顶共用绘制辅助 ---
  function paintClayTileRoof(ctx, xLeftTop, xRightTop, xLeftBot, xRightBot, yTop, yBot, seed = 101) {
    const rand = rngSeed(seed);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(xLeftBot, yBot);
    ctx.lineTo(xLeftTop, yTop);
    ctx.lineTo(xRightTop, yTop);
    ctx.lineTo(xRightBot, yBot);
    ctx.closePath();

    // 左上向阳暖灰褐 -> 右下冷蓝青瓦渐变
    const rg = ctx.createLinearGradient(xLeftTop, yTop, xRightBot, yBot);
    rg.addColorStop(0.0, "#7c8082");
    rg.addColorStop(0.42, "#525c6b");
    rg.addColorStop(1.0, "#384353");
    ctx.fillStyle = rg;
    ctx.fill();

    ctx.save();
    ctx.clip();
    // 纵向小青瓦瓦垄与高光/槽影条纹
    const xMin = Math.min(xLeftTop, xLeftBot) - 4;
    const xMax = Math.max(xRightTop, xRightBot) + 4;
    for (let x = xMin; x < xMax; x += 12) {
      // 瓦背左缘受光暖高光
      ctx.fillStyle = rand() > 0.25 ? "rgba(176, 168, 148, 0.34)" : "rgba(154, 150, 136, 0.22)";
      ctx.fillRect(x, yTop + 4, 3.5, yBot - yTop);
      // 瓦沟右侧冷蓝深影
      ctx.fillStyle = "rgba(32, 40, 56, 0.44)";
      ctx.fillRect(x + 7, yTop + 4, 4.5, yBot - yTop);
    }
    // 横向叠瓦错缝线
    for (let y = yTop + 16; y < yBot - 6; y += 13) {
      ctx.fillStyle = "rgba(30, 36, 52, 0.26)";
      ctx.fillRect(xMin, y, xMax - xMin, 2);
      ctx.fillStyle = "rgba(210, 206, 188, 0.14)";
      ctx.fillRect(xMin, y + 2, xMax - xMin, 1.5);
    }
    // 点缀老瓦上的淡淡夏苔绿斑
    for (let m = 0; m < 10; m++) {
      const mx = xLeftTop + 16 + rand() * Math.max(20, xRightTop - xLeftTop - 32);
      const my = yTop + 14 + rand() * Math.max(16, yBot - yTop - 24);
      ctx.fillStyle = "rgba(116, 138, 68, 0.26)";
      ctx.beginPath();
      ctx.ellipse(mx, my, 8 + rand() * 12, 4 + rand() * 6, rand() * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
    // 右半坡额外冷蓝紫背光调
    const shadeG = ctx.createLinearGradient(xLeftTop, yTop, xRightBot, yTop + 20);
    shadeG.addColorStop(0.0, "rgba(255, 240, 204, 0.14)");
    shadeG.addColorStop(0.55, "rgba(255, 240, 204, 0)");
    shadeG.addColorStop(1.0, "rgba(38, 46, 82, 0.24)");
    ctx.fillStyle = shadeG;
    ctx.fillRect(xMin, yTop, xMax - xMin, yBot - yTop + 4);
    ctx.restore();

    // 屋脊灰瓦脊条与向阳高光脊线
    ctx.fillStyle = "#313a47";
    roundRect(ctx, xLeftTop - 3, yTop - 5, (xRightTop - xLeftTop) + 6, 10, 3);
    ctx.fill();
    ctx.fillStyle = "rgba(218, 212, 194, 0.42)";
    ctx.fillRect(xLeftTop, yTop - 4, (xRightTop - xLeftTop) * 0.72, 2.5);

    // 飞檐下沿厚重暗影唇边
    ctx.strokeStyle = "rgba(32, 38, 56, 0.68)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(xLeftBot + 2, yBot);
    ctx.lineTo(xRightBot - 2, yBot);
    ctx.stroke();
    ctx.restore();
  }

  // --- 厚涂暖阳冷影三开间青瓦老屋（奶奶家正屋） ---
  function makeOldHouseExterior() {
    const w = 576, h = 296;
    const base = makeCanvas(w, h, (ctx) => {
      const rand = rngSeed(576);
      // 向右下投射的清透冷蓝紫墙体影
      ctx.fillStyle = "rgba(54, 62, 106, 0.28)";
      roundRect(ctx, 24, h - 30, w - 34, 28, 12);
      ctx.fill();

      // 青灰暖石檐阶与正门三块大石梯步
      ctx.fillStyle = "#8a8e88";
      roundRect(ctx, 26, h - 46, w - 52, 22, 3);
      ctx.fill();
      ctx.fillStyle = "#b8b5a6";
      roundRect(ctx, 26, h - 46, w - 54, 14, 3);
      ctx.fill();
      for (let sx = 44; sx < w - 50; sx += 56) {
        ctx.fillStyle = "rgba(74, 72, 68, 0.26)";
        ctx.fillRect(sx, h - 45, 2, 19);
      }
      ctx.fillStyle = "#919690";
      roundRect(ctx, 240, h - 26, 96, 20, 3);
      ctx.fill();
      ctx.fillStyle = "#c4c1b2";
      roundRect(ctx, 240, h - 26, 94, 11, 2);
      ctx.fill();

      // 老白灰墙（上亮下陈旧水渍 + 块石防潮墙裙）
      const wallG = ctx.createLinearGradient(36, 120, w - 36, 250);
      wallG.addColorStop(0.0, "#f2e5ca");
      wallG.addColorStop(0.65, "#e6d7b8");
      wallG.addColorStop(1.0, "#d8c8a8");
      ctx.fillStyle = wallG;
      ctx.fillRect(36, 120, w - 72, 132);
      // 柔和泥灰斑驳与墙裙块石
      for (let p = 0; p < 16; p++) {
        ctx.fillStyle = rand() > 0.5 ? "rgba(190, 170, 138, 0.20)" : "rgba(255, 248, 232, 0.22)";
        ctx.beginPath();
        ctx.ellipse(54 + rand() * (w - 110), 134 + rand() * 62, 14 + rand() * 24, 9 + rand() * 14, rand(), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = "#85887f";
      ctx.fillRect(36, 202, w - 72, 50);
      for (let by = 204; by < 248; by += 15) {
        const off = ((by - 204) / 15) % 2 === 0 ? 0 : 18;
        for (let bx = 38 + off; bx < w - 48; bx += 36) {
          ctx.fillStyle = rand() > 0.5 ? "rgba(156, 158, 146, 0.40)" : "rgba(92, 98, 96, 0.30)";
          roundRect(ctx, bx, by, 33, 12, 2);
          ctx.fill();
        }
      }

      // 屋檐投向墙面顶部的冷蓝紫深阴影带
      ctx.fillStyle = "rgba(44, 52, 88, 0.36)";
      ctx.fillRect(36, 122, w - 72, 24);

      // 深红茶木廊柱与横梁（左缘受光暖边 + 石柱础）
      ctx.fillStyle = "#5c3924";
      ctx.fillRect(36, 120, w - 72, 13);
      ctx.fillStyle = "rgba(176, 124, 82, 0.35)";
      ctx.fillRect(36, 120, w - 72, 3);
      for (const px of [44, 196, 366, 518]) {
        ctx.fillStyle = "rgba(44, 52, 88, 0.25)";
        ctx.fillRect(px + 12, 130, 5, 118);
        ctx.fillStyle = "#4b2e1c";
        ctx.fillRect(px, 126, 14, 122);
        ctx.fillStyle = "#7d4e31";
        ctx.fillRect(px, 126, 6, 122);
        ctx.fillStyle = "#a5a79e";
        roundRect(ctx, px - 2, 244, 18, 9, 2);
        ctx.fill();
      }

      // 中央敞开双开老门（幽深堂屋入口 + 门楣暗影 + 拼板木门扇 + 铁门环）
      ctx.fillStyle = "#1a2234";
      ctx.fillRect(248, 142, 80, 110);
      ctx.fillStyle = "rgba(16, 20, 34, 0.55)";
      ctx.fillRect(248, 142, 80, 16);
      for (const [dx, flip] of [[228, 0], [324, 1]]) {
        ctx.fillStyle = "#623d26";
        ctx.fillRect(dx, 142, 24, 108);
        ctx.fillStyle = flip ? "#4e2f1d" : "#7c5033";
        ctx.fillRect(dx + (flip ? 18 : 0), 142, 6, 108);
        ctx.fillStyle = "rgba(38, 22, 14, 0.35)";
        ctx.fillRect(dx + 8, 144, 1.5, 104);
        ctx.fillRect(dx + 16, 144, 1.5, 104);
      }
      ctx.strokeStyle = "#342216";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(243, 198, 4.2, 0, Math.PI * 2);
      ctx.arc(333, 198, 4.2, 0, Math.PI * 2);
      ctx.stroke();

      // 对称木格栅窗（带窗台阴翳与木框受光）
      for (const wx of [96, 412]) {
        ctx.fillStyle = "rgba(44, 52, 88, 0.24)";
        ctx.fillRect(wx, 214, 72, 6);
        ctx.fillStyle = "#4d2f1d";
        ctx.fillRect(wx - 4, 154, 76, 62);
        ctx.fillStyle = "#7a4e32";
        ctx.fillRect(wx - 4, 154, 4, 62);
        ctx.fillStyle = "#222c40";
        ctx.fillRect(wx + 2, 160, 64, 50);
        ctx.fillStyle = "#623d26";
        for (let g = 14; g < 60; g += 16) ctx.fillRect(wx + g, 160, 4, 50);
        ctx.fillRect(wx + 2, 183, 64, 4);
      }

      // 左窗下叠整齐的柴火堆 + 右窗下晒满红辣椒的圆形小竹匾
      for (let i = 0; i < 13; i++) {
        const lx = 70 + (i % 6) * 11 - Math.floor(i / 6) * 3;
        const ly = 245 - Math.floor(i / 6) * 8;
        ctx.fillStyle = i % 2 === 0 ? "#8a5f3c" : "#6b4428";
        ctx.beginPath(); ctx.arc(lx, ly, 5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#d4b07c";
        ctx.beginPath(); ctx.arc(lx - 1, ly - 1, 2.6, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = "rgba(46, 54, 88, 0.26)";
      ctx.beginPath(); ctx.ellipse(447, 246, 33, 9, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#b88a4a";
      ctx.beginPath(); ctx.ellipse(445, 242, 31, 8, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#cf3625";
      ctx.beginPath(); ctx.ellipse(445, 239, 25, 6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ee583a";
      ctx.beginPath(); ctx.ellipse(442, 237, 15, 3.5, -0.1, 0, Math.PI * 2); ctx.fill();

      // 门口吊挂艳红鞭炮
      ctx.fillStyle = "#e03a28";
      for (let i = 0; i < 6; i++) ctx.fillRect(318, 144 + i * 9, 6, 6);

      // 小青瓦主屋顶
      paintClayTileRoof(ctx, 50, w - 50, 8, w - 8, 22, 128, 576);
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
      const rand = rngSeed(420);
      // 冷蓝紫投影
      ctx.fillStyle = "rgba(54, 62, 106, 0.26)";
      roundRect(ctx, 20, h - 26, w - 28, 22, 8);
      ctx.fill();

      // 青石基台与门槛石阶
      ctx.fillStyle = "#91948c";
      roundRect(ctx, 26, h - 30, w - 52, 15, 3);
      ctx.fill();
      ctx.fillStyle = "#bbb6a4";
      roundRect(ctx, 176, h - 21, 68, 14, 3);
      ctx.fill();

      // 泛暖老白灰墙 + 石砌墙裙
      const wg = ctx.createLinearGradient(30, 98, w - 30, 212);
      wg.addColorStop(0.0, "#efe2c8");
      wg.addColorStop(1.0, "#dbccb0");
      ctx.fillStyle = wg;
      ctx.fillRect(30, 98, w - 60, 114);
      for (let p = 0; p < 10; p++) {
        ctx.fillStyle = rand() > 0.5 ? "rgba(186, 166, 132, 0.18)" : "rgba(255, 248, 232, 0.20)";
        ctx.beginPath();
        ctx.ellipse(46 + rand() * (w - 92), 112 + rand() * 50, 14 + rand() * 18, 8 + rand() * 10, rand(), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = "#81857d";
      ctx.fillRect(30, 168, w - 60, 44);

      // 檐下冷蓝紫深影
      ctx.fillStyle = "rgba(44, 52, 88, 0.34)";
      ctx.fillRect(30, 100, w - 60, 20);

      // 凹陷木门与门楣阴翳
      ctx.fillStyle = "#2b2422";
      ctx.fillRect(184, 124, 52, 88);
      ctx.fillStyle = "#623d26";
      ctx.fillRect(188, 128, 44, 84);
      ctx.fillStyle = "rgba(38, 22, 14, 0.38)";
      ctx.fillRect(209, 128, 2, 84);
      ctx.fillStyle = "rgba(176, 124, 82, 0.35)";
      ctx.fillRect(188, 128, 4, 84);

      // 两侧木框格窗
      for (const wx of [74, 296]) {
        ctx.fillStyle = "#4d2f1d";
        ctx.fillRect(wx - 3, 122, 56, 46);
        ctx.fillStyle = "#253044";
        ctx.fillRect(wx + 2, 127, 46, 36);
        ctx.fillStyle = "#623d26";
        ctx.fillRect(wx + 16, 127, 3, 36);
        ctx.fillRect(wx + 32, 127, 3, 36);
        ctx.fillRect(wx + 2, 144, 46, 3);
      }

      // 小青瓦坡屋顶
      paintClayTileRoof(ctx, 42, w - 42, 10, w - 10, 22, 105, 420);
    });
  }

  // 紧贴奶奶家正屋右侧的青瓦偏屋
  function makeSideHouse() {
    const w = 196, h = 236;
    return makeCanvas(w, h, (ctx) => {
      // 投影
      ctx.fillStyle = "rgba(54, 62, 106, 0.26)";
      roundRect(ctx, 10, h - 26, w - 14, 22, 8);
      ctx.fill();

      // 青石台沿与台阶
      ctx.fillStyle = "#91948c";
      roundRect(ctx, 8, h - 28, w - 24, 12, 2);
      ctx.fill();
      ctx.fillStyle = "#bab5a4";
      roundRect(ctx, 36, h - 20, 54, 12, 2);
      ctx.fill();

      // 泛暖老白灰墙 + 石砌防潮裙
      const wg = ctx.createLinearGradient(8, 106, w - 16, 218);
      wg.addColorStop(0.0, "#ecdec0");
      wg.addColorStop(1.0, "#d7c7a8");
      ctx.fillStyle = wg;
      ctx.fillRect(8, 106, w - 24, 112);
      ctx.fillStyle = "#85887f";
      ctx.fillRect(8, 174, w - 24, 44);

      // 紧贴主屋一侧受主屋投下的冷蓝紫窄阴影 + 屋檐影
      ctx.fillStyle = "rgba(44, 52, 88, 0.24)";
      ctx.fillRect(8, 108, 16, 110);
      ctx.fillStyle = "rgba(44, 52, 88, 0.34)";
      ctx.fillRect(8, 108, w - 24, 18);

      // 正面小木门与木框格窗
      ctx.fillStyle = "#362319";
      ctx.fillRect(40, 132, 46, 86);
      ctx.fillStyle = "#623d26";
      ctx.fillRect(43, 135, 40, 83);
      ctx.fillStyle = "#7a4e32";
      ctx.fillRect(43, 135, 5, 83);
      ctx.fillStyle = "rgba(38, 22, 14, 0.35)";
      ctx.fillRect(62, 135, 2, 83);

      ctx.fillStyle = "#4d2f1d";
      ctx.fillRect(111, 135, 42, 42);
      ctx.fillStyle = "#253044";
      ctx.fillRect(115, 139, 34, 34);
      ctx.fillStyle = "#623d26";
      ctx.fillRect(131, 139, 3, 34);
      ctx.fillRect(115, 155, 34, 3);

      // 斜坡小青瓦屋顶
      paintClayTileRoof(ctx, 14, w - 22, 2, w - 4, 24, 112, 196);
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
        const rand = rngSeed(104);
        // 瓜架右下冷蓝紫地面影
        ctx.fillStyle = "rgba(54, 62, 106, 0.24)";
        roundRect(ctx, 14, 68, 82, 16, 6);
        ctx.fill();
        // 竹竿人字架与麻绳扎结
        ctx.lineCap = "round";
        for (const x of [16, 52, 88]) {
          ctx.strokeStyle = "#8a6838";
          ctx.lineWidth = 3.6;
          ctx.beginPath(); ctx.moveTo(x, 74); ctx.lineTo(x + 4, 14); ctx.stroke();
          ctx.strokeStyle = "#caa264";
          ctx.lineWidth = 1.4;
          ctx.beginPath(); ctx.moveTo(x - 1, 74); ctx.lineTo(x + 3, 14); ctx.stroke();
        }
        for (const hy of [22, 46]) {
          ctx.strokeStyle = "#a27e46";
          ctx.lineWidth = 2.8;
          ctx.beginPath(); ctx.moveTo(12, hy); ctx.lineTo(94, hy); ctx.stroke();
          ctx.fillStyle = "#6e4e2a";
          for (const x of [19, 54, 90]) ctx.fillRect(x - 2, hy - 2, 4, 4);
        }
        // 多层爬藤绿叶簇（背阴深绿 -> 中调油绿 -> 向阳黄绿）
        for (let i = 0; i < 18; i++) {
          const lx = 18 + rand() * 68;
          const ly = 16 + rand() * 44;
          ctx.fillStyle = "#386c32";
          ctx.beginPath(); ctx.ellipse(lx + 2, ly + 2, 8 + rand() * 4, 6 + rand() * 3, rand(), 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = rand() > 0.45 ? "#5f9b40" : "#a8cb4e";
          ctx.beginPath(); ctx.ellipse(lx - 1, ly - 1, 6 + rand() * 3, 4.5 + rand() * 2, rand(), 0, Math.PI * 2); ctx.fill();
        }
        // 垂挂细长绿豇豆与小白花
        ctx.strokeStyle = "#78b544";
        ctx.lineWidth = 2;
        for (const [gx, gy] of [[28, 30], [46, 36], [66, 28], [80, 42]]) {
          ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx + 1, gy + 16); ctx.stroke();
        }
        ctx.fillStyle = "#f9efc4";
        for (const [fx, fy] of [[24, 24], [58, 22], [72, 48]]) {
          ctx.beginPath(); ctx.arc(fx, fy, 2.2, 0, Math.PI * 2); ctx.fill();
        }
      });
    }
    if (kind === "chicken_coop_front") {
      return makeCanvas(192, 34, (ctx) => {
        const rand = rngSeed(192);
        // 向右下冷蓝紫竹篱阴影
        ctx.fillStyle = "rgba(54, 62, 106, 0.24)";
        ctx.fillRect(8, 23, 180, 9);
        // 两条横向竹栏与绳结
        ctx.strokeStyle = "#8a6234";
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(6, 12); ctx.lineTo(186, 12);
        ctx.moveTo(6, 22); ctx.lineTo(186, 22);
        ctx.stroke();
        ctx.strokeStyle = "#caa05e";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(6, 11); ctx.lineTo(186, 11);
        ctx.stroke();
        // 参差自然的竖向竹片（受光左缘 + 背光右缘）
        for (let x = 8; x <= 182; x += 11) {
          const topY = 2 + Math.floor(rand() * 5);
          const hSt = 26 - topY;
          const isGate = x > 80 && x < 112;
          ctx.fillStyle = isGate ? "#b28748" : "#8e6638";
          roundRect(ctx, x, topY, 5.5, hSt, 1.5);
          ctx.fill();
          ctx.fillStyle = isGate ? "#dfba74" : "#cc9e58";
          ctx.fillRect(x, topY + 1, 2.2, hSt - 2);
          ctx.fillStyle = "#5c3f20";
          ctx.fillRect(x, 11, 5.5, 2);
          ctx.fillRect(x, 21, 5.5, 2);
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
        ctx.fillStyle = "rgba(54, 62, 106, 0.28)";
        ctx.beginPath(); ctx.ellipse(25, 42, 16, 6.5, 0, 0, Math.PI * 2); ctx.fill();
        const vg = ctx.createLinearGradient(10, 20, 36, 40);
        vg.addColorStop(0.0, "#8f5634");
        vg.addColorStop(0.6, "#6b3e24");
        vg.addColorStop(1.0, "#4c2c1b");
        ctx.fillStyle = vg;
        ctx.beginPath(); ctx.ellipse(23, 28, 15, 14, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#a36842";
        ctx.beginPath(); ctx.ellipse(23, 18, 14, 6.2, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#346b7a";
        ctx.beginPath(); ctx.ellipse(23, 18, 10.5, 4.4, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "rgba(206, 238, 240, 0.45)";
        ctx.beginPath(); ctx.ellipse(20, 17, 4, 1.5, 0, 0, Math.PI * 2); ctx.fill();
      });
    }
    if (kind === "wood_bench") {
      return makeCanvas(76, 36, (ctx) => {
        ctx.fillStyle = "rgba(54, 62, 106, 0.25)";
        roundRect(ctx, 12, 22, 58, 11, 3);
        ctx.fill();
        ctx.fillStyle = "#583620";
        ctx.fillRect(14, 18, 6, 12);
        ctx.fillRect(56, 18, 6, 12);
        ctx.fillStyle = "#96633e";
        roundRect(ctx, 8, 10, 60, 10, 3);
        ctx.fill();
        ctx.fillStyle = "rgba(232, 190, 134, 0.35)";
        ctx.fillRect(10, 11, 56, 3);
        ctx.fillStyle = "rgba(58, 34, 18, 0.28)";
        ctx.fillRect(10, 17, 56, 2.5);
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
      const rand = rngSeed(132);
      // 冷蓝紫投影
      ctx.fillStyle = "rgba(54, 62, 106, 0.26)";
      roundRect(ctx, 10, 12, 118, 66, 6); ctx.fill();
      // 编织竹席框与浅纹
      ctx.fillStyle = "#c29656";
      roundRect(ctx, 6, 8, 116, 66, 4); ctx.fill();
      ctx.strokeStyle = "rgba(138, 98, 46, 0.32)";
      ctx.lineWidth = 1;
      for (let wx = 10; wx < 118; wx += 8) {
        ctx.beginPath(); ctx.moveTo(wx, 10); ctx.lineTo(wx, 72); ctx.stroke();
      }
      // 堆晒的金黄早稻谷堆（左上受光暖金 -> 右下荫橙褐 + 谷粒颗粒点描）
      const gg = ctx.createLinearGradient(14, 14, 114, 66);
      gg.addColorStop(0.0, "#f6cb4e");
      gg.addColorStop(0.55, "#e6ae36");
      gg.addColorStop(1.0, "#d08e28");
      ctx.fillStyle = gg;
      roundRect(ctx, 13, 13, 102, 54, 6); ctx.fill();
      for (let i = 0; i < 115; i++) {
        const gx = 18 + rand() * 92;
        const gy = 17 + rand() * 46;
        ctx.fillStyle = rand() > 0.45 ? "rgba(255, 244, 168, 0.65)" : "rgba(176, 112, 24, 0.42)";
        ctx.fillRect(gx, gy, 3 + rand() * 3, 1.8);
      }
      // 木耙（带阴影）
      ctx.strokeStyle = "rgba(54, 62, 106, 0.24)";
      ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(92, 59); ctx.lineTo(123, 25); ctx.stroke();
      ctx.strokeStyle = "#6e4628";
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(90, 56); ctx.lineTo(121, 22); ctx.stroke();
      ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.moveTo(84, 50); ctx.lineTo(96, 62); ctx.stroke();
    });
  }

  function makeStoneWell() {
    return makeCanvas(76, 80, (ctx) => {
      // 右下冷蓝紫投影
      ctx.fillStyle = "rgba(54, 62, 106, 0.30)";
      ctx.beginPath(); ctx.ellipse(42, 66, 30, 12, 0, 0, Math.PI * 2); ctx.fill();
      // 青石苔藓井台底座
      ctx.fillStyle = "#8a8f84";
      ctx.beginPath(); ctx.ellipse(38, 56, 30, 14, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "rgba(108, 136, 64, 0.40)";
      ctx.beginPath(); ctx.ellipse(22, 60, 10, 4, -0.2, 0, Math.PI * 2); ctx.fill();

      // 井筒石砌块立面（左暖受光 -> 右冷阴影）
      const bg = ctx.createLinearGradient(14, 34, 62, 58);
      bg.addColorStop(0.0, "#aba796");
      bg.addColorStop(0.5, "#7b828a");
      bg.addColorStop(1.0, "#515b6d");
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.ellipse(38, 54, 24, 14, 0, 0, Math.PI);
      ctx.lineTo(14, 34);
      ctx.ellipse(38, 34, 24, 11, 0, Math.PI, 0, true);
      ctx.closePath();
      ctx.fill();
      // 块石竖缝与横缝
      ctx.strokeStyle = "rgba(42, 46, 62, 0.36)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(15, 45); ctx.quadraticCurveTo(38, 53, 61, 45);
      for (const sx of [22, 34, 48]) {
        ctx.moveTo(sx, 36); ctx.lineTo(sx, 58);
      }
      ctx.stroke();

      // 井沿厚石圈（向阳顶面 + 冷阴影侧边）
      const rimG = ctx.createLinearGradient(14, 24, 62, 42);
      rimG.addColorStop(0.0, "#c8c2b0");
      rimG.addColorStop(0.6, "#989da4");
      rimG.addColorStop(1.0, "#687282");
      ctx.fillStyle = rimG;
      ctx.beginPath(); ctx.ellipse(38, 34, 24, 11, 0, 0, Math.PI * 2); ctx.fill();

      // 井水深青碧倒影
      const waterG = ctx.createRadialGradient(40, 35, 2, 38, 34, 16);
      waterG.addColorStop(0.0, "#52a6a8");
      waterG.addColorStop(0.65, "#235e6d");
      waterG.addColorStop(1.0, "#173c4a");
      ctx.fillStyle = waterG;
      ctx.beginPath(); ctx.ellipse(38, 34, 16, 7, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "rgba(220, 246, 244, 0.45)";
      ctx.beginPath(); ctx.ellipse(42, 32, 4.5, 1.8, -0.2, 0, Math.PI * 2); ctx.fill();

      // 井旁带铁箍旧木提桶
      ctx.fillStyle = "rgba(54, 62, 106, 0.26)";
      ctx.beginPath(); ctx.ellipse(63, 63, 9, 4, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#96633a";
      roundRect(ctx, 54, 49, 14, 14, 2);
      ctx.fill();
      ctx.fillStyle = "#ba8454";
      ctx.fillRect(54, 49, 5, 14);
      ctx.fillStyle = "#484d56";
      ctx.fillRect(54, 52, 14, 2);
      ctx.fillRect(54, 59, 14, 2);
      ctx.strokeStyle = "#8a6d48";
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(61, 49, 6, Math.PI, 0); ctx.stroke();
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
