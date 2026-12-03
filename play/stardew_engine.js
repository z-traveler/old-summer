(function () {
  "use strict";

  const VIEW_W = 1280;
  const VIEW_H = 720;
  const TILE = window.WorldTiles.TILE;

  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");

  // 半分辨率环境光照离屏画布（柔和高效）
  const lightCanvas = document.createElement("canvas");
  lightCanvas.width = VIEW_W / 2;
  lightCanvas.height = VIEW_H / 2;
  const lctx = lightCanvas.getContext("2d");

  // UI 元素引用
  const elLoading = document.getElementById("loading-mask");
  const elTime = document.getElementById("time-label");
  const elMarket = document.getElementById("market-stamp");
  const elSceneTitle = document.getElementById("scene-title");
  const elMoney = document.getElementById("money-label");
  const elDebugBar = document.getElementById("debug-bar");
  const elBtnFlash = document.getElementById("btn-flashlight");
  const elBatFill = document.getElementById("bat-fill");
  const elInteractBtn = document.getElementById("interact-prompt");

  const elDlg = document.getElementById("dialogue-strip");
  const elDlgPortrait = document.getElementById("dlg-portrait");
  const elDlgSpeaker = document.getElementById("dlg-speaker");
  const elDlgText = document.getElementById("dlg-text");

  const elBagDrawer = document.getElementById("bag-drawer");
  const elBagGrid = document.getElementById("bag-grid");
  const elBagDesc = document.getElementById("bag-desc");

  const elNbOverlay = document.getElementById("notebook-overlay");
  const elNbBody = document.getElementById("nb-body");

  const elMapModal = document.getElementById("map-modal");
  const elMapCanvas = document.getElementById("map-lens-canvas");
  const mctx = elMapCanvas ? elMapCanvas.getContext("2d") : null;
  const elMapRadar = document.getElementById("map-radar-label");

  const elFcModal = document.getElementById("fc-modal");
  const elFcStatus = document.getElementById("fc-status");
  const elFcFill = document.getElementById("fc-fill");
  const elFcStep = document.getElementById("btn-fc-step");

  const elDustModal = document.getElementById("dust-modal");
  const elDustHint = document.getElementById("dust-hint");
  const elDustBox = document.getElementById("dust-box");
  const elDustCover = document.getElementById("dust-cover");
  const elDustFill = document.getElementById("dust-fill");

  const elToast = document.getElementById("center-toast");

  const state = {
    atlas: null,
    imgs: {},
    data: null,
    mapId: "village",
    cam: { x: 20 * TILE - VIEW_W * 0.5, y: 15 * TILE - VIEW_H * 0.5 },
    player: {
      x: 20 * TILE,
      y: 15 * TILE,
      facing: "front",
      facingLeft: false,
      walking: false,
      animT: 0,
      walkTarget: null
    },
    pointerScreen: { x: VIEW_W * 0.5, y: VIEW_H * 0.5 },
    keys: {},
    joy: { active: false, ox: 0, oy: 0, cx: 0, cy: 0, vx: 0, vy: 0 },

    day: 1,
    totalMinutes: 570, // 09:30
    rate: 0.85,
    marketCycle: 3,
    paused: false,
    weather: "sunny", // sunny | rainstorm | power_outage
    money: 2.0,
    battery: 0.86,
    flashlightOn: false,
    grandmaAffection: 1,
    portalCooldown: 0,

    discoveredRelics: {},
    unlockedCuisine: {},
    caughtBugs: {},
    caughtFish: {},
    diary: [
      "8月1日 · 坐硬卧回到了临澧老屋，一出门就是晒得暖烘烘的沃场、小水沟和绿油油的水田。",
      "堂屋里奶奶正扎红鞭炮，南边鱼塘哥哥在钓鱼；下午 15:00–16:30 柴火厨房天窗斜光会照亮碗柜顶。"
    ],
    inventory: [
      { id: "magnifier", name: "塑料放大镜", desc: "按 M 随时摊开《暑假手账》村落草图，用放大镜查看全村角落并快速跑图。" },
      { id: "flashlight", name: "旧手电筒", desc: "停电夜、农药暗房和夜间抓星天牛全靠它，没电了要去合口镇换 1 号大电池。" },
      { id: "bamboo_rod", name: "旧竹钓竿", desc: "爷爷放在农具房的顺手竹竿，去西南方鱼塘木钓台按 E 就能钓鱼。" },
      { id: "bug_net", name: "纱布捉虫网", desc: "夏天稻田边的红蜻蜓、老树干的黑蚱蝉都能一网罩住。" }
    ],

    // 小动物与动态元素（鸡圈 4 只 + 奶奶院内 1 只 + 室内 2 只）
    chickens: [
      { map: "village", x: 0.515 * 2304, y: 0.370 * 1296, vx: 14, vy: 6, timer: 1.5, bounds: { x0: 0.498 * 2304, y0: 0.340 * 1296, x1: 0.560 * 2304, y1: 0.420 * 1296 } },
      { map: "village", x: 0.542 * 2304, y: 0.365 * 1296, vx: -12, vy: 7, timer: 2.1, bounds: { x0: 0.498 * 2304, y0: 0.340 * 1296, x1: 0.560 * 2304, y1: 0.420 * 1296 } },
      { map: "village", x: 0.525 * 2304, y: 0.398 * 1296, vx: 10, vy: -8, timer: 1.2, bounds: { x0: 0.498 * 2304, y0: 0.340 * 1296, x1: 0.560 * 2304, y1: 0.420 * 1296 } },
      { map: "village", x: 0.548 * 2304, y: 0.402 * 1296, vx: -14, vy: -5, timer: 1.8, bounds: { x0: 0.498 * 2304, y0: 0.340 * 1296, x1: 0.560 * 2304, y1: 0.420 * 1296 } },
      { map: "village", x: 0.415 * 2304, y: 0.340 * 1296, vx: 15, vy: 5, timer: 1.6 },
      { map: "interior", x: 22.0 * TILE, y: 6.2 * TILE, vx: 14, vy: 5, timer: 1.8 },
      { map: "interior", x: 23.8 * TILE, y: 7.0 * TILE, vx: -12, vy: -6, timer: 1.4 }
    ],
    critters: Array.from({ length: 18 }, (_, i) => ({
      x: (0.06 + ((i * 0.13) % 0.88)) * 2304,
      y: (0.56 + ((i * 0.17) % 0.38)) * 1296,
      phase: i * 0.9,
      speed: 22 + (i % 5) * 6
    })),
    trucks: [{ y: -200, timer: 2.5 }, { y: 900, timer: 6.0 }],
    fishing: { active: false, phase: "idle", timer: 0, bobber: { x: 0, y: 0 } },

    // 对话 / 特写 / 手账地图状态
    dlgLines: [],
    dlgIdx: 0,
    dlgCb: null,
    fcStep: 0,
    dustPct: 0,
    dustDone: false,
    nbTab: 0,
    mapLens: { u: 0.36, v: 0.44 },
    nearTarget: null,
    timeAcc: 0,
    toastTimer: 0
  };

  function showToast(msg, dur = 2.6) {
    elToast.textContent = msg;
    elToast.classList.remove("hidden");
    state.toastTimer = dur;
  }

  function isMarketDay() {
    return ((state.day - 1) % state.marketCycle) === 0;
  }

  function isKitchenSkylightActive() {
    const h = state.totalMinutes / 60;
    return h >= 14.8 && h <= 16.6 && state.weather === "sunny";
  }

  function periodLabel() {
    if (state.weather === "rainstorm") return "雷阵雨";
    if (state.weather === "power_outage") return "停电夜";
    const h = state.totalMinutes / 60;
    if (h < 9) return "清晨";
    if (h < 11.5) return "上午";
    if (h < 14.5) return "正午";
    if (h < 17.2) return "午后";
    if (h < 19.2) return "黄昏";
    return "夜晚";
  }

  function clockText() {
    const mInt = Math.floor(state.totalMinutes);
    return `${String(Math.floor(mInt / 60) % 24).padStart(2, "0")}:${String(mInt % 60).padStart(2, "0")}`;
  }

  function refreshHud() {
    elTime.textContent = `8月${state.day}日 · ${periodLabel()} ${clockText()}`;
    elMarket.classList.toggle("hidden", !isMarketDay());
    elMoney.textContent = `皱巴零钱：¥ ${state.money.toFixed(1)}`;
    elBatFill.style.width = `${Math.round(state.battery * 100)}%`;
    elBtnFlash.textContent = state.flashlightOn ? "手电筒：开" : "手电筒：关";
    elSceneTitle.textContent = `· ${window.WorldMaps[state.mapId].title}`;
  }

  function isModalOpen() {
    return !elDlg.classList.contains("hidden") ||
      !elNbOverlay.classList.contains("hidden") ||
      !elFcModal.classList.contains("hidden") ||
      !elDustModal.classList.contains("hidden") ||
      !elMapModal.classList.contains("hidden");
  }

  // --- 对话与互动 ---
  function startDialogue(speaker, lines, portraitKey, cb) {
    elDlgSpeaker.textContent = speaker;
    state.dlgLines = lines || [];
    state.dlgIdx = 0;
    state.dlgCb = cb || null;
    elDlgPortrait.src = portraitKey === "grandma"
      ? "./assets/2d/portraits/grandma_front.png"
      : "./assets/2d/portraits/girl_front.png";
    elDlgText.textContent = state.dlgLines[0] || "";
    elDlg.classList.remove("hidden");
    state.paused = true;
  }

  function advanceDialogue() {
    if (elDlg.classList.contains("hidden")) return;
    state.dlgIdx += 1;
    if (state.dlgIdx >= state.dlgLines.length) {
      elDlg.classList.add("hidden");
      state.paused = false;
      const cb = state.dlgCb;
      state.dlgCb = null;
      if (cb) cb();
    } else {
      elDlgText.textContent = state.dlgLines[state.dlgIdx];
    }
  }

  function addItemOnce(id, name, desc) {
    if (!state.inventory.some((x) => x.id === id)) {
      state.inventory.push({ id, name, desc });
    }
  }

  function unlockRelic(id, name, lines) {
    if (state.discoveredRelics[id]) {
      startDialogue(name, lines || [`这件《${name}》已经收进《暑假手账》里了。`], "girl");
      return;
    }
    state.discoveredRelics[id] = true;
    addItemOnce(id, name, `老屋里翻出的旧物，夹进了《暑假手账》。`);
    const entry = `8月${state.day}日 · 在老屋找到了《${name}》，收进《暑假手账》。`;
    if (!state.diary.includes(entry)) state.diary.push(entry);
    startDialogue(`发现旧物 · ${name}`, lines, "girl");
  }

  function openFirecracker() {
    state.fcStep = 0;
    elFcFill.style.width = "0%";
    elFcStatus.textContent = "第 1 步：把筐里散着的红纸炮筒一排排码齐。";
    elFcStep.textContent = "划齐红纸炮筒 (1/3)";
    elFcModal.classList.remove("hidden");
    state.paused = true;
  }

  function advanceFirecracker() {
    state.fcStep += 1;
    elFcFill.style.width = `${(state.fcStep / 3) * 100}%`;
    if (state.fcStep === 1) {
      elFcStatus.textContent = "第 2 步：按节奏左右交叉穿麻绳引线，把炮头编紧！";
      elFcStep.textContent = "左右穿引结鞭 (2/3)";
    } else if (state.fcStep === 2) {
      elFcStatus.textContent = "第 3 步：收口扎紧成一盘，整齐码回竹筐里。";
      elFcStep.textContent = "捆扎入筐 (3/3)";
    } else {
      elFcModal.classList.add("hidden");
      state.paused = false;
      state.money += 1.5;
      state.grandmaAffection += 1;
      const banter = (state.data && state.data.firecracker_banter) || [];
      const line = banter.length
        ? banter[state.grandmaAffection % banter.length]
        : "奶奶：这回结得倒齐整，拿着这一块五买大汤圆去。";
      const d = `8月${state.day}日 · 在堂屋帮奶奶扎红鞭炮，攒了 ¥1.5 皱巴零钱。`;
      if (!state.diary.includes(d)) state.diary.push(d);
      refreshHud();
      startDialogue("奶奶", [line], "grandma");
    }
  }

  function openDustCloseup() {
    if (!isKitchenSkylightActive() && !state.flashlightOn && !state.discoveredRelics.kitchen_tickets) {
      startDialogue("老木碗柜顶", ["碗柜顶高处阴影里像压着个铁盒子。下午 15:00～16:30 天窗斜光照过来，或者打开手电筒就能看清！"], "girl");
      return;
    }
    state.dustDone = !!state.discoveredRelics.kitchen_tickets;
    state.dustPct = state.dustDone ? 100 : 0;
    elDustFill.style.width = `${state.dustPct}%`;
    elDustCover.style.opacity = state.dustDone ? "0" : "0.94";
    elDustHint.textContent = state.dustDone
      ? "早已擦净，旧票根已经收进《暑假手账》。"
      : "按住鼠标或手指在灰蒙蒙的铁盒盖上来回擦拭：";
    elDustModal.classList.remove("hidden");
    state.paused = true;
  }

  function startFishing() {
    if (state.fishing.active) return;
    const map = window.WorldMaps[state.mapId];
    state.fishing.active = true;
    state.fishing.phase = "waiting";
    state.fishing.timer = 1.4 + Math.random() * 1.4;
    state.fishing.bobber = map && map.paintedMap
      ? { x: state.player.x + 82, y: state.player.y + 12 }
      : { x: 10.6 * TILE, y: 24.4 * TILE };
    showToast("竹竿甩下水塘了……盯紧红浮漂！", 2.0);
  }

  function reelFishing() {
    if (!state.fishing.active) return;
    if (state.fishing.phase === "bite") {
      const pool = [
        { id: "crucian", name: "鲜活小鲫鱼", cuisine: "charcoal_crucian", text: "拉起一条活蹦乱跳的银白小鲫鱼！晚上让奶奶拿锅……算了，先放桶里吧。" },
        { id: "yellowbone", name: "嘎嘎叫的黄骨鱼", cuisine: null, text: "黄骨鱼背鳍扎手还咯吱叫！奶奶炖黄骨鱼清汤居然难得不翻车。" },
        { id: "grass_carp", name: "塘霸大草鱼", cuisine: null, text: "沉甸甸一大尾草鱼！旁边的哥哥眼睛都看直了，说要借你调浮漂。" },
        { id: "old_shoe", name: "半只破解放鞋", cuisine: null, text: "水面“噗通”拉上来一只灌满泥沙的旧绿解放鞋……哥哥笑得差点掉水里。" }
      ];
      const pick = pool[Math.floor(Math.random() * pool.length)];
      state.caughtFish[pick.name] = (state.caughtFish[pick.name] || 0) + 1;
      if (pick.cuisine) state.unlockedCuisine[pick.cuisine] = true;
      addItemOnce(`fish_${pick.id}`, pick.name, "在伯伯家水塘钓上来的夏日收获。");
      state.fishing.active = false;
      state.fishing.phase = "idle";
      startDialogue(`钓鱼收获 · ${pick.name}`, [pick.text], "girl");
    } else {
      state.fishing.active = false;
      state.fishing.phase = "idle";
      showToast("收竿太急啦，浮漂还没往下沉呢。", 1.6);
    }
  }

  function catchBug() {
    const isNight = state.weather === "power_outage" || state.totalMinutes / 60 >= 19.2;
    const pool = isNight
      ? ["星天牛", "独角仙", "萤火虫"]
      : ["黑蚱蝉", "红蜻蜓", "绿螳螂"];
    const bug = pool[Math.floor(Math.random() * pool.length)];
    state.caughtBugs[bug] = (state.caughtBugs[bug] || 0) + 1;
    addItemOnce(`bug_${bug}`, bug, `抓到的临澧夏天小虫（共抓到 ${state.caughtBugs[bug]} 只）。`);
    startDialogue(`挥网抓虫 · ${bug}`, [`纱网轻快地一扣，抓到了一只「${bug}」！已画进《暑假手账》图鉴里。`], "girl");
  }

  function sleepInBed() {
    state.day += 1;
    state.totalMinutes = 7 * 60 + 30;
    state.weather = (state.day % 4 === 0) ? "rainstorm" : "sunny";
    state.flashlightOn = false;
    state.battery = Math.max(0.25, state.battery);
    const note = isMarketDay() ? "今天正好是合口镇赶场日（日历带红“集”字戳）！" : "清晨鸡叫醒了，院外吹来清凉的风。";
    refreshHud();
    startDialogue(`8月${state.day}日 · 早安`, [`在凉丝丝的竹席上睡了一觉，${note}`], "girl");
  }

  function triggerInteraction(target) {
    if (!target) return;
    if (target.kind === "portal") {
      switchMap(target.to, target.spawn[0], target.spawn[1]);
      return;
    }
    const act = target.action;
    if (act === "firecracker") openFirecracker();
    else if (act === "kitchen_relic") openDustCloseup();
    else if (act === "fishing") startFishing();
    else if (act === "catch_bug") catchBug();
    else if (act === "sleep") sleepInBed();
    else if (act === "relic_direct") unlockRelic(target.relic_id, target.label, target.lines);
    else if (act === "relic_flashlight") {
      if (!state.flashlightOn) {
        startDialogue("暗处摸索", ["屋角背光太暗看不清，按右下角「手电筒」打开照一照吧！"], "girl");
      } else {
        unlockRelic(target.relic_id, target.label, target.lines);
      }
    } else {
      startDialogue(target.name || target.label || "随想", target.lines || [], "girl");
    }
  }

  function switchMap(mapId, sx, sy) {
    state.mapId = mapId;
    state.player.x = sx;
    state.player.y = sy;
    state.player.walkTarget = null;
    state.portalCooldown = 0.7;
    state.fishing.active = false;
    snapCamera();
    refreshHud();
  }

  function snapCamera() {
    const map = window.WorldMaps[state.mapId];
    const worldW = map.pixelWidth || (map.width * TILE);
    const worldH = map.pixelHeight || (map.height * TILE);
    const maxX = Math.max(0, worldW - VIEW_W);
    const maxY = Math.max(0, worldH - VIEW_H);
    state.cam.x = Math.max(0, Math.min(maxX, state.player.x - VIEW_W * 0.5));
    state.cam.y = Math.max(0, Math.min(maxY, state.player.y - VIEW_H * 0.5));
  }

  // --- 碰撞检测 ---
  function canWalkAt(x, y) {
    const map = window.WorldMaps[state.mapId];
    if (map.paintedMap && window.WorldMaps.isPointWalkable) {
      for (const [ox, oy] of [[-9, -5], [9, -5], [-9, 4], [9, 4]]) {
        if (!window.WorldMaps.isPointWalkable(state.mapId, x + ox, y + oy)) return false;
      }
      return true;
    }
    const r = 13;
    for (const [ox, oy] of [[-r, -8], [r, -8], [-r, 6], [r, 6]]) {
      const tx = Math.floor((x + ox) / TILE);
      const ty = Math.floor((y + oy) / TILE);
      if (!window.WorldMaps.isWalkableTile(state.mapId, tx, ty)) return false;
    }
    for (const s of (map.solids || [])) {
      if (x + r > s.x && x - r < s.x + s.w && y + 6 > s.y && y - 8 < s.y + s.h) return false;
    }
    for (const t of (map.trees || [])) {
      if (Math.hypot(x - t.x, (y - (t.y - 6)) * 1.4) < 22) return false;
    }
    return true;
  }

  // --- 离线《暑假手账》手绘大地图（带塑料放大镜快速传回任意点） ---
  function drawPlan6Modal() {
    if (elMapModal.classList.contains("hidden") || !mctx) return;
    const sk = state.imgs.map_sketch;
    const co = state.imgs.map_color;
    const w = elMapCanvas.width, h = elMapCanvas.height;
    mctx.clearRect(0, 0, w, h);
    if (sk) mctx.drawImage(sk, 0, 0, w, h);

    const lx = state.mapLens.u * w;
    const ly = state.mapLens.v * h;
    const lr = 105;

    if (co) {
      mctx.save();
      mctx.beginPath();
      mctx.arc(lx, ly, lr, 0, Math.PI * 2);
      mctx.clip();
      // 微凸放大 1.08x
      mctx.translate(lx, ly);
      mctx.scale(1.08, 1.08);
      mctx.translate(-lx, -ly);
      mctx.drawImage(co, 0, 0, w, h);
      // 玻璃高光
      const g = mctx.createRadialGradient(lx - 34, ly - 34, 4, lx, ly, lr);
      g.addColorStop(0, "rgba(255, 252, 235, 0.25)");
      g.addColorStop(1, "rgba(180, 200, 220, 0.08)");
      mctx.fillStyle = g;
      mctx.fillRect(lx - lr, ly - lr, lr * 2, lr * 2);
      mctx.restore();
    }

    // 镜圈阴影与暖茶色塑料框
    mctx.save();
    mctx.strokeStyle = "rgba(74, 52, 38, 0.92)";
    mctx.lineWidth = 7;
    mctx.beginPath();
    mctx.arc(lx, ly, lr, 0, Math.PI * 2);
    mctx.stroke();
    mctx.restore();

    const spots = [
      { label: "点击直达 · 老屋堂屋", u: 0.37, v: 0.41, map: "interior", pos: [13.5 * TILE, 14.5 * TILE] },
      { label: "点击直达 · 柴火厨房", u: 0.27, v: 0.35, map: "interior", pos: [13.5 * TILE, 5.8 * TILE] },
      { label: "点击直达 · 奶奶家沃场", u: 0.38, v: 0.50, map: "village", pos: [0.395 * 2304, 0.355 * 1296] },
      { label: "点击直达 · 稻田与土路", u: 0.30, v: 0.74, map: "village", pos: [0.392 * 2304, 0.740 * 1296] }
    ];
    let best = null, bestD = 999;
    for (const s of spots) {
      const d = Math.hypot(state.mapLens.u - s.u, state.mapLens.v - s.v);
      if (d < 0.14 && d < bestD) { bestD = d; best = s; }
    }
    state.mapHotspot = best;
    elMapRadar.textContent = best
      ? `${best.label}`
      : (state.mapLens.u > 0.62 ? "东侧乡道对面是合口镇与渡船码头（待跟着大人/哥哥过路）" : "拖动塑料放大镜扫视村落，点地标可快速跑图");
  }

  // --- 手账与背包渲染 ---
  function refreshNotebook() {
    let html = "";
    if (state.nbTab === 0) {
      html += "<b>八月随笔与涂鸦</b><br><br>" + state.diary.map((x) => `• ${x}`).join("<br><br>");
    } else if (state.nbTab === 1) {
      const fishList = Object.entries(state.caughtFish).map(([k, v]) => `${k} ×${v}`).join("、") || "暂未钓鱼（去西南水塘木钓台）";
      const bugList = Object.entries(state.caughtBugs).map(([k, v]) => `${k} ×${v}`).join("、") || "暂未抓虫（去稻田或树影下）";
      html += `<b>临澧风物采集图鉴</b><br><br>• <b>水塘渔获</b>：${fishList}<br><br>• <b>夏虫标本</b>：${bugList}<br><br>• 当前时间：第 ${state.day} 天 · ${periodLabel()}（无限八月）`;
    } else if (state.nbTab === 2) {
      html += "<b>《奶奶饭桌求生录》</b><br><br>";
      for (const c of ((state.data && state.data.dark_cuisine) || [])) {
        html += state.unlockedCuisine[c.id]
          ? `• <b>${c.name}</b>：${c.desc}<br><br>`
          : "• <span style='color:#887564'>？？？</span>（钓鲫鱼或探索触发）<br><br>";
      }
    } else if (state.nbTab === 3) {
      html += "<b>老屋六间房 · 五件旧物暗线</b><br><br>";
      for (const r of ((state.data && state.data.relics) || [])) {
        const tag = state.discoveredRelics[r.id]
          ? "<span style='color:#b84434'>[已找到]</span>"
          : "[待发现]";
        html += `• ${tag} <b>${r.room} — ${r.name}</b><br>&nbsp;&nbsp;线索：${r.hint}<br><br>`;
      }
    } else {
      html += "<b>操控说明与八月进度</b><br><br>• <b>移动</b>：WASD / 方向键（按住 Shift 小跑），或直接鼠标/手指点地面走过去。<br>• <b>交互</b>：走近人物、门、钓台、稻田、旧物按 <b>E / 空格</b>，或直接点击物品与右上提示钮。<br>• <b>手账草图（放大镜雷达）</b>：按 <b>M</b> 或点右上「手账大地图」随时开启。";
    }
    elNbBody.innerHTML = html;
  }

  function refreshBag() {
    elBagGrid.innerHTML = "";
    for (const it of state.inventory) {
      const b = document.createElement("button");
      b.className = "ui-btn";
      b.textContent = it.name;
      b.addEventListener("click", () => { elBagDesc.textContent = `${it.name}：${it.desc}`; });
      elBagGrid.appendChild(b);
    }
  }

  // --- 主循环：更新 + 星露谷式 Y 排序俯视渲染 ---
  let lastT = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - lastT) * 0.001, 0.05);
    lastT = now;
    state.timeAcc += dt;

    if (state.toastTimer > 0) {
      state.toastTimer = Math.max(0, state.toastTimer - dt);
      if (state.toastTimer === 0) elToast.classList.add("hidden");
    }

    if (!state.paused) {
      state.totalMinutes += dt * state.rate;
      if (state.totalMinutes >= 1440) {
        state.totalMinutes -= 1440;
        state.day += 1;
        state.weather = (state.day % 4 === 0) ? "rainstorm" : "sunny";
      }
      if (state.flashlightOn && state.battery > 0.02) {
        state.battery = Math.max(0.02, state.battery - dt * 0.0018);
      }
      updateGameplay(dt);
      refreshHud();
    }

    renderWorld();
    if (!elMapModal.classList.contains("hidden")) drawPlan6Modal();
  }

  function updateGameplay(dt) {
    const map = window.WorldMaps[state.mapId];
    if (state.portalCooldown > 0) state.portalCooldown = Math.max(0, state.portalCooldown - dt);

    // 钓鱼状态机
    if (state.fishing.active) {
      state.fishing.timer -= dt;
      if (state.fishing.phase === "waiting" && state.fishing.timer <= 0) {
        state.fishing.phase = "bite";
        state.fishing.timer = 2.0;
        showToast("！！鱼咬钩啦！快按 E / 空格或点这里收竿！！", 2.0);
      } else if (state.fishing.phase === "bite" && state.fishing.timer <= 0) {
        state.fishing.active = false;
        state.fishing.phase = "idle";
        showToast("鱼把饵叼跑了……再来一竿！", 1.5);
      }
    }

    // 主角移动
    let mx = 0, my = 0;
    if (state.keys["a"] || state.keys["arrowleft"]) mx -= 1;
    if (state.keys["d"] || state.keys["arrowright"]) mx += 1;
    if (state.keys["w"] || state.keys["arrowup"]) my -= 1;
    if (state.keys["s"] || state.keys["arrowdown"]) my += 1;
    if (mx !== 0 || my !== 0) {
      state.player.walkTarget = null;
      const ln = Math.hypot(mx, my);
      mx /= ln; my /= ln;
    } else if (state.joy.active && Math.hypot(state.joy.vx, state.joy.vy) > 0.1) {
      mx = state.joy.vx; my = state.joy.vy;
    } else if (state.player.walkTarget) {
      const dx = state.player.walkTarget.x - state.player.x;
      const dy = state.player.walkTarget.y - state.player.y;
      const d = Math.hypot(dx, dy);
      if (d < 8) state.player.walkTarget = null;
      else { mx = dx / d; my = dy / d; }
    }

    state.player.walking = Math.hypot(mx, my) > 0.05 && !state.fishing.active;
    if (state.player.walking) {
      const spd = state.keys["shift"] ? 280 : 198;
      const nx = state.player.x + mx * spd * dt;
      const ny = state.player.y + my * spd * dt;
      if (canWalkAt(nx, ny)) {
        state.player.x = nx; state.player.y = ny;
      } else if (canWalkAt(nx, state.player.y)) {
        state.player.x = nx;
      } else if (canWalkAt(state.player.x, ny)) {
        state.player.y = ny;
      } else {
        state.player.walkTarget = null;
      }

      if (Math.abs(mx) > Math.abs(my) * 0.72) {
        state.player.facing = "side";
        state.player.facingLeft = mx < 0;
      } else if (my < -0.1) {
        state.player.facing = "back";
        state.player.facingLeft = false;
      } else {
        state.player.facing = "front";
        state.player.facingLeft = false;
      }
      state.player.animT += dt * (state.keys["shift"] ? 14 : 10);
    } else {
      state.player.animT += dt * 5.5;
    }

    // 平滑摄像机追踪
    const worldW = map.pixelWidth || (map.width * TILE);
    const worldH = map.pixelHeight || (map.height * TILE);
    const maxX = Math.max(0, worldW - VIEW_W);
    const maxY = Math.max(0, worldH - VIEW_H);
    const tx = Math.max(0, Math.min(maxX, state.player.x - VIEW_W * 0.5));
    const ty = Math.max(0, Math.min(maxY, state.player.y - VIEW_H * 0.5));
    state.cam.x += (tx - state.cam.x) * Math.min(1, dt * 7);
    state.cam.y += (ty - state.cam.y) * Math.min(1, dt * 7);

    // 小鸡随机啄食漫步（竹篱笆鸡圈内按 bounds 漫步）
    for (const ch of state.chickens) {
      if (ch.map !== state.mapId) continue;
      ch.timer -= dt;
      if (ch.timer <= 0) {
        ch.timer = 1.2 + Math.random() * 2.0;
        const a = Math.random() * Math.PI * 2;
        const sp = Math.random() > 0.35 ? 18 : 0;
        ch.vx = Math.cos(a) * sp;
        ch.vy = Math.sin(a) * sp;
      }
      const ncx = ch.x + ch.vx * dt;
      const ncy = ch.y + ch.vy * dt;
      if (ch.bounds) {
        if (ncx >= ch.bounds.x0 && ncx <= ch.bounds.x1) ch.x = ncx; else ch.vx = -ch.vx;
        if (ncy >= ch.bounds.y0 && ncy <= ch.bounds.y1) ch.y = ncy; else ch.vy = -ch.vy;
      } else if (canWalkAt(ncx, ncy)) {
        ch.x = ncx; ch.y = ncy;
      } else {
        ch.vx = -ch.vx; ch.vy = -ch.vy;
      }
    }

    // 乡道货车驰骋（仅程序化乡道图使用）
    if (!map.paintedMap) {
      for (const tr of state.trucks) {
        tr.y += 420 * dt;
        if (tr.y > worldH + 260) tr.y = -320 - Math.random() * 400;
      }
    }

    // 门传送检测
    if (state.portalCooldown <= 0) {
      for (const p of (map.portals || [])) {
        if (Math.hypot(state.player.x - p.x, state.player.y - p.y) < 34) {
          switchMap(p.to, p.spawn[0], p.spawn[1]);
          return;
        }
      }
    }

    // 就近交互物检测
    let best = null, bestD = 9999;
    const candidates = [
      ...(map.portals || []).map((p) => ({ ...p, kind: "portal", action: "portal" })),
      ...(map.npcs || []).map((n) => ({ ...n, radius: 74, kind: "npc" })),
      ...(map.interactables || [])
    ];
    for (const c of candidates) {
      const d = Math.hypot(state.player.x - c.x, state.player.y - c.y);
      if (d <= (c.radius || 72) && d < bestD) { bestD = d; best = c; }
    }
    state.nearTarget = best;
    if (state.fishing.active) {
      elInteractBtn.textContent = state.fishing.phase === "bite" ? "！！起竿（E / 点击）！！" : "等待鱼咬钩…（点此收竿）";
      elInteractBtn.classList.remove("hidden");
    } else if (best && !isModalOpen()) {
      const name = best.name ? `和 ${best.name} 说话` : best.label;
      elInteractBtn.textContent = `[E] ${name}`;
      elInteractBtn.classList.remove("hidden");
    } else {
      elInteractBtn.classList.add("hidden");
    }
  }

  function renderWorld() {
    const map = window.WorldMaps[state.mapId];
    const atlas = state.atlas;
    const camX = Math.round(state.cam.x);
    const camY = Math.round(state.cam.y);

    ctx.fillStyle = map.indoor ? "#151924" : "#678d4e";
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    // 1. 室外使用即梦 16:9 实景厚涂大地图（或回退程序化图块）；室内渲染石板/木地板
    const worldW = map.pixelWidth || (map.width * TILE);
    const worldH = map.pixelHeight || (map.height * TILE);
    const startX = Math.max(0, Math.floor(camX / TILE));
    const endX = Math.min(map.width - 1, Math.ceil((camX + VIEW_W) / TILE));
    const startY = Math.max(0, Math.floor(camY / TILE));
    const endY = Math.min(map.height - 1, Math.ceil((camY + VIEW_H) / TILE));

    if (!map.indoor && map.paintedMap && state.imgs.village_map) {
      const pImg = state.imgs.village_map;
      const sx = (camX / worldW) * pImg.width;
      const sy = (camY / worldH) * pImg.height;
      const sw = (VIEW_W / worldW) * pImg.width;
      const sh = (VIEW_H / worldH) * pImg.height;
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(pImg, sx, sy, sw, sh, 0, 0, VIEW_W, VIEW_H);

      // 十块水田细腻的夏日微风水面反光闪烁（极轻薄，不遮挡原画笔触）
      if (state.weather === "sunny" && state.totalMinutes / 60 < 18.8) {
        ctx.fillStyle = "rgba(255, 252, 224, 0.14)";
        for (let pi = 0; pi < (map.paddyRects || []).length; pi++) {
          const pr = map.paddyRects[pi];
          for (let k = 0; k < 5; k++) {
            const gx = pr.x + ((k * 0.21 + 0.12) * pr.w) + Math.sin(state.timeAcc * 1.4 + pi + k) * 9 - camX;
            const gy = pr.y + ((k * 0.18 + 0.16) * pr.h) - camY;
            if (gx > -40 && gx < VIEW_W + 40 && gy > -20 && gy < VIEW_H + 20) {
              const alpha = 0.08 + 0.08 * Math.abs(Math.sin(state.timeAcc * 2.1 + k * 1.3 + pi));
              ctx.fillStyle = `rgba(255, 252, 226, ${alpha.toFixed(3)})`;
              ctx.fillRect(gx, gy, 18 + (k % 3) * 8, 2);
            }
          }
        }
      }
      ctx.restore();
    } else if (!map.indoor && atlas.villageGround) {
      ctx.drawImage(atlas.villageGround, camX, camY, VIEW_W, VIEW_H, 0, 0, VIEW_W, VIEW_H);

      // 小溪动态流水纹 + 西南鱼塘锦鲤剪影与涟漪
      ctx.save();
      ctx.strokeStyle = "rgba(235, 248, 246, 0.36)";
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 16; i++) {
        const wy = ((i * 64 + state.timeAcc * 32) % (20 * TILE));
        if (wy > 14.8 * TILE && wy < 16.8 * TILE) continue; // 避开木桥上面
        const wx = 10.0 * TILE + Math.sin((wy / TILE) * 0.42) * 14 + ((i % 3) - 1) * 12 - camX;
        const sy = wy - camY;
        if (sy > -20 && sy < VIEW_H + 20) {
          ctx.beginPath();
          ctx.moveTo(wx, sy);
          ctx.lineTo(wx + Math.sin(state.timeAcc + i) * 3, sy + 16);
          ctx.stroke();
        }
      }
      // 鱼塘游鱼黑墨剪影
      for (let f = 0; f < 4; f++) {
        const ang = state.timeAcc * (0.45 + f * 0.1) + f * 1.6;
        const fx = (10.0 + Math.cos(ang) * (1.8 + f * 0.4)) * TILE - camX;
        const fy = (24.4 + Math.sin(ang * 1.2) * 1.3) * TILE - camY;
        if (fx > -40 && fx < VIEW_W + 40 && fy > -40 && fy < VIEW_H + 40) {
          ctx.save();
          ctx.translate(fx, fy);
          ctx.rotate(ang + Math.PI * 0.5);
          ctx.fillStyle = "rgba(24, 42, 48, 0.42)";
          ctx.beginPath();
          ctx.ellipse(0, 0, 10, 3.6, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }
      ctx.restore();

      // 水田动态摇曳水墨禾苗（随角色经过轻轻摆动）
      for (let ty = Math.max(19, startY); ty <= Math.min(29, endY); ty++) {
        const row = map.grid[ty];
        for (let tx = startX; tx <= endX; tx++) {
          if (row[tx] !== "R") continue;
          const sx = tx * TILE - camX;
          const sy = ty * TILE - camY;
          const sway = Math.sin(state.timeAcc * 2.2 + tx * 0.7 + ty * 0.5) * 3.5;
          ctx.strokeStyle = "#5f9849";
          ctx.lineWidth = 1.9;
          for (let k = 0; k < 3; k++) {
            const rx = sx + 10 + k * 14;
            const ry = sy + 36 - (k % 2) * 10;
            ctx.beginPath();
            ctx.moveTo(rx, ry);
            ctx.lineTo(rx + sway - 2, ry - 18);
            ctx.moveTo(rx + 2, ry);
            ctx.lineTo(rx + sway + 4, ry - 15);
            ctx.stroke();
          }
        }
      }
    } else {
      for (let ty = startY; ty <= endY; ty++) {
        const row = map.grid[ty];
        for (let tx = startX; tx <= endX; tx++) {
          const ch = row[tx];
          if (ch === "#" && (tx <= 0 || tx >= map.width - 1 || ty <= 0 || ty >= map.height - 1)) continue;
          const vHash = (tx * 13 + ty * 37) >>> 0;
          let tileImg = atlas.wall[0];
          if (ch === "S") tileImg = atlas.stone[vHash % 3];
          else if (ch === "F") tileImg = atlas.wood[vHash % 2];
          ctx.drawImage(tileImg, tx * TILE - camX, ty * TILE - camY);
        }
      }
    }

    // 室内房间温暖手写标签（极淡木牌墨字，方便认路）
    if (map.rooms_labels) {
      ctx.font = "bold 14px 'Microsoft YaHei', sans-serif";
      ctx.textAlign = "center";
      for (const rl of map.rooms_labels) {
        ctx.fillStyle = "rgba(246, 236, 214, 0.42)";
        ctx.fillText(rl.name, rl.x - camX, rl.y - camY);
      }
    }

    // 鱼塘浮漂涟漪
    if (state.fishing.active && state.mapId === "village") {
      const bx = state.fishing.bobber.x - camX;
      const by = state.fishing.bobber.y - camY;
      ctx.strokeStyle = "rgba(235, 248, 255, 0.7)";
      ctx.lineWidth = 1.6;
      const rr = (state.timeAcc * 24) % 20;
      ctx.beginPath();
      ctx.ellipse(bx, by, rr, rr * 0.5, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = "#e03e2d";
      ctx.beginPath();
      ctx.arc(bx, by + (state.fishing.phase === "bite" ? Math.sin(state.timeAcc * 22) * 4 : 0), 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // 2. 收集全部 Y 排序世界实体（建筑、树干/树冠、家具、小鸡、NPC、主角）
    const drawList = [];

    for (const b of (map.buildings || [])) {
      if (b.kind === "house") {
        drawList.push({
          y: b.yBase,
          draw: () => {
            const x = b.tx * TILE - camX;
            const y = b.ty * TILE - camY;
            ctx.drawImage(atlas.house.base, x, y);
            const hr = state.totalMinutes / 60;
            if ((hr >= 17.5 || state.weather === "power_outage") && state.weather !== "power_outage") {
              ctx.drawImage(atlas.house.glow, x, y);
            }
          }
        });
      } else {
        drawList.push({
          y: b.yBase,
          draw: () => ctx.drawImage(atlas.neighbor_house, b.tx * TILE - camX, b.ty * TILE - camY)
        });
      }
    }

    for (const t of (map.trees || [])) {
      const spr = atlas.trees[t.kind];
      if (!spr) continue;
      const halfW = spr.trunk.width * 0.5;
      const footY = spr.trunk.height - 16;
      drawList.push({
        y: t.y,
        draw: () => ctx.drawImage(spr.trunk, t.x - halfW - camX, t.y - footY - camY)
      });
      // 树冠/竹叶略靠前一点并支持角色走进树后自动半透
      const behind = Math.abs(state.player.x - t.x) < 62 && state.player.y < t.y && state.player.y > t.y - 128;
      drawList.push({
        y: t.y + 4,
        draw: () => {
          ctx.save();
          if (behind) ctx.globalAlpha = 0.50;
          ctx.drawImage(spr.canopy, t.x - halfW - camX, t.y - footY - camY);
          ctx.restore();
        }
      });
    }

    for (const p of (map.props || [])) {
      const spr = atlas.props[p.kind];
      if (!spr) continue;
      drawList.push({
        y: p.y + spr.height * 0.35,
        draw: () => ctx.drawImage(spr, p.x - spr.width * 0.5 - camX, p.y - spr.height * 0.5 - camY)
      });
    }

    const chickenScale = map.paintedMap ? 0.68 : 1.0;
    for (const ch of state.chickens) {
      if (ch.map !== state.mapId) continue;
      const cf = atlas.chickens[Math.floor(state.timeAcc * 4 + ch.x) % 2];
      drawList.push({
        y: ch.y,
        draw: () => {
          ctx.save();
          ctx.translate(ch.x - camX, ch.y - camY);
          if (ch.vx < 0) ctx.scale(-chickenScale, chickenScale);
          else ctx.scale(chickenScale, chickenScale);
          ctx.drawImage(cf, -17, -28);
          ctx.restore();
        }
      });
    }

    for (const n of (map.npcs || [])) {
      if (n.id === "grandma") {
        const gImg = state.imgs.grandma;
        drawList.push({
          y: n.y,
          draw: () => {
            const x = n.x - camX, y = n.y - camY;
            ctx.fillStyle = "rgba(26, 32, 52, 0.32)";
            ctx.beginPath();
            ctx.ellipse(x, y + 2, 22, 8, 0, 0, Math.PI * 2);
            ctx.fill();
            if (gImg) ctx.drawImage(gImg, x - 54, y - 102, 108, 108);
          }
        });
      } else {
        const nSpr = atlas.npcs[n.id];
        drawList.push({
          y: n.y,
          draw: () => {
            if (!nSpr) return;
            if (map.paintedMap) {
              ctx.drawImage(nSpr, n.x - 30 - camX, n.y - 74 - camY, 60, 78);
            } else {
              ctx.drawImage(nSpr, n.x - 42 - camX, n.y - 102 - camY);
            }
          }
        });
      }
    }

    // 实景大图前景树冠/芭蕉遮挡层（走入树后自动半透）
    if (map.paintedMap && map.occluders) {
      for (const occ of map.occluders) {
        const occImg = state.imgs[occ.key];
        if (!occImg) continue;
        const behind = Math.abs(state.player.x - occ.trunkX) < occ.w * 0.55 &&
          state.player.y < occ.yBase && state.player.y > occ.y - 12;
        drawList.push({
          y: occ.yBase + 6,
          draw: () => {
            ctx.save();
            if (behind) ctx.globalAlpha = 0.54;
            ctx.drawImage(occImg, occ.x - camX, occ.y - camY, occ.w, occ.h);
            ctx.restore();
          }
        });
      }
    }

    // 主角女孩（来自 Blender 4.3.2 渲染的 8x6 序列帧）
    drawList.push({
      y: state.player.y,
      draw: () => {
        const gSheet = state.imgs.girl;
        const px = state.player.x - camX;
        const py = state.player.y - camY;
        const isPainted = !!map.paintedMap;
        const spriteSize = isPainted ? 76 : 96;
        const halfSpr = spriteSize * 0.5;
        const footOff = isPainted ? -69 : -87;

        ctx.fillStyle = "rgba(24, 30, 52, 0.34)";
        ctx.beginPath();
        ctx.ellipse(px, py + 2, isPainted ? 15 : 19, isPainted ? 5.5 : 7, 0, 0, Math.PI * 2);
        ctx.fill();

        if (gSheet) {
          const row = (state.player.walking ? 3 : 0) +
            (state.player.facing === "front" ? 0 : (state.player.facing === "side" ? 1 : 2));
          const col = Math.floor(state.player.animT) % 8;
          ctx.save();
          ctx.translate(px, py);
          if (state.player.facingLeft) ctx.scale(-1, 1);
          ctx.drawImage(gSheet, col * 256, row * 256, 256, 256, -halfSpr, footOff, spriteSize, spriteSize);
          ctx.restore();
        }
      }
    });

    drawList.sort((a, b) => a.y - b.y);
    for (const item of drawList) item.draw();

    // 东侧乡道行驶货车剪影（仅旧程序化地图）
    if (state.mapId === "village" && !map.paintedMap) {
      for (const tr of state.trucks) {
        const tx = 40.3 * TILE - camX;
        const ty = tr.y - camY;
        ctx.fillStyle = "rgba(28, 24, 24, 0.35)";
        ctx.fillRect(tx - 24, ty + 6, 56, 108);
        ctx.fillStyle = "#485970";
        ctx.fillRect(tx - 28, ty, 56, 100);
        ctx.fillStyle = "#b8553b";
        ctx.fillRect(tx - 26, ty + 72, 52, 26);
      }
    }

    // 3. 盛夏流云飘移大投影（仅室外晴天） + 实时环境昼夜光照层
    if (!map.indoor && state.weather === "sunny" && state.totalMinutes / 60 < 19.0) {
      ctx.save();
      for (let c = 0; c < 3; c++) {
        const cx = ((c * 720 + state.timeAcc * 22) % (worldW + 600)) - 300 - camX;
        const cy = (c * 420 + 180 + Math.sin(state.timeAcc * 0.12 + c) * 60) - camY;
        const cg = ctx.createRadialGradient(cx, cy, 40, cx, cy, 290);
        cg.addColorStop(0, "rgba(44, 62, 92, 0.14)");
        cg.addColorStop(0.6, "rgba(44, 62, 92, 0.08)");
        cg.addColorStop(1, "rgba(44, 62, 92, 0)");
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.ellipse(cx, cy, 290, 150, -0.18, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    renderLightingLayer(camX, camY);

    // 统一整屏 5% 轻宣纸纸纹叠色（仅程序化图使用，实景厚涂图保留原画纹理）
    if (atlas.paperPattern && !map.paintedMap) {
      ctx.save();
      ctx.globalCompositeOperation = "multiply";
      ctx.globalAlpha = 0.065;
      ctx.fillStyle = atlas.paperPattern;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      ctx.restore();
    }

    // 4. 白天水田蜻蜓与夜晚萤火虫 + 雷阵雨雨线
    const hr = state.totalMinutes / 60;
    const isDark = state.weather === "power_outage" || hr >= 19.0;
    if (state.mapId === "village") {
      if (!isDark && state.weather === "sunny") {
        for (const cr of state.critters) {
          const cx = cr.x + Math.sin(state.timeAcc * 1.6 + cr.phase) * 28 - camX;
          const cy = cr.y + Math.cos(state.timeAcc * 2.1 + cr.phase) * 16 - camY;
          ctx.fillStyle = "#d94a38";
          ctx.fillRect(cx - 2, cy - 1, 6, 2);
          ctx.fillStyle = "rgba(245, 250, 255, 0.72)";
          ctx.fillRect(cx, cy - 4, 2, 8);
        }
      } else if (isDark) {
        for (const cr of state.critters) {
          const cx = cr.x + Math.sin(state.timeAcc * 0.9 + cr.phase) * 34 - camX;
          const cy = cr.y + Math.cos(state.timeAcc * 1.1 + cr.phase) * 22 - camY;
          const pulse = 0.4 + 0.6 * Math.abs(Math.sin(state.timeAcc * 2.8 + cr.phase));
          ctx.fillStyle = `rgba(218, 248, 128, ${pulse.toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(cx, cy, 3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    if (state.weather === "rainstorm") {
      ctx.strokeStyle = "rgba(196, 222, 248, 0.46)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let i = 0; i < 48; i++) {
        const rx = ((i * 89 - state.timeAcc * 280) % (VIEW_W + 40) + VIEW_W + 40) % (VIEW_W + 40);
        const ry = (i * 47 + state.timeAcc * 680) % VIEW_H;
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 12, ry + 32);
      }
      ctx.stroke();
    }

    // 虚拟触摸摇杆指示
    if (state.joy.active) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(state.joy.ox, state.joy.oy, 52, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(245, 236, 214, 0.16)";
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "rgba(90, 68, 53, 0.55)";
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(state.joy.cx, state.joy.cy, 20, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(58, 43, 34, 0.55)";
      ctx.fill();
      ctx.restore();
    }
  }

  function renderLightingLayer(camX, camY) {
    const map = window.WorldMaps[state.mapId];
    const hr = state.totalMinutes / 60;
    const w = state.weather;

    let amb = [252, 248, 240];
    if (w === "power_outage") amb = [46, 58, 102];
    else if (w === "rainstorm") amb = [152, 174, 205];
    else if (hr < 9.0) amb = [214, 232, 238];
    else if (hr < 14.5) amb = [254, 250, 238];
    else if (hr < 17.2) amb = [250, 232, 206];
    else if (hr < 19.2) amb = [214, 152, 140];
    else amb = [62, 78, 126];

    if (map.indoor && w !== "power_outage") {
      // 室内保持清透冷蓝紫底色
      amb = [
        Math.round(amb[0] * 0.58 + 20),
        Math.round(amb[1] * 0.62 + 24),
        Math.round(amb[2] * 0.78 + 38)
      ];
    }

    lctx.globalCompositeOperation = "source-over";
    lctx.fillStyle = `rgb(${amb[0]}, ${amb[1]}, ${amb[2]})`;
    lctx.fillRect(0, 0, lightCanvas.width, lightCanvas.height);

    // 挖出暖色光源
    lctx.globalCompositeOperation = "lighter";
    function addLightPool(wx, wy, rad, colStr) {
      const lx = (wx - camX) * 0.5;
      const ly = (wy - camY) * 0.5;
      const r = rad * 0.5;
      const g = lctx.createRadialGradient(lx, ly, 4, lx, ly, r);
      g.addColorStop(0, colStr);
      g.addColorStop(1, "rgba(0,0,0,0)");
      lctx.fillStyle = g;
      lctx.beginPath();
      lctx.arc(lx, ly, r, 0, Math.PI * 2);
      lctx.fill();
    }

    if (map.indoor && w !== "power_outage") {
      // 堂屋门口亮光溢出 + 室内老钨丝灯暖晕 + 灶膛红火
      addLightPool(13.5 * TILE, 17.5 * TILE, 260, "rgba(180, 155, 105, 0.65)");
      addLightPool(16.5 * TILE, 5.8 * TILE, 180, "rgba(255, 130, 50, 0.55)");
      if (hr >= 17.5) {
        addLightPool(13.5 * TILE, 13.0 * TILE, 260, "rgba(255, 195, 105, 0.65)");
        addLightPool(5.0 * TILE, 13.0 * TILE, 210, "rgba(255, 188, 95, 0.55)");
      }
      // 厨房天窗 15:00-16:30 斜光斑与碗柜反光提示
      if (w === "sunny" && hr >= 8.0 && hr <= 17.5) {
        const spotX = (14.5 - ((hr - 8) / 9.5) * 4.2) * TILE;
        addLightPool(spotX, 6.2 * TILE, 170, isKitchenSkylightActive() ? "rgba(255, 225, 135, 0.78)" : "rgba(240, 210, 140, 0.45)");
      }
    } else if (!map.indoor && hr >= 17.5 && w !== "power_outage") {
      // 傍晚与夜晚各家门窗漏出的暖色灯光晕
      for (const nl of (map.nightLights || [])) {
        addLightPool(nl.x, nl.y, nl.r, nl.col);
      }
    }

    // 交互手电筒（从主角朝向指针位置照射出暖光锥）
    if (state.flashlightOn) {
      const fxPos = camX + state.pointerScreen.x;
      const fyPos = camY + state.pointerScreen.y;
      const col = state.battery < 0.30 ? "rgba(245, 165, 58, 0.85)" : "rgba(255, 240, 190, 0.92)";
      addLightPool(state.player.x, state.player.y - 24, 150, "rgba(255, 228, 165, 0.55)");
      addLightPool(fxPos, fyPos, 170 + 110 * state.battery, col);
    }

    // 整层 Multiply 回主画面
    ctx.save();
    ctx.globalCompositeOperation = "multiply";
    ctx.drawImage(lightCanvas, 0, 0, VIEW_W, VIEW_H);
    ctx.restore();

    // 厨房 15:00-16:30 碗柜顶锈铁盒星芒闪光
    if (state.mapId === "interior" && isKitchenSkylightActive() && !state.discoveredRelics.kitchen_tickets) {
      const gx = 10.3 * TILE - camX;
      const gy = 3.0 * TILE - camY;
      const r = 8 + 4 * Math.abs(Math.sin(state.timeAcc * 4));
      const sg = ctx.createRadialGradient(gx, gy, 1, gx, gy, r);
      sg.addColorStop(0, "rgba(255, 246, 170, 0.96)");
      sg.addColorStop(1, "rgba(255, 246, 170, 0)");
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(gx, gy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // --- 输入监听 ---
  function screenToCanvasPx(clientX, clientY) {
    const r = canvas.getBoundingClientRect();
    return {
      x: ((clientX - r.left) / Math.max(1, r.width)) * VIEW_W,
      y: ((clientY - r.top) / Math.max(1, r.height)) * VIEW_H
    };
  }

  let dragStart = null;
  canvas.addEventListener("pointerdown", (e) => {
    if (isModalOpen()) return;
    const sp = screenToCanvasPx(e.clientX, e.clientY);
    state.pointerScreen = sp;
    if (state.fishing.active) { reelFishing(); return; }
    dragStart = sp;
    state.joy.ox = sp.x;
    state.joy.oy = sp.y;
    state.joy.cx = sp.x;
    state.joy.cy = sp.y;
    state.joy.active = false;
  });

  window.addEventListener("pointermove", (e) => {
    const sp = screenToCanvasPx(e.clientX, e.clientY);
    state.pointerScreen = sp;
    if (dragStart && !isModalOpen()) {
      const dx = sp.x - dragStart.x, dy = sp.y - dragStart.y;
      if (!state.joy.active && dragStart.x < VIEW_W * 0.55 && Math.hypot(dx, dy) > 18) {
        state.joy.active = true;
        state.player.walkTarget = null;
      }
      if (state.joy.active) {
        const len = Math.hypot(dx, dy);
        const maxR = 52;
        const cl = Math.min(len, maxR);
        const ang = Math.atan2(dy, dx);
        state.joy.cx = state.joy.ox + Math.cos(ang) * cl;
        state.joy.cy = state.joy.oy + Math.sin(ang) * cl;
        state.joy.vx = (Math.cos(ang) * cl) / maxR;
        state.joy.vy = (Math.sin(ang) * cl) / maxR;
      }
    }
  });

  window.addEventListener("pointerup", (e) => {
    if (dragStart && !state.joy.active && !isModalOpen()) {
      const sp = screenToCanvasPx(e.clientX, e.clientY);
      const wx = state.cam.x + sp.x;
      const wy = state.cam.y + sp.y;
      const map = window.WorldMaps[state.mapId];
      // 如果直接点了近处交互物/NPC，就触发交互；否则点哪走哪！
      const all = [
        ...(map.npcs || []).map((n) => ({ ...n, radius: 74 })),
        ...(map.interactables || [])
      ];
      for (const it of all) {
        if (Math.hypot(wx - it.x, wy - (it.y - 18)) < 48) {
          if (Math.hypot(state.player.x - it.x, state.player.y - it.y) <= (it.radius || 76)) {
            triggerInteraction(it);
            dragStart = null;
            return;
          }
        }
      }
      state.player.walkTarget = { x: wx, y: wy };
    }
    dragStart = null;
    state.joy.active = false;
    state.joy.vx = 0;
    state.joy.vy = 0;
  });

  window.addEventListener("keydown", (e) => {
    const k = e.key.toLowerCase();
    state.keys[k] = true;
    if (k === "e" || k === " ") {
      e.preventDefault();
      if (!elDlg.classList.contains("hidden")) advanceDialogue();
      else if (state.fishing.active) reelFishing();
      else if (!isModalOpen() && state.nearTarget) triggerInteraction(state.nearTarget);
    } else if (k === "m" && !isModalOpen()) {
      openMapModal();
    }
  });
  window.addEventListener("keyup", (e) => { state.keys[e.key.toLowerCase()] = false; });

  // UI 按钮事件
  elDlg.addEventListener("click", advanceDialogue);
  elInteractBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    if (state.fishing.active) reelFishing();
    else if (state.nearTarget) triggerInteraction(state.nearTarget);
  });
  document.getElementById("btn-dbg-toggle").addEventListener("click", () => elDebugBar.classList.toggle("hidden"));
  elDebugBar.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    state.weather = b.dataset.w;
    state.totalMinutes = parseInt(b.dataset.h, 10) * 60 + parseInt(b.dataset.m, 10);
    if (state.weather === "power_outage") state.flashlightOn = true;
    refreshHud();
  });

  function openMapModal() {
    elMapModal.classList.remove("hidden");
    state.paused = true;
    drawPlan6Modal();
  }
  document.getElementById("btn-map-toggle").addEventListener("click", openMapModal);
  document.getElementById("btn-map-close").addEventListener("click", () => {
    elMapModal.classList.add("hidden");
    state.paused = false;
  });
  if (elMapCanvas) {
    let mapDrag = false;
    const updLens = (ev) => {
      const r = elMapCanvas.getBoundingClientRect();
      state.mapLens.u = Math.max(0.08, Math.min(0.92, (ev.clientX - r.left) / r.width));
      state.mapLens.v = Math.max(0.10, Math.min(0.90, (ev.clientY - r.top) / r.height));
      drawPlan6Modal();
    };
    elMapCanvas.addEventListener("pointerdown", (ev) => { mapDrag = true; updLens(ev); });
    elMapCanvas.addEventListener("pointermove", (ev) => { if (mapDrag || ev.pointerType === "mouse") updLens(ev); });
    elMapCanvas.addEventListener("pointerup", () => {
      mapDrag = false;
      if (state.mapHotspot) {
        const hs = state.mapHotspot;
        elMapModal.classList.add("hidden");
        state.paused = false;
        switchMap(hs.map, hs.pos[0], hs.pos[1]);
        showToast(`已直达：${hs.label.replace("点击直达 · ", "")}`, 2.0);
      }
    });
  }

  elBtnFlash.addEventListener("click", () => { state.flashlightOn = !state.flashlightOn; refreshHud(); });
  document.getElementById("btn-bag").addEventListener("click", () => {
    elBagDrawer.classList.toggle("hidden");
    if (!elBagDrawer.classList.contains("hidden")) refreshBag();
  });
  document.getElementById("btn-bag-close").addEventListener("click", () => elBagDrawer.classList.add("hidden"));
  document.getElementById("btn-notebook").addEventListener("click", () => {
    refreshNotebook();
    elNbOverlay.classList.remove("hidden");
    state.paused = true;
  });
  document.getElementById("btn-nb-close").addEventListener("click", () => {
    elNbOverlay.classList.add("hidden");
    state.paused = false;
  });
  document.getElementById("nb-tabs").addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    document.querySelectorAll("#nb-tabs button").forEach((x) => x.classList.toggle("active", x === b));
    state.nbTab = parseInt(b.dataset.tab, 10);
    refreshNotebook();
  });
  elFcStep.addEventListener("click", advanceFirecracker);
  document.getElementById("btn-fc-cancel").addEventListener("click", () => {
    elFcModal.classList.add("hidden");
    state.paused = false;
  });
  function scrubDust(e) {
    if (state.dustDone) return;
    if (e.type === "pointermove" && e.buttons === 0 && e.pointerType === "mouse") return;
    state.dustPct = Math.min(100, state.dustPct + 4.5);
    elDustFill.style.width = `${state.dustPct}%`;
    elDustCover.style.opacity = String(0.94 * (1 - state.dustPct / 100));
    if (state.dustPct >= 100) {
      state.dustDone = true;
      state.discoveredRelics.kitchen_tickets = true;
      addItemOnce("kitchen_tickets", "2000–2005 广州—常德火车票根", "在柴火厨房碗柜顶擦亮的铁盒里找到，已夹进《暑假手账》。");
      state.diary.push(`8月${state.day}日 · 在柴火厨房碗柜顶翻出了《2000–2005 广州—常德火车票根》。`);
      elDustHint.textContent = "擦亮了！盒里整整齐齐码着 2000–2005 广州—常德 火车票根！";
    }
  }
  elDustBox.addEventListener("pointerdown", scrubDust);
  elDustBox.addEventListener("pointermove", scrubDust);
  document.getElementById("btn-dust-close").addEventListener("click", () => {
    elDustModal.classList.add("hidden");
    state.paused = false;
  });

  function loadImg(url) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = url;
    });
  }

  async function boot() {
    state.atlas = window.WorldTiles.getAtlas();
    if (!window.WorldMaps.village.paintedMap) {
      state.atlas.villageGround = window.WorldTiles.buildVillageGround(window.WorldMaps.village);
    }
    state.atlas.paperPattern = ctx.createPattern(state.atlas.paperGrain, "repeat");
    try {
      const resp = await fetch("./data/game_data.json");
      state.data = await resp.json();
      const tc = state.data.time || {};
      state.day = tc.start_day || 1;
      state.totalMinutes = (tc.start_hour || 9) * 60 + (tc.start_minute || 30);
      state.rate = tc.game_minutes_per_real_second || 0.85;
      state.marketCycle = tc.market_cycle_days || 3;
      for (const r of (state.data.relics || [])) state.discoveredRelics[r.id] = !!r.found;
      for (const c of (state.data.dark_cuisine || [])) state.unlockedCuisine[c.id] = !!c.unlocked;
    } catch (e) {
      console.warn("game_data.json fallback", e);
    }

    const [
      girl, grandma, mapSketch, mapColor,
      villageMap, canopyGrandma, canopyNeighbor, canopyBanana
    ] = await Promise.all([
      loadImg("./assets/2d/characters/girl_albedo.png"),
      loadImg("./assets/2d/characters/grandma_idle_albedo.png"),
      loadImg("./assets/2d/map/map_sketch.png"),
      loadImg("./assets/2d/map/map_color.png"),
      loadImg("./assets/2d/maps/village_map.jpg"),
      loadImg("./assets/2d/maps/canopy_grandma_tree.png"),
      loadImg("./assets/2d/maps/canopy_neighbor_tree.png"),
      loadImg("./assets/2d/maps/canopy_banana_plant.png")
    ]);
    state.imgs = {
      girl,
      grandma,
      map_sketch: mapSketch,
      map_color: mapColor,
      village_map: villageMap,
      canopy_grandma_tree: canopyGrandma,
      canopy_neighbor_tree: canopyNeighbor,
      canopy_banana_plant: canopyBanana
    };

    const sp = window.WorldMaps.village.spawn;
    if (sp) {
      state.player.x = sp[0];
      state.player.y = sp[1];
    }
    snapCamera();
    refreshHud();
    elLoading.classList.add("hidden");
    showToast("WASD / 点击地面自由逛老屋与水田 · 按 E 钓鱼抓虫扎鞭炮", 3.5);
    requestAnimationFrame(frame);
  }

  boot();
})();
