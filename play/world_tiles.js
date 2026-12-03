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

  function makeGrassTile(variant) {
    return makeCanvas(TILE, TILE, (ctx, w, h) => {
      const rand = rngSeed(101 + variant * 73);
      const base = ["#67944d", "#6d9a52", "#628e49", "#729e57"][variant % 4];
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, w, h);

      // Soft painterly mottling
      for (let i = 0; i < 16; i++) {
        ctx.fillStyle = rand() > 0.5 ? "rgba(140, 184, 96, 0.22)" : "rgba(74, 114, 54, 0.20)";
        ctx.beginPath();
        ctx.ellipse(rand() * w, rand() * h, 4 + rand() * 8, 3 + rand() * 5, rand() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      }
      // Grass blades
      ctx.strokeStyle = "rgba(62, 98, 46, 0.55)";
      ctx.lineWidth = 1.4;
      for (let i = 0; i < 6; i++) {
        const bx = 5 + rand() * (w - 10);
        const by = 8 + rand() * (h - 10);
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(bx - 2, by - 5);
        ctx.moveTo(bx + 2, by);
        ctx.lineTo(bx + 4, by - 4);
        ctx.stroke();
      }
      if (variant === 2 || variant === 3) {
        const fx = 10 + rand() * 26;
        const fy = 10 + rand() * 26;
        ctx.fillStyle = variant === 2 ? "#f6e59a" : "#f5f1e6";
        ctx.beginPath();
        ctx.arc(fx, fy, 2.3, 0, Math.PI * 2);
        ctx.fill();
      }
    });
  }

  function makeEarthTile(variant) {
    return makeCanvas(TILE, TILE, (ctx, w, h) => {
      const rand = rngSeed(307 + variant * 59);
      const base = ["#d3b886", "#d8be8d", "#ccb07e", "#dcc393"][variant % 4];
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 18; i++) {
        ctx.fillStyle = rand() > 0.45 ? "rgba(242, 224, 182, 0.24)" : "rgba(164, 134, 90, 0.18)";
        ctx.beginPath();
        ctx.ellipse(rand() * w, rand() * h, 3 + rand() * 7, 2 + rand() * 4, rand() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      }
      for (let i = 0; i < 5; i++) {
        ctx.fillStyle = "rgba(130, 102, 68, 0.32)";
        ctx.fillRect(rand() * (w - 3), rand() * (h - 3), 2, 1.5);
      }
    });
  }

  function makeDirtTile(variant) {
    return makeCanvas(TILE, TILE, (ctx, w, h) => {
      const rand = rngSeed(503 + variant * 41);
      ctx.fillStyle = variant === 0 ? "#b89668" : "#af8d60";
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 14; i++) {
        ctx.fillStyle = rand() > 0.5 ? "rgba(210, 178, 128, 0.24)" : "rgba(128, 96, 58, 0.22)";
        ctx.beginPath();
        ctx.ellipse(rand() * w, rand() * h, 4 + rand() * 6, 2 + rand() * 3, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    });
  }

  function makeWaterTile(frame) {
    return makeCanvas(TILE, TILE, (ctx, w, h) => {
      ctx.fillStyle = "#3c8896";
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "rgba(98, 176, 186, 0.35)";
      const shift = frame * 12;
      for (let y = 8; y < h; y += 16) {
        const x = (y * 1.5 + shift) % (w - 14);
        roundRect(ctx, x, y, 16, 3, 1.5);
        ctx.fill();
      }
      ctx.fillStyle = "rgba(230, 248, 250, 0.36)";
      roundRect(ctx, (10 + frame * 14) % 34, 18, 9, 2, 1);
      ctx.fill();
    });
  }

  function makePaddyTile() {
    return makeCanvas(TILE, TILE, (ctx, w, h) => {
      ctx.fillStyle = "#4d7f6e";
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "rgba(116, 174, 146, 0.28)";
      ctx.fillRect(4, 10, w - 8, 6);
      ctx.fillRect(8, 30, w - 16, 5);
    });
  }

  function makeStoneTile(variant) {
    return makeCanvas(TILE, TILE, (ctx, w, h) => {
      const rand = rngSeed(709 + variant * 31);
      ctx.fillStyle = "#6c737d";
      ctx.fillRect(0, 0, w, h);
      // Stone slab blocks
      const slabs = [
        [2, 2, 22, 20], [26, 2, 20, 20],
        [2, 24, 15, 22], [19, 24, 27, 22]
      ];
      for (const [sx, sy, sw, sh] of slabs) {
        const tone = 112 + Math.floor((rand() - 0.5) * 16);
        ctx.fillStyle = `rgb(${tone}, ${tone + 4}, ${tone + 10})`;
        roundRect(ctx, sx, sy, sw, sh, 2);
        ctx.fill();
        ctx.fillStyle = "rgba(225, 232, 242, 0.14)";
        ctx.fillRect(sx + 1, sy + 1, sw - 2, 2);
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

  function makeAsphaltTile(variant) {
    return makeCanvas(TILE, TILE, (ctx, w, h) => {
      ctx.fillStyle = "#62646b";
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "rgba(84, 86, 92, 0.5)";
      ctx.fillRect(6, 10, 12, 6);
      ctx.fillRect(28, 32, 10, 5);
      if (variant === 1) {
        ctx.fillStyle = "#e8d28e";
        ctx.fillRect(w * 0.5 - 2, 6, 4, 18);
      }
    });
  }

  function makeWallTile() {
    return makeCanvas(TILE, TILE, (ctx, w, h) => {
      // Interior wall upper plaster + dark wood beam top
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

  // --- 世界物件与建筑精灵 ---
  function makeOldHouseExterior() {
    // 12x6 tiles = 576x288
    const w = 576, h = 288;
    const base = makeCanvas(w, h, (ctx) => {
      // Soft ground shadow
      ctx.fillStyle = "rgba(38, 46, 66, 0.26)";
      roundRect(ctx, 18, h - 28, w - 36, 26, 10);
      ctx.fill();

      // Stone veranda platform + 3 center steps
      ctx.fillStyle = "#9aa0a8";
      ctx.fillRect(26, h - 42, w - 52, 22);
      ctx.fillStyle = "#b4bac2";
      ctx.fillRect(242, h - 22, 92, 18);
      ctx.fillStyle = "#8a9099";
      ctx.fillRect(246, h - 14, 84, 6);

      // Plaster facade + grey dado
      ctx.fillStyle = "#e4d8c5";
      ctx.fillRect(36, 118, w - 72, 130);
      ctx.fillStyle = "#8e8b82";
      ctx.fillRect(36, 198, w - 72, 50);

      // Timber porch columns (4 posts) + eaves beam
      ctx.fillStyle = "#5c3924";
      ctx.fillRect(36, 118, w - 72, 12);
      for (const px of [44, 196, 366, 518]) {
        ctx.fillStyle = "#6b432b";
        ctx.fillRect(px, 124, 14, 128);
        ctx.fillStyle = "#9da3ab";
        ctx.fillRect(px - 2, 244, 18, 8);
      }

      // Open double wooden front doors (dark interior + brass/iron rings)
      ctx.fillStyle = "#222938";
      ctx.fillRect(248, 140, 80, 108);
      // Left & right open door leaves
      ctx.fillStyle = "#724930";
      ctx.fillRect(228, 140, 24, 106);
      ctx.fillRect(324, 140, 24, 106);
      ctx.strokeStyle = "#3a2519";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(244, 196, 4.5, 0, Math.PI * 2);
      ctx.arc(332, 196, 4.5, 0, Math.PI * 2);
      ctx.stroke();

      // Symmetrical wooden lattice windows
      for (const wx of [96, 412]) {
        ctx.fillStyle = "#4d2f1d";
        ctx.fillRect(wx - 4, 152, 76, 62);
        ctx.fillStyle = "#273040";
        ctx.fillRect(wx + 2, 158, 64, 50);
        ctx.fillStyle = "#5c3924";
        for (let g = 14; g < 60; g += 16) ctx.fillRect(wx + g, 158, 4, 50);
        ctx.fillRect(wx + 2, 181, 64, 4);
      }

      // Firewood stacked under left window
      for (let i = 0; i < 12; i++) {
        ctx.fillStyle = i % 2 === 0 ? "#8a5f3c" : "#704a2c";
        ctx.beginPath();
        ctx.arc(72 + (i % 6) * 11, 242 - Math.floor(i / 6) * 8, 5, 0, Math.PI * 2);
        ctx.fill();
      }
      // Red dried chilies under right window
      ctx.fillStyle = "#cb4130";
      roundRect(ctx, 414, 232, 64, 14, 6);
      ctx.fill();

      // Hanging red firecracker string beside doorway
      ctx.fillStyle = "#d93829";
      for (let i = 0; i < 6; i++) {
        ctx.fillRect(318, 142 + i * 9, 6, 6);
      }

      // Blue-grey clay tiled pitched roof
      ctx.fillStyle = "#3a4552";
      ctx.beginPath();
      ctx.moveTo(12, 126);
      ctx.lineTo(54, 24);
      ctx.lineTo(w - 54, 24);
      ctx.lineTo(w - 12, 126);
      ctx.closePath();
      ctx.fill();

      // Roof tile ribs + top ridge
      for (let rx = 28; rx < w - 28; rx += 16) {
        ctx.fillStyle = rx % 32 === 0 ? "#4e5c6b" : "#3f4b59";
        ctx.fillRect(rx, 30, 10, 92);
      }
      ctx.fillStyle = "#2e3742";
      ctx.fillRect(50, 18, w - 100, 12);
    });

    const glow = makeCanvas(w, h, (ctx) => {
      ctx.fillStyle = "rgba(255, 198, 96, 0.85)";
      for (const wx of [98, 414]) {
        ctx.fillRect(wx, 158, 64, 50);
      }
      ctx.fillStyle = "rgba(255, 204, 110, 0.60)";
      ctx.fillRect(250, 145, 76, 102);
    });

    return { base, glow };
  }

  function makeNeighborHouse() {
    const w = 320, h = 230;
    return makeCanvas(w, h, (ctx) => {
      ctx.fillStyle = "rgba(38, 46, 66, 0.24)";
      roundRect(ctx, 14, h - 26, w - 28, 22, 8);
      ctx.fill();

      ctx.fillStyle = "#dfd9ce";
      ctx.fillRect(26, 98, w - 52, 114);
      ctx.fillStyle = "#7a8694";
      ctx.fillRect(26, 168, w - 52, 44);

      ctx.fillStyle = "#485a6a";
      ctx.fillRect(136, 124, 48, 88);
      ctx.fillStyle = "#415466";
      ctx.fillRect(58, 124, 44, 40);
      ctx.fillRect(218, 124, 44, 40);

      ctx.fillStyle = "#455260";
      ctx.beginPath();
      ctx.moveTo(10, 104);
      ctx.lineTo(40, 24);
      ctx.lineTo(w - 40, 24);
      ctx.lineTo(w - 10, 104);
      ctx.closePath();
      ctx.fill();
      for (let rx = 24; rx < w - 24; rx += 16) {
        ctx.fillStyle = "rgba(104, 120, 138, 0.45)";
        ctx.fillRect(rx, 28, 8, 74);
      }
    });
  }

  function makeTree(kind) {
    // 144x168 px; trunk base at (72, 156)
    const w = 144, h = 168;
    const trunk = makeCanvas(w, h, (ctx) => {
      ctx.fillStyle = "rgba(32, 42, 62, 0.26)";
      ctx.beginPath();
      ctx.ellipse(72, 154, 34, 12, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#6c4b34";
      ctx.beginPath();
      ctx.moveTo(60, 154);
      ctx.quadraticCurveTo(64, 115, 62, 92);
      ctx.lineTo(82, 92);
      ctx.quadraticCurveTo(80, 115, 84, 154);
      ctx.closePath();
      ctx.fill();
    });

    const canopy = makeCanvas(w, h, (ctx) => {
      const cols = kind === "pomelo"
        ? ["#3f7b3e", "#4e8f48", "#65a858"]
        : kind === "jujube"
          ? ["#488240", "#5b964c", "#74ad5b"]
          : ["#437b45", "#56914e", "#6ca65d"];
      const puffs = [
        [44, 72, 34], [98, 74, 32], [72, 50, 38], [52, 92, 26], [92, 90, 26], [72, 76, 36]
      ];
      puffs.forEach(([px, py, r], i) => {
        ctx.fillStyle = cols[i % cols.length];
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fill();
      });
      // Sunlit crown highlights
      ctx.fillStyle = "rgba(176, 224, 116, 0.35)";
      ctx.beginPath();
      ctx.arc(64, 42, 22, 0, Math.PI * 2);
      ctx.fill();

      if (kind === "pomelo") {
        for (const [fx, fy] of [[48, 78], [76, 62], [95, 82], [64, 92]]) {
          ctx.fillStyle = "#c9da64";
          ctx.beginPath();
          ctx.arc(fx, fy, 5.2, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (kind === "jujube") {
        for (const [fx, fy] of [[50, 74], [84, 68], [72, 86], [96, 84]]) {
          ctx.fillStyle = "#b54834";
          ctx.beginPath();
          ctx.arc(fx, fy, 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    });

    return { trunk, canopy };
  }

  function makeGrainMat() {
    return makeCanvas(132, 84, (ctx) => {
      ctx.fillStyle = "rgba(40, 44, 58, 0.22)";
      roundRect(ctx, 8, 12, 116, 66, 6);
      ctx.fill();
      ctx.fillStyle = "#b98e52";
      roundRect(ctx, 6, 8, 116, 66, 4);
      ctx.fill();
      ctx.fillStyle = "#ebb946";
      roundRect(ctx, 14, 14, 100, 52, 4);
      ctx.fill();
      ctx.fillStyle = "rgba(255, 232, 130, 0.48)";
      for (let i = 0; i < 24; i++) {
        ctx.fillRect(20 + (i * 19) % 86, 18 + (i * 13) % 42, 5, 2);
      }
      // Wooden rake resting
      ctx.strokeStyle = "#6e4628";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(90, 56);
      ctx.lineTo(122, 22);
      ctx.stroke();
    });
  }

  function makeStoneWell() {
    return makeCanvas(76, 80, (ctx) => {
      ctx.fillStyle = "rgba(34, 42, 60, 0.28)";
      ctx.beginPath();
      ctx.ellipse(38, 66, 30, 12, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#67727d";
      ctx.beginPath();
      ctx.ellipse(38, 54, 24, 14, 0, 0, Math.PI);
      ctx.lineTo(14, 34);
      ctx.ellipse(38, 34, 24, 11, 0, Math.PI, 0, true);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = "#8a95a0";
      ctx.beginPath();
      ctx.ellipse(38, 34, 24, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#264e5a";
      ctx.beginPath();
      ctx.ellipse(38, 34, 16, 7, 0, 0, Math.PI * 2);
      ctx.fill();

      // Wooden bucket beside well
      ctx.fillStyle = "#8c5d38";
      ctx.fillRect(54, 50, 14, 14);
      ctx.fillStyle = "#634024";
      ctx.fillRect(54, 48, 14, 3);
    });
  }

  function makeFirecrackerBasket() {
    return makeCanvas(58, 56, (ctx) => {
      ctx.fillStyle = "rgba(28, 32, 48, 0.30)";
      ctx.beginPath();
      ctx.ellipse(29, 46, 22, 8, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#a87e4c";
      ctx.beginPath();
      ctx.ellipse(29, 36, 19, 12, 0, 0, Math.PI * 2);
      ctx.fill();

      // Bright red firecrackers piled up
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
      roundRect(ctx, 10, 74, 120, 26, 6);
      ctx.fill();

      // Chimney back
      ctx.fillStyle = "#7a534a";
      ctx.fillRect(88, 6, 32, 72);
      // Stove base mixed red/blue bricks
      ctx.fillStyle = "#a45340";
      roundRect(ctx, 14, 38, 108, 54, 4);
      ctx.fill();
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 6; c++) {
          ctx.fillStyle = (r + c) % 3 === 0 ? "#6c737c" : "#b35b46";
          ctx.fillRect(18 + c * 17, 44 + r * 11, 14, 8);
        }
      }
      // Stone counter slab + big black iron wok
      ctx.fillStyle = "#9da3ab";
      ctx.fillRect(10, 34, 114, 10);
      ctx.fillStyle = "#26282e";
      ctx.beginPath();
      ctx.ellipse(52, 34, 26, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#484d56";
      ctx.beginPath();
      ctx.ellipse(52, 33, 20, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      // Glowing hearth opening
      ctx.fillStyle = "#ff822e";
      roundRect(ctx, 26, 66, 22, 24, 8);
      ctx.fill();
    });
  }

  function makeFurniture(kind) {
    if (kind === "cupboard") {
      return makeCanvas(76, 104, (ctx) => {
        ctx.fillStyle = "rgba(24, 26, 40, 0.28)";
        ctx.fillRect(8, 86, 60, 14);
        ctx.fillStyle = "#5c3923";
        roundRect(ctx, 10, 14, 56, 80, 3);
        ctx.fill();
        ctx.fillStyle = "#70472c";
        ctx.fillRect(15, 22, 21, 32);
        ctx.fillRect(40, 22, 21, 32);
        ctx.fillRect(15, 58, 46, 28);
        // Rusty tin box + bowls on top
        ctx.fillStyle = "#8a4b34";
        ctx.fillRect(20, 6, 18, 9);
        ctx.fillStyle = "#e6dfd2";
        ctx.fillRect(44, 7, 14, 7);
      });
    }
    if (kind === "table") {
      return makeCanvas(92, 68, (ctx) => {
        ctx.fillStyle = "rgba(24, 28, 42, 0.25)";
        roundRect(ctx, 8, 44, 76, 18, 4);
        ctx.fill();
        ctx.fillStyle = "#623d26";
        ctx.fillRect(14, 34, 8, 22);
        ctx.fillRect(70, 34, 8, 22);
        ctx.fillStyle = "#7c4e32";
        roundRect(ctx, 8, 12, 76, 28, 3);
        ctx.fill();
        ctx.fillStyle = "#916040";
        ctx.fillRect(12, 15, 68, 18);
      });
    }
    if (kind === "cool_bed" || kind === "wood_bed") {
      const isCool = kind === "cool_bed";
      return makeCanvas(74, 106, (ctx) => {
        ctx.fillStyle = "rgba(24, 28, 42, 0.24)";
        roundRect(ctx, 6, 14, 62, 86, 4);
        ctx.fill();
        ctx.fillStyle = "#5d3923";
        roundRect(ctx, 8, 8, 58, 88, 4);
        ctx.fill();
        // Cool bamboo mat or folded quilt
        ctx.fillStyle = isCool ? "#d5b97b" : "#9c554c";
        roundRect(ctx, 13, 24, 48, 66, 3);
        ctx.fill();
        ctx.fillStyle = "#f2ead8";
        roundRect(ctx, 18, 14, 38, 14, 4);
        ctx.fill();
      });
    }
    if (kind === "bath_tub") {
      return makeCanvas(76, 68, (ctx) => {
        ctx.fillStyle = "rgba(24, 28, 42, 0.26)";
        ctx.beginPath();
        ctx.ellipse(38, 50, 32, 13, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#7f5233";
        ctx.beginPath();
        ctx.ellipse(38, 34, 28, 16, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#488694";
        ctx.beginPath();
        ctx.ellipse(38, 31, 22, 11, 0, 0, Math.PI * 2);
        ctx.fill();
      });
    }
    // tool_rack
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
      // Hemp rope bundle
      ctx.fillStyle = "#c2a168";
      ctx.beginPath();
      ctx.arc(58, 54, 10, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  function makeChicken(frame) {
    return makeCanvas(34, 34, (ctx) => {
      ctx.fillStyle = "rgba(32, 38, 54, 0.24)";
      ctx.beginPath();
      ctx.ellipse(17, 29, 9, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      const bob = frame === 1 ? 2 : 0;
      ctx.fillStyle = "#efe7d2";
      ctx.beginPath();
      ctx.ellipse(16, 20 + bob, 9, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(23, 13 + bob, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#d93a2b";
      ctx.beginPath();
      ctx.arc(23, 8 + bob, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#e69e2c";
      ctx.fillRect(27, 13 + bob, 4, 2);
    });
  }

  function makeNpcSprite(kind) {
    // 84x112 px, feet centered around (42, 102)
    return makeCanvas(84, 112, (ctx) => {
      ctx.fillStyle = "rgba(26, 32, 52, 0.30)";
      ctx.beginPath();
      ctx.ellipse(42, 102, 18, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();

      if (kind === "grandpa") {
        // Tall lean Grandpa in washed white undershirt & dark navy trousers + palm fan
        ctx.fillStyle = "#2b3242";
        ctx.fillRect(31, 66, 10, 34);
        ctx.fillRect(43, 66, 10, 34);
        ctx.fillStyle = "#e8e0ce";
        roundRect(ctx, 29, 32, 26, 36, 6);
        ctx.fill();
        ctx.fillStyle = "#9b6b4b";
        ctx.fillRect(23, 38, 7, 26);
        ctx.fillRect(54, 38, 7, 24);
        ctx.beginPath();
        ctx.arc(42, 20, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#cfd2d6";
        ctx.beginPath();
        ctx.arc(42, 15, 11.5, Math.PI, 0);
        ctx.fill();
        // Palm fan
        ctx.fillStyle = "#c4a362";
        ctx.beginPath();
        ctx.ellipse(63, 62, 9, 11, 0.3, 0, Math.PI * 2);
        ctx.fill();
      } else if (kind === "brother") {
        // Dark-skinned 13yo boy in faded dark blue basketball tank + bamboo rod
        ctx.fillStyle = "#2f333a";
        ctx.fillRect(32, 66, 9, 26);
        ctx.fillRect(43, 66, 9, 26);
        ctx.fillStyle = "#a16e49";
        ctx.fillRect(33, 88, 7, 12);
        ctx.fillRect(44, 88, 7, 12);
        ctx.fillStyle = "#2d4c72";
        roundRect(ctx, 30, 35, 24, 33, 5);
        ctx.fill();
        ctx.fillStyle = "#a16e49";
        ctx.beginPath();
        ctx.arc(42, 23, 11.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#2a2320";
        ctx.beginPath();
        ctx.arc(42, 18, 11, Math.PI, 0);
        ctx.fill();
        // Bamboo fishing rod over shoulder
        ctx.strokeStyle = "#b08b4a";
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(22, 68);
        ctx.lineTo(68, 6);
        ctx.stroke();
      } else {
        // Neighbor Grandma: neat slate-blue floral top, dark trousers, clean bamboo basket
        ctx.fillStyle = "#363b42";
        ctx.fillRect(32, 66, 9, 34);
        ctx.fillRect(43, 66, 9, 34);
        ctx.fillStyle = "#6b889c";
        roundRect(ctx, 29, 34, 26, 34, 6);
        ctx.fill();
        ctx.fillStyle = "#e8eff2";
        for (const [fx, fy] of [[36, 44], [46, 52], [38, 60]]) {
          ctx.beginPath();
          ctx.arc(fx, fy, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = "#c99b76";
        ctx.beginPath();
        ctx.arc(42, 21, 11.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#8a8f96";
        ctx.beginPath();
        ctx.arc(42, 16, 11, Math.PI, 0);
        ctx.fill();
        ctx.fillStyle = "#b58b4e";
        roundRect(ctx, 52, 58, 16, 14, 4);
        ctx.fill();
      }
    });
  }

  let _atlas = null;
  window.WorldTiles = {
    TILE,
    getAtlas() {
      if (_atlas) return _atlas;
      _atlas = {
        grass: [0, 1, 2, 3].map(makeGrassTile),
        earth: [0, 1, 2, 3].map(makeEarthTile),
        dirt: [0, 1].map(makeDirtTile),
        water: [0, 1, 2].map(makeWaterTile),
        paddy: [makePaddyTile()],
        stone: [0, 1, 2].map(makeStoneTile),
        wood: [0, 1].map(makeWoodTile),
        asphalt: [0, 1].map(makeAsphaltTile),
        wall: [makeWallTile()],
        house: makeOldHouseExterior(),
        neighbor_house: makeNeighborHouse(),
        trees: {
          pomelo: makeTree("pomelo"),
          jujube: makeTree("jujube"),
          summer: makeTree("summer")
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
          tool_rack: makeFurniture("tool_rack")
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
