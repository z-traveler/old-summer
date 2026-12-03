(function () {
  "use strict";

  // 地图图块代号：
  // G=草地 E=沃场土 D=泥路/田埂 W=水塘/小溪 R=水田 S=石板地 F=木地板 A=乡道柏油 #=室内墙体 .=室内空门通道
  const VILLAGE_W = 44;
  const VILLAGE_H = 32;

  function buildVillageGrid() {
    const g = Array.from({ length: VILLAGE_H }, () => Array(VILLAGE_W).fill("G"));
    const fill = (x0, y0, x1, y1, ch) => {
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          if (y >= 0 && y < VILLAGE_H && x >= 0 && x < VILLAGE_W) g[y][x] = ch;
        }
      }
    };

    // 后院草地小路与屋后院场
    fill(14, 3, 26, 12, "E");
    // 门前主沃场（晒谷空地）
    fill(13, 12, 28, 18, "E");
    // 邻居院场
    fill(29, 10, 36, 17, "E");
    // 门前土路往南通往水田、往东接乡道
    fill(19, 18, 21, 30, "D");
    fill(12, 18, 38, 18, "D");
    fill(30, 17, 38, 17, "D");

    // 老屋左侧小水沟 + 木桥 (y=15..16)
    fill(9, 1, 10, 20, "W");
    fill(9, 15, 10, 16, "D"); // 木小桥

    // 东侧乡道（柏油公路）
    fill(39, 0, 42, 31, "A");

    // 南方连片水田 + 可走田埂
    fill(2, 20, 17, 29, "R");
    fill(23, 20, 36, 29, "R");
    // 水田十字田埂与外环田埂
    fill(2, 24, 36, 24, "D");
    fill(2, 29, 36, 29, "D");
    fill(17, 20, 17, 29, "D");
    fill(28, 20, 28, 29, "D");
    fill(3, 20, 3, 29, "D");

    // 伯伯家鱼塘（西南方）+ 木栈钓台
    fill(6, 21, 13, 27, "W");
    fill(13, 23, 15, 25, "D"); // 钓台通路

    return g;
  }

  function buildInteriorGrid() {
    // 28x19 三开间前堂+后三间 6 房连通老屋
    const W = 28, H = 19;
    const g = Array.from({ length: H }, () => Array(W).fill("#"));
    const fill = (x0, y0, x1, y1, ch) => {
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) g[y][x] = ch;
      }
    };

    // 北排 3 间（农药房、柴火厨房、澡房兼鸡窝）
    fill(2, 2, 7, 8, "S");
    fill(9, 2, 18, 8, "S");
    fill(20, 2, 25, 8, "S");

    // 南排 3 间（卧室木地板、中央正方形堂屋石板、右边农具房）
    fill(2, 10, 7, 16, "F");
    fill(9, 10, 18, 16, "S");
    fill(20, 10, 25, 16, "S");

    // 五间侧/后屋全部围绕堂屋打通门洞！
    fill(13, 8, 14, 10, "S");   // 堂屋 <-> 柴火厨房
    fill(8, 12, 9, 14, "S");    // 堂屋 <-> 卧室
    fill(18, 12, 19, 14, "S");  // 堂屋 <-> 右农具房
    fill(7, 8, 9, 10, "S");     // 堂屋西北斜角门洞 -> 农药房
    fill(18, 8, 20, 10, "S");   // 堂屋东北斜角门洞 -> 澡房鸡窝
    // 农药房与卧室也留一道暗门方便穿梭，厨房西北留单扇后门
    fill(4, 9, 5, 9, "S");
    fill(11, 1, 12, 2, "S");    // 厨房后门出口
    fill(13, 16, 14, 18, "S");  // 堂屋正门出口

    return g;
  }

  function isWalkableTile(mapId, tx, ty) {
    const grid = mapId === "village" ? VILLAGE.grid : INTERIOR.grid;
    if (ty < 0 || ty >= grid.length || tx < 0 || tx >= grid[0].length) return false;
    const ch = grid[ty][tx];
    return ch !== "W" && ch !== "R" && ch !== "#";
  }

  const VILLAGE = {
    id: "village",
    title: "临澧老屋 · 沃场与水田",
    width: VILLAGE_W,
    height: VILLAGE_H,
    indoor: false,
    grid: buildVillageGrid(),
    // 阻挡矩形（房子底座、树干、水井、篱笆等）
    solids: [
      { x: 14 * 48 + 24, y: 7 * 48 + 18, w: 11 * 48, h: 4.5 * 48 }, // 老屋主体（门口留通道）
      { x: 30 * 48 + 16, y: 6 * 48 + 24, w: 6 * 48, h: 3.8 * 48 }, // 邻居屋
      { x: 28.9 * 48 - 10, y: 12.6 * 48, w: 20, h: 150 },             // 邻居矮砖院墙
      { x: 26 * 48 - 10, y: 14.5 * 48, w: 62, h: 48 },              // 石水井
      { x: 15 * 48 + 6, y: 14.5 * 48, w: 108, h: 52 }               // 晒谷竹席
    ],
    buildings: [
      { id: "old_house", kind: "house", tx: 14, ty: 6, yBase: 12 * 48 - 8 },
      { id: "neighbor_house", kind: "neighbor", tx: 30, ty: 5, yBase: 10 * 48 - 6 }
    ],
    trees: [
      { kind: "pomelo", x: 16 * 48, y: 4.6 * 48 },
      { kind: "bamboo", x: 13.8 * 48, y: 4.2 * 48 },
      { kind: "bamboo", x: 25.4 * 48, y: 4.5 * 48 },
      { kind: "willow", x: 8.2 * 48, y: 14.3 * 48 },
      { kind: "willow", x: 11.4 * 48, y: 18.0 * 48 },
      { kind: "jujube", x: 27.6 * 48, y: 14.4 * 48 },
      { kind: "summer", x: 6.2 * 48, y: 12.2 * 48 },
      { kind: "summer", x: 5.5 * 48, y: 17.0 * 48 },
      { kind: "summer", x: 35.8 * 48, y: 14.2 * 48 },
      { kind: "pomelo", x: 32.0 * 48, y: 22.8 * 48 }
    ],
    props: [
      { kind: "grain_mat", x: 15.5 * 48, y: 15.4 * 48 },
      { kind: "stone_well", x: 26.2 * 48, y: 15.1 * 48 },
      { kind: "water_vat", x: 15.2 * 48, y: 12.1 * 48 },
      { kind: "wood_bench", x: 22.5 * 48, y: 12.3 * 48 },
      { kind: "courtyard_wall", x: 28.9 * 48, y: 14.2 * 48 },
      { kind: "cowpea_trellis", x: 30.8 * 48, y: 11.4 * 48 },
      { kind: "bamboo_fence", x: 19.8 * 48, y: 5.2 * 48 },
      { kind: "lotus_pad", x: 8.2 * 48, y: 23.2 * 48 },
      { kind: "lotus_pad", x: 11.4 * 48, y: 26.0 * 48 }
    ],
    portals: [
      { id: "enter_hall", label: "进老屋正门", x: 20 * 48, y: 12.1 * 48, radius: 52, to: "interior", spawn: [13.5 * 48, 16.0 * 48] },
      { id: "enter_kitchen_back", label: "进厨房后门", x: 17.5 * 48, y: 6.3 * 48, radius: 50, to: "interior", spawn: [11.5 * 48, 3.0 * 48] }
    ],
    npcs: [
      { id: "grandpa", name: "爷爷", x: 22.8 * 48, y: 13.5 * 48, action: "dialogue", lines: [
        "爷爷：（慢慢摇着手里磨旧的蒲扇）太阳辣得很，莫光站在沃场晒。",
        "爷爷：捉虫网、竹钓竿我都放在右边农具房里；田埂上水田里好些蜻蜓和黑蚱蝉。"
      ] },
      { id: "brother", name: "伯伯家哥哥", x: 14.2 * 48, y: 24.4 * 48, action: "dialogue", lines: [
        "哥哥：妹仔快来看，今早塘里大草鱼冒泡呢！站到木钓台边按 E 就能甩竿钓鱼。",
        "哥哥：乡道那边大货车太快，过几天我顺路带你去合口镇吃猪肉胡椒大汤圆！"
      ] },
      { id: "neighbor_grandma", name: "邻居奶奶", x: 32.8 * 48, y: 13.2 * 48, action: "dialogue", lines: [
        "邻居奶奶：（轻轻理了理蓝花短袖衣角）……你回来过暑假了？",
        "邻居奶奶：屋后水沟边那几只鸡别赶到我家菜垄里去了。"
      ] }
    ],
    interactables: [
      { id: "fishing_pier", label: "木钓台 · 钓鱼", x: 13.5 * 48, y: 24.5 * 48, radius: 74, action: "fishing" },
      { id: "paddy_bugs", label: "稻田草丛 · 捉虫", x: 22.5 * 48, y: 23.5 * 48, radius: 85, action: "catch_bug" },
      { id: "cicada_tree", label: "老树树影 · 捉蝉", x: 6.2 * 48, y: 12.6 * 48, radius: 82, action: "catch_bug" },
      { id: "grain_mat_int", label: "沃场晒谷竹席", x: 15.5 * 48, y: 15.4 * 48, radius: 80, action: "dialogue", lines: [
        "金黄早稻铺在竹席上晒得滚烫，散发着干热的稻草香。午后雷雨前记得收进屋！"
      ] },
      { id: "stone_well_int", label: "石水井", x: 26.2 * 48, y: 15.2 * 48, radius: 72, action: "dialogue", lines: [
        "井水冰凉透亮，打一桶上来浸着青柚子最解暑。"
      ] },
      { id: "country_road_sign", label: "东侧乡道 · 通往合口镇", x: 38.6 * 48, y: 17.6 * 48, radius: 78, action: "dialogue", lines: [
        "乡道上大货车时不时呼啸过去，扬起一阵白灰。等哥哥或大人带路就能过马路去合口镇赶场！"
      ] }
    ]
  };

  const INTERIOR = {
    id: "interior",
    title: "老屋室内 · 三开间六房（围绕堂屋）",
    width: 28,
    height: 19,
    indoor: true,
    grid: buildInteriorGrid(),
    solids: [
      { x: 15.5 * 48, y: 5.2 * 48, w: 124, h: 64 }, // 厨房砖灶
      { x: 9.8 * 48, y: 3.4 * 48, w: 66, h: 68 },   // 厨房老木碗柜
      { x: 10.6 * 48, y: 12.2 * 48, w: 84, h: 52 }, // 堂屋老木方桌
      { x: 3.2 * 48, y: 11.4 * 48, w: 66, h: 86 },  // 卧室老木床
      { x: 6.0 * 48, y: 12.2 * 48, w: 66, h: 86 },  // 卧室凉席床
      { x: 23.2 * 48, y: 4.0 * 48, w: 64, h: 52 }   // 澡房大木盆
    ],
    buildings: [],
    trees: [],
    props: [
      { kind: "brick_stove", x: 16.5 * 48, y: 5.6 * 48 },
      { kind: "cupboard", x: 10.3 * 48, y: 3.9 * 48 },
      { kind: "table", x: 11.2 * 48, y: 12.6 * 48 },
      { kind: "firecracker_basket", x: 15.4 * 48, y: 14.5 * 48 },
      { kind: "wood_bed", x: 3.7 * 48, y: 12.2 * 48 },
      { kind: "cool_bed", x: 6.5 * 48, y: 13.0 * 48 },
      { kind: "bath_tub", x: 23.8 * 48, y: 4.5 * 48 },
      { kind: "tool_rack", x: 23.2 * 48, y: 12.2 * 48 }
    ],
    portals: [
      { id: "exit_front", label: "跨出正门回沃场", x: 13.5 * 48, y: 17.6 * 48, radius: 52, to: "village", spawn: [20 * 48, 13.2 * 48] },
      { id: "exit_back", label: "厨房后门 · 柚子树", x: 11.5 * 48, y: 1.7 * 48, radius: 50, to: "village", spawn: [17.5 * 48, 5.2 * 48] }
    ],
    npcs: [
      { id: "grandma", name: "奶奶", x: 16.4 * 48, y: 13.6 * 48, action: "firecracker" }
    ],
    interactables: [
      { id: "firecracker_basket_int", label: "红鞭炮竹筐（帮奶奶扎鞭炮）", x: 15.6 * 48, y: 14.5 * 48, radius: 85, action: "firecracker" },
      { id: "cupboard_tin_box", label: "老木碗柜顶（锈铁盒）", x: 10.3 * 48, y: 4.6 * 48, radius: 86, action: "kitchen_relic" },
      { id: "brick_stove_int", label: "红砖柴火灶", x: 16.5 * 48, y: 6.2 * 48, radius: 92, action: "dialogue", lines: [
        "灶肚子里还温着余火，大铁锅盖底下大概又炖着奶奶的黑暗料理……"
      ] },
      { id: "cool_bed_int", label: "凉席床（休息到明天）", x: 6.5 * 48, y: 13.6 * 48, radius: 84, action: "sleep" },
      { id: "bedroom_box", label: "床下旧纸箱缝（旧物）", x: 3.8 * 48, y: 13.5 * 48, radius: 82, action: "relic_direct", relic_id: "bedroom_photo", lines: [
        "你在凉席床底的旧纸箱缝里吹开灰尘，摸出一张泛黄黑白老照片——上面是年轻奶奶和还没吵架的邻居奶奶在鞭炮厂门口笑得正开心。"
      ] },
      { id: "pesticide_nail", label: "暗墙高处铁钉（旧物）", x: 4.5 * 48, y: 4.5 * 48, radius: 95, action: "relic_flashlight", relic_id: "pesticide_gloves", lines: [
        "手电光一扫，高墙铁钉上挂着个鞭炮厂旧工牌和一双指尖磨穿缝了三层的厚帆布手套。"
      ] },
      { id: "bath_beam", label: "澡房木门梁暗缝（旧物）", x: 22.5 * 48, y: 5.5 * 48, radius: 95, action: "relic_flashlight", relic_id: "bath_hairpin", lines: [
        "手电光照向门梁暗缝，卡着你更小时弄丢的旧红发卡和一张褪色奶糖纸。"
      ] },
      { id: "tool_rope", label: "麻绳堆蓝布下（旧物）", x: 23.0 * 48, y: 12.8 * 48, radius: 95, action: "relic_direct", relic_id: "tool_whistle", lines: [
        "麻绳堆边落着新鲜竹屑，蓝布下面盖着爷爷偷偷削了三个下午的光滑小竹哨！"
      ] }
    ],
    rooms_labels: [
      { name: "农药农具房", x: 4.5 * 48, y: 2.8 * 48 },
      { name: "柴火厨房", x: 13.5 * 48, y: 2.8 * 48 },
      { name: "澡房兼鸡窝", x: 22.5 * 48, y: 2.8 * 48 },
      { name: "左边卧室", x: 4.5 * 48, y: 10.6 * 48 },
      { name: "正方形堂屋", x: 13.5 * 48, y: 10.6 * 48 },
      { name: "右边农具房", x: 22.5 * 48, y: 10.6 * 48 }
    ]
  };

  window.WorldMaps = {
    village: VILLAGE,
    interior: INTERIOR,
    isWalkableTile
  };
})();
