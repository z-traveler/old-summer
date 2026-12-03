(function () {
  "use strict";

  // 地图图块代号：
  // G=草地 E=沃场土 D=泥路/田埂 R=水田 S=石板地 F=木地板 #=室内墙体
  const VILLAGE_W = 56;
  const VILLAGE_H = 30;

  // 10 块规整水田（左 2x2 + 纵向土路 + 右 2x3，无鱼塘）
  const PADDY_BLOCKS = [
    // 上排 5 块
    [2, 19, 8, 4],
    [11, 19, 8, 4],
    [22, 19, 10, 4],
    [33, 19, 10, 4],
    [44, 19, 10, 4],
    // 下排 5 块
    [2, 24, 8, 4],
    [11, 24, 8, 4],
    [22, 24, 10, 4],
    [33, 24, 10, 4],
    [44, 24, 10, 4]
  ];

  function buildVillageGrid() {
    const g = Array.from({ length: VILLAGE_H }, () => Array(VILLAGE_W).fill("G"));
    const fill = (x0, y0, x1, y1, ch) => {
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          if (y >= 0 && y < VILLAGE_H && x >= 0 && x < VILLAGE_W) g[y][x] = ch;
        }
      }
    };

    // 北排三处门前沃场 + 屋后通道
    fill(2, 9, 12, 15, "E");   // 左邻居家沃场
    fill(16, 9, 27, 15, "E");  // 奶奶家沃场
    fill(16, 2, 33, 3, "E");   // 奶奶家屋后通路（厨房后门连往菜地小路）
    fill(45, 9, 54, 15, "E");  // 右邻居家沃场

    // 菜地左右两侧纵向泥路 + 北缘连通草径
    fill(33, 3, 33, 15, "D");
    fill(42, 3, 42, 15, "D");
    fill(33, 3, 42, 3, "D");

    // 中段横向贯通土路
    fill(0, 16, 55, 17, "D");

    // 南半区 10 块水田（不可踩）与十字泥土田埂（可走）
    for (const [bx, by, bw, bh] of PADDY_BLOCKS) {
      fill(bx, by, bx + bw - 1, by + bh - 1, "R");
    }
    // 纵向田埂 & 横向中/底田埂
    fill(1, 18, 1, 28, "D");
    fill(10, 18, 10, 28, "D");
    fill(32, 18, 32, 28, "D");
    fill(43, 18, 43, 28, "D");
    fill(54, 18, 54, 28, "D");
    fill(1, 23, 54, 23, "D");
    fill(1, 28, 54, 28, "D");

    // 南下纵向主土路（左 2 列与右 3 列之间）
    fill(19, 17, 21, 29, "D");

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

    // 五间侧/后屋全部围绕堂屋打通门洞
    fill(13, 8, 14, 10, "S");   // 堂屋 <-> 柴火厨房
    fill(8, 12, 9, 14, "S");    // 堂屋 <-> 卧室
    fill(18, 12, 19, 14, "S");  // 堂屋 <-> 右农具房
    fill(7, 8, 9, 10, "S");     // 堂屋西北斜角门洞 -> 农药房
    fill(18, 8, 20, 10, "S");   // 堂屋东北斜角门洞 -> 澡房鸡窝
    fill(4, 9, 5, 9, "S");      // 农药房 <-> 卧室暗门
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
    title: "临澧老屋 · 沃场、鸡圈、菜地与十块水田",
    width: VILLAGE_W,
    height: VILLAGE_H,
    indoor: false,
    spawn: [21.5 * 48, 12.5 * 48],
    paddyBlocks: PADDY_BLOCKS,
    grid: buildVillageGrid(),
    // 阻挡矩形（房屋底座、间隔窄篱/沟、鸡圈围栏、菜地菜垄、水井、晒谷竹席）
    solids: [
      { x: 2.3 * 48, y: 5.0 * 48, w: 8.6 * 48, h: 3.7 * 48 },   // 左邻居家屋子
      { x: 13.4 * 48, y: 3.0 * 48, w: 1.3 * 48, h: 12.6 * 48 }, // 左邻与奶奶家之间窄间隔
      { x: 16.5 * 48, y: 4.2 * 48, w: 10.8 * 48, h: 4.4 * 48 }, // 奶奶家正屋
      { x: 27.3 * 48, y: 4.8 * 48, w: 3.9 * 48, h: 3.8 * 48 },  // 紧贴右侧偏屋
      { x: 27.6 * 48, y: 10.0 * 48, w: 4.2 * 48, h: 5.3 * 48 }, // 竹篱笆鸡圈
      { x: 34.1 * 48, y: 4.2 * 48, w: 7.7 * 48, h: 11.1 * 48 }, // 农家菜地菜垄主体
      { x: 43.1 * 48, y: 3.0 * 48, w: 0.9 * 48, h: 12.6 * 48 }, // 菜地与右邻之间窄间隔
      { x: 45.3 * 48, y: 5.0 * 48, w: 8.6 * 48, h: 3.7 * 48 },  // 右邻居家屋子
      { x: 25.0 * 48, y: 11.0 * 48, w: 58, h: 46 },             // 奶奶家老青石水井
      { x: 17.6 * 48, y: 12.2 * 48, w: 108, h: 52 }             // 沃场晒谷竹席
    ],
    buildings: [
      { id: "left_neighbor", kind: "neighbor", tx: 2, ty: 4, yBase: 9.0 * 48 },
      { id: "old_house", kind: "house", tx: 16, ty: 3, yBase: 9.15 * 48 },
      { id: "side_house", kind: "side_house", tx: 27.12, ty: 3.95, yBase: 9.15 * 48 },
      { id: "right_neighbor", kind: "neighbor", tx: 45, ty: 4, yBase: 9.0 * 48 }
    ],
    trees: [
      // 左邻居家沃场：左下角枣树 + 右侧边缘大堂乌植物
      { kind: "jujube", x: 3.4 * 48, y: 15.0 * 48 },
      { kind: "broadleaf", x: 11.8 * 48, y: 11.2 * 48 },
      { kind: "broadleaf", x: 11.8 * 48, y: 12.9 * 48 },
      { kind: "broadleaf", x: 11.8 * 48, y: 14.5 * 48 },
      // 奶奶家沃场：右下角水井正下方靠路边枣树
      { kind: "jujube", x: 25.7 * 48, y: 15.2 * 48 },
      // 屋后背景树木（不挡路）
      { kind: "pomelo", x: 18.0 * 48, y: 2.3 * 48 },
      { kind: "bamboo", x: 15.6 * 48, y: 2.4 * 48 },
      { kind: "summer", x: 49.0 * 48, y: 2.4 * 48 }
    ],
    props: [
      { kind: "grain_mat", x: 18.8 * 48, y: 12.8 * 48 },
      { kind: "stone_well", x: 25.6 * 48, y: 11.4 * 48 },
      { kind: "water_vat", x: 17.2 * 48, y: 9.4 * 48 },
      { kind: "wood_bench", x: 24.4 * 48, y: 9.4 * 48 },
      { kind: "chicken_coop_front", x: 29.7 * 48, y: 15.1 * 48 },
      { kind: "cowpea_trellis", x: 36.2 * 48, y: 5.4 * 48 },
      { kind: "cowpea_trellis", x: 39.6 * 48, y: 5.4 * 48 }
    ],
    portals: [
      { id: "enter_hall", label: "进奶奶家正门", x: 22.0 * 48, y: 9.2 * 48, radius: 52, to: "interior", spawn: [13.5 * 48, 16.0 * 48] },
      { id: "enter_kitchen_back", label: "进厨房后门", x: 20.0 * 48, y: 3.1 * 48, radius: 50, to: "interior", spawn: [11.5 * 48, 3.0 * 48] }
    ],
    npcs: [
      { id: "grandpa", name: "爷爷", x: 23.6 * 48, y: 11.0 * 48, action: "dialogue", lines: [
        "爷爷：（慢慢摇着手里磨旧的蒲扇）太阳辣得很，莫光站在沃场晒。",
        "爷爷：捉虫网我放在右边农具房里；院前枣树上黑蚱蝉叫得响，南边水田埂上好些红蜻蜓。"
      ] },
      { id: "brother", name: "伯伯家哥哥", x: 20.5 * 48, y: 21.5 * 48, action: "dialogue", lines: [
        "哥哥：妹仔你看，这十块水田绿得发亮！田埂上站稳了按 E 就能网住红蜻蜓。",
        "哥哥：顺着横土路往东边走出村子就是去合口镇的大路，赶场日我带你去吃猪肉胡椒大汤圆！"
      ] },
      { id: "neighbor_grandma", name: "邻居奶奶", x: 7.5 * 48, y: 12.2 * 48, action: "dialogue", lines: [
        "邻居奶奶：（轻轻理了理蓝花短袖衣角）……你回来过暑假了？",
        "邻居奶奶：那边大堂乌丛底下凉快，莫赶得院前鸡跑到右边菜地里去刨菜苗。"
      ] }
    ],
    interactables: [
      { id: "paddy_bugs", label: "水田田埂 · 捉蜻蜓", x: 20.5 * 48, y: 23.2 * 48, radius: 85, action: "catch_bug" },
      { id: "cicada_tree", label: "奶奶家枣树 · 捉蝉", x: 25.7 * 48, y: 15.0 * 48, radius: 78, action: "catch_bug" },
      { id: "left_jujube_tree", label: "左邻居枣树 · 捉蝉", x: 3.4 * 48, y: 15.0 * 48, radius: 78, action: "catch_bug" },
      { id: "grain_mat_int", label: "沃场晒谷竹席", x: 18.8 * 48, y: 12.8 * 48, radius: 80, action: "dialogue", lines: [
        "金黄早稻铺在竹席上晒得滚烫，散发着干热的稻草香。午后雷雨前记得收进屋！"
      ] },
      { id: "stone_well_int", label: "老青石水井", x: 25.6 * 48, y: 11.4 * 48, radius: 74, action: "dialogue", lines: [
        "井水冰凉透亮，打一桶上来浸着青柚子最解暑。"
      ] },
      { id: "chicken_coop_int", label: "竹篱笆鸡圈", x: 29.7 * 48, y: 15.8 * 48, radius: 78, action: "dialogue", lines: [
        "竹篱笆里几只油亮的土母鸡正咯咯哒地刨土啄虫，早上刚下的蛋还温热。"
      ] },
      { id: "veg_garden_int", label: "农家菜地", x: 33.4 * 48, y: 11.2 * 48, radius: 76, action: "dialogue", lines: [
        "菜垄里长着红辣椒、紫茄子，北边竹架上爬满了绿油油的丝瓜豇豆秧。"
      ] },
      { id: "country_road_sign", label: "东侧土路 · 通往合口镇方向", x: 53.5 * 48, y: 16.8 * 48, radius: 82, action: "dialogue", lines: [
        "土路顺着村口一直往东通向合口镇大马路，等赶场日跟着哥哥就能过去逛集市！"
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
      { id: "exit_front", label: "跨出正门回奶奶家沃场", x: 13.5 * 48, y: 17.6 * 48, radius: 52, to: "village", spawn: [22.0 * 48, 10.3 * 48] },
      { id: "exit_back", label: "厨房后门 · 菜地边小路", x: 11.5 * 48, y: 1.7 * 48, radius: 50, to: "village", spawn: [20.0 * 48, 2.4 * 48] }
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
