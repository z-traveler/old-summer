(function () {
  "use strict";

  // 地图图块代号（室内沿用 48px 格子；室外已切换为玩家实拍布局 16:9 厚涂大地图 + UV 归一化可行走区）：
  // S=石板地 F=木地板 #=室内墙体
  const W = 2304;
  const H = 1296;
  const px = (u) => Math.round(u * W);
  const py = (v) => Math.round(v * H);

  function uvRect(u0, v0, u1, v1) {
    return { x0: px(u0), y0: py(v0), x1: px(u1), y1: py(v1) };
  }

  function uvBox(u0, v0, u1, v1) {
    return { x: px(u0), y: py(v0), w: px(u1) - px(u0), h: py(v1) - py(v0) };
  }

  function buildInteriorGrid() {
    // 28x19 三开间前堂+后三间 6 房连通老屋
    const IW = 28, IH = 19;
    const g = Array.from({ length: IH }, () => Array(IW).fill("#"));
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
    const map = mapId === "village" ? VILLAGE : INTERIOR;
    if (!map.grid) return true;
    if (ty < 0 || ty >= map.grid.length || tx < 0 || tx >= map.grid[0].length) return false;
    const ch = map.grid[ty][tx];
    return ch !== "W" && ch !== "R" && ch !== "#";
  }

  function isPointWalkable(mapId, x, y) {
    const map = mapId === "village" ? VILLAGE : INTERIOR;
    if (!map.paintedMap) return true;
    if (x < 12 || x > map.pixelWidth - 12 || y < 18 || y > map.pixelHeight - 10) return false;

    let inZone = false;
    for (const r of (map.walkZones || [])) {
      if (x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1) {
        inZone = true;
        break;
      }
    }
    if (!inZone) return false;

    for (const b of (map.blockedRects || [])) {
      if (x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1) return false;
    }
    for (const c of (map.blockedCircles || [])) {
      const dx = (x - c.x) / c.rx;
      const dy = (y - c.y) / c.ry;
      if (dx * dx + dy * dy <= 1.0) return false;
    }
    return true;
  }

  const VILLAGE = {
    id: "village",
    title: "临澧老屋 · 沃场、鸡圈、菜地与十块水田",
    paintedMap: "./assets/2d/maps/village_map.jpg",
    pixelWidth: W,
    pixelHeight: H,
    width: 48,
    height: 27,
    indoor: false,
    spawn: [px(0.395), py(0.355)],
    walkZones: [
      // 1. 横向主土路
      uvRect(0.015, 0.455, 0.985, 0.520),
      // 2. 奶奶家沃场
      uvRect(0.285, 0.275, 0.480, 0.462),
      // 3. 奶奶家正门台阶门洞
      uvRect(0.372, 0.246, 0.418, 0.285),
      // 4. 偏屋前窄檐廊
      uvRect(0.475, 0.295, 0.515, 0.318),
      // 5. 奶奶家沃场通向土路的出口
      uvRect(0.355, 0.425, 0.425, 0.475),
      // 6. 左邻居家沃场
      uvRect(0.015, 0.295, 0.235, 0.465),
      // 7. 菜地左侧纵向泥路（兼作偏屋后通道）
      uvRect(0.572, 0.045, 0.602, 0.468),
      // 8. 菜地右侧纵向泥路
      uvRect(0.748, 0.045, 0.775, 0.468),
      // 9. 菜地北侧连通草径
      uvRect(0.570, 0.028, 0.775, 0.058),
      // 10. 右邻居家沃场
      uvRect(0.785, 0.305, 0.985, 0.448),
      // 11. 右邻居家石坎缺口出口
      uvRect(0.850, 0.420, 0.920, 0.470),
      // 12. 纵向南下土路（随画面透视微斜分三段衔接）
      uvRect(0.382, 0.510, 0.415, 0.680),
      uvRect(0.376, 0.670, 0.408, 0.830),
      uvRect(0.366, 0.820, 0.402, 0.985),
      // 13. 横向中田埂
      uvRect(0.015, 0.762, 0.385, 0.790),
      uvRect(0.402, 0.768, 0.985, 0.798),
      // 14. 纵向田埂（左 2 列之间、右 3 列之间）
      uvRect(0.162, 0.515, 0.184, 0.775),
      uvRect(0.135, 0.775, 0.164, 0.985),
      uvRect(0.600, 0.515, 0.628, 0.985),
      uvRect(0.800, 0.515, 0.826, 0.780),
      uvRect(0.816, 0.780, 0.848, 0.985)
    ],
    blockedRects: [
      // 奶奶家禾场前缘矮石灌木坎（出口两侧）
      uvRect(0.265, 0.432, 0.354, 0.456),
      uvRect(0.426, 0.424, 0.485, 0.456),
      // 左邻居家右侧芭蕉/大堂乌植物丛
      uvRect(0.188, 0.295, 0.242, 0.448),
      // 左邻居家最左缘树根
      uvRect(0.000, 0.295, 0.032, 0.360),
      // 右邻居家前石墙（缺口两侧）
      uvRect(0.778, 0.410, 0.850, 0.455),
      uvRect(0.920, 0.412, 0.990, 0.455)
    ],
    blockedCircles: [
      // 奶奶家老青石水井
      { x: px(0.462), y: py(0.392), rx: px(0.020), ry: py(0.024) },
      // 奶奶家院前枣树树干
      { x: px(0.312), y: py(0.442), rx: px(0.014), ry: py(0.014) },
      // 左邻居家院前枣树树干
      { x: px(0.062), y: py(0.440), rx: px(0.013), ry: py(0.013) }
    ],
    occluders: [
      {
        key: "canopy_grandma_tree",
        ...uvBox(0.274, 0.335, 0.352, 0.438),
        yBase: py(0.442),
        trunkX: px(0.312)
      },
      {
        key: "canopy_neighbor_tree",
        ...uvBox(0.020, 0.330, 0.100, 0.445),
        yBase: py(0.440),
        trunkX: px(0.062)
      },
      {
        key: "canopy_banana_plant",
        ...uvBox(0.178, 0.280, 0.252, 0.425),
        yBase: py(0.425),
        trunkX: px(0.215)
      }
    ],
    paddyRects: [
      // 上排 5 块水田（细微阳光水面反光用）
      uvBox(0.005, 0.565, 0.155, 0.745),
      uvBox(0.185, 0.565, 0.355, 0.750),
      uvBox(0.425, 0.555, 0.595, 0.755),
      uvBox(0.630, 0.555, 0.800, 0.755),
      uvBox(0.830, 0.550, 0.995, 0.755),
      // 下排 5 块水田
      uvBox(0.005, 0.805, 0.130, 0.985),
      uvBox(0.165, 0.805, 0.350, 0.985),
      uvBox(0.425, 0.805, 0.600, 0.985),
      uvBox(0.630, 0.805, 0.815, 0.985),
      uvBox(0.845, 0.805, 0.995, 0.985)
    ],
    nightLights: [
      { x: px(0.395), y: py(0.232), r: 165, col: "rgba(255, 198, 108, 0.78)" },
      { x: px(0.335), y: py(0.228), r: 115, col: "rgba(255, 188, 92, 0.62)" },
      { x: px(0.455), y: py(0.228), r: 115, col: "rgba(255, 188, 92, 0.62)" },
      { x: px(0.118), y: py(0.258), r: 145, col: "rgba(255, 192, 100, 0.68)" },
      { x: px(0.888), y: py(0.262), r: 145, col: "rgba(255, 192, 100, 0.68)" }
    ],
    solids: [],
    buildings: [],
    trees: [],
    props: [],
    portals: [
      { id: "enter_hall", label: "进奶奶家正门", x: px(0.395), y: py(0.262), radius: 56, to: "interior", spawn: [13.5 * 48, 16.0 * 48] }
    ],
    npcs: [
      {
        id: "grandpa", name: "爷爷", x: px(0.348), y: py(0.312), action: "dialogue", lines: [
          "爷爷：（慢慢摇着手里磨旧的蒲扇）太阳辣得很，莫光站在沃场晒。",
          "爷爷：捉虫网、竹钓竿我都放在右边农具房里；院前枣树上黑蚱蝉叫得响，南边水田埂上好些红蜻蜓。"
        ]
      },
      {
        id: "brother", name: "伯伯家哥哥", x: px(0.396), y: py(0.655), action: "dialogue", lines: [
          "哥哥：妹仔快来看，田沟水口那边冒泡呢！站到田埂边按 E 就能甩竿钓鱼。",
          "哥哥：顺着横土路往东走就是去合口镇的大路，过几天赶场日我带你吃猪肉胡椒大汤圆！"
        ]
      },
      {
        id: "neighbor_grandma", name: "邻居奶奶", x: px(0.118), y: py(0.365), action: "dialogue", lines: [
          "邻居奶奶：（轻轻理了理蓝花短袖衣角）……你回来过暑假了？",
          "邻居奶奶：这几棵枣树和芭蕉边荫凉，下午莫赶鸡跑到右边菜地里去。"
        ]
      }
    ],
    interactables: [
      {
        id: "stone_well_int", label: "老青石水井", x: px(0.462), y: py(0.392), radius: 74, action: "dialogue", lines: [
          "井水冰凉透亮，打一桶上来浸着青柚子最解暑。"
        ]
      },
      {
        id: "chicken_coop_int", label: "竹篱笆鸡圈", x: px(0.530), y: py(0.455), radius: 76, action: "dialogue", lines: [
          "竹篱笆围着几只油亮的土母鸡，正咯咯哒地在干土里刨食，早上刚下的蛋还温热呢。"
        ]
      },
      {
        id: "veg_garden_int", label: "农家菜地", x: px(0.592), y: py(0.320), radius: 74, action: "dialogue", lines: [
          "菜垄里紫茄子坠弯了枝、红辣椒亮晶晶的，北头搭着绿油油的黄瓜丝瓜架。"
        ]
      },
      { id: "cicada_tree", label: "院前枣树 · 捉蝉", x: px(0.312), y: py(0.448), radius: 76, action: "catch_bug" },
      { id: "paddy_bugs", label: "稻田田埂 · 捉蜻蜓", x: px(0.614), y: py(0.778), radius: 90, action: "catch_bug" },
      { id: "paddy_fish", label: "田沟水口 · 钓小鱼/泥鳅", x: px(0.390), y: py(0.775), radius: 85, action: "fishing" },
      {
        id: "country_road_sign", label: "东侧土路 · 往合口镇方向", x: px(0.950), y: py(0.488), radius: 80, action: "dialogue", lines: [
          "土路顺着村口一直通向合口镇大马路，赶场日（带红“集”字戳）找哥哥或大人带路就能过去逛集市！"
        ]
      }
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
      { id: "exit_front", label: "跨出正门回奶奶家沃场", x: 13.5 * 48, y: 17.6 * 48, radius: 52, to: "village", spawn: [px(0.395), py(0.295)] },
      { id: "exit_back", label: "厨房后门 · 菜地边小路", x: 11.5 * 48, y: 1.7 * 48, radius: 50, to: "village", spawn: [px(0.586), py(0.165)] }
    ],
    npcs: [
      { id: "grandma", name: "奶奶", x: 16.4 * 48, y: 13.6 * 48, action: "firecracker" }
    ],
    interactables: [
      { id: "firecracker_basket_int", label: "红鞭炮竹筐（帮奶奶扎鞭炮）", x: 15.6 * 48, y: 14.5 * 48, radius: 85, action: "firecracker" },
      { id: "cupboard_tin_box", label: "老木碗柜顶（锈铁盒）", x: 10.3 * 48, y: 4.6 * 48, radius: 86, action: "kitchen_relic" },
      {
        id: "brick_stove_int", label: "红砖柴火灶", x: 16.5 * 48, y: 6.2 * 48, radius: 92, action: "dialogue", lines: [
          "灶肚子里还温着余火，大铁锅盖底下大概又炖着奶奶的黑暗料理……"
        ]
      },
      { id: "cool_bed_int", label: "凉席床（休息到明天）", x: 6.5 * 48, y: 13.6 * 48, radius: 84, action: "sleep" },
      {
        id: "bedroom_box", label: "床下旧纸箱缝（旧物）", x: 3.8 * 48, y: 13.5 * 48, radius: 82, action: "relic_direct", relic_id: "bedroom_photo", lines: [
          "你在凉席床底的旧纸箱缝里吹开灰尘，摸出一张泛黄黑白老照片——上面是年轻奶奶和还没吵架的邻居奶奶在鞭炮厂门口笑得正开心。"
        ]
      },
      {
        id: "pesticide_nail", label: "暗墙高处铁钉（旧物）", x: 4.5 * 48, y: 4.5 * 48, radius: 95, action: "relic_flashlight", relic_id: "pesticide_gloves", lines: [
          "手电光一扫，高墙铁钉上挂着个鞭炮厂旧工牌和一双指尖磨穿缝了三层的厚帆布手套。"
        ]
      },
      {
        id: "bath_beam", label: "澡房木门梁暗缝（旧物）", x: 22.5 * 48, y: 5.5 * 48, radius: 95, action: "relic_flashlight", relic_id: "bath_hairpin", lines: [
          "手电光照向门梁暗缝，卡着你更小时弄丢的旧红发卡和一张褪色奶糖纸。"
        ]
      },
      {
        id: "tool_rope", label: "麻绳堆蓝布下（旧物）", x: 23.0 * 48, y: 12.8 * 48, radius: 95, action: "relic_direct", relic_id: "tool_whistle", lines: [
          "麻绳堆边落着新鲜竹屑，蓝布下面盖着爷爷偷偷削了三个下午的光滑小竹哨！"
        ]
      }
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
    isWalkableTile,
    isPointWalkable
  };
})();
