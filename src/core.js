/* core.js — 《铁誓 · 挂机编年史》模拟核心（无 DOM 依赖，可在 node 中直接跑） */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Oathlands = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const TICK = 0.5;                 // 离线快进的时间步长（秒）
  const SAVE_VERSION = 2;           // 存档格式版本（v1 → v2：清洗/迁移 + 新增字段）
  const OFFLINE_CAP = 8 * 3600;     // 离线上限 8 小时
  const BOSS_WAVES = 10;            // v2.5 每清 N 波 → 首领（按清波计数，不受群攻数量影响；原 BOSS_EVERY=16 杀）
  const PRESTIGE_LEVEL = 25;        // 转生门槛
  const MON_HP_BASE = 48;           // 怪物生命基数（v0.6：30 → 48）
  const MON_HP_POW = 1.18;          // 怪物生命等级指数（v0.6：1.15 → 1.18）
  const XP_RATE = 3.6;              // 经验系数（v0.6：5.0 → 3.6）
  const GOLD_RATE = 1.6;            // 金币系数（v2.5：2.8 → 1.6，抑制金币通胀）
  const BAG_CAP = 48;               // 背包容量（件）；v2.2 从 24 扩到 48，减少挂机时满包自动熔解
  const UP_MAX = 5;                 // 装备强化上限
  const UP_STEP = 0.12;             // 每级强化 +12% 属性
  const RARITY_LABEL = ['普通', '精良', '稀有', '史诗', '传说'];

  /* ================================ 数据表 ================================ */

  const CLASSES = {
    warrior: {
      id: 'warrior', name: '铁卫', glyph: '⚔', tag: '近战 · 重装',
      desc: '重装动力装甲，能扛能打：一记等离子重斩扫倒整波敌人并震晕它们；被动「重装壁垒」受到伤害 -10%、反伤 +8%。',
      hp: 1.30, atk: 1.12, def: 1.40, as: 1.00, crit: 0.04, critDmg: 1.50,
      proc: { name: '等离子横扫', chance: 0.18, mult: 1.75, stun: 1.4, fx: 'fx_aoe_cleave' },
      passive: { name: '重装壁垒', dr: 0.10, thorn: 0.08, desc: '受到伤害 -10%、反伤 +8%' }
    },
    mage: {
      id: 'mage', name: '等离子术士', glyph: '✦', tag: '远程 · 爆发',
      desc: '装甲薄弱，但轨道陨石与等离子灼烧能把整波敌人烧成灰。',
      hp: 0.86, atk: 1.20, def: 0.72, as: 1.00, crit: 0.06, critDmg: 1.70,
      proc: { name: '轨道陨石', chance: 0.16, mult: 1.9, burn: 0.30, burnDur: 4, fx: 'fx_aoe_meteor' }
    },
    ranger: {
      id: 'ranger', name: '轨道游骑', glyph: '➶', tag: '远程 · 连击',
      desc: '攻速与暴击之王，电磁弹幕覆盖整波敌人，收割战场。',
      hp: 0.95, atk: 1.06, def: 0.90, as: 1.16, crit: 0.10, critDmg: 1.60,
      proc: { name: '电磁弹幕', chance: 0.15, mult: 1.75, fx: 'fx_aoe_rain' }
    }
  };

  // 三张大地图（realm）：大陆 → 海上 → 天空；每张地图有多个区域
  const REALMS = [
    { id: 'continent', name: '埃尔多斯星区', sub: '异星大陆 · 生态穹顶', glyph: '⛰', desc: '异星丛林、塌陷采矿坑、毒雾沼泽直到巨树遗迹——机师踏出的每一步。', zones: [0, 1, 2, 9, 10, 11] },
    { id: 'ocean', name: '迷雾星海', sub: '轨道 · 深海', glyph: '≈', desc: '越过黑曜哨塔，海雾中有冰封研究站、巨兽骸骨荒原与风暴海眼。', zones: [3, 4, 5, 12, 13, 14] },
    { id: 'sky', name: '苍穹轨道', sub: '浮空 · 母舰', glyph: '✧', desc: '云海之上的浮空轨道神殿与万象母舰，终焉之主在此等候。', zones: [6, 7, 8, 15, 16, 17] }
  ];

  // 难度档位：怪物 hp/atk/xp/gold 倍率 + 解锁条件；BOSS 关卡墙用 needLevel/needPrestige/needPower
  const DIFFICULTIES = [
    {
      id: 'normal', name: '普通', glyph: '◆', desc: '标准挑战，按部就班推进。',
      hp: 1, atk: 1, xp: 1, gold: 1, unlockLv: 1, unlockPrestige: 0,
      bossHp: 1, bossAtk: 1
    },
    {
      id: 'hard', name: '困难', glyph: '◆◆', desc: '怪物生命 ×2 / 攻击 ×1.5，经验 ×1.6、金币 ×1.5；本难度关卡墙：等级 +10 / 转生 +1 / 战力 ×1.8。通关普通难度全部 3 张大地图后解锁。',
      hp: 2, atk: 1.5, xp: 1.6, gold: 1.5, unlockLv: 1, unlockPrestige: 0,
      bossHp: 1.35, bossAtk: 1.3
    },
    {
      id: 'hell', name: '炼狱', glyph: '◆◆◆', desc: '怪物生命 ×3.5 / 攻击 ×2.2，经验 ×2.4、金币 ×2.2；本难度关卡墙：等级 +25 / 转生 +2 / 战力 ×3.2。通关困难难度全部 3 张大地图后解锁。',
      hp: 3.5, atk: 2.2, xp: 2.4, gold: 2.2, unlockLv: 1, unlockPrestige: 0,
      bossHp: 1.8, bossAtk: 1.7
    },
    {
      id: 'nightmare', name: '梦魇', glyph: '✦', desc: '怪物生命 ×5 / 攻击 ×3，经验 ×3.2、金币 ×3；本难度关卡墙：等级 +40 / 转生 +3 / 战力 ×5.5。通关炼狱难度全部 3 张大地图后解锁；再往上还能叠加威胁等级。',
      hp: 5, atk: 3, xp: 3.2, gold: 3, unlockLv: 1, unlockPrestige: 0,
      bossHp: 2.2, bossAtk: 2.0
    }
  ];
  const DIFFICULTY_IDS = DIFFICULTIES.map(d => d.id);
  // v2.5 关卡墙按难度递增：等级 +10/25/40、当前难度转生 +1/2/3、战力 ×1.8/3.2/5.5（普通全 0/0/1）
  const DIFF_WALL = [
    { lv: 0, pr: 0, pw: 1 },
    { lv: 10, pr: 1, pw: 1.8 },
    { lv: 25, pr: 2, pw: 3.2 },
    { lv: 40, pr: 3, pw: 5.5 }
  ];
  const WALL_POWER_MUL = 1.35;      // v2.5 关卡墙战力门槛整体 ×1.35（与难度倍率叠加）
  const GOLD_CORE_BASE = 3000;      // v2.5 金币熔铸星核：首次 3,000 金 → 1 星核
  const GOLD_CORE_STEP = 1.18;      // 每次 +18% 价格
  const GOLD_CORE_LIMIT = 20;       // 每次转生最多熔铸 20 次
  const TECH_CORE_RATE = 2;         // v2.5 科技全满后：1 研究点 → 2 星核
  const LEGENDARY_PITY = 25;        // v2.5 每 25 个首领必掉 1 件传说
  const ELITE_TECH_CHANCE = 0.15;   // v2.5 精英掉落研究点概率（原 20% → 15%）
  const BOSS_REPEAT_TECH_CHANCE = 0.08; // v2.5 重复首领掉落研究点概率

  /* ── v2.6 军衔系统：按「累计转生次数」晋升，列兵 → 全球上将；每阶给金币 / 经验 / 掉率津贴（不影响战力与关卡墙） ── */
  const RANKS = [
    { name: '列兵', prestiges: 0 },
    { name: '上等兵', prestiges: 1 },
    { name: '下士', prestiges: 3 },
    { name: '中士', prestiges: 6 },
    { name: '上士', prestiges: 10 },
    { name: '军士长', prestiges: 15 },
    { name: '少尉', prestiges: 21 },
    { name: '中尉', prestiges: 28 },
    { name: '上尉', prestiges: 36 },
    { name: '少校', prestiges: 45 },
    { name: '中校', prestiges: 55 },
    { name: '上校', prestiges: 66 },
    { name: '准将', prestiges: 78 },
    { name: '少将', prestiges: 91 },
    { name: '中将', prestiges: 105 },
    { name: '上将', prestiges: 120 },
    { name: '大将', prestiges: 136 },
    { name: '元帅', prestiges: 153 },
    { name: '大元帅', prestiges: 171 },
    { name: '全球上将', prestiges: 190 }
  ];
  const RANK_GOLD_PER = 0.02;       // 每阶军衔：金币 +2%
  const RANK_XP_PER = 0.015;        // 每阶军衔：经验 +1.5%
  const RANK_DROP_PER = 0.005;      // 每阶军衔：掉率 +0.5%

  /* ── v2.2 难度细分：威胁等级（0..10）+ 深渊裂隙 + 过载 + 事件 ── */
  const THREAT_MAX = 10;             // 威胁等级上限：每级怪物生命 +18% / 攻击 +16%，经验金币 +10%，掉率 +5%
  const THREAT_HP = 0.18, THREAT_ATK = 0.16, THREAT_GAIN = 0.10, THREAT_DROP = 0.05;
  const ABYSS_WAVES = 3;             // 深渊每层 3 波；层数为 3 的倍数时，第 3 波为首领
  const ABYSS_BLESS_MAX = 20;        // 深渊祝福每项上限
  const ABYSS_BLESS_PER = 0.02;      // 攻击 / 生命祝福每级 +2%
  const OVERLOAD_CD = 25;            // 主动技能「过载」冷却（秒）
  const OVERLOAD_MULT = 3.5;         // 过载伤害 = 攻击 × 3.5（全体）
  const OVERLOAD_BUFF = 0.20;        // 过载后 8 秒攻击 +20%
  const OVERLOAD_BUFF_T = 8;
  const EVENT_EVERY = 55;            // 战斗中每 55 秒游戏时间出现一次「异常信号」
  const EVENT_TTL = 35;              // 事件保留 35 秒，过期消失
  const ELITE_CHANCE = 0.14;         // 每波 14% 概率混入 1 只精英怪
  const UNIQUE_BOSS_CHANCE = 0.04;   // 首领 4% 概率掉暗金（受威胁等级加成）
  const UNIQUE_ELITE_CHANCE = 0.015; // 精英 1.5% 概率掉暗金
  const UNIQUE_PITY = 20;            // 连续 20 次首领未掉暗金 → 第 21 次必掉

  const ZONES = [
    { name: '异星丛林', realm: 'continent', req: 1, lvl: 1, mat: 'wood',
      mobs: ['异星猎狼', '废土掠夺者', '装甲野猪', '孢子菌怪'],
      boss: { name: '狼王 · 芬里尔机甲兽', hpMul: 3.8, atkMul: 1.10, xpMul: 5, goldMul: 3 } },
    { name: '塌陷采矿坑', realm: 'continent', req: 7, lvl: 8, mat: 'ore',
      mobs: ['矿洞翼蝠', '矿难改造尸兵', '岩石拳采矿机甲', '塌方碎石傀儡'],
      boss: { name: '矿坑之主 · 格罗姆机甲', hpMul: 3.8, atkMul: 1.10, xpMul: 5, goldMul: 3 } },
    { name: '毒雾沼泽', realm: 'continent', req: 14, lvl: 16, mat: 'herb',
      mobs: ['沼泽生化术士', '腐烂感染体', '毒沼装甲鳄', '毒雾幽影'],
      boss: { name: '沼泽母巢 · 乌鲁', hpMul: 4.0, atkMul: 1.15, xpMul: 6, goldMul: 4 } },
    { name: '黑曜哨塔', realm: 'ocean', req: 22, lvl: 25, mat: 'ore',
      mobs: ['叛军电磁弩手', '黑曜重装卫兵', '哨塔全息塔灵', '石像鬼机械兽'],
      boss: { name: '哨塔统领 · 瓦伦机甲', hpMul: 4.0, atkMul: 1.15, xpMul: 6, goldMul: 4,
        needLevel: 30, needPrestige: 1, needPower: 4600,
        wallText: '瓦伦的壁垒：Lv30 / 转生 1 次 / 战力 4600' } },
    { name: '冰封研究站', realm: 'ocean', req: 31, lvl: 35, mat: 'herb',
      mobs: ['霜魂改造修士', '寒冰能量元素', '骸骨机械骑士', '冰棘异星兽'],
      boss: { name: '院长 · 伊索尔德', hpMul: 4.4, atkMul: 1.22, xpMul: 7, goldMul: 4,
        needLevel: 42, needPrestige: 2, needPower: 8500,
        wallText: '伊索尔德的冰封结界：Lv42 / 转生 2 次 / 战力 8500' } },
    { name: '巨兽骸骨荒原', realm: 'ocean', req: 41, lvl: 46, mat: 'ore',
      mobs: ['沙地装甲鳄', '骸骨拾荒改造人', '幼年异星飞龙', '荒原机械巨蝎'],
      boss: { name: '骸骨古龙 · 卡拉赫', hpMul: 4.8, atkMul: 1.30, xpMul: 8, goldMul: 5,
        needLevel: 52, needPrestige: 3, needPower: 10800,
        wallText: '卡拉赫的龙威：Lv52 / 转生 3 次 / 战力 10800' } },
    { name: '轨道天梯', realm: 'sky', req: 53, lvl: 58, mat: 'herb',
      mobs: ['云翼飞行异星人', '风能量元素', '天空哨兵机甲', '浮空水母异星体'],
      boss: { name: '天梯守门人 · 塞拉夫机甲', hpMul: 5.2, atkMul: 1.35, xpMul: 9, goldMul: 5,
        needLevel: 60, needPrestige: 4, needPower: 13000,
        wallText: '塞拉夫的天门：Lv60 / 转生 4 次 / 战力 13000' } },
    { name: '浮空轨道神殿', realm: 'sky', req: 63, lvl: 68, mat: 'ore',
      mobs: ['神殿石像鬼机甲', '圣殿机甲骑士', '光辉等离子元素', '翼狮异星巨兽'],
      boss: { name: '大祭司 · 奥瑞尔', hpMul: 5.6, atkMul: 1.42, xpMul: 10, goldMul: 6,
        needLevel: 70, needPrestige: 5, needPower: 16800,
        wallText: '奥瑞尔的圣裁：Lv70 / 转生 5 次 / 战力 16800' } },
    { name: '天穹母舰', realm: 'sky', req: 73, lvl: 78, mat: 'ore',
      mobs: ['星界幽魂全息体', '龙裔异星战士', '虚空裂隙兽', '王座重装机甲守卫'],
      boss: { name: '天穹之主 · 阿斯特拉', hpMul: 6.5, atkMul: 1.55, xpMul: 12, goldMul: 7,
        needLevel: 80, needPrestige: 6, needPower: 21500,
        wallText: '阿斯特拉的王座：Lv80 / 转生 6 次 / 战力 21500' } },

    /* ---- v0.7：每张大地图再追加 3 个小关（每图 6 区，共 18 区） ---- */
    { name: '黑棘荒原', realm: 'continent', req: 20, lvl: 22, mat: 'wood',
      mobs: ['荆棘甲狼兽', '荒原掠夺者', '刺藤异星植物怪', '赤鬃装甲野猪'],
      boss: { name: '荒原之主 · 索恩机甲', hpMul: 4.2, atkMul: 1.18, xpMul: 6, goldMul: 4 } },
    { name: '锈铁要塞', realm: 'continent', req: 26, lvl: 28, mat: 'ore',
      mobs: ['锈蚀机械卫兵', '要塞轨道弩手', '熔炉能量元素', '铁链重型傀儡'],
      boss: { name: '要塞将军 · 格瑞姆机甲', hpMul: 4.4, atkMul: 1.20, xpMul: 6, goldMul: 4 } },
    { name: '巨树遗迹', realm: 'continent', req: 32, lvl: 34, mat: 'herb',
      mobs: ['巨树生物机甲守卫', '苔藓巨魔异星体', '树精能量体', '腐化木质感染体'],
      boss: { name: '巨树之灵 · 德鲁因', hpMul: 4.6, atkMul: 1.24, xpMul: 7, goldMul: 4,
        needLevel: 36, needPrestige: 1, needPower: 5000,
        wallText: '德鲁因的根系壁垒：Lv36 / 转生 1 次 / 战力 5000' } },

    { name: '珊瑚暗礁', realm: 'ocean', req: 50, lvl: 52, mat: 'ore',
      mobs: ['礁石装甲蟹', '毒刺水母异星体', '沉船残骸机械骷髅', '海妖异星体'],
      boss: { name: '珊瑚女王 · 科拉尔', hpMul: 5.0, atkMul: 1.28, xpMul: 8, goldMul: 5 } },
    { name: '深海渊庭', realm: 'ocean', req: 56, lvl: 58, mat: 'herb',
      mobs: ['深渊触手巨兽', '海墓重装守卫', '磷光水母', '溺水幽魂全息体'],
      boss: { name: '深海君王 · 纳莫尔', hpMul: 5.4, atkMul: 1.32, xpMul: 9, goldMul: 5,
        needLevel: 60, needPrestige: 4, needPower: 13000,
        wallText: '纳莫尔的海渊压境：Lv60 / 转生 4 次 / 战力 13000' } },
    { name: '风暴海眼', realm: 'ocean', req: 62, lvl: 64, mat: 'ore',
      mobs: ['风暴等离子元素', '雷鸣机械海鸟', '漩涡能量怪', '雷暴重型机甲'],
      boss: { name: '风暴之眼 · 忒提斯', hpMul: 5.8, atkMul: 1.38, xpMul: 10, goldMul: 6,
        needLevel: 66, needPrestige: 5, needPower: 16000,
        wallText: '忒提斯的雷暴之眼：Lv66 / 转生 5 次 / 战力 16000' } },

    { name: '星辉回廊', realm: 'sky', req: 82, lvl: 84, mat: 'herb',
      mobs: ['星辉能量精灵', '星尘机甲傀儡', '彗尾异星狐', '虚空蝶'],
      boss: { name: '星辉使者 · 露娜', hpMul: 6.0, atkMul: 1.42, xpMul: 11, goldMul: 6,
        needLevel: 86, needPrestige: 6, needPower: 21000,
        wallText: '露娜的星辉结界：Lv86 / 转生 6 次 / 战力 21000' } },
    { name: '永恒圣殿', realm: 'sky', req: 88, lvl: 90, mat: 'ore',
      mobs: ['圣殿机甲指挥官', '光辉巨像机甲', '圣光等离子元素', '审判天使机甲'],
      boss: { name: '圣殿审判官 · 米迦勒机甲', hpMul: 6.4, atkMul: 1.48, xpMul: 12, goldMul: 7,
        needLevel: 92, needPrestige: 7, needPower: 25000,
        wallText: '米迦勒的圣裁：Lv92 / 转生 7 次 / 战力 25000' } },
    { name: '万象王庭', realm: 'sky', req: 94, lvl: 96, mat: 'ore',
      mobs: ['星辰机械巨龙', '时之守卫机甲', '虚空君王异星领主', '万象化身终极体'],
      boss: { name: '万象之主 · 阿卡夏', hpMul: 7.2, atkMul: 1.60, xpMul: 14, goldMul: 8,
        needLevel: 98, needPrestige: 8, needPower: 30000,
        wallText: '阿卡夏的万象之门：Lv98 / 转生 8 次 / 战力 30000' } }
  ];

  const GATHER = {
    wood: { name: '纤维采集', mat: 'wood', matName: '纤维木', rate: 1.10, xp: 5 },
    ore:  { name: '合金采矿', mat: 'ore',  matName: '合金矿', rate: 0.90, xp: 7 },
    herb: { name: '星草采集', mat: 'herb', matName: '星草', rate: 1.00, xp: 6 }
  };

  const SKILLS = {
    wood: '纤维采集', ore: '合金采矿', herb: '星草采集', forge: '装备锻造', alch: '纳米合成'
  };

  const MATERIALS = { wood: '纤维木', ore: '合金矿', herb: '星草', potion: '修复液', dust: '纳米尘' };

  // v0.7：天赋改为带分支的树 —— 每系 1 个根 + 2 条分支各 3 层（共 7 节点 / 系，21 节点）
  // tier=0 根（无前置）；tier=1 需根 2 级；tier=2 需同分支上一层 2 级；tier=3 需上一层 3 级
  // path：'R' 根 / 'A'、'B' 两条分叉路线
  const TALENTS = [
    /* 战系 · 根 */
    { id: 't_atk',    branch: '战', name: '火力',     max: 5, tier: 0, path: 'R', parent: null,     need: 0, desc: '攻击 +3%/级' },
    /* 战系 · A 暴击攻速流 */
    { id: 't_crit',   branch: '战', name: '锁定',     max: 5, tier: 1, path: 'A', parent: 't_atk',   need: 2, desc: '暴击 +1.2%/级' },
    { id: 't_as',     branch: '战', name: '过载',     max: 5, tier: 2, path: 'A', parent: 't_crit',  need: 2, desc: '攻速 +2%/级' },
    { id: 't_ls',     branch: '战', name: '汲取',     max: 5, tier: 3, path: 'A', parent: 't_as',    need: 3, desc: '吸血 +0.6%/级' },
    /* 战系 · B 破甲重击流 */
    { id: 't_break',  branch: '战', name: '穿甲',     max: 5, tier: 1, path: 'B', parent: 't_atk',   need: 2, desc: '无视护甲 +4%/级' },
    { id: 't_smash',  branch: '战', name: '重击',     max: 5, tier: 2, path: 'B', parent: 't_break', need: 2, desc: '普攻伤害 +5%/级' },
    { id: 't_will',   branch: '战', name: '狂战',     max: 5, tier: 3, path: 'B', parent: 't_smash', need: 3, desc: '低血时攻击 +8%/级' },

    /* 守系 · 根 */
    { id: 't_hp',     branch: '守', name: '装甲',     max: 5, tier: 0, path: 'R', parent: null,     need: 0, desc: '生命 +4%/级' },
    /* 守系 · A 护甲回复流 */
    { id: 't_def',    branch: '守', name: '力场',     max: 5, tier: 1, path: 'A', parent: 't_hp',    need: 2, desc: '护甲 +4%/级' },
    { id: 't_regen',  branch: '守', name: '纳米修复',     max: 5, tier: 2, path: 'A', parent: 't_def',   need: 2, desc: '战斗回复 +0.08%/秒/级' },
    { id: 't_pot',    branch: '守', name: '纳米亲和', max: 4, tier: 2, path: 'A', parent: 't_def',   need: 2, desc: '修复液效果 +6%/级' },
    /* 守系 · B 生命韧性流 */
    { id: 't_tough',  branch: '守', name: '强化骨架',     max: 5, tier: 1, path: 'B', parent: 't_hp',    need: 2, desc: '最大生命 +6%/级' },
    { id: 't_thorn',  branch: '守', name: '反射甲',     max: 5, tier: 2, path: 'B', parent: 't_tough', need: 2, desc: '受击反弹 +5%/级' },
    { id: 't_sweep',  branch: '守', name: '横扫齐射',     max: 4, tier: 2, path: 'B', parent: 't_tough', need: 2, desc: '群攻溅射 +6%/级（3 级起多打 1 只）' },
    { id: 't_undying',branch: '守', name: '不屈核心',     max: 5, tier: 3, path: 'B', parent: 't_thorn', need: 3, desc: '致死伤害减免 +8%/级' },

    /* 运系 · 根 */
    { id: 't_xp',     branch: '运', name: '数据解析',     max: 5, tier: 0, path: 'R', parent: null,     need: 0, desc: '经验 +4%/级' },
    /* 运系 · A 财富掉落流 */
    { id: 't_gold',   branch: '运', name: '战利品回收',     max: 5, tier: 1, path: 'A', parent: 't_xp',    need: 2, desc: '金币 +6%/级' },
    { id: 't_drop',   branch: '运', name: '幸运算法',     max: 5, tier: 2, path: 'A', parent: 't_gold',  need: 2, desc: '掉率 +3%/级' },
    { id: 't_off',    branch: '运', name: '跃迁续航',     max: 5, tier: 3, path: 'A', parent: 't_drop',  need: 3, desc: '离线时长 +8%/级' },
    /* 运系 · B 机缘流 */
    { id: 't_insight',branch: '运', name: '弱点分析',     max: 5, tier: 1, path: 'B', parent: 't_xp',     need: 2, desc: '暴击伤害 +8%/级' },
    { id: 't_fortune',branch: '运', name: '概率增幅',     max: 5, tier: 2, path: 'B', parent: 't_insight',need: 2, desc: '装备品质权重提升' },
    { id: 't_fate',   branch: '运', name: '集群猎杀',     max: 5, tier: 3, path: 'B', parent: 't_fortune',need: 3, desc: '群攻溅射 +4%/级，首领额外掉落 +10%/级' },

    /* ── v2.3 天赋树扩展：每条路线新增 4 层，每系新增 5 层「终极」节点（需 A/B 两条路线各 2 级） ── */
    { id: 't_surge',     branch: '战', name: '裂变',     max: 3, tier: 4, path: 'A', parent: 't_ls',      need: 3, desc: '暴击时点燃目标（3 秒灼烧，伤害 12%/级）', noArt: true },
    { id: 't_overwhelm', branch: '战', name: '压制',     max: 3, tier: 4, path: 'B', parent: 't_will',    need: 3, desc: '对生命高于 60% 的目标伤害 +8%/级', noArt: true },
    { id: 't_war_god',   branch: '战', name: '战神降临', max: 3, tier: 5, path: 'C', parent: 't_surge',   need: 2, also: [{ id: 't_overwhelm', need: 2 }], desc: '攻击 +5%/级、暴击伤害 +10%/级', noArt: true },
    { id: 't_barrier',   branch: '守', name: '相位护盾', max: 3, tier: 3, path: 'A', parent: 't_regen',   need: 2, desc: '每 12 秒获得 6%/级 最大生命护盾', noArt: true },
    { id: 't_ward',      branch: '守', name: '能量回流', max: 3, tier: 4, path: 'A', parent: 't_barrier', need: 2, desc: '受到伤害 -3%/级', noArt: true },
    { id: 't_retaliate', branch: '守', name: '以牙还牙', max: 3, tier: 4, path: 'B', parent: 't_undying', need: 2, desc: '受击反弹 +12%/级', noArt: true },
    { id: 't_aegis_core',branch: '守', name: '不动堡垒', max: 3, tier: 5, path: 'C', parent: 't_ward',    need: 2, also: [{ id: 't_retaliate', need: 2 }], desc: '生命 +8%/级、受到伤害 -2%/级', noArt: true },
    { id: 't_hoard',     branch: '运', name: '宝藏猎人', max: 3, tier: 4, path: 'A', parent: 't_off',     need: 3, desc: '金币 +12%/级、掉率 +2%/级', noArt: true },
    { id: 't_omen',      branch: '运', name: '命运预兆', max: 3, tier: 4, path: 'B', parent: 't_fate',    need: 3, desc: '暗金掉落概率 +15%/级', noArt: true },
    { id: 't_starfall',  branch: '运', name: '星陨',     max: 3, tier: 5, path: 'C', parent: 't_hoard',   need: 2, also: [{ id: 't_omen', need: 2 }], desc: '经验 +8%/级、掉率 +4%/级、星核 +10%/级', noArt: true }
  ];
  const TALENT_MAP = {};
  TALENTS.forEach(t => { TALENT_MAP[t.id] = t; });

  /* ── v2.3 科技树：转生保留的永久研究进度 ──
     v2.5 研究点（state.techPts）来源：区域首通 +2 / 每难度每区域首领首杀 +2 / 重复首领 8% +1 / 精英击杀 15% +1 / 深渊每层 +1
     v2.5 成本按层：T1 = 3、T2 = 6、T3 = 10、T4 = 16（总 317 点）；科技全满后研究点可在深渊页 1:2 兑换星核
     三条学科：战（武装协议）/ 工（后勤工程）/ 渊（深空探索），每条 4 层链式解锁 */
  const TECH = [
    { id: 'th_pen',      branch: '战', name: '穿甲弹头',   max: 3, tier: 1, cost: 3, parent: null,          need: 0, desc: '无视护甲 +3%/级' },
    { id: 'th_crit',     branch: '战', name: '聚变准星',   max: 3, tier: 2, cost: 6, parent: 'th_pen',      need: 1, desc: '暴击率 +1.5%/级' },
    { id: 'th_overload', branch: '战', name: '过载超频',   max: 3, tier: 3, cost: 10, parent: 'th_crit',     need: 1, desc: '过载伤害 +10%/级、冷却 -2 秒/级、增益 +1 秒/级' },
    { id: 'th_fury',     branch: '战', name: '战争机器',   max: 3, tier: 4, cost: 16, parent: 'th_overload', need: 2, desc: '攻击 +6%/级、攻速 +2%/级' },
    { id: 'th_gather',   branch: '工', name: '采集协议',   max: 3, tier: 1, cost: 3, parent: null,          need: 0, desc: '采集速度 +10%/级' },
    { id: 'th_bag',      branch: '工', name: '空间扩容',   max: 2, tier: 2, cost: 6, parent: 'th_gather',   need: 1, desc: '背包上限 +8 格/级' },
    { id: 'th_salvage',  branch: '工', name: '纳米回收',   max: 3, tier: 2, cost: 6, parent: 'th_gather',   need: 1, desc: '熔解金币与分解产出 +12%/级' },
    { id: 'th_offline',  branch: '工', name: '跃迁续航',   max: 3, tier: 3, cost: 10, parent: 'th_salvage',  need: 1, desc: '离线上限 +15%/级' },
    { id: 'th_industry', branch: '工', name: '工业母机',   max: 3, tier: 4, cost: 16, parent: 'th_offline',  need: 2, desc: '经验与金币 +5%/级、采集速度额外 +8%/级' },
    { id: 'th_abyss',    branch: '渊', name: '裂隙测绘',   max: 3, tier: 1, cost: 3, parent: null,          need: 0, desc: '深渊星核获取 +15%/级' },
    { id: 'th_drop',     branch: '渊', name: '战利品雷达', max: 3, tier: 2, cost: 6, parent: 'th_abyss',    need: 1, desc: '掉率 +4%/级' },
    { id: 'th_bless',    branch: '渊', name: '祝福共鸣',   max: 2, tier: 3, cost: 10, parent: 'th_drop',     need: 1, desc: '深渊祝福每项上限 +5/级' },
    { id: 'th_ascend',   branch: '渊', name: '星海远航',   max: 3, tier: 4, cost: 16, parent: 'th_bless',    need: 2, desc: '攻击 / 生命 / 护甲 +4%/级、经验 +6%/级' }
  ];
  const TECH_MAP = {};
  TECH.forEach(t => { TECH_MAP[t.id] = t; });

  const RARITIES = [
    { name: '普通', mult: 1.00, affixes: 0, color: '#9d8b72' },
    { name: '精良', mult: 1.20, affixes: 1, color: '#6aa86a' },
    { name: '稀有', mult: 1.45, affixes: 2, color: '#5b8fc9' },
    { name: '史诗', mult: 1.80, affixes: 3, color: '#b26fd4' },
    { name: '传说', mult: 2.30, affixes: 3, color: '#e0af4c' }
  ];
  const RARITY_PREFIX = ['', '精铸', '符文', '星骸', '不朽'];
  /* v0.5：装备部位扩到 8 个（原武器/护甲/饰品 + 项链/披风/手套/腰带/鞋子） */
  const SLOTS = ['weapon', 'armor', 'trinket', 'necklace', 'cloak', 'gloves', 'belt', 'boots'];
  /* 掉落部位权重（合计 100） */
  const SLOT_WEIGHT = { weapon: 18, armor: 18, trinket: 12, necklace: 12, cloak: 10, gloves: 12, belt: 10, boots: 8 };
  const ITEM_NAMES = {
    weapon: ['等离子剑', '能量战斧', '电磁重锤', '光束弯刀', '轨道长枪'],
    armor: ['纳米纤维甲', '复合装甲', '轻型外骨骼', '动力战袍'],
    trinket: ['狼牙能量护符', '数据指环', '铁誓核心吊坠', '猎手徽章'],
    necklace: ['兽牙能量项链', '数据颈环'],
    cloak: ['旅者光学斗篷', '战纹能量披风'],
    gloves: ['战术护手', '动力护手'],
    belt: ['战术腰带', '动力束带'],
    boots: ['旅者推进靴', '动力战靴']
  };

  const CRAFT_COST = {
    weapon: { wood: 4, ore: 6 },
    armor: { wood: 5, ore: 8 },
    trinket: { ore: 8, herb: 3 },
    necklace: { ore: 6, herb: 4 },
    cloak: { wood: 6, herb: 3 },
    gloves: { wood: 4, ore: 5 },
    belt: { wood: 4, ore: 4 },
    boots: { wood: 5, ore: 3 }
  };
  const CRAFT_NAME = {
    weapon: '武器', armor: '护甲', trinket: '饰品', necklace: '项链',
    cloak: '披风', gloves: '手套', belt: '腰带', boots: '鞋子'
  };

  function emptyGear() {
    const g = {};
    for (let i = 0; i < SLOTS.length; i++) g[SLOTS[i]] = null;
    return g;
  }

  const SHOP = {
    potion: { name: '治疗修复液', cost: 25, give: { potion: 1 } },
    wood:   { name: '纤维木 ×10', cost: 40, give: { wood: 10 } },
    ore:    { name: '合金矿 ×10', cost: 55, give: { ore: 10 } },
    herb:   { name: '星草 ×10', cost: 45, give: { herb: 10 } }
  };

  /* ── v1.2 纳米工坊 / 核心神殿充能 / 自动化策略（借鉴《塔斯克巴英雄》纳米与充能） ── */
  const AUTO_MELT_LABELS = ['仅普通', '普通+精良', '普通+精良+稀有', '普通+精良+稀有+史诗'];
  const AUTO_POT_KEEP = 8;           // 自动补药：修复液少于该数量时用金币补到该数量
  const SHRINE_MAX = 20;             // 核心神殿充能等级上限（永久加成，转生保留）
  const SHRINE_PER = { atk: 0.015, hp: 0.015, gold: 0.04, xp: 0.04, drop: 0.015 };
  const SHRINE_TIERS = [
    { id: 'small', name: '小充能', cost: { wood: 15, ore: 10 }, gold: 150, xp: 12 },
    { id: 'mid',   name: '中充能', cost: { wood: 45, ore: 35, herb: 25 }, gold: 600, xp: 55 },
    { id: 'big',   name: '大充能', cost: { wood: 140, ore: 110, herb: 80 }, gold: 2000, xp: 240 }
  ];

  function shrineNeed(lv) { return Math.floor(45 * Math.pow(lv + 1, 1.32)); }
  function shrineBonus(lv) {
    lv = Math.max(0, lv || 0);
    return { atk: SHRINE_PER.atk * lv, hp: SHRINE_PER.hp * lv, gold: SHRINE_PER.gold * lv, xp: SHRINE_PER.xp * lv, drop: SHRINE_PER.drop * lv };
  }
  // 纳米分解产出 / 重铸与洗特效的费用（随装等与品质增长）
  function salvageYield(it, state) {
    const m = RARITIES[it.r].mult;
    const sm = 1 + 0.12 * ((state && state.tech && state.tech.th_salvage) || 0);
    return {
      dust: Math.max(1, Math.round((3 + it.ilvl * 0.7) * m * sm)),
      ore: Math.max(1, Math.round((1 + it.ilvl * 0.2) * m * sm)),
      herb: Math.max(1, Math.round((1 + it.ilvl * 0.15) * m * sm))
    };
  }
  function reforgeCost(it) {
    return {
      dust: Math.round((6 + it.ilvl * 0.8) * (1 + 0.5 * it.r)),
      gold: Math.round((40 + it.ilvl * 12) * (1 + 0.6 * it.r) * 2.5)   // v2.5 金币 ×2.5
    };
  }
  function fxRerollCost(it) {
    return {
      dust: Math.round((15 + it.ilvl * 1.2) * (1 + 0.4 * it.r)),
      gold: Math.round((120 + it.ilvl * 25) * (1 + 0.5 * it.r) * 2.5)   // v2.5 金币 ×2.5
    };
  }

  /* ================================ 数值函数 ================================ */

  function baseAtk(l) { return 10 * Math.pow(l, 1.15); }
  function baseHp(l) { return 100 * Math.pow(l, 1.15); }
  function baseDef(l) { return 2 + 1.5 * Math.pow(l, 1.1); }
  function xpNeed(l) { return Math.floor(50 * Math.pow(l, 1.55)); }
  function skillXpNeed(l) { return Math.floor(30 * Math.pow(l, 1.5)); }
  function round(v) { return v >= 100 ? Math.round(v) : Math.round(v * 1000) / 1000; }

  function stats(state) {
    const h = state.hero, L = h.level, cls = CLASSES[state.cls], T = state.talents;
    const s = {
      hp: baseHp(L) * cls.hp,
      atk: baseAtk(L) * cls.atk,
      def: baseDef(L) * cls.def,
      as: 1.1 * cls.as,
      crit: cls.crit,
      critDmg: cls.critDmg,
      ls: 0, drop: 0, xp: 0, gold: 0,
      regen: 0.004, pot: 1,
      splash: 0, aoeSize: 0   // v0.9 群攻：溅射比例加成 / 额外同屏目标数
    };
    const slots = SLOTS;
    for (let i = 0; i < slots.length; i++) {
      const it = state.gear[slots[i]];
      if (!it) continue;
      const st = effStats(it);
      s.atk += st.atk || 0; s.hp += st.hp || 0; s.def += st.def || 0;
      s.crit += st.crit || 0; s.critDmg += st.critDmg || 0; s.as += st.as || 0;
      s.ls += st.ls || 0; s.drop += st.drop || 0; s.xp += st.xp || 0; s.gold += st.gold || 0;
    }
    // v1.1 传奇特效：把已装备的 fx 收集成计数（同 id 叠加）
    s.fx = {};
    s.rw = {};
    for (let i = 0; i < slots.length; i++) {
      const it = state.gear[slots[i]];
      if (!it) continue;
      // v2.2 暗金额外加成 + 符文之语（3 孔传说装备按符文组合激活）
      if (it.unique && UNIQUE_MAP[it.unique]) applyBonus(s, UNIQUE_MAP[it.unique].bonus);
      const rw = runewordOf(it);
      if (rw) {
        s.rw[rw.id] = (s.rw[rw.id] || 0) + 1;
        applyBonus(s, rw.bonus);
        if (rw.fx) rw.fx.forEach(function (fid) { s.fx[fid] = (s.fx[fid] || 0) + 1; });
      }
      if (!Array.isArray(it.fx)) continue;
      for (let j = 0; j < it.fx.length; j++) {
        const id = it.fx[j];
        if (ITEM_FX_MAP[id]) s.fx[id] = (s.fx[id] || 0) + 1;
      }
    }
    s.atk *= 1 + 0.03 * T.t_atk;
    s.hp *= 1 + 0.04 * T.t_hp;
    s.def *= 1 + 0.04 * T.t_def;
    s.crit += 0.012 * T.t_crit;
    s.as *= 1 + 0.02 * T.t_as;
    s.ls += 0.006 * T.t_ls;
    s.regen += 0.0008 * T.t_regen;
    s.pot += 0.06 * T.t_pot;
    s.xp += 0.04 * T.t_xp;
    s.gold += 0.06 * T.t_gold;
    s.drop += 0.03 * T.t_drop;

    // v0.7 天赋分支树的额外效果（复用/扩展 stats 字段，避免污染存档结构）
    s.critDmg += 0.08 * T.t_insight;   // 洞察：暴伤
    s.pen = 0.04 * T.t_break;           // 破甲：无视护甲比例
    s.atk *= 1 + 0.05 * T.t_smash;      // 重劈：攻击
    s.hp *= 1 + 0.06 * T.t_tough;       // 坚韧：生命
    s.thorn = 0.05 * T.t_thorn;         // 荆棘：反伤
    s.splash += 0.06 * T.t_sweep;       // 横扫：群攻溅射 +6%/级
    s.aoeSize += Math.floor((T.t_sweep || 0) / 3); // 横扫满 3 级额外多打 1 只
    s.splash += 0.04 * T.t_fate;        // 群猎：溅射 +4%/级
    s.undying = 0.08 * T.t_undying;     // 不屈：致死减免
    s.fortune = 0.06 * T.t_fortune;     // 福星：装备品质权重
    s.fate = 0.10 * T.t_fate;           // 天命：首领额外掉落
    // v2.3 天赋树扩展（4 层 / 5 层终极节点）
    s.atk *= 1 + 0.05 * T.t_war_god;
    s.critDmg += 0.10 * T.t_war_god;
    s.hp *= 1 + 0.08 * T.t_aegis_core;
    s.dr = 0.03 * T.t_ward + 0.02 * T.t_aegis_core;   // 受到伤害减免（combatTick 生效）
    s.barrier = 0.06 * T.t_barrier;                   // 相位护盾：每 12 秒获得最大生命百分比的护盾
    s.thorn += 0.12 * T.t_retaliate;
    s.gold += 0.12 * T.t_hoard;
    s.drop += 0.02 * T.t_hoard;
    s.xp += 0.08 * T.t_starfall;
    s.drop += 0.04 * T.t_starfall;

    // v2.5 职业被动：铁卫「重装壁垒」受到伤害 -10%、反伤 +8%
    if (cls.id === 'warrior') {
      s.dr = (s.dr || 0) + 0.10;
      s.thorn = (s.thorn || 0) + 0.08;
    }

    // 誓约印记：每枚 +3% 主属性（与 README / 誓约页说明保持一致）
    const pm = 1 + 0.03 * h.marks;
    s.atk *= pm; s.hp *= pm; s.def *= pm;
    s.xp += 0.02 * h.marks; s.gold += 0.02 * h.marks; s.drop += 0.01 * h.marks;
    // v2.6 军衔津贴：按累计转生次数晋升（列兵 → 全球上将），金币 / 经验 / 掉率永久加成（转生保留、不重置）
    const rkIdx = rankIndex(state);
    if (rkIdx > 0) {
      s.gold += RANK_GOLD_PER * rkIdx;
      s.xp += RANK_XP_PER * rkIdx;
      s.drop += RANK_DROP_PER * rkIdx;
    }
    // v1.2 核心神殿充能：永久加成（转生保留）
    const shl = (state.shrine && state.shrine.lv) || 0;
    if (shl > 0) {
      const sb = shrineBonus(shl);
      s.atk *= 1 + sb.atk; s.hp *= 1 + sb.hp;
      s.xp += sb.xp; s.gold += sb.gold; s.drop += sb.drop;
    }
    // v2.2 深渊祝福：星核兑换的永久加成（转生保留）
    const ab = state.abyss && state.abyss.blessing;
    if (ab) {
      s.atk *= 1 + ABYSS_BLESS_PER * (ab.atk || 0);
      s.hp *= 1 + ABYSS_BLESS_PER * (ab.hp || 0);
      s.drop += 0.01 * (ab.drop || 0);
    }
    // v2.3 科技树：转生保留的永久研究加成
    const H = state.tech || {};
    s.pen = (s.pen || 0) + 0.03 * (H.th_pen || 0);
    s.crit += 0.015 * (H.th_crit || 0);
    if (H.th_fury) { s.atk *= 1 + 0.06 * H.th_fury; s.as *= 1 + 0.02 * H.th_fury; }
    if (H.th_industry) { s.gold += 0.05 * H.th_industry; s.xp += 0.05 * H.th_industry; }
    s.drop += 0.04 * (H.th_drop || 0);
    if (H.th_ascend) {
      const asc = H.th_ascend;
      s.atk *= 1 + 0.04 * asc; s.hp *= 1 + 0.04 * asc; s.def *= 1 + 0.04 * asc;
      s.xp += 0.06 * asc;
    }
    return s;
  }

  // 把百分比加成表应用到属性对象上（暗金 / 符文之语共用）
  function applyBonus(s, b) {
    if (!b) return;
    if (b.atk) s.atk *= 1 + b.atk;
    if (b.hp) s.hp *= 1 + b.hp;
    if (b.def) s.def *= 1 + b.def;
    if (b.crit) s.crit += b.crit;
    if (b.critDmg) s.critDmg += b.critDmg;
    if (b.as) s.as *= 1 + b.as;
    if (b.ls) s.ls += b.ls;
    if (b.drop) s.drop += b.drop;
    if (b.xp) s.xp += b.xp;
    if (b.gold) s.gold += b.gold;
  }

  // 符文之语判定：3 个孔位全部镶满且符文属性多重集匹配 → 返回符文之语定义
  function runewordOf(it) {
    if (!it || !Array.isArray(it.runes) || it.runes.length < 3) return null;
    const keys = [];
    for (let i = 0; i < it.runes.length; i++) {
      if (!it.runes[i]) return null;
      keys.push(it.runes[i].k);
    }
    const sig = runeKeySig(keys);
    for (let i = 0; i < RUNE_WORDS.length; i++) if (RUNE_WORDS[i].sig === sig) return RUNE_WORDS[i];
    return null;
  }

  function power(s) {
    const dps = s.atk * s.as * (1 + s.crit * (s.critDmg - 1));
    return Math.round(dps * (1 + s.ls * 2) + s.hp * 0.15 + s.def * 3);
  }

  /* ================================ 物品 ================================ */

  const AFFIXES = [
    { k: 'atk',     name: '攻击',   v: il => round(0.05 * baseAtk(il)) },
    { k: 'hp',      name: '生命',   v: il => round(0.04 * baseHp(il)) },
    { k: 'def',     name: '护甲',   v: il => round(0.06 * baseDef(il)) },
    { k: 'crit',    name: '暴击',   v: () => 0.015 },
    { k: 'critDmg', name: '暴伤',   v: () => 0.10 },
    { k: 'as',      name: '攻速',   v: () => 0.04 },
    { k: 'ls',      name: '吸血',   v: () => 0.010 },
    { k: 'drop',    name: '掉率',   v: () => 0.03 },
    { k: 'xp',      name: '经验',   v: () => 0.03 },
    { k: 'gold',    name: '金币',   v: () => 0.07 }
  ];

  const STAT_LABEL = {
    atk: '攻击', hp: '生命', def: '护甲', crit: '暴击', critDmg: '暴伤',
    as: '攻速', ls: '吸血', drop: '掉率', xp: '经验', gold: '金币'
  };
  const STAT_PCT = { crit: 1, critDmg: 1, as: 1, ls: 1, drop: 1, xp: 1, gold: 1 };

  /* ── v1.1 装备系统（借鉴《塔斯克巴英雄》魔方镶嵌 / 传奇特效 / 锁定） ── */
  // 孔位数由品质决定：普通/精良 0 孔，稀有 1 孔，史诗 2 孔，传说 3 孔
  const SOCKETS_BY_R = [0, 0, 1, 2, 3];
  const RUNE_CAP = 60;   // 符文背包上限（超出时掉落自动熔成金币）
  const RUNE_CRAFT_COST = { ore: 8, herb: 5 };  // 符文打造材料消耗（v2.5：金币按等级函数化，见 runeCraftCost）
  const UNSOCKET_COST = 200;  // 移除符文（销毁符文）的金币费用
  // 符文属性池（镶嵌后直接加到装备属性上，不受强化倍率影响）
  const RUNE_STATS = [
    { k: 'atk',     name: '攻击', base: 0.07 },
    { k: 'hp',      name: '生命', base: 0.05 },
    { k: 'def',     name: '护甲', base: 0.08 },
    { k: 'crit',    name: '暴击', base: 0.018 },
    { k: 'critDmg', name: '暴伤', base: 0.10 },
    { k: 'as',      name: '攻速', base: 0.04 },
    { k: 'ls',      name: '吸血', base: 0.010 },
    { k: 'drop',    name: '掉率', base: 0.035 },
    { k: 'xp',      name: '经验', base: 0.035 },
    { k: 'gold',    name: '金币', base: 0.07 }
  ];
  // 传奇特效池：史诗 60% 概率 1 条，传说必带 1 条 + 40% 概率第 2 条
  const ITEM_FX = [
    { id: 'double', name: '连击', desc: '普攻有 10% 概率追加一次 50% 伤害', color: '#ffd166' },
    { id: 'burn',   name: '灼烧', desc: '攻击有 50% 概率点燃目标（3 秒灼烧）', color: '#ff8c42' },
    { id: 'stun',   name: '震慑', desc: '攻击有 6% 概率眩晕目标 1 秒', color: '#9fd0ff' },
    { id: 'exec',   name: '斩杀', desc: '对生命低于 30% 的敌人伤害 +25%', color: '#ef8f84' },
    { id: 'vamp',   name: '嗜魂', desc: '击杀回复 2% 最大生命', color: '#b26fd4' },
    { id: 'cdr',    name: '专注', desc: '技能触发率 +25%', color: '#6aa86a' },
    { id: 'thorns', name: '荆棘甲', desc: '受击反弹 8% 伤害', color: '#8fbf7a' },
    { id: 'greed',  name: '贪婪', desc: '击杀金币 +15%', color: '#e0af4c' },
    { id: 'sage',   name: '博学', desc: '击杀经验 +15%', color: '#5b8fc9' },
    /* v2.2 新传奇特效（让暗金与词条组合更有记忆点） */
    { id: 'chain',    name: '连锁闪电', desc: '攻击有 25% 概率对至多 2 个敌人追加 120% 攻击的闪电伤害', color: '#7fd8ff' },
    { id: 'nova',     name: '冰霜新星', desc: '击杀敌人时有 20% 概率冻结其余敌人 1.5 秒', color: '#8fd0e8' },
    { id: 'overload', name: '超载核心', desc: '职业技能触发时伤害 +40%', color: '#ff7a59' },
    { id: 'echo',     name: '回响', desc: '普攻有 12% 概率造成 1.8 倍伤害', color: '#c9a6ff' },
    { id: 'aegis',    name: '能量护盾', desc: '每 10 秒获得 15% 最大生命的护盾', color: '#9fe0ff' }
  ];
  const ITEM_FX_MAP = {};
  ITEM_FX.forEach(function (f) { ITEM_FX_MAP[f.id] = f; });

  /* ── v2.2 暗金装备（独特装备）：固定名字 + 固定特效 + 额外加成，首领 / 精英 / 深渊掉落 ── */
  const UNIQUES = [
    { id: 'u_starfall', slot: 'weapon',  base: 1, name: '「星陨」等离子斩舰刀', fx: ['chain', 'overload'], desc: '连锁闪电 + 超载核心', bonus: { atk: 0.10 } },
    { id: 'u_chainaxe', slot: 'weapon',  base: 2, name: '「雷狱」链式电磁斧', fx: ['chain', 'burn'], desc: '连锁闪电 + 灼烧', bonus: { atk: 0.08, critDmg: 0.10 } },
    { id: 'u_aegis',    slot: 'armor',   base: 1, name: '「壁垒」零式动力装甲', fx: ['aegis', 'thorns'], desc: '能量护盾 + 荆棘甲', bonus: { hp: 0.10, def: 0.15 } },
    { id: 'u_bastion',  slot: 'armor',   base: 2, name: '「不朽」相位壁垒甲', fx: ['thorns', 'aegis', 'vamp'], desc: '荆棘甲 + 能量护盾 + 嗜魂', bonus: { hp: 0.12, def: 0.12 } },
    { id: 'u_echo',     slot: 'gloves',  base: 1, name: '「回响」相位打击手甲', fx: ['echo', 'double'], desc: '回响 + 连击', bonus: { atk: 0.08 } },
    { id: 'u_nova',     slot: 'trinket', base: 2, name: '「霜寂」低温核心', fx: ['nova', 'stun'], desc: '冰霜新星 + 震慑', bonus: { crit: 0.03 } },
    { id: 'u_vamp',     slot: 'necklace',base: 1, name: '「血噬」纳米再生环', fx: ['vamp', 'exec'], desc: '嗜魂 + 斩杀', bonus: { ls: 0.01 } },
    { id: 'u_photon',   slot: 'cloak',   base: 1, name: '「幻影」光学隐匿斗篷', fx: ['aegis', 'echo'], desc: '能量护盾 + 回响', bonus: { hp: 0.06, as: 0.04 } },
    { id: 'u_overload', slot: 'belt',    base: 2, name: '「聚变」超导束带', fx: ['overload', 'cdr'], desc: '超载核心 + 专注', bonus: { hp: 0.06, atk: 0.05 } },
    { id: 'u_greed',    slot: 'boots',   base: 2, name: '「掠星」跃迁战靴', fx: ['greed', 'sage'], desc: '贪婪 + 博学', bonus: { as: 0.04, drop: 0.03 } }
  ];
  const UNIQUE_MAP = {};
  UNIQUES.forEach(function (u) { UNIQUE_MAP[u.id] = u; });

  /* ── v2.2 符文之语：3 孔传说装备镶满对应符文（顺序不限）自动激活 ── */
  const RUNE_WORDS = [
    { id: 'rw_berserk', name: '狂战之魂', runes: ['atk', 'atk', 'crit'],       desc: '攻击 +10%，暴击伤害 +20%', bonus: { atk: 0.10, critDmg: 0.20 }, score: 600 },
    { id: 'rw_bastion', name: '不朽壁垒', runes: ['def', 'def', 'hp'],         desc: '生命 +12%，护甲 +20%', bonus: { hp: 0.12, def: 0.20 }, score: 600 },
    { id: 'rw_gale',    name: '疾风之影', runes: ['as', 'as', 'crit'],         desc: '攻速 +10%，并获得「连击」特效', bonus: { as: 0.10 }, fx: ['double'], score: 700 },
    { id: 'rw_blood',   name: '噬血魔刃', runes: ['atk', 'critDmg', 'ls'],     desc: '吸血 +2%，并获得「嗜魂」特效', bonus: { ls: 0.02 }, fx: ['vamp'], score: 700 },
    { id: 'rw_scholar', name: '星界学者', runes: ['xp', 'xp', 'gold'],         desc: '经验 +15%，金币 +15%', bonus: { xp: 0.15, gold: 0.15 }, score: 500 },
    { id: 'rw_raider',  name: '掠夺者',   runes: ['drop', 'drop', 'gold'],     desc: '掉率 +10%，金币 +15%', bonus: { drop: 0.10, gold: 0.15 }, score: 500 },
    { id: 'rw_thorns',  name: '荆棘守卫', runes: ['def', 'hp', 'ls'],          desc: '护甲 +15%，并获得「荆棘甲」特效', bonus: { def: 0.15 }, fx: ['thorns'], score: 650 },
    { id: 'rw_master',  name: '连击大师', runes: ['as', 'crit', 'critDmg'],    desc: '暴击 +3%，并获得「连击」特效', bonus: { crit: 0.03 }, fx: ['double'], score: 650 }
  ];
  const RUNE_WORD_MAP = {};
  function runeKeySig(keys) { return keys.slice().sort().join('+'); }
  RUNE_WORDS.forEach(function (w) { w.sig = runeKeySig(w.runes); RUNE_WORD_MAP[w.id] = w; });
  // v2.5 符文合成金币函数化：150 + 6 × 角色等级（见 runeCombineCost），原 RUNE_COMBINE_COST = 300

  const EVENT_TITLE = { supply: '废弃补给舱', merchant: '流浪商人', rift: '不稳定裂隙', shard: '数据残片' };

  function runeName(rn) {
    if (!rn) return '';
    return RARITY_LABEL[rn.r] + (STAT_LABEL[rn.k] || rn.k) + '符文';
  }

  function sanitizeRune(rn) {
    if (!rn || typeof rn !== 'object') return null;
    if (STAT_LABEL[rn.k] === undefined) return null;
    const v = num(rn.v, NaN);
    if (!isFinite(v) || v <= 0) return null;
    return {
      id: Math.max(0, Math.floor(num(rn.id, 0))),
      k: rn.k,
      r: intIn(rn.r, 0, 4, 0),
      ilvl: Math.max(1, Math.round(num(rn.ilvl, 1))),
      v: v
    };
  }

  function makeRune(ilvl, rarityBonus, forceR) {
    ilvl = Math.max(1, Math.round(ilvl));
    const r = (typeof forceR === 'number') ? forceR : rollRarity(rarityBonus || 0);
    const def = RUNE_STATS[Math.floor(Math.random() * RUNE_STATS.length)];
    const mul = 1 + 0.4 * r;
    let v;
    if (def.k === 'atk') v = round(def.base * baseAtk(ilvl) * mul);
    else if (def.k === 'hp') v = round(def.base * baseHp(ilvl) * mul);
    else if (def.k === 'def') v = round(def.base * baseDef(ilvl) * mul);
    else v = round(def.base * mul);
    return { id: 0, k: def.k, r: r, ilvl: ilvl, v: v };
  }

  function rollItemFx(r) {
    const out = [];
    if (r < 3) return out;
    const pool = ITEM_FX.map(function (f) { return f.id; });
    if (r === 3) {
      if (Math.random() < 0.6) out.push(pool[Math.floor(Math.random() * pool.length)]);
    } else {
      const i = Math.floor(Math.random() * pool.length);
      out.push(pool[i]);
      pool.splice(i, 1);
      if (Math.random() < 0.4) out.push(pool[Math.floor(Math.random() * pool.length)]);
    }
    return out;
  }

  function itemScore(st) {
    return (st.atk || 0) * 4 + (st.hp || 0) * 0.25 + (st.def || 0) * 2.5
      + (st.crit || 0) * 900 + (st.critDmg || 0) * 120 + (st.as || 0) * 700
      + (st.ls || 0) * 500 + (st.drop || 0) * 60 + (st.xp || 0) * 60 + (st.gold || 0) * 40;
  }

  // 强化后的实际属性/评分（每级 +12%）+ v1.1 已镶嵌符文的属性（直接相加，不受强化倍率影响）
  function effStats(it) {
    const k = 1 + UP_STEP * (it.up || 0);
    const o = {};
    for (const key in it.stats) o[key] = it.stats[key] * k;
    if (Array.isArray(it.runes)) {
      for (let i = 0; i < it.runes.length; i++) {
        const rn = it.runes[i];
        if (rn && typeof rn.v === 'number') o[rn.k] = (o[rn.k] || 0) + rn.v;
      }
    }
    return o;
  }
  function effScore(it) {
    let sc = itemScore(effStats(it));
    const rw = runewordOf(it);
    if (rw) sc += rw.score || 0;
    if (it && it.unique) sc += 400;   // 暗金额外加成折算的固定评分
    return sc;
  }

  function rollRarity(bonus) {
    const w = [58, 26, 11, 4, 1];
    if (bonus) { w[1] += 6 * bonus; w[2] += 4 * bonus; w[3] += 1.8 * bonus; w[4] += 0.5 * bonus; }
    let total = 0;
    for (let i = 0; i < w.length; i++) total += w[i];
    let r = Math.random() * total;
    for (let i = 0; i < w.length; i++) { r -= w[i]; if (r <= 0) return i; }
    return 0;
  }

  // v1.2：把随机词条抽成独立函数，重铸时只重摇词条、保留品质/装等/强化/孔位/符文/特效
  function rollItemStats(slot, ilvl, r) {
    const R = RARITIES[r];
    const st = {};
    if (slot === 'weapon') {
      st.atk = round(0.24 * baseAtk(ilvl) * R.mult);
    } else if (slot === 'armor') {
      st.hp = round(0.12 * baseHp(ilvl) * R.mult);
      st.def = round(0.30 * baseDef(ilvl) * R.mult);
    } else if (slot === 'gloves') {
      st.atk = round(0.13 * baseAtk(ilvl) * R.mult);
    } else if (slot === 'cloak') {
      st.hp = round(0.07 * baseHp(ilvl) * R.mult);
      st.def = round(0.14 * baseDef(ilvl) * R.mult);
    } else if (slot === 'belt') {
      st.hp = round(0.08 * baseHp(ilvl) * R.mult);
      st.def = round(0.10 * baseDef(ilvl) * R.mult);
    } else if (slot === 'necklace') {
      const mains = [
        ['crit',    0.0016 * ilvl * R.mult],
        ['critDmg', 0.0030 * ilvl * R.mult],
        ['drop',    0.0020 * ilvl * R.mult]
      ];
      const pick = mains[Math.floor(Math.random() * mains.length)];
      st[pick[0]] = round(pick[1]);
    } else if (slot === 'boots') {
      const mains = [
        ['as',   0.0018 * ilvl * R.mult],
        ['drop', 0.0020 * ilvl * R.mult],
        ['gold', 0.0026 * ilvl * R.mult]
      ];
      const pick = mains[Math.floor(Math.random() * mains.length)];
      st[pick[0]] = round(pick[1]);
    } else {
      const mains = [
        ['crit',    0.0035 * ilvl * R.mult],
        ['as',      0.0028 * ilvl * R.mult],
        ['ls',      0.0008 * ilvl * R.mult],
        ['drop',    0.0030 * ilvl * R.mult],
        ['xp',      0.0030 * ilvl * R.mult],
        ['gold',    0.0040 * ilvl * R.mult]
      ];
      const pick = mains[Math.floor(Math.random() * mains.length)];
      st[pick[0]] = round(pick[1]);
    }
    const pool = AFFIXES.slice();
    for (let i = 0; i < R.affixes; i++) {
      const idx = Math.floor(Math.random() * pool.length);
      const af = pool.splice(idx, 1)[0];
      st[af.k] = round((st[af.k] || 0) + af.v(ilvl));
    }
    return st;
  }

  function makeItem(slot, ilvl, rarityBonus, forceR) {
    ilvl = Math.max(1, Math.round(ilvl));
    const r = (typeof forceR === 'number') ? forceR : rollRarity(rarityBonus || 0);
    const st = rollItemStats(slot, ilvl, r);
    const base = ITEM_NAMES[slot][Math.floor(Math.random() * ITEM_NAMES[slot].length)];
    const socks = SOCKETS_BY_R[r] || 0;
    const runes = [];
    for (let i = 0; i < socks; i++) runes.push(null);
    return {
      uid: 0, slot: slot, name: RARITY_PREFIX[r] + base, ilvl: ilvl, r: r, up: 0, stats: st,
      score: itemScore(st), sockets: socks, runes: runes, fx: rollItemFx(r), lock: false
    };
  }

  /* ── v2.2 暗金装备生成 / 保底高品质装备 / 战利品滚动条 ── */
  function makeUnique(id, ilvl) {
    const u = UNIQUE_MAP[id];
    if (!u) return null;
    ilvl = Math.max(1, Math.round(ilvl || 1));
    const it = makeItem(u.slot, ilvl, 0, 4);
    it.name = u.name;
    it.unique = u.id;
    it.artBase = u.base || 1;
    it.fx = u.fx.slice(0, 3);
    it.lock = false;
    it.score = effScore(it);
    return it;
  }

  function grantUnique(state, ilvl, forceId) {
    const id = forceId || UNIQUES[Math.floor(Math.random() * UNIQUES.length)].id;
    const it = makeUnique(id, ilvl);
    if (!it) return null;
    if (state.pity) state.pity.unique = 0;
    equipOrMelt(state, it);
    return it;
  }

  // 保底至少 minR 品质的装备（首领 5 杀 / 精英必掉用）
  function makeItemGuaranteed(slot, ilvl, minR, fortune) {
    let it = makeItem(slot, ilvl, (fortune || 0) * 2 + 2);
    if (it.r < minR) {
      const jump = minR < 4 && Math.random() < 0.12 ? 1 : 0;
      it = makeItem(slot, ilvl, 0, Math.min(4, minR + jump));
    }
    return it;
  }

  // 战利品滚动条：只记录「值得看一眼」的掉落（史诗以上 / 暗金 / 新图鉴 / 强于当前装备），由 UI 弹出横幅
  // v2.7：upgrade = 相对当前已装备的评分差（>0 表示更强），source = 来源（drop / craft / combine）
  function pushLoot(state, item, isNew, where, upgrade, source) {
    if (!Array.isArray(state.lootFeed)) state.lootFeed = [];
    state.lootSeq = (state.lootSeq || 0) + 1;
    state.lootFeed.push({
      seq: state.lootSeq, name: item.name, slot: item.slot, r: item.r, ilvl: item.ilvl,
      unique: item.unique || null, fx: (item.fx || []).slice(0, 3), isNew: !!isNew,
      where: where || 'bag', uid: item.uid || 0,
      upgrade: Math.max(0, Math.round(upgrade || 0)), source: source || 'drop'
    });
    if (state.lootFeed.length > 8) state.lootFeed.splice(0, state.lootFeed.length - 8);
  }

  /* ================================ 状态 ================================ */

  function newGame(clsId) {
    const state = {
      v: SAVE_VERSION,
      cls: CLASSES[clsId] ? clsId : 'warrior',
      hero: { level: 1, xp: 0, hp: 0, gold: 0, marks: 0, prestiges: 0, points: 0 },
      activity: { type: 'combat', zone: 0, gather: 'wood' },
      difficulty: 'normal',
      threat: 0,                 // v2.2 威胁等级 0..10（难度细分）
      // v1.0 阶段解锁：每个难度下已通关的区域（BOSS 击败）记录 { normal:{0:true}, hard:{}, hell:{}, nightmare:{} }
      clears: (function () { const o = {}; DIFFICULTY_IDS.forEach(function (id) { o[id] = {}; }); return o; })(),
      // v2.5 每难度独立转生计数（关卡墙按当前难度读取；hero.prestiges 仍为全局累计）
      prestigeByDiff: (function () { const o = {}; DIFFICULTY_IDS.forEach(function (id) { o[id] = 0; }); return o; })(),
      // v2.5 每难度 × 每区域 首领首杀记录（首杀 +2 研究点）
      bossFirst: (function () { const o = {}; DIFFICULTY_IDS.forEach(function (id) { o[id] = {}; }); return o; })(),
      // v1.2 核心神殿充能（永久加成，转生保留）
      shrine: { lv: 0, xp: 0, offers: 0 },
      // v2.2 深渊裂隙（无尽层数 + 星核 + 深渊祝福，转生保留）
      abyss: { floor: 1, best: 0, cores: 0, blessing: { atk: 0, hp: 0, drop: 0 } },
      pity: { unique: 0, leg: 0, legendary: 0 },   // v2.5 新增 legendary：25 个首领必掉传说
      event: null,
      lootFeed: [],
      lootSeq: 0,
      gear: emptyGear(),
      inv: { wood: 0, ore: 0, herb: 0, potion: 5, dust: 0 },
      skills: {
        wood: { lv: 1, xp: 0 }, ore: { lv: 1, xp: 0 }, herb: { lv: 1, xp: 0 },
        forge: { lv: 1, xp: 0 }, alch: { lv: 1, xp: 0 }
      },
      talents: {},
      goldCores: 0,        // v2.5 金币熔铸星核：本次转生已熔铸次数（转生重置，每次限 20 次）
      lastPrestigeGain: 0, // v2.5 上次转生获得的印记（用于誓约页转生时机提示）
      techPts: 0,          // v2.3 科技树研究点（转生保留）
      tech: {},            // v2.3 科技树节点等级
      codex: { monsters: {}, items: 0, itemNames: {} },
      records: { kills: 0, bosses: 0, deaths: 0, items: 0, goldEarned: 0, bestDps: 0, time: 0, maxLevel: 1, melted: 0, waves: 0, salvaged: 0, reforged: 0, abyssBest: 0 },
      combat: { monster: null, monsters: [], waveSize: 0, killCount: 0, waveDone: false, atkT: 0, mAtkT: 0, revive: 0, dpsShow: 0, dmgAcc: 0, winDmg: 0, winT: 0, hitSeq: 0, lastHitAt: -99, procSeq: 0, procType: '', procAt: -99, lastHitDmg: 0, lastCrit: false, lastProc: '', lastAoe: 0, odCd: 0, odT: 0, odSeq: 0, shield: 0, aegisT: 0, barT: 0, eventT: 0, chainProc: 0 },
      bag: [],
      nextUid: 1,
      runes: [],        // v1.1 符文背包（未镶嵌的符文）
      nextRune: 1,
      gatherT: 0,
      autoPot: true,
      autoEquip: true,
      autoMelt: false,
      autoMeltR: 1,         // v1.2 自动熔解品质上限（0 仅普通 / 1 普通+精良 / 2 +稀有 / 3 +史诗）
      autoAdvance: false,   // v0.8：升级后自动前往新关卡/新地图（默认关，玩家主动开启）
      autoCombine: false,   // v1.2 自动三合一
      autoRuneCombine: true, // v2.4 自动符文合成（3 同品质 → 1 高一档；默认开启，可关闭）
      autoBuyPot: false,    // v1.2 自动补药（金币购买）
      log: []
    };
    TALENTS.forEach(t => { state.talents[t.id] = 0; });
    TECH.forEach(t => { state.tech[t.id] = 0; });
    state.hero.hp = stats(state).hp;
    return state;
  }

  function num(v, d) { return (typeof v === 'number' && isFinite(v)) ? v : d; }
  function intIn(v, lo, hi, d) { v = Math.floor(num(v, d)); return Math.max(lo, Math.min(hi, v)); }

  // 单件装备清洗：非法字段回退到安全值，评分一律重算（不信任存档里的 score）
  function sanitizeItem(it) {
    if (!it || typeof it !== 'object') return null;
    if (SLOTS.indexOf(it.slot) < 0) return null;
    const uniq = (typeof it.unique === 'string' && UNIQUE_MAP[it.unique] && UNIQUE_MAP[it.unique].slot === it.slot) ? it.unique : null;
    const r = uniq ? 4 : intIn(it.r, 0, RARITIES.length - 1, 0);
    const st = {};
    if (it.stats && typeof it.stats === 'object') {
      for (const k in it.stats) if (STAT_LABEL[k] !== undefined && typeof it.stats[k] === 'number' && isFinite(it.stats[k])) st[k] = it.stats[k];
    }
    if (!Object.keys(st).length) return null;
    const out = {
      uid: Math.max(0, Math.floor(num(it.uid, 0))),
      slot: it.slot,
      name: uniq ? UNIQUE_MAP[uniq].name : (typeof it.name === 'string' && it.name ? it.name : (RARITY_PREFIX[r] + ITEM_NAMES[it.slot][0])),
      ilvl: Math.max(1, Math.round(num(it.ilvl, 1))),
      r: r,
      up: intIn(it.up, 0, UP_MAX, 0),
      stats: st,
      unique: uniq,
      artBase: uniq ? intIn(it.artBase, 1, 9, UNIQUE_MAP[uniq].base || 1) : 0
    };
    // v1.1：孔位数由品质决定（旧存档自动按品质补齐空孔）；符文逐孔清洗；传奇特效白名单；锁定标记
    const socks = SOCKETS_BY_R[r] || 0;
    out.sockets = socks;
    out.runes = [];
    for (let i = 0; i < socks; i++) out.runes.push(sanitizeRune(Array.isArray(it.runes) ? it.runes[i] : null));
    out.fx = [];
    if (Array.isArray(it.fx)) {
      for (let i = 0; i < it.fx.length && out.fx.length < 3; i++) {
        if (ITEM_FX_MAP[it.fx[i]] && out.fx.indexOf(it.fx[i]) < 0) out.fx.push(it.fx[i]);
      }
    }
    if (uniq && !out.fx.length) out.fx = UNIQUE_MAP[uniq].fx.slice(0, 3);
    out.lock = !!it.lock;
    out.score = effScore(out);
    return out;
  }

  function sanitizeMonster(m) {
    if (!m || typeof m !== 'object') return null;
    const maxHp = Math.max(1, num(m.maxHp, 1));
    const mm = {
      name: typeof m.name === 'string' && m.name ? m.name : '???',
      lvl: intIn(m.lvl, 1, 9999, 1),
      boss: !!m.boss,
      maxHp: maxHp,
      hp: Math.max(1, Math.min(maxHp, num(m.hp, maxHp))),
      atk: Math.max(0, num(m.atk, 0)),
      def: Math.max(0, num(m.def, 0)),
      as: Math.max(0.1, Math.min(10, num(m.as, 1))),
      xp: Math.max(0, num(m.xp, 0)),
      gold: Math.max(0, num(m.gold, 0)),
      stun: Math.max(0, num(m.stun, 0)),
      burn: Math.max(0, num(m.burn, 0)),
      burnDmg: Math.max(0, num(m.burnDmg, 0)),
      elite: !!m.elite,
      baseName: typeof m.baseName === 'string' && m.baseName ? m.baseName : (typeof m.name === 'string' ? m.name.replace(/^精英·/, '') : '???'),
      wall: m.wall !== false,
      rift: !!m.rift
    };
    return mm;
  }

  /* hydrate：兼容 v1 旧存档，逐字段清洗，保证任何输入都不会让模拟进入 NaN/越界状态 */
  function hydrate(obj) {
    if (!obj || typeof obj !== 'object') return newGame('warrior');
    const clsId = CLASSES[obj.cls] ? obj.cls : 'warrior';
    const base = newGame(clsId);
    // 注意：Object.assign(base, obj) 返回的就是 base 本身，之后任何 out.x = ... 都会覆盖 base.x；
    // 所以先拍一份默认值快照，下面所有合并都以快照为准。
    const defaults = {
      hero: Object.assign({}, base.hero),
      activity: Object.assign({}, base.activity),
      inv: Object.assign({}, base.inv),
      skills: JSON.parse(JSON.stringify(base.skills)),
      records: Object.assign({}, base.records),
      combat: Object.assign({}, base.combat)
    };
    const out = Object.assign(base, obj);
    out.cls = clsId;
    out.v = SAVE_VERSION;

    // 英雄
    out.hero = Object.assign({}, defaults.hero, obj.hero || {});
    out.hero.level = intIn(out.hero.level, 1, 9999, 1);
    out.hero.xp = Math.max(0, num(out.hero.xp, 0));
    out.hero.gold = Math.max(0, num(out.hero.gold, 0));
    out.hero.marks = Math.max(0, Math.floor(num(out.hero.marks, 0)));
    out.hero.prestiges = Math.max(0, Math.floor(num(out.hero.prestiges, 0)));
    out.hero.points = Math.max(0, Math.floor(num(out.hero.points, 0)));

    // 当前活动
    out.activity = Object.assign({}, defaults.activity, obj.activity || {});
    out.activity.zone = intIn(out.activity.zone, 0, ZONES.length - 1, 0);
    if (!GATHER[out.activity.gather]) out.activity.gather = 'wood';
    if (out.activity.type !== 'combat' && out.activity.type !== 'gather' && out.activity.type !== 'abyss') out.activity.type = 'combat';

    // 阶段解锁进度（v1.0）：每个难度下已击败区域 BOSS 的记录
    out.clears = {};
    DIFFICULTY_IDS.forEach(function (did) { out.clears[did] = {}; });
    const ocl = (obj.clears && typeof obj.clears === 'object') ? obj.clears : {};
    DIFFICULTY_IDS.forEach(function (did) {
      const src = (ocl[did] && typeof ocl[did] === 'object') ? ocl[did] : {};
      for (const zk in src) {
        const zi = parseInt(zk, 10);
        if (zi >= 0 && zi < ZONES.length && src[zk]) out.clears[did][zi] = true;
      }
    });

    // v2.5 每难度独立转生计数 + 首领首杀记录（旧存档补齐；已通关区域视为已首杀，避免重复发点）
    out.prestigeByDiff = {};
    const opd = (obj.prestigeByDiff && typeof obj.prestigeByDiff === 'object') ? obj.prestigeByDiff : null;
    DIFFICULTY_IDS.forEach(function (did) {
      out.prestigeByDiff[did] = opd ? Math.max(0, Math.floor(num(opd[did], 0))) : 0;
    });
    out.bossFirst = {};
    DIFFICULTY_IDS.forEach(function (did) { out.bossFirst[did] = {}; });
    const obf = (obj.bossFirst && typeof obj.bossFirst === 'object') ? obj.bossFirst : {};
    DIFFICULTY_IDS.forEach(function (did) {
      const src = (obf[did] && typeof obf[did] === 'object') ? obf[did] : {};
      for (const zk in src) {
        const zi = parseInt(zk, 10);
        if (zi >= 0 && zi < ZONES.length && src[zk]) out.bossFirst[did][zi] = true;
      }
      for (const zk2 in out.clears[did]) if (out.clears[did][zk2]) out.bossFirst[did][zk2] = true;
    });

    // v1.2 核心神殿充能（旧存档补默认 0 级；脏数据收口）
    const osh = (obj.shrine && typeof obj.shrine === 'object') ? obj.shrine : {};
    const shLv = intIn(osh.lv, 0, SHRINE_MAX, 0);
    out.shrine = {
      lv: shLv,
      xp: shLv >= SHRINE_MAX ? 0 : Math.min(Math.max(0, num(osh.xp, 0)), shrineNeed(shLv) - 1),
      offers: Math.max(0, Math.floor(num(osh.offers, 0)))
    };

    // v2.3 科技树（转生保留）：旧存档补齐 0 级 / 0 研究点，脏数据收口
    out.techPts = Math.max(0, Math.floor(num(obj.techPts, 0)));
    out.tech = {};
    const oth = (obj.tech && typeof obj.tech === 'object') ? obj.tech : {};
    TECH.forEach(function (t) { out.tech[t.id] = intIn(oth[t.id], 0, t.max, 0); });

    // v2.2 威胁等级 / 深渊裂隙 / 保底 / 事件 / 战利品滚动条
    out.threat = intIn(obj.threat, 0, THREAT_MAX, 0);
    const oab = (obj.abyss && typeof obj.abyss === 'object') ? obj.abyss : {};
    const obless = (oab.blessing && typeof oab.blessing === 'object') ? oab.blessing : {};
    const blessMax = abyssBlessMax(out);
    out.abyss = {
      floor: intIn(oab.floor, 1, 1000000000, 1),
      best: Math.max(0, Math.floor(num(oab.best, 0))),
      cores: Math.max(0, Math.floor(num(oab.cores, 0))),
      blessing: {
        atk: intIn(obless.atk, 0, blessMax, 0),
        hp: intIn(obless.hp, 0, blessMax, 0),
        drop: intIn(obless.drop, 0, blessMax, 0)
      }
    };
    if (out.abyss.best < out.abyss.floor) out.abyss.best = out.abyss.floor;
    out.pity = {
      unique: intIn(obj.pity && obj.pity.unique, 0, UNIQUE_PITY, 0),
      leg: intIn(obj.pity && obj.pity.leg, 0, 4, 0),
      legendary: intIn(obj.pity && obj.pity.legendary, 0, LEGENDARY_PITY - 1, 0)
    };
    // 未解锁深渊的旧存档若停在 abyss 活动，退回战斗
    if (out.activity.type === 'abyss' && !abyssUnlocked(out)) out.activity.type = 'combat';
    out.event = null;
    if (obj.event && typeof obj.event === 'object' && EVENT_TITLE[obj.event.id]) {
      out.event = {
        id: obj.event.id,
        ttl: Math.max(1, Math.min(EVENT_TTL, num(obj.event.ttl, EVENT_TTL))),
        cost: Math.max(0, Math.round(num(obj.event.cost, 0))),
        gold: Math.max(0, Math.round(num(obj.event.gold, 0)))
      };
    }
    out.lootFeed = [];
    if (Array.isArray(obj.lootFeed)) {
      for (let i = 0; i < obj.lootFeed.length && out.lootFeed.length < 8; i++) {
        const e = obj.lootFeed[i];
        if (!e || typeof e !== 'object' || typeof e.name !== 'string') continue;
        out.lootFeed.push({
          seq: Math.max(0, Math.floor(num(e.seq, 0))),
          name: e.name,
          slot: SLOTS.indexOf(e.slot) >= 0 ? e.slot : 'weapon',
          r: intIn(e.r, 0, 4, 0),
          ilvl: Math.max(1, Math.round(num(e.ilvl, 1))),
          unique: (typeof e.unique === 'string' && UNIQUE_MAP[e.unique]) ? e.unique : null,
          fx: Array.isArray(e.fx) ? e.fx.filter(function (x) { return ITEM_FX_MAP[x]; }).slice(0, 3) : [],
          isNew: !!e.isNew,
          where: e.where === 'equip' ? 'equip' : 'bag',
          uid: Math.max(0, Math.floor(num(e.uid, 0))),
          upgrade: Math.max(0, Math.floor(num(e.upgrade, 0))),
          source: (e.source === 'craft' || e.source === 'combine') ? e.source : 'drop'
        });
      }
    }
    out.lootSeq = Math.max(Math.floor(num(obj.lootSeq, 0)), out.lootFeed.reduce(function (a, e) { return Math.max(a, e.seq); }, 0));

    // 难度（v0.6）：非法值回退普通；已选难度若未解锁也回退普通
    if (DIFFICULTY_IDS.indexOf(out.difficulty) < 0) out.difficulty = 'normal';
    if (!difficultyUnlocked(out, out.difficulty)) out.difficulty = 'normal';
    // v2.5 旧存档（无 prestigeByDiff）：把累计转生归到当前难度，保证关卡墙进度不倒退
    if (!opd && out.hero.prestiges > 0) out.prestigeByDiff[out.difficulty] = out.hero.prestiges;

    // 装备（v0.5：8 个部位；旧存档缺失的新部位补 null）
    out.gear = emptyGear();
    const og = (obj.gear && typeof obj.gear === 'object') ? obj.gear : {};
    SLOTS.forEach(function (slot) {
      const it = sanitizeItem(og[slot]);
      if (it && it.slot === slot) out.gear[slot] = it;
    });

    // 材料（v1.2：新增纳米尘 dust）
    out.inv = { wood: 0, ore: 0, herb: 0, potion: 0, dust: 0 };
    const oi = (obj.inv && typeof obj.inv === 'object') ? obj.inv : {};
    for (const k in out.inv) out.inv[k] = Math.max(0, num(oi[k], defaults.inv[k] || 0));

    // 生活技能
    out.skills = {};
    const osk = (obj.skills && typeof obj.skills === 'object') ? obj.skills : {};
    for (const k in defaults.skills) {
      const s0 = (osk[k] && typeof osk[k] === 'object') ? osk[k] : {};
      out.skills[k] = { lv: intIn(s0.lv, 1, 999, 1), xp: Math.max(0, num(s0.xp, 0)) };
    }

    // 天赋
    out.talents = {};
    const ot = (obj.talents && typeof obj.talents === 'object') ? obj.talents : {};
    TALENTS.forEach(function (t) { out.talents[t.id] = intIn(ot[t.id], 0, t.max, 0); });

    // 图鉴（v2.2：itemNames 记录已发现过的装备名，用于「新图鉴」提示与暗金图鉴）
    out.codex = { monsters: {}, items: 0, itemNames: {} };
    const ocm = (obj.codex && obj.codex.monsters && typeof obj.codex.monsters === 'object') ? obj.codex.monsters : {};
    for (const name in ocm) {
      const m = (ocm[name] && typeof ocm[name] === 'object') ? ocm[name] : {};
      out.codex.monsters[name] = {
        kills: Math.max(0, Math.floor(num(m.kills, 0))),
        lvl: Math.max(1, Math.round(num(m.lvl, 1))),
        boss: !!m.boss
      };
    }
    const oin = (obj.codex && obj.codex.itemNames && typeof obj.codex.itemNames === 'object') ? obj.codex.itemNames : {};
    for (const nm in oin) if (oin[nm] && typeof nm === 'string') out.codex.itemNames[nm] = 1;
    out.codex.items = Object.keys(out.codex.itemNames).length;

    // 生涯纪录
    out.records = Object.assign({}, defaults.records, obj.records || {});
    ['kills', 'bosses', 'deaths', 'items', 'goldEarned', 'bestDps', 'time', 'melted', 'waves', 'salvaged', 'reforged', 'abyssBest'].forEach(function (k) {
      out.records[k] = Math.max(0, num(out.records[k], 0));
    });
    out.records.maxLevel = intIn(out.records.maxLevel, 1, 9999, 1);

    // 背包（上限截断 + uid 去重）
    const bag = [];
    const usedUid = {};
    if (Array.isArray(obj.bag)) {
      const bagMax = bagCap(out);
      for (let i = 0; i < obj.bag.length && bag.length < bagMax; i++) {
        const it = sanitizeItem(obj.bag[i]);
        if (it) bag.push(it);
      }
    }
    let nextUid = Math.max(1, Math.floor(num(obj.nextUid, 1)));
    SLOTS.forEach(function (s) { const it = out.gear[s]; if (it && it.uid >= nextUid) nextUid = it.uid + 1; });
    bag.forEach(function (it) { if (it.uid >= nextUid) nextUid = it.uid + 1; });
    SLOTS.forEach(function (s) {
      const it = out.gear[s];
      if (!it) return;
      if (!it.uid || usedUid[it.uid]) it.uid = nextUid++;
      usedUid[it.uid] = 1;
    });
    bag.forEach(function (it) {
      if (!it.uid || usedUid[it.uid]) it.uid = nextUid++;
      usedUid[it.uid] = 1;
    });
    out.bag = bag;
    out.nextUid = nextUid;

    // v1.1 符文背包（清洗 + 上限 + id 去重）
    out.runes = [];
    if (Array.isArray(obj.runes)) {
      for (let i = 0; i < obj.runes.length && out.runes.length < RUNE_CAP; i++) {
        const rn = sanitizeRune(obj.runes[i]);
        if (rn) out.runes.push(rn);
      }
    }
    let nextRune = Math.max(1, Math.floor(num(obj.nextRune, 1)));
    out.runes.forEach(function (rn) { if (rn.id >= nextRune) nextRune = rn.id + 1; });
    const usedRune = {};
    out.runes.forEach(function (rn) { if (!rn.id || usedRune[rn.id]) rn.id = nextRune++; usedRune[rn.id] = 1; });
    out.nextRune = nextRune;

    // 战斗
    out.combat = Object.assign({}, defaults.combat, obj.combat || {});
    const c = out.combat;
    c.revive = Math.max(0, num(c.revive, 0));
    c.killCount = Math.max(0, Math.floor(num(c.killCount, 0)));
    c.waveDone = !!c.waveDone;
    c.atkT = Math.max(0, num(c.atkT, 0));
    c.mAtkT = Math.max(0, num(c.mAtkT, 0));
    c.dpsShow = Math.max(0, num(c.dpsShow, 0));
    c.dmgAcc = Math.max(0, num(c.dmgAcc, 0));
    c.winDmg = Math.max(0, num(c.winDmg, 0));
    c.winT = Math.max(0, num(c.winT, 0));
    c.hitSeq = Math.max(0, Math.floor(num(c.hitSeq, 0)));
    c.lastHitAt = num(c.lastHitAt, -99);
    c.procSeq = Math.max(0, Math.floor(num(c.procSeq, 0)));
    c.procType = typeof c.procType === 'string' ? c.procType : '';
    c.procAt = num(c.procAt, -99);
    c.lastHitDmg = Math.max(0, num(c.lastHitDmg, 0));
    c.lastCrit = !!c.lastCrit;
    c.lastProc = typeof c.lastProc === 'string' ? c.lastProc : '';
    c.monster = sanitizeMonster(c.monster);
    // v0.9 群攻波次：旧存档只有 monster，迁移为单怪波次
    c.monsters = Array.isArray(c.monsters) ? c.monsters.slice(0, 8).map(sanitizeMonster).filter(Boolean) : [];
    if (!c.monsters.length && c.monster) c.monsters = [c.monster];
    c.waveSize = intIn(c.waveSize, 0, 8, c.monsters.length);
    c.lastAoe = Math.max(0, Math.floor(num(c.lastAoe, 0)));
    // v2.2 过载 / 护盾 / 事件计时
    c.odCd = Math.max(0, num(c.odCd, 0));
    c.odT = Math.max(0, num(c.odT, 0));
    c.odSeq = Math.max(0, Math.floor(num(c.odSeq, 0)));
    c.shield = Math.max(0, num(c.shield, 0));
    c.aegisT = Math.max(0, num(c.aegisT, 0));
    c.barT = Math.max(0, num(c.barT, 0));
    c.eventT = Math.max(0, num(c.eventT, 0));
    c.chainProc = Math.max(0, Math.floor(num(c.chainProc, 0)));
    if (!c.monsters.length) c.monster = null;

    out.gatherT = Math.max(0, num(obj.gatherT, 0));
    out.autoPot = obj.autoPot !== false;
    out.autoEquip = obj.autoEquip !== false;
    out.autoMelt = !!obj.autoMelt;
    out.autoMeltR = intIn(obj.autoMeltR, 0, 3, 1);
    out.autoAdvance = !!obj.autoAdvance;
    out.autoCombine = !!obj.autoCombine;
    out.autoRuneCombine = obj.autoRuneCombine !== false;   // v2.4 旧存档默认开启自动符文合成
    out.goldCores = intIn(obj.goldCores, 0, GOLD_CORE_LIMIT, 0);   // v2.5 金币熔铸星核次数
    out.lastPrestigeGain = Math.max(0, Math.floor(num(obj.lastPrestigeGain, 0)));   // v2.5 上次转生印记
    out.autoBuyPot = !!obj.autoBuyPot;
    out.log = Array.isArray(obj.log) ? obj.log.filter(function (l) { return l && typeof l.text === 'string'; }).slice(-80).map(function (l) {
      return { t: Math.max(0, num(l.t, 0)), text: l.text, k: typeof l.k === 'string' ? l.k : 'info' };
    }) : [];
    delete out._quiet;

    // 生命值收口：死亡状态保留复活计时；其余非法值拉回满血
    const maxHp = stats(out).hp;
    if (!(out.combat.revive > 0) && !(out.hero.hp > 0)) out.hero.hp = maxHp;
    if (out.hero.hp > maxHp) out.hero.hp = maxHp;
    return out;
  }

  /* ================================ 日志 ================================ */

  function log(state, text, kind) {
    if (state._quiet) return;
    state.log.push({ t: Math.round(state.records.time), text: text, k: kind || 'info' });
    if (state.log.length > 80) state.log.splice(0, state.log.length - 80);
  }

  /* ================================ 成长 ================================ */

  function gainXp(state, amount) {
    const s = stats(state);
    const gain = amount * (1 + s.xp);
    state.hero.xp += gain;
    let lv = state.hero.level;
    let up = 0;
    let need = xpNeed(lv);
    while (state.hero.xp >= need) {
      state.hero.xp -= need;
      lv++; up++;
      state.hero.points += 1;
      need = xpNeed(lv);
    }
    if (up) {
      const before = s.hp;
      state.hero.level = lv;
      const after = stats(state).hp;
      state.hero.hp = Math.min(after, state.hero.hp + (after - before));
      if (lv > state.records.maxLevel) state.records.maxLevel = lv;
      log(state, '↗ 升到 ' + lv + ' 级，获得 ' + up + ' 点天赋', 'level');
      // v0.8：升级后按开关自动前往新解锁区域
      autoAdvanceZone(state);
    }
  }

  function skillXp(state, key, amount) {
    const sk = state.skills[key];
    sk.xp += amount;
    let need = skillXpNeed(sk.lv);
    let up = 0;
    while (sk.xp >= need) {
      sk.xp -= need; sk.lv++; up++; need = skillXpNeed(sk.lv);
    }
    if (up) log(state, SKILLS[key] + ' 升到 ' + sk.lv + ' 级', 'level');
  }

  /* ================================ 难度 / 大地图 / 关卡墙 ================================ */

  function difficultyInfo(id) {
    for (let i = 0; i < DIFFICULTIES.length; i++) if (DIFFICULTIES[i].id === id) return DIFFICULTIES[i];
    return DIFFICULTIES[0];
  }

  // v1.0 阶段解锁：普通默认开放；困难需「普通」下 3 张大地图全部通关；炼狱需「困难」下 3 张大地图全部通关
  function realmCleared(state, realmId, diff) {
    const did = diff || state.difficulty;
    const realm = REALMS.filter(function (r) { return r.id === realmId; })[0];
    if (!realm) return false;
    const cl = (state.clears && state.clears[did]) || {};
    return realm.zones.every(function (i) { return !!cl[i]; });
  }

  function clearedRealmCount(state, diff) {
    const did = diff || state.difficulty;
    return REALMS.filter(function (r) { return realmCleared(state, r.id, did); }).length;
  }

  function difficultyUnlocked(state, id) {
    const idx = DIFFICULTY_IDS.indexOf(id);
    if (idx <= 0) return true;
    // 需要上一档难度下 3 张大地图全部通关
    const prev = DIFFICULTY_IDS[idx - 1];
    return REALMS.every(function (r) { return realmCleared(state, r.id, prev); });
  }

  function setDifficulty(state, id) {
    if (DIFFICULTY_IDS.indexOf(id) < 0 || !difficultyUnlocked(state, id)) return false;
    if (state.difficulty === id) return true;
    state.difficulty = id;
    const c = state.combat;
    c.monster = null; c.monsters = []; c.killCount = 0; c.atkT = 0; c.mAtkT = 0;
    log(state, '⚑ 难度切换为「' + difficultyInfo(id).name + '」', 'level');
    return true;
  }

  /* ── v2.2 威胁等级（难度细分）：0..10，越高怪物越强、收益与掉率越高 ── */
  function threatInfo(state) {
    const lv = Math.max(0, Math.min(THREAT_MAX, (state && state.threat) || 0));
    return { lv: lv, hp: 1 + THREAT_HP * lv, atk: 1 + THREAT_ATK * lv, gain: 1 + THREAT_GAIN * lv, drop: THREAT_DROP * lv };
  }
  function setThreat(state, lv) {
    lv = Math.max(0, Math.min(THREAT_MAX, Math.round(num(lv, 0))));
    if (lv === (state.threat || 0)) return true;
    state.threat = lv;
    const c = state.combat;
    c.monster = null; c.monsters = []; c.killCount = 0; c.atkT = 0; c.mAtkT = 0;
    const th = threatInfo(state);
    log(state, '⚑ 威胁等级调整为 Lv ' + lv + '：怪物 +' + Math.round(THREAT_HP * lv * 100) + '% 生命 / +' + Math.round(THREAT_ATK * lv * 100) + '% 攻击，收益 +' + Math.round(THREAT_GAIN * lv * 100) + '%，掉率 +' + Math.round(THREAT_DROP * lv * 100) + '%', 'level');
    return true;
  }

  /* ── v2.2 深渊裂隙：终局无尽模式（通关万象王庭后解锁） ── */
  function abyssUnlocked(state) {
    for (let i = 0; i < DIFFICULTY_IDS.length; i++) {
      const cl = state.clears && state.clears[DIFFICULTY_IDS[i]];
      if (cl && cl[ZONES.length - 1]) return true;
    }
    return false;
  }
  function abyssZoneIndex(state) {
    const f = Math.max(1, (state.abyss && state.abyss.floor) || 1);
    return (f - 1) % ZONES.length;
  }
  function abyssFloorInfo(floor) {
    floor = Math.max(1, Math.floor(floor));
    return {
      floor: floor,
      boss: floor % 3 === 0,
      lvl: 98 + floor * 3,
      hp: 1 + 0.20 * (floor - 1),
      atk: 1 + 0.13 * (floor - 1),
      gain: 1 + 0.15 * (floor - 1)
    };
  }
  function abyssBlessCost(lv) { return 2 + (lv || 0) * 2; }
  // v2.3 科技「祝福共鸣」提升深渊祝福上限
  function abyssBlessMax(state) {
    const h = (state && state.tech) || {};
    return ABYSS_BLESS_MAX + 5 * (h.th_bless || 0);
  }
  // v2.3 深渊层数奖励：基础 + 每 3 层 + 首领层 + 每 10 层里程碑；受科技「裂隙测绘」/ 天赋「星陨」加成
  function abyssCoresGain(state, floor) {
    floor = Math.max(1, Math.floor(floor));
    const h = (state && state.tech) || {}, t = (state && state.talents) || {};
    let c = 2 + Math.floor(floor / 3) + (floor % 3 === 0 ? 3 : 0);
    c = Math.round(c * (1 + 0.15 * (h.th_abyss || 0) + 0.10 * (t.t_starfall || 0)));
    if (floor % 10 === 0) c += 5 + Math.floor(floor / 10);
    return c;
  }
  function abyssMilestoneNext(floor) {
    floor = Math.max(1, Math.floor(floor));
    const next = (Math.floor((floor - 1) / 10) + 1) * 10;
    return { floor: next, bonus: 5 + Math.floor(next / 10) };
  }
  function currentZone(state) {
    const i = state.activity.type === 'abyss' ? abyssZoneIndex(state) : state.activity.zone;
    return ZONES[Math.max(0, Math.min(ZONES.length - 1, i))];
  }
  function enterAbyss(state) {
    if (!abyssUnlocked(state)) return false;
    state.activity.type = 'abyss';
    const c = state.combat;
    c.monster = null; c.monsters = []; c.killCount = 0; c.atkT = 0; c.mAtkT = 0;
    log(state, '✦ 进入深渊裂隙第 ' + state.abyss.floor + ' 层', 'boss');
    return true;
  }
  function exitAbyss(state) {
    if (state.activity.type !== 'abyss') return false;
    state.activity.type = 'combat';
    const c = state.combat;
    c.monster = null; c.monsters = []; c.killCount = 0; c.atkT = 0; c.mAtkT = 0;
    return true;
  }
  function buyAbyssBless(state, key) {
    const b = state.abyss && state.abyss.blessing;
    if (!b || ['atk', 'hp', 'drop'].indexOf(key) < 0) return false;
    if (b[key] >= abyssBlessMax(state)) return false;
    const cost = abyssBlessCost(b[key]);
    if (state.abyss.cores < cost) return false;
    state.abyss.cores -= cost;
    b[key]++;
    log(state, '✦ 深渊祝福提升：' + ({ atk: '攻击', hp: '生命', drop: '掉率' }[key]) + ' Lv ' + b[key], 'level');
    return true;
  }
  function abyssFloorClear(state) {
    const ab = state.abyss;
    const cleared = ab.floor;
    ab.floor = cleared + 1;
    if (ab.floor > ab.best) ab.best = ab.floor;
    state.records.abyssBest = Math.max(state.records.abyssBest || 0, ab.floor);
    state.combat.killCount = 0;
    const cores = abyssCoresGain(state, cleared);
    ab.cores += cores;
    state.techPts = (state.techPts || 0) + 1;
    const ms = cleared % 10 === 0;
    log(state, '✦ 深渊第 ' + cleared + ' 层突破！进入第 ' + ab.floor + ' 层（星核 +' + cores + (ms ? ' · 里程碑奖励' : '') + ' · 研究点 +1）', 'boss');
    if (cleared % 5 === 0) {
      const u = grantUnique(state, abyssFloorInfo(cleared).lvl);
      if (u) log(state, '✦ 深渊馈赠：暗金装备 ' + u.name + ' 掉落！', 'loot');
    }
  }

  function realmOf(zone) {
    const z = ZONES[zone];
    if (!z) return REALMS[0];
    for (let i = 0; i < REALMS.length; i++) if (REALMS[i].id === z.realm) return REALMS[i];
    return REALMS[0];
  }

  // 战力：装备评分 ×3 + 等级×12 + 转生印记×200 + 天赋×25（用于 BOSS 关卡墙）
  function heroPower(state) {
    let p = 0;
    SLOTS.forEach(function (slot) {
      const it = state.gear[slot];
      if (it) p += (it.score || effScore(it)) * 3;
    });
    p += state.hero.level * 12;
    p += state.hero.marks * 200;
    const t = state.talents || {};
    for (const k in t) p += (t[k] || 0) * 25;
    return Math.round(p);
  }

  // v2.5 关卡墙按难度递增：等级 +10/25/40、当前难度转生 +1/2/3、战力 ×1.8/3.2/5.5；战力门槛整体 ×1.35
  function diffWallAdd(state) {
    const idx = DIFFICULTY_IDS.indexOf((state && state.difficulty) || 'normal');
    return DIFF_WALL[idx > 0 ? idx : 0];
  }
  function diffPrestigeCount(state, diff) {
    const did = diff || (state && state.difficulty) || 'normal';
    return (state && state.prestigeByDiff && state.prestigeByDiff[did]) || 0;
  }
  function wallNeed(state, b) {
    if (!b) return null;
    const add = diffWallAdd(state);
    return {
      level: b.needLevel ? b.needLevel + add.lv : 0,
      prestige: b.needPrestige ? b.needPrestige + add.pr : 0,
      power: b.needPower ? Math.round(b.needPower * WALL_POWER_MUL * add.pw) : 0
    };
  }

  // 关卡墙：等级 / 当前难度转生次数 / 战力三项必须全部达标，否则 BOSS 免伤
  function wallMet(state, b) {
    if (!b) return true;
    const n = wallNeed(state, b);
    if (n.level && state.hero.level < n.level) return false;
    if (n.prestige && diffPrestigeCount(state) < n.prestige) return false;
    if (n.power && heroPower(state) < n.power) return false;
    return true;
  }

  function wallStatus(state, b) {
    if (!b || (!b.needLevel && !b.needPrestige && !b.needPower)) return null;
    const p = heroPower(state), n = wallNeed(state, b), pr = diffPrestigeCount(state);
    const parts = [];
    if (n.level) parts.push('Lv ' + n.level);
    if (n.prestige) parts.push('本难度转生 ' + n.prestige + ' 次');
    if (n.power) parts.push('战力 ' + n.power);
    return {
      ok: wallMet(state, b),
      level: !!n.level, levelOk: state.hero.level >= n.level, levelNow: state.hero.level, levelNeed: n.level,
      prestige: !!n.prestige, prestigeOk: pr >= n.prestige, prestigeNow: pr, prestigeNeed: n.prestige,
      power: !!n.power, powerOk: p >= n.power, powerNow: p, powerNeed: n.power,
      text: '关卡墙：' + parts.join(' / ')
    };
  }

  /* ================================ 战斗 ================================ */

  // v0.9 群攻：一次刷出一波怪（普通 3~5 只 / 首领波 1 BOSS + 2 随从）。
  // 每只怪属性按波次缩放（经验金币也拆分），保证「群攻一次打多只」的总收益与原单怪接近。
  function waveSize(state) {
    const s = stats(state);
    return Math.max(3, Math.min(6, 3 + Math.floor(state.hero.level / 25) + (s.aoeSize || 0)));
  }

  function spawnWave(state) {
    const c = state.combat;
    if (state.activity.type === 'abyss') return spawnAbyssWave(state);
    const zd = ZONES[state.activity.zone];
    // v2.5 首领按清波计数刷新：每清 10 波出一次首领；首领波现身时计数归零重新累计
    const isBoss = c.killCount >= BOSS_WAVES && state.hero.level >= zd.lvl + 1;
    if (isBoss) c.killCount = 0;
    const diff = difficultyInfo(state.difficulty);
    const th = threatInfo(state);
    const list = [];
    const WAVE_SCALE = 0.62; // 每只怪属性/收益系数（群攻同时打多只）

    if (isBoss) {
      const b = zd.boss;
      const lvl = zd.lvl + 0.5;
      const boss = makeMonster(b.name, lvl, true, b);
      boss.maxHp = Math.round(boss.maxHp * diff.hp * diff.bossHp * th.hp);
      boss.hp = boss.maxHp;
      boss.atk = boss.atk * diff.atk * diff.bossAtk * th.atk;
      boss.xp *= diff.xp * th.gain; boss.gold *= diff.gold * th.gain;
      boss.wall = wallMet(state, b);
      boss.wallText = b.wallText || '';
      list.push(boss);
      if (!boss.wall) log(state, '⚑ ' + boss.wallText + ' —— 未达标时首领受到护盾保护', 'boss');
      // BOSS 带 2 个随从
      for (let i = 0; i < 2; i++) {
        const mi = Math.floor(Math.random() * zd.mobs.length);
        const add = makeMonster(zd.mobs[mi], zd.lvl + mi * 0.25, false, null);
        add.maxHp = Math.round(add.maxHp * diff.hp * WAVE_SCALE * th.hp);
        add.hp = add.maxHp; add.atk = add.atk * diff.atk * WAVE_SCALE * th.atk;
        add.xp *= diff.xp * WAVE_SCALE * th.gain; add.gold *= diff.gold * WAVE_SCALE * th.gain;
        list.push(add);
      }
    } else {
      const n = waveSize(state);
      for (let i = 0; i < n; i++) {
        const mi = Math.floor(Math.random() * zd.mobs.length);
        const m = makeMonster(zd.mobs[mi], zd.lvl + mi * 0.25, false, null);
        m.maxHp = Math.round(m.maxHp * diff.hp * WAVE_SCALE * th.hp);
        m.hp = m.maxHp;
        m.atk = m.atk * diff.atk * WAVE_SCALE * th.atk;
        m.xp *= diff.xp * WAVE_SCALE * th.gain; m.gold *= diff.gold * WAVE_SCALE * th.gain;
        list.push(m);
      }
      // v2.2 精英怪：每波 14% 概率随机 1 只晋升精英（更硬更痛，必掉稀有以上 + 符文概率 + 暗金机会）
      if (Math.random() < ELITE_CHANCE) makeElite(list[Math.floor(Math.random() * list.length)]);
    }

    c.monsters = list;
    c.waveSize = list.length;
    c.monster = list[0]; // 主目标（兼容 UI/测试）
    c.waveDone = false;  // v2.5：新波次开始，清波计数标记复位
    c.atkT = 0; c.mAtkT = 0;
    state.records.waves = (state.records.waves || 0) + 1;
    list.forEach(function (m) {
      if (m.elite || m.rift) return;
      if (!state.codex.monsters[m.name]) {
        state.codex.monsters[m.name] = { kills: 0, lvl: m.lvl, boss: m.boss };
        log(state, '✦ 图鉴新增：' + m.name + '（Lv ' + m.lvl + '）', 'codex');
      }
    });
  }

  function makeElite(m) {
    if (!m || m.elite) return m;
    m.baseName = m.baseName || m.name;
    m.elite = true;
    m.name = '精英·' + m.baseName;
    m.maxHp = Math.round(m.maxHp * 2.4);
    m.hp = m.maxHp;
    m.atk = m.atk * 1.25;
    m.xp *= 3;
    m.gold *= 3;
    return m;
  }

  // v2.2 深渊波次：层数越高怪物等级/属性越高，层数为 3 的倍数时第 3 波为首领
  function spawnAbyssWave(state) {
    const c = state.combat;
    const ab = state.abyss;
    const fl = ab.floor;
    const zd = ZONES[abyssZoneIndex(state)];
    const fi = abyssFloorInfo(fl);
    const diff = difficultyInfo(state.difficulty);
    const th = threatInfo(state);
    const isBossWave = fi.boss && c.killCount >= ABYSS_WAVES - 1;
    const list = [];
    const WAVE_SCALE = 0.62;
    if (isBossWave) {
      const b = zd.boss;
      const boss = makeMonster(b.name + ' · 深渊' + fl + '层', fi.lvl, true, b);
      boss.baseName = b.name;
      boss.maxHp = Math.round(boss.maxHp * fi.hp * diff.hp * diff.bossHp * th.hp);
      boss.hp = boss.maxHp;
      boss.atk = boss.atk * fi.atk * diff.atk * diff.bossAtk * th.atk;
      boss.xp *= fi.gain * diff.xp * th.gain; boss.gold *= fi.gain * diff.gold * th.gain;
      boss.wall = true;
      list.push(boss);
      for (let i = 0; i < 2; i++) {
        const mi = Math.floor(Math.random() * zd.mobs.length);
        const add = makeMonster(zd.mobs[mi], fi.lvl, false, null);
        add.maxHp = Math.round(add.maxHp * fi.hp * diff.hp * WAVE_SCALE * th.hp);
        add.hp = add.maxHp; add.atk = add.atk * fi.atk * diff.atk * WAVE_SCALE * th.atk;
        add.xp *= fi.gain * diff.xp * WAVE_SCALE * th.gain; add.gold *= fi.gain * diff.gold * WAVE_SCALE * th.gain;
        list.push(add);
      }
    } else {
      const n = Math.min(6, 3 + Math.floor(fl / 8));
      for (let i = 0; i < n; i++) {
        const mi = Math.floor(Math.random() * zd.mobs.length);
        const m = makeMonster(zd.mobs[mi], fi.lvl + mi * 0.25, false, null);
        m.maxHp = Math.round(m.maxHp * fi.hp * diff.hp * WAVE_SCALE * th.hp);
        m.hp = m.maxHp;
        m.atk = m.atk * fi.atk * diff.atk * WAVE_SCALE * th.atk;
        m.xp *= fi.gain * diff.xp * WAVE_SCALE * th.gain; m.gold *= fi.gain * diff.gold * WAVE_SCALE * th.gain;
        list.push(m);
      }
      if (Math.random() < ELITE_CHANCE) makeElite(list[Math.floor(Math.random() * list.length)]);
    }
    c.monsters = list;
    c.waveSize = list.length;
    c.monster = list[0];
    c.waveDone = false;  // v2.5：新波次开始，清波计数标记复位
    c.atkT = 0; c.mAtkT = 0;
    state.records.waves = (state.records.waves || 0) + 1;
  }

  // 兼容旧名：spawnMonster 内部转调 spawnWave
  function spawnMonster(state) { spawnWave(state); }

  function makeMonster(name, lvl, boss, b) {
    const L = Math.max(1, lvl);
    const m = {
      name: name, baseName: name, lvl: Math.round(L), boss: !!boss, elite: false, wall: true, rift: false,
      maxHp: Math.round(MON_HP_BASE * Math.pow(L, MON_HP_POW) * (boss ? b.hpMul : 1)),
      atk: 8.4 * Math.pow(L, 1.22) * (boss ? b.atkMul : 1),   // v2.5：7.5 → 8.4
      def: 2.2 * L,
      as: boss ? 1.15 : 1.0,
      xp: XP_RATE * Math.pow(L, 1.15) * (boss ? b.xpMul : 1),
      gold: GOLD_RATE * Math.pow(L, 1.05) * (boss ? b.goldMul : 1),
      stun: 0, burn: 0, burnDmg: 0
    };
    m.hp = m.maxHp;
    return m;
  }

  // v0.9 群攻：一次攻击命中波次内所有存活怪。主目标全额，其余按溅射比例。
  function playerHit(state, s, mult) {
    const c = state.combat, cls = CLASSES[state.cls];
    const targets = (c.monsters && c.monsters.length) ? c.monsters.filter(function (m) { return m.hp > 0; }) : (c.monster ? [c.monster] : []);
    if (!targets.length) return;
    // 目标优先级（借鉴桌面挂机：自动选目标）：首领优先，其次残血收割（主目标全额，其余吃溅射）
    targets.sort(function (a, b) {
      if (!!a.boss !== !!b.boss) return a.boss ? -1 : 1;
      return (a.hp / Math.max(1, a.maxHp)) - (b.hp / Math.max(1, b.maxHp));
    });
    const main = targets[0];
    const effDef = main.def * (1 - Math.min(0.8, s.pen || 0));
    let dmg = s.atk * (mult || 1) * (100 / (100 + effDef));
    if (TALENT_MAP.t_will && state.talents.t_will) {
      const lowHp = 1 - state.hero.hp / Math.max(1, s.hp);
      dmg *= 1 + 0.08 * state.talents.t_will * lowHp;
    }
    // v2.3 天赋「压制」：对生命高于 60% 的目标增伤
    if (state.talents.t_overwhelm && main.hp / Math.max(1, main.maxHp) > 0.6) {
      dmg *= 1 + 0.08 * state.talents.t_overwhelm;
    }
    let crit = Math.random() < s.crit;
    if (crit) dmg *= s.critDmg;
    // v2.3 天赋「裂变」：暴击时点燃目标
    if (crit && state.talents.t_surge) {
      const sf = state.talents.t_surge;
      targets.forEach(function (m) { if (m.burn <= 0) { m.burn = 3; m.burnDmg = dmg * 0.12 * sf; } });
    }
    // v2.2 过载：使用后 8 秒内普攻伤害 +20%
    if (c.odT > 0) dmg *= 1 + OVERLOAD_BUFF;
    // v1.1 传奇特效：专注（技能触发率 +25%/条）
    const fx = s.fx || {};
    let procName = null;
    if (Math.random() < cls.proc.chance * (1 + 0.25 * (fx.cdr || 0))) {
      const p = cls.proc;
      dmg *= p.mult * (1 + 0.4 * (fx.overload || 0));   // v2.2 超载核心：技能伤害 +40%/条
      procName = p.name;
      c.procSeq = (c.procSeq || 0) + 1;
      c.procType = p.fx || '';
      c.procAt = state.records.time;
      if (p.stun) targets.forEach(function (m) { m.stun = Math.max(m.stun, p.stun); });
      if (p.burn) targets.forEach(function (m) { m.burn = p.burnDur; m.burnDmg = dmg * p.burn; });
    }
    // v1.1 传奇特效：连击（10% 概率追加 50% 伤害）/ 灼烧 / 震慑
    const dbl = (fx.double && Math.random() < 0.10 * fx.double) ? 0.5 : 0;
    if (fx.burn && Math.random() < 0.5 * fx.burn) {
      targets.forEach(function (m) { if (m.burn <= 0) { m.burn = 3; m.burnDmg = dmg * 0.2; } });
    }
    if (fx.stun && Math.random() < 0.06 * fx.stun) {
      targets.forEach(function (m) { m.stun = Math.max(m.stun, 1); });
    }
    // v2.2 回响：12% 概率本击 1.8 倍伤害
    if (fx.echo && Math.random() < 0.12 * fx.echo) dmg *= 1.8;
    const splash = Math.min(1, 0.55 + (s.splash || 0));
    let total = 0, anyBlocked = false;
    targets.forEach(function (m, idx) {
      // 关卡墙：未达标的 BOSS 免伤（其随从照打）
      const blocked = m.boss && m.wall === false;
      let hd = dmg * (idx === 0 ? 1 : splash);
      if (dbl) hd *= 1 + dbl;                                        // 连击追加伤害
      if (fx.exec && m.hp / Math.max(1, m.maxHp) < 0.30) hd *= 1 + 0.25 * fx.exec;  // 斩杀：残血目标增伤
      if (blocked) { hd = 0; anyBlocked = true; }
      if (hd < 1 && !blocked) hd = 1;
      m.hp -= hd;
      total += hd;
    });
    // v2.2 连锁闪电：25% 概率对至多 2 个存活目标追加 120% 攻击的闪电伤害
    if (fx.chain && Math.random() < 0.25 * fx.chain) {
      const extraT = (c.monsters || []).filter(function (m) { return m && m.hp > 0 && !(m.boss && m.wall === false); });
      const picks = Math.min(2, extraT.length);
      for (let k = 0; k < picks; k++) {
        const t = extraT[Math.floor(Math.random() * extraT.length)];
        const edef = t.def * (1 - Math.min(0.8, s.pen || 0));
        const hd = Math.max(1, s.atk * 1.2 * (100 / (100 + edef)));
        t.hp -= hd; total += hd;
      }
      c.chainProc = (c.chainProc || 0) + 1;
    }
    if (anyBlocked && state.records.time - (c.wallWarnAt || -99) > 12) {
      c.wallWarnAt = state.records.time;
      log(state, '⚑ 护盾抵挡了首领攻势！' + (main.wallText || '提升等级 / 转生 / 战力后再来'), 'boss');
    }
    c.lastHitDmg = total;
    c.lastCrit = crit;
    c.lastProc = procName || '';
    c.lastBlocked = anyBlocked;
    c.lastAoe = targets.length;
    c.dmgAcc += total;
    if (s.ls > 0) state.hero.hp = Math.min(s.hp, state.hero.hp + total * s.ls);
    c.hitSeq++;
    c.lastHitAt = state.records.time;
    if (procName) log(state, '✷ ' + procName + '！群攻 ' + targets.length + ' 个目标，共 ' + Math.round(total) + ' 伤害' + (crit ? '（暴击）' : ''), 'proc');
  }

  function killMonster(state, s, m) {
    const c = state.combat;
    if (!m) return;
    // 从波次里移除；主目标失效则改指向第一个存活怪
    if (Array.isArray(c.monsters)) {
      c.monsters = c.monsters.filter(function (x) { return x !== m && x.hp > 0; });
      c.monster = c.monsters[0] || null;
    } else if (c.monster === m) c.monster = null;
    state.records.kills++;
    const ckey = m.baseName || String(m.name || '').replace(/^精英·/, '');
    const cx = state.codex.monsters[ckey];
    if (cx) cx.kills++;
    const zd = ZONES[state.activity.type === 'abyss' ? abyssZoneIndex(state) : state.activity.zone];

    const kfx = s.fx || {};
    // v2.2 冰霜新星：击杀时 20% 概率冻结其余敌人 1.5 秒
    if (kfx.nova && Math.random() < 0.2 * kfx.nova) {
      (c.monsters || []).forEach(function (x) { if (x.hp > 0 && !(x.boss && x.wall === false)) x.stun = Math.max(x.stun, 1.5); });
    }
    const goldMul = (1 + s.gold) * (1 + 0.15 * (kfx.greed || 0));
    state.hero.gold += m.gold * goldMul;
    state.records.goldEarned += m.gold * goldMul;
    // 越级衰减：高出怪物 5/10 级后经验大幅衰减（灰色怪物规则）
    const over = state.hero.level - m.lvl;
    gainXp(state, m.xp * (over >= 12 ? 0.02 : over >= 8 ? 0.15 : 1) * (1 + 0.15 * (kfx.sage || 0)));
    // v1.1 传奇特效：嗜魂（击杀回复 2%/条 最大生命）
    if (kfx.vamp) state.hero.hp = Math.min(s.hp, state.hero.hp + s.hp * 0.02 * kfx.vamp);
    // v1.1 符文掉落：首领必掉 1 枚（受福星加成），小怪 3% 概率；v2.2 精英 25%
    if (m.boss) {
      addRune(state, makeRune(m.lvl, 2 + (s.fortune || 0) * 5));
    } else if (m.elite) {
      if (Math.random() < 0.25) addRune(state, makeRune(m.lvl, 1));
    } else if (Math.random() < 0.03) {
      addRune(state, makeRune(m.lvl, 0));
    }

    if (Math.random() < 0.35 + s.drop * 0.5) {
      state.inv[zd.mat] += 1 + Math.floor(Math.random() * 2);
    }

    let firstClearNow = false;
    if (m.boss) {
      state.records.bosses++;
      log(state, '☠ 击败首领：' + m.name, 'boss');
      // v2.5 科技研究点：区域首通 +2 / 每难度每区域首领首杀 +2 / 重复首领 8% +1（原「每次首领 +1」移除）
      let bossFirstKill = false;
      if (state.activity.type === 'combat' && !m.rift) {
        if (!state.clears) { state.clears = {}; DIFFICULTY_IDS.forEach(function (d) { state.clears[d] = {}; }); }
        const cdiff = state.difficulty || 'normal';
        if (!state.clears[cdiff]) state.clears[cdiff] = {};
        if (!state.bossFirst) { state.bossFirst = {}; DIFFICULTY_IDS.forEach(function (d) { state.bossFirst[d] = {}; }); }
        if (!state.bossFirst[cdiff]) state.bossFirst[cdiff] = {};
        const zi = state.activity.zone;
        if (!state.bossFirst[cdiff][zi]) {
          state.bossFirst[cdiff][zi] = true;
          bossFirstKill = true;
          state.techPts = (state.techPts || 0) + 2;   // v2.5 首领首杀 +2
        }
        if (!state.clears[cdiff][zi]) {
          firstClearNow = true;
          state.clears[cdiff][zi] = true;
          state.techPts = (state.techPts || 0) + 2;   // v2.3 首次通关区域奖励研究点
          const rl = realmOf(zi);
          const all = rl.zones.every(function (i) { return !!state.clears[cdiff][i]; });
          if (all) log(state, '✦ 通关：' + rl.name + '（' + difficultyInfo(cdiff).name + '难度 3/3 地图达成）', 'boss');
          const nx = DIFFICULTY_IDS[DIFFICULTY_IDS.indexOf(cdiff) + 1];
          if (nx && REALMS.every(function (r) { return realmCleared(state, r.id, cdiff); }) && difficultyUnlocked(state, nx)) {
            log(state, '★ 阶段解锁：' + difficultyInfo(nx).name + '难度 已开放！可在战斗页切换', 'boss');
          }
        }
      }
      if (!bossFirstKill && Math.random() < BOSS_REPEAT_TECH_CHANCE) state.techPts = (state.techPts || 0) + 1;
    }
    // v0.9：清空一波才计 1 次推进；v2.2 深渊：每层 3 波，清完推进层数
    // v2.5：群攻同时击杀多只时只计 1 次清波（waveDone 标记，避免按击杀数放大首领频率）
    if (!c.monsters || c.monsters.length === 0) {
      if (!c.waveDone) {
        c.waveDone = true;
        c.waveCleared = (c.waveCleared || 0) + 1;
        if (state.activity.type === 'abyss') {
          c.killCount++;
          if (c.killCount >= ABYSS_WAVES) abyssFloorClear(state);
        } else {
          c.killCount++;
        }
      }
    }

    // 天命：首领额外掉落次数（每级 +10% 概率多掉 1 件）
    const extra = m.boss && s.fate > 0 && Math.random() < s.fate ? 1 : 0;
    const th = threatInfo(state);
    const dropChance = (m.boss ? 1.0 : (m.elite ? 1.0 : 0.12)) * (1 + s.drop);
    const drops = (Math.random() < dropChance ? 1 : 0) + extra;
    for (let d = 0; d < drops; d++) {
      // 福星 / 威胁等级：提升装备品质权重（bonus）；首领基础 bonus=3，精英 4
      equipOrMelt(state, makeItem(randSlot(), m.lvl, (m.boss ? 3 : (m.elite ? 4 : 0)) + (s.fortune || 0) * 2 + th.drop));
    }
    // v2.2 精英：必掉 1 件稀有以上装备
    if (m.elite && !m.rift) {
      equipOrMelt(state, makeItemGuaranteed(randSlot(), m.lvl + 1, 2, s.fortune));
      if (Math.random() < ELITE_TECH_CHANCE) state.techPts = (state.techPts || 0) + 1;   // v2.5 精英 15% 掉落研究点（原 20%）
    }
    // v2.2 暗金掉落：首领 4%（受威胁等级加成）/ 精英 1.5%，连续 20 次首领未掉则保底
    if (m.boss || m.elite) {
      let gotU = false;
      if (m.boss) {
        // v2.3 天赋「命运预兆」提升暗金概率
        if (Math.random() < UNIQUE_BOSS_CHANCE * (1 + 0.5 * th.lv) * (1 + 0.15 * (state.talents.t_omen || 0))) gotU = true;
        if (state.pity.unique + 1 >= UNIQUE_PITY) gotU = true;
      } else if (Math.random() < UNIQUE_ELITE_CHANCE) {
        gotU = true;
      }
      if (gotU) {
        grantUnique(state, m.lvl);
      } else if (m.boss) {
        state.pity.unique++;
      }
    }
    // v2.2 首领 5 杀保底：每击败 5 个首领必出 1 件史诗以上装备
    // v2.5 传说保底：每 25 个首领必掉 1 件传说装备
    if (m.boss) {
      state.pity.leg = (state.pity.leg || 0) + 1;
      if (state.pity.leg >= 5) {
        state.pity.leg = 0;
        equipOrMelt(state, makeItemGuaranteed(randSlot(), m.lvl, 3, s.fortune));
      }
      state.pity.legendary = (state.pity.legendary || 0) + 1;
      if (state.pity.legendary >= LEGENDARY_PITY) {
        state.pity.legendary = 0;
        equipOrMelt(state, makeItem(randSlot(), m.lvl, 0, 4));
        log(state, '✦ 传说保底：每 ' + LEGENDARY_PITY + ' 个首领必得 1 件传说装备', 'loot');
      }
    }
    if (!m.boss) log(state, '击杀 ' + m.name + '（Lv ' + m.lvl + '）', 'kill');
    // v2.5 首次通关区域后立即尝试自动推进（不再只在升级时触发）
    if (firstClearNow) autoAdvanceZone(state);
  }

  function randSlot() {
    let r = Math.random() * 100;
    for (let i = 0; i < SLOTS.length; i++) {
      r -= SLOT_WEIGHT[SLOTS[i]] || 0;
      if (r <= 0) return SLOTS[i];
    }
    return 'weapon';
  }

  function melt(state, item) {
    // v2.3 科技「纳米回收」：熔解金币 +12%/级
    const sm = 1 + 0.12 * ((state.tech && state.tech.th_salvage) || 0);
    const g = Math.round((4 + item.ilvl * 2) * RARITIES[item.r].mult * sm);
    state.hero.gold += g;
    state.records.goldEarned += g;
    state.records.melted = (state.records.melted || 0) + 1;
    return g;
  }

  /* ---------- 背包 / 装备 / 合成 ---------- */

  // v2.3 背包上限：基础 48 + 科技「空间扩容」每级 +8
  function bagCap(state) {
    const h = (state && state.tech) || {};
    return BAG_CAP + 8 * (h.th_bag || 0);
  }

  function addToBag(state, item) {
    if (state.bag.length >= bagCap(state)) {
      const g = melt(state, item);
      log(state, '背包已满，熔解 ' + item.name + '（+' + g + ' 金币）', 'loot');
      return false;
    }
    item.uid = state.nextUid++;
    if (typeof item.up !== 'number') item.up = 0;
    item.score = effScore(item);
    state.bag.push(item);
    return true;
  }

  // 拾取：自动装备更优 → 旧装备进背包；否则进背包（自动熔解开关打开且明显更差时直接熔）
  function equipOrMelt(state, item, source) {
    state.records.items++;
    if (!item.uid) item.uid = state.nextUid++;   // v2.2 修复：自动装备的掉落此前 uid 为 0，重载前无法精确定位
    const cur = state.gear[item.slot];
    // v2.7：产出与当前已装备的评分差（>0 即「强于当前」），供战利品横幅高亮
    const upgrade = cur ? Math.max(0, Math.round(effScore(item) - effScore(cur))) : 0;
    const upTag = upgrade > 0 ? ' ▲ 强于当前 +' + upgrade : '';
    // v2.2 图鉴收集：首次获得该名字的装备 → 标记「新图鉴」，并推送战利品滚动条
    if (!state.codex.itemNames) state.codex.itemNames = {};
    let isNew = false;
    if (!state.codex.itemNames[item.name]) {
      state.codex.itemNames[item.name] = 1;
      state.codex.items = Object.keys(state.codex.itemNames).length;
      isNew = true;
    }
    const tag = item.unique ? '✦ 暗金 ' : '◆ ';
    if (state.autoEquip && (!cur || effScore(item) > effScore(cur))) {
      state.gear[item.slot] = item;
      if (cur) addToBag(state, cur);
      log(state, tag + (item.unique ? '' : '装备 ') + item.name + ' [' + RARITIES[item.r].name + ' · i' + item.ilvl + ']' + (isNew ? ' · 新图鉴' : '') + upTag, 'loot');
      pushLoot(state, item, isNew, 'equip', upgrade, source);
      return;
    }
    // v1.2 自动熔解阈值：品质 <= autoMeltR 且不如当前已装备（或不高于当前）时直接熔解
    if (state.autoMelt && cur && item.r <= (state.autoMeltR === undefined ? 1 : state.autoMeltR) && effScore(item) <= effScore(cur)) {
      const g = melt(state, item);
      log(state, '熔解 ' + item.name + '（+' + g + ' 金币）', 'loot');
      return;
    }
    if (addToBag(state, item)) {
      log(state, tag + (item.unique ? '' : '获得 ') + item.name + ' [' + RARITIES[item.r].name + ' · i' + item.ilvl + ']' + (isNew ? ' · 新图鉴' : '') + upTag + '（已放入背包）', 'loot');
      pushLoot(state, item, isNew, 'bag', upgrade, source);
    }
  }

  function bagIndex(state, uid) {
    for (let i = 0; i < state.bag.length; i++) if (state.bag[i].uid === uid) return i;
    return -1;
  }

  function equipFromBag(state, uid) {
    const i = bagIndex(state, uid);
    if (i < 0) return false;
    const item = state.bag.splice(i, 1)[0];
    const cur = state.gear[item.slot];
    state.gear[item.slot] = item;
    if (cur) state.bag.push(cur);
    log(state, '⚔ 装备 ' + item.name, 'loot');
    return true;
  }

  function unequipSlot(state, slot) {
    const it = state.gear[slot];
    if (!it) return false;
    if (state.bag.length >= bagCap(state)) return false;
    state.gear[slot] = null;
    state.bag.push(it);
    return true;
  }

  function meltFromBag(state, uid) {
    const i = bagIndex(state, uid);
    if (i < 0) return 0;
    if (state.bag[i].lock) return 0;   // v1.1：锁定的装备不可熔解
    const item = state.bag.splice(i, 1)[0];
    return melt(state, item);
  }

  function meltBagBy(state, mode) {
    // mode: 'all' 全部熔解 | 'worse' 只熔解比已装备差的；v1.1：锁定装备一律跳过
    let total = 0, n = 0;
    const keep = [];
    for (const it of state.bag) {
      if (it.lock) { keep.push(it); continue; }
      const cur = state.gear[it.slot];
      const worse = cur && effScore(it) < effScore(cur);
      if (mode === 'all' || worse) { total += melt(state, it); n++; }
      else keep.push(it);
    }
    state.bag = keep;
    return { n: n, gold: total };
  }

  // v1.1 符文系统：打造 / 镶嵌 / 移除（销毁）/ 熔解 / 装备锁定
  function findItemByUid(state, uid) {
    for (const k in state.gear) if (state.gear[k] && state.gear[k].uid === uid) return state.gear[k];
    for (let i = 0; i < state.bag.length; i++) if (state.bag[i].uid === uid) return state.bag[i];
    return null;
  }

  function runeIndex(state, id) {
    for (let i = 0; i < state.runes.length; i++) if (state.runes[i].id === id) return i;
    return -1;
  }

  function runeMeltValue(rn) {
    return Math.round((10 + rn.ilvl * 3) * RARITIES[rn.r].mult);
  }

  function addRune(state, rn) {
    // v2.4：符文背包满时，若开启自动合成先尝试合成腾位置（避免新符文被直接熔解）
    if (state.runes.length >= RUNE_CAP && state.autoRuneCombine) autoRuneCombineTick(state);
    if (state.runes.length >= RUNE_CAP) {
      const g = runeMeltValue(rn);
      state.hero.gold += g; state.records.goldEarned += g;
      log(state, '符文背包已满，熔解 ' + runeName(rn) + '（+' + g + ' 金币）', 'loot');
      return null;
    }
    rn.id = state.nextRune++;
    state.runes.push(rn);
    return rn;
  }

  // v2.5 符文打造金币：300 + 12 × 角色等级（材料不变）
  function runeCraftCost(state) {
    const lv = (state && state.hero && state.hero.level) || 1;
    return { ore: RUNE_CRAFT_COST.ore, herb: RUNE_CRAFT_COST.herb, gold: 300 + 12 * lv };
  }
  // v2.5 符文合成金币：150 + 6 × 角色等级
  function runeCombineCost(state) {
    const lv = (state && state.hero && state.hero.level) || 1;
    return 150 + 6 * lv;
  }

  function craftRune(state) {
    const cost = runeCraftCost(state);
    if (state.hero.gold < cost.gold || state.inv.ore < cost.ore || state.inv.herb < cost.herb) return null;
    state.hero.gold -= cost.gold; state.inv.ore -= cost.ore; state.inv.herb -= cost.herb;
    const lv = state.skills.forge.lv;
    const rn = addRune(state, makeRune(state.hero.level, Math.floor(lv / 5)));
    if (rn) log(state, '✦ 打造符文：' + runeName(rn), 'loot');
    return rn;
  }

  function socketRune(state, uid, runeId, sockIdx) {
    const it = findItemByUid(state, uid);
    if (!it || !Array.isArray(it.runes)) return false;
    const si = (typeof sockIdx === 'number') ? sockIdx : it.runes.indexOf(null);
    if (si < 0 || si >= it.runes.length || it.runes[si]) return false;
    const ri = runeIndex(state, runeId);
    if (ri < 0) return false;
    const rn = state.runes.splice(ri, 1)[0];
    it.runes[si] = rn;
    it.score = effScore(it);
    log(state, '◈ 镶嵌 ' + runeName(rn) + ' → ' + it.name, 'loot');
    const rw = runewordOf(it);
    if (rw) log(state, '✦ 符文之语激活：' + rw.name + ' —— ' + rw.desc, 'boss');
    return true;
  }

  function unsocketRune(state, uid, sockIdx) {
    const it = findItemByUid(state, uid);
    if (!it || !Array.isArray(it.runes) || !it.runes[sockIdx]) return false;
    if (state.hero.gold < UNSOCKET_COST) return false;
    state.hero.gold -= UNSOCKET_COST;
    const rn = it.runes[sockIdx];
    const hadRw = runewordOf(it);
    it.runes[sockIdx] = null;
    it.score = effScore(it);
    log(state, '◈ 移除符文 ' + runeName(rn) + '（符文已销毁）' + (hadRw ? '，符文之语「' + hadRw.name + '」失效' : ''), 'loot');
    return true;
  }

  /* ── v2.2 符文合成：3 枚同品质符文 → 1 枚高一档（12% 概率再跳一级），消耗 300 金币 ── */
  function runeGroups(state) {
    const out = [];
    for (let r = 0; r < RARITIES.length - 1; r++) {
      let n = 0;
      for (let i = 0; i < state.runes.length; i++) if (state.runes[i].r === r) n++;
      if (n >= 3) out.push({ r: r, count: n });
    }
    return out;
  }
  function combineRunes(state, r) {
    if (r < 0 || r >= RARITIES.length - 1) return null;
    const cost = runeCombineCost(state);
    if (state.hero.gold < cost) return null;
    const cand = state.runes.filter(function (rn) { return rn.r === r; }).sort(function (a, b) { return a.v - b.v; });
    if (cand.length < 3) return null;
    const use = cand.slice(0, 3);
    const avgIlvl = Math.round(use.reduce(function (a, b) { return a + b.ilvl; }, 0) / 3);
    state.hero.gold -= cost;
    state.runes = state.runes.filter(function (rn) { return use.indexOf(rn) < 0; });
    const jump = r + 2 <= 4 && Math.random() < 0.12;
    const nr = makeRune(avgIlvl + 2, 0, jump ? r + 2 : r + 1);
    addRune(state, nr);
    log(state, '◈ 符文合成：3 枚' + RARITY_LABEL[r] + '符文 → ' + (jump ? '★跳级 ' : '') + runeName(nr), 'loot');
    return nr;
  }

  // v2.4 一键符文合成：把背包里所有能合成的 3 枚同品质符文依次合成（从低品质开始，产物可继续参与更高一档合成）
  function combineAllRunes(state) {
    if (state._runeBusy) return 0;
    state._runeBusy = true;
    let n = 0, guard = 0;
    while (guard++ < 40 && state.hero.gold >= runeCombineCost(state)) {
      const rg = runeGroups(state);
      if (!rg.length) break;
      if (!combineRunes(state, rg[0].r)) break;
      n++;
    }
    state._runeBusy = false;
    return n;
  }
  // v2.4 自动符文合成：开启 autoRuneCombine 后每 tick 自动执行（等价于 combineAllRunes，受金币与 40 次/ tick 上限约束）
  function autoRuneCombineTick(state) {
    if (!state.autoRuneCombine) return 0;
    return combineAllRunes(state);
  }

  function meltRune(state, runeId) {
    const ri = runeIndex(state, runeId);
    if (ri < 0) return 0;
    const rn = state.runes.splice(ri, 1)[0];
    const g = runeMeltValue(rn);
    state.hero.gold += g; state.records.goldEarned += g;
    return g;
  }

  function toggleLock(state, uid) {
    const it = findItemByUid(state, uid);
    if (!it) return false;
    it.lock = !it.lock;
    return it.lock;
  }

  /* ── v1.2 纳米工坊：分解 / 重铸词条 / 洗练传奇特效 ── */

  // 分解：背包装备（未锁定）→ 纳米尘 + 合金矿 + 星草，并给纳米技能经验
  function salvageFromBag(state, uid) {
    const i = bagIndex(state, uid);
    if (i < 0) return null;
    const it = state.bag[i];
    if (it.lock) return null;
    state.bag.splice(i, 1);
    const y = salvageYield(it, state);
    state.inv.dust += y.dust; state.inv.ore += y.ore; state.inv.herb += y.herb;
    state.records.salvaged = (state.records.salvaged || 0) + 1;
    skillXp(state, 'alch', 4 + it.ilvl * 0.4 + it.r * 4);
    log(state, '⚗ 分解 ' + it.name + ' → 纳米尘 +' + y.dust + ' · 合金矿 +' + y.ore + ' · 星草 +' + y.herb, 'loot');
    return y;
  }

  // 重铸词条：重摇随机词条，保留品质/装等/强化/孔位/符文/特效/锁定
  function reforgeItem(state, uid) {
    const it = findItemByUid(state, uid);
    if (!it || it.lock) return false;
    const cost = reforgeCost(it);
    if (state.hero.gold < cost.gold || state.inv.dust < cost.dust) return false;
    state.hero.gold -= cost.gold; state.inv.dust -= cost.dust;
    it.stats = rollItemStats(it.slot, it.ilvl, it.r);
    it.score = effScore(it);
    state.records.reforged = (state.records.reforged || 0) + 1;
    skillXp(state, 'alch', 3 + it.ilvl * 0.3);
    log(state, '⚗ 重铸词条：' + it.name + '（新评分 ' + Math.round(it.score) + '）', 'loot');
    return true;
  }

  // 洗练传奇特效：仅史诗 / 传说；保底至少 1 条特效
  function rerollFx(state, uid) {
    const it = findItemByUid(state, uid);
    if (!it || it.r < 3 || it.lock) return false;
    const cost = fxRerollCost(it);
    if (state.hero.gold < cost.gold || state.inv.dust < cost.dust) return false;
    state.hero.gold -= cost.gold; state.inv.dust -= cost.dust;
    let fx = rollItemFx(it.r);
    if (!fx.length) {
      const pool = ITEM_FX.map(function (f) { return f.id; });
      fx = [pool[Math.floor(Math.random() * pool.length)]];
    }
    it.fx = fx;
    it.score = effScore(it);
    state.records.reforged = (state.records.reforged || 0) + 1;
    skillXp(state, 'alch', 5 + it.ilvl * 0.4);
    log(state, '⚗ 洗练特效：' + it.name + ' → ' + fx.map(function (id) { return ITEM_FX_MAP[id].name; }).join(' + '), 'loot');
    return true;
  }

  /* ── v1.2 核心神殿充能：消耗材料与金币积累充能值，升级给永久加成 + 奖励（转生保留） ── */
  function offerShrine(state, tierId) {
    if (!state.shrine) state.shrine = { lv: 0, xp: 0, offers: 0 };
    if (state.shrine.lv >= SHRINE_MAX) return { ok: false, maxed: true };
    const tier = SHRINE_TIERS.filter(function (t) { return t.id === tierId; })[0];
    if (!tier) return { ok: false };
    if (state.hero.gold < tier.gold || !canPay(state, tier.cost)) return { ok: false };
    state.hero.gold -= tier.gold; pay(state, tier.cost);
    state.shrine.offers++;
    state.shrine.xp += tier.xp;
    let levels = 0, dust = 0, runes = 0;
    while (state.shrine.lv < SHRINE_MAX && state.shrine.xp >= shrineNeed(state.shrine.lv)) {
      state.shrine.xp -= shrineNeed(state.shrine.lv);
      state.shrine.lv++; levels++;
      const d = Math.round(12 + state.shrine.lv * 8);
      state.inv.dust += d; dust += d;
      if (addRune(state, makeRune(state.hero.level, 1 + Math.floor(state.shrine.lv / 4)))) runes++;
    }
    if (state.shrine.lv >= SHRINE_MAX) state.shrine.xp = 0;
    if (levels) {
      log(state, '⛩ 充能升至 Lv ' + state.shrine.lv + '：全属性 +' + (state.shrine.lv * SHRINE_PER.atk * 100).toFixed(1) + '%，金币/经验 +' + (state.shrine.lv * SHRINE_PER.gold * 100).toFixed(0) + '%', 'level');
      log(state, '⛩ 充能奖励：纳米尘 +' + dust + (runes ? ' · 符文 ×' + runes : ''), 'loot');
    } else {
      log(state, '⛩ ' + tier.name + '：充能值 +' + tier.xp + '（' + Math.floor(state.shrine.xp) + ' / ' + shrineNeed(state.shrine.lv) + '）', 'info');
    }
    return { ok: true, gained: tier.xp, levels: levels, dust: dust, runes: runes };
  }

  /* ── v1.2 自动化策略：自动补药 / 自动三合一（每 tick 结算） ── */
  function autoBuyPotTick(state) {
    if (!state.autoBuyPot) return 0;
    const cost = SHOP.potion.cost;
    let n = 0;
    while (state.inv.potion < AUTO_POT_KEEP && state.hero.gold >= cost && n < AUTO_POT_KEEP) {
      state.hero.gold -= cost; state.inv.potion += 1; n++;
    }
    if (n > 0) log(state, '⚗ 自动补药：购入 ' + n + ' 瓶修复液（-' + (n * cost) + ' 金币）', 'potion');
    return n;
  }

  function autoCombineTick(state) {
    if (!state.autoCombine) return 0;
    let n = 0, guard = 0;
    while (guard++ < 20) {
      const groups = combineGroups(state);
      if (!groups.length) break;
      const g = groups[0];
      if (!combine(state, g.slot, g.r)) break;
      n++;
    }
    return n;
  }

  function upgradeCost(state, slot) {
    const it = state.gear[slot];
    const up = it ? (it.up || 0) : 0;
    const ilvl = it ? (it.ilvl || 1) : 1;
    // v2.5 强化金币随装等增长：80 × 1.9^up × (1 + 0.25 × ilvl)
    return { ore: 4 + up * 3, wood: 2 + up * 2, gold: Math.round(80 * Math.pow(1.9, up) * (1 + 0.25 * ilvl)) };
  }

  function upgradeEquipped(state, slot) {
    const it = state.gear[slot];
    if (!it) return false;
    if ((it.up || 0) >= UP_MAX) return false;
    const cost = upgradeCost(state, slot);
    if (state.hero.gold < cost.gold) return false;
    if (state.inv.ore < cost.ore || state.inv.wood < cost.wood) return false;
    state.hero.gold -= cost.gold;
    state.inv.ore -= cost.ore;
    state.inv.wood -= cost.wood;
    it.up = (it.up || 0) + 1;
    it.score = effScore(it);
    log(state, '✦ 强化 ' + it.name + ' → +' + it.up, 'loot');
    return true;
  }

  // 三合一：同部位、同品质的 3 件背包装备 → 1 件高一档品质
  function combineGroups(state) {
    const map = {};
    for (const it of state.bag) {
      if (it.lock) continue;   // v1.2：锁定的装备不参与三合一
      const k = it.slot + '|' + it.r;
      (map[k] = map[k] || []).push(it);
    }
    const out = [];
    for (const k in map) {
      const list = map[k];
      if (list.length >= 3 && list[0].r < 4) {
        const p = k.split('|');
        out.push({ slot: p[0], r: Number(p[1]), count: list.length });
      }
    }
    out.sort((a, b) => a.r - b.r || (a.slot < b.slot ? -1 : 1));
    return out;
  }

  function combine(state, slot, r) {
    const cand = state.bag.filter(function (it) { return it.slot === slot && it.r === r && !it.lock; })
      .sort(function (a, b) { return effScore(a) - effScore(b); });
    if (cand.length < 3 || r >= 4) return null;
    const use = cand.slice(0, 3);
    const avgIlvl = Math.round(use.reduce(function (a, b) { return a + b.ilvl; }, 0) / 3);
    state.bag = state.bag.filter(function (it) { return use.indexOf(it) < 0; });
    // v1.1：15% 概率跳级（品质 +2，上限传说）
    const jump = r + 2 <= 4 && Math.random() < 0.15;
    const better = makeItem(slot, avgIlvl + 2 + (jump ? 2 : 0), 0, jump ? r + 2 : r + 1);
    addToBag(state, better);
    // v2.7：合成产物若强于当前已装备，写入战利品横幅高亮 + 日志标记
    const cur = state.gear[slot];
    const upgrade = cur ? Math.max(0, Math.round(effScore(better) - effScore(cur))) : 0;
    log(state, '✧ 三合一：' + RARITY_LABEL[r] + ' → ' + (jump ? '★跳级 ' : '') + RARITY_LABEL[better.r] + ' ' + better.name + (upgrade > 0 ? ' ▲ 强于当前 +' + upgrade : ''), 'loot');
    pushLoot(state, better, false, 'bag', upgrade, 'combine');
    return better;
  }

  /* ── v2.2 主动技能「过载」：对全体敌人造成 3.5 倍攻击伤害，随后 8 秒攻击 +20%，冷却 25 秒 ── */
  function useOverload(state) {
    const c = state.combat;
    if (state.activity.type === 'gather') return false;
    if (c.revive > 0 || c.odCd > 0) return false;
    const s = stats(state);
    const targets = (c.monsters || []).filter(function (m) { return m && m.hp > 0 && !(m.boss && m.wall === false); });
    if (!targets.length) return false;
    // v2.3 科技「过载超频」：伤害 +10%/级、冷却 -2 秒/级（下限 8 秒）、增益 +1 秒/级
    const ov = (state.tech && state.tech.th_overload) || 0;
    let total = 0;
    targets.forEach(function (m) {
      const effDef = m.def * (1 - Math.min(0.8, s.pen || 0));
      let d = s.atk * OVERLOAD_MULT * (1 + 0.10 * ov) * (100 / (100 + effDef));
      if (Math.random() < s.crit) d *= s.critDmg;
      m.hp -= d; total += d;
    });
    c.odCd = Math.max(8, OVERLOAD_CD - 2 * ov); c.odT = OVERLOAD_BUFF_T + ov;
    c.odSeq = (c.odSeq || 0) + 1;
    c.dmgAcc += total;
    log(state, '⚡ 过载冲击！对 ' + targets.length + ' 个目标造成 ' + Math.round(total) + ' 伤害', 'proc');
    const dead = (c.monsters || []).filter(function (m) { return m.hp <= 0; }).slice();
    dead.forEach(function (m) { killMonster(state, s, m); });
    return true;
  }

  /* ── v2.2 异常信号事件：战斗中每 55 秒出现一次，35 秒内二选一 ── */
  function spawnEvent(state) {
    const lv = state.hero.level;
    const pool = ['supply', 'merchant', 'rift', 'shard'];
    const id = pool[Math.floor(Math.random() * pool.length)];
    const ev = { id: id, ttl: EVENT_TTL, cost: 0, gold: 0 };
    if (id === 'merchant') ev.cost = Math.round(120 + lv * 45);
    if (id === 'supply') ev.gold = Math.round(40 + lv * 14);
    state.event = ev;
    log(state, '📡 检测到异常信号：' + EVENT_TITLE[id], 'boss');
    return ev;
  }
  function eventInfo(state) {
    const ev = state.event;
    if (!ev) return null;
    const lv = state.hero.level;
    if (ev.id === 'supply') return {
      title: '废弃补给舱', desc: '一艘无人补给舱漂浮在残骸间，舱门还能打开——但只够带走一样东西。',
      choices: [
        { label: '带走修复液 ×3', hint: '续航' },
        { label: '拆解金币 +' + ev.gold, hint: '财富' },
        { label: '搬运材料包', hint: '纤维木/合金矿/星草 各 +' + (6 + Math.floor(lv * 0.5)) }
      ]
    };
    if (ev.id === 'merchant') return {
      title: '流浪商人', desc: '一名独行商人掀开货舱：里面躺着一件史诗装备，开价 ' + ev.cost + ' 金币。',
      choices: [
        { label: '购买史诗装备（' + ev.cost + ' 金）', hint: '随机部位 · i' + (lv + 2) },
        { label: '婉拒离开', hint: '免费' }
      ]
    };
    if (ev.id === 'rift') return {
      title: '不稳定裂隙', desc: '前方裂开一道空间裂隙，里面传出首领级的咆哮。击败它可获得额外战利品（稀有以上必掉 + 符文 + 暗金机会）。',
      choices: [
        { label: '进入裂隙（裂隙首领战）', hint: '高风险高回报' },
        { label: '绕道而行', hint: '安全' }
      ]
    };
    return {
      title: '数据残片', desc: '一段加密数据残片悬浮在空中，可以解析成符文，也可以直接回收成纳米尘。',
      choices: [
        { label: '解析成随机符文', hint: '符文背包' },
        { label: '回收纳米尘 +' + Math.round(12 + lv * 1.5), hint: '材料' }
      ]
    };
  }
  function resolveEvent(state, idx) {
    const ev = state.event;
    if (!ev) return false;
    const lv = state.hero.level;
    if (ev.id === 'supply') {
      if (idx === 0) { state.inv.potion += 3; log(state, '📦 补给舱：修复液 +3', 'loot'); }
      else if (idx === 1) { state.hero.gold += ev.gold; state.records.goldEarned += ev.gold; log(state, '📦 补给舱：金币 +' + ev.gold, 'loot'); }
      else if (idx === 2) { const n = 6 + Math.floor(lv * 0.5); state.inv.wood += n; state.inv.ore += n; state.inv.herb += n; log(state, '📦 补给舱：纤维木 / 合金矿 / 星草 各 +' + n, 'loot'); }
      else return false;
    } else if (ev.id === 'merchant') {
      if (idx === 0) {
        if (state.hero.gold < ev.cost) return false;
        state.hero.gold -= ev.cost;
        equipOrMelt(state, makeItem(randSlot(), lv + 2, 0, 3));
        log(state, '🛒 流浪商人：购得史诗装备', 'loot');
      } else if (idx !== 1) return false;
    } else if (ev.id === 'rift') {
      if (idx === 0) {
        const zd = ZONES[state.activity.type === 'abyss' ? abyssZoneIndex(state) : state.activity.zone];
        const diff = difficultyInfo(state.difficulty);
        const th = threatInfo(state);
        const b = zd.boss;
        const boss = makeMonster(b.name + ' · 裂隙幻影', zd.lvl + 3, true, b);
        boss.baseName = b.name;
        boss.rift = true; boss.elite = true;
        boss.maxHp = Math.round(boss.maxHp * 2.2 * diff.hp * diff.bossHp * th.hp);
        boss.hp = boss.maxHp;
        boss.atk = boss.atk * 1.35 * diff.atk * diff.bossAtk * th.atk;
        boss.xp *= 3 * diff.xp * th.gain; boss.gold *= 3 * diff.gold * th.gain;
        boss.wall = true;
        state.combat.monsters = [boss];
        state.combat.monster = boss;
        state.combat.waveSize = 1;
        state.combat.atkT = 0; state.combat.mAtkT = 0;
        log(state, '⚡ 裂隙开启：' + boss.name + ' 现身！', 'boss');
      } else if (idx !== 1) return false;
    } else if (ev.id === 'shard') {
      if (idx === 0) { const rn = addRune(state, makeRune(lv, 2)); if (rn) log(state, '🧩 数据残片解析：获得 ' + runeName(rn), 'loot'); }
      else if (idx === 1) { const d = Math.round(12 + lv * 1.5); state.inv.dust += d; log(state, '🧩 数据残片回收：纳米尘 +' + d, 'loot'); }
      else return false;
    } else return false;
    state.event = null;
    return true;
  }

  function onDeath(state, s) {
    const c = state.combat;
    state.hero.hp = 0;
    c.monster = null; c.monsters = [];
    c.revive = 8;
    c.killCount = 0;
    c.shield = 0;
    state.records.deaths++;
    const lost = Math.floor(state.hero.gold * 0.1);
    state.hero.gold -= lost;
    if (state.activity.type === 'abyss' && state.abyss.floor > 1) {
      state.abyss.floor--;
      log(state, '✝ 你倒下了……深渊第 ' + (state.abyss.floor + 1) + ' 层失守，退回第 ' + state.abyss.floor + ' 层，损失 ' + lost + ' 金币，8 秒后复活', 'death');
    } else {
      log(state, '✝ 你倒下了……损失 ' + lost + ' 金币，8 秒后复活', 'death');
    }
  }

  function combatTick(state, dt, s) {
    const c = state.combat;
    // v2.2 过载冷却 / 增益计时
    if (c.odCd > 0) c.odCd = Math.max(0, c.odCd - dt);
    if (c.odT > 0) c.odT = Math.max(0, c.odT - dt);
    if (c.revive > 0) {
      c.revive -= dt;
      state.hero.hp = Math.min(s.hp, state.hero.hp + s.hp * 0.3 * dt);
      if (c.revive <= 0) state.hero.hp = s.hp;
      return;
    }
    if (!c.monsters || !c.monsters.length) spawnWave(state);
    // v2.2 异常信号：战斗中每 55 秒游戏时间出现一次（有事件未处理时不重复触发）
    c.eventT = (c.eventT || 0) + dt;
    if (c.eventT >= EVENT_EVERY && !state.event) { c.eventT = 0; spawnEvent(state); }
    const alive = c.monsters.slice(); // 快照，避免遍历时数组被 killMonster 改动

    // 关卡墙：护盾未破的首领始终满血；灼烧对所有怪生效
    alive.forEach(function (m) {
      if (m.boss && m.wall === false) { m.hp = m.maxHp; m.burn = 0; }
      else if (m.burn > 0) {
        const bd = m.burnDmg * dt;
        m.hp -= bd; c.dmgAcc += bd; m.burn -= dt;
        if (m.hp <= 0) killMonster(state, s, m);
      }
    });
    if (!c.monsters.length) return; // 本 tick 已清波，下 tick 刷下一波

    state.hero.hp = Math.min(s.hp, state.hero.hp + s.hp * s.regen * dt);

    // v2.2 能量护盾：每 10 秒获得 15% 最大生命护盾（可叠加多条特效）
    const aegisN = (s.fx && s.fx.aegis) || 0;
    if (aegisN > 0) {
      c.aegisT = (c.aegisT || 0) + dt;
      if (c.aegisT >= 10) { c.aegisT = 0; c.shield = s.hp * 0.15 * aegisN; }
    }
    // v2.3 天赋「相位护盾」：每 12 秒获得最大生命百分比的护盾（与能量护盾取较高值）
    if (s.barrier > 0) {
      c.barT = (c.barT || 0) + dt;
      if (c.barT >= 12) { c.barT = 0; c.shield = Math.max(c.shield || 0, s.hp * s.barrier); }
    }

    const pi = 1 / s.as;
    c.atkT += dt;
    let guard = 0;
    while (c.atkT >= pi && guard++ < 60) {
      c.atkT -= pi;
      playerHit(state, s, 1);
      // 群攻可能一次打死多只，全部结算后若清波则本 tick 结束
      const dead = c.monsters.filter(function (m) { return m.hp <= 0; }).slice();
      dead.forEach(function (m) { killMonster(state, s, m); });
      if (!c.monsters.length) return;
    }

    // 每只存活怪按自身频率攻击英雄
    c.monsters.forEach(function (m) {
      if (m.stun > 0) { m.stun -= dt; return; }
      const mi = 1 / m.as;
      m._mAtkT = (m._mAtkT || 0) + dt;
      let g = 0;
      while (m._mAtkT >= mi && g++ < 60) {
        m._mAtkT -= mi;
        const red = s.def / (s.def + 12 + 14 * state.hero.level);
        // v2.3 天赋「能量回流」/「不动堡垒」：受到伤害减免
        const dr = Math.min(0.5, s.dr || 0);
        let md = Math.max(1, m.atk * (1 - red)) * (1 - dr);
        if (s.undying > 0 && state.hero.hp - md <= 0) md = md * (1 - Math.min(0.4, s.undying));
        // v2.2 护盾优先吸收伤害
        if (c.shield > 0 && md > 0) {
          const ab = Math.min(c.shield, md);
          c.shield -= ab; md -= ab;
        }
        if (md > 0) state.hero.hp -= md;
        const th = (s.thorn || 0) + 0.08 * ((s.fx && s.fx.thorns) || 0);   // v1.1 荆棘甲特效
        if (th > 0 && !(m.boss && m.wall === false)) { m.hp -= md * th; c.dmgAcc += md * th; }   // v2.5 修复：反伤不得绕过未破盾首领的免伤
        if (state.hero.hp <= 0) { onDeath(state, s); return; }
      }
    });
    if (c.revive > 0) return;

    if (state.autoPot && state.hero.hp < s.hp * 0.35) {
      if (state.inv.potion > 0) {
        state.inv.potion--;
        const heal = s.hp * 0.50 * s.pot;
        state.hero.hp = Math.min(s.hp, state.hero.hp + heal);
        log(state, '♨ 饮下修复液，恢复 ' + Math.round(heal) + ' 生命', 'potion');
      } else if (state.hero.hp < s.hp * 0.22) {
        c.revive = 6; c.monster = null; c.monsters = [];
        c.killCount = 0;
        log(state, '… 没有修复液了，你撤退休整', 'warn');
      }
    }

    // 每秒结算一次 DPS 显示
    c.winDmg += c.dmgAcc; c.dmgAcc = 0; c.winT += dt;
    if (c.winT >= 4) {
      c.dpsShow = c.winDmg / c.winT;
      c.winDmg = 0; c.winT = 0;
      if (c.dpsShow > state.records.bestDps) state.records.bestDps = c.dpsShow;
    }
  }

  /* ================================ 采集 / 制造 ================================ */

  // v2.3 采集速率统一公式（UI 与模拟共用）：技能等级 / 誓约印记 / 科技「采集协议」「工业母机」
  function gatherRate(state, key) {
    const g = GATHER[key], sk = state.skills && state.skills[key], h = state.tech || {};
    if (!g || !sk) return 0;
    return g.rate * (1 + 0.08 * (sk.lv - 1)) * (1 + 0.02 * state.hero.marks) *
      (1 + 0.10 * (h.th_gather || 0) + 0.08 * (h.th_industry || 0));
  }
  // v2.3 离线上限：天赋「跃迁续航」+8%/级，科技「跃迁续航」+15%/级
  function offlineCap(state) {
    const t = (state && state.talents) || {}, h = (state && state.tech) || {};
    return OFFLINE_CAP * (1 + 0.08 * (t.t_off || 0)) * (1 + 0.15 * (h.th_offline || 0));
  }

  function gatherTick(state, dt) {
    const key = state.activity.gather;
    const g = GATHER[key];
    const sk = state.skills[key];
    state.gatherT += dt;
    let guard = 0;
    while (state.gatherT >= 1 && guard++ < 60) {
      state.gatherT -= 1;
      state.inv[g.mat] += gatherRate(state, key);
      skillXp(state, key, g.xp);
    }
  }

  function canPay(state, cost) {
    for (const k in cost) if (state.inv[k] < cost[k]) return false;
    return true;
  }
  function pay(state, cost) {
    for (const k in cost) state.inv[k] -= cost[k];
  }

  function craft(state, slot) {
    const cost = CRAFT_COST[slot];
    if (!canPay(state, cost)) return false;
    pay(state, cost);
    const lv = state.skills.forge.lv;
    equipOrMelt(state, makeItem(slot, 3 + lv, Math.floor(lv / 6)), 'craft');   // v2.7 锻造来源高亮
    skillXp(state, 'forge', 10 + (3 + lv) * 1.2);
    return true;
  }

  function alch(state) {
    const cost = { herb: 3 };
    if (!canPay(state, cost)) return 0;
    pay(state, cost);
    const lv = state.skills.alch.lv;
    const n = 1 + Math.floor(lv / 8);
    state.inv.potion += n;
    skillXp(state, 'alch', 6 + lv * 1.5);
    return n;
  }

  function chestIlvl(state) {
    return Math.max(3 + state.skills.forge.lv + 2, ZONES[state.activity.zone].lvl);
  }
  function chestCost(state) {
    const ilvl = chestIlvl(state);
    // v2.5 开箱成本：60 + ilvl^1.8 × 14（Lv96 约 5.2 万）
    return Math.round(60 + Math.pow(ilvl, 1.8) * 14);
  }
  function buyChest(state) {
    const cost = chestCost(state);
    if (state.hero.gold < cost) return false;
    state.hero.gold -= cost;
    const it = makeItem(randSlot(), chestIlvl(state), 0);
    equipOrMelt(state, it);
    // 返回本次开出的装备（即使被自动装备/熔解也返回），供 UI 播放开箱互动
    return it;
  }

  function buy(state, key) {
    const it = SHOP[key];
    if (!it || state.hero.gold < it.cost) return false;
    state.hero.gold -= it.cost;
    for (const k in it.give) state.inv[k] += it.give[k];
    return true;
  }

  function talentUnlocked(state, t) {
    if (t.parent && (state.talents[t.parent] || 0) < (t.need || 1)) return false;
    if (Array.isArray(t.also)) {
      for (let i = 0; i < t.also.length; i++) {
        const a = t.also[i];
        if ((state.talents[a.id] || 0) < (a.need || 1)) return false;
      }
    }
    return true;
  }

  function buyTalent(state, id) {
    const t = TALENT_MAP[id];
    if (!t) return false;
    if (state.hero.points <= 0) return false;
    if (state.talents[id] >= t.max) return false;
    if (!talentUnlocked(state, t)) return false;
    state.hero.points--;
    state.talents[id]++;
    return true;
  }

  /* ── v2.3 科技树 ── */
  function techUnlocked(state, t) {
    if (!t.parent) return true;
    return ((state.tech && state.tech[t.parent]) || 0) >= (t.need || 1);
  }
  function techCost(t) { return t.cost || 1; }
  function buyTech(state, id) {
    const t = TECH_MAP[id];
    if (!t) return false;
    if (!state.tech) state.tech = {};
    const rank = state.tech[id] || 0;
    if (rank >= t.max) return false;
    if ((state.techPts || 0) < techCost(t)) return false;
    if (!techUnlocked(state, t)) return false;
    state.techPts -= techCost(t);
    state.tech[id] = rank + 1;
    log(state, '⚙ 科技研究：' + t.name + ' Lv ' + state.tech[id], 'level');
    return true;
  }

  /* ── v2.5 溢出出口：金币熔铸星核 / 研究点兑换星核（深渊解锁后开放） ── */
  function goldCoreCost(state) {
    const n = Math.max(0, Math.min(GOLD_CORE_LIMIT, (state && state.goldCores) || 0));
    return Math.round(GOLD_CORE_BASE * Math.pow(GOLD_CORE_STEP, n));
  }
  function buyGoldCore(state) {
    if (!abyssUnlocked(state)) return false;
    if (!state.abyss) return false;
    if ((state.goldCores || 0) >= GOLD_CORE_LIMIT) return false;
    const cost = goldCoreCost(state);
    if (state.hero.gold < cost) return false;
    state.hero.gold -= cost;
    state.goldCores = (state.goldCores || 0) + 1;
    state.abyss.cores = (state.abyss.cores || 0) + 1;
    log(state, '✦ 金币熔铸：星核 +1（消耗 ' + cost + ' 金币 · 本次转生 ' + state.goldCores + ' / ' + GOLD_CORE_LIMIT + ' 次）', 'loot');
    return true;
  }
  function techMaxed(state) {
    for (let i = 0; i < TECH.length; i++) {
      const t = TECH[i];
      if (((state.tech && state.tech[t.id]) || 0) < t.max) return false;
    }
    return true;
  }
  function techToCores(state) {
    if (!techMaxed(state)) return 0;
    const pts = Math.floor(state.techPts || 0);
    if (pts <= 0) return 0;
    const cores = pts * TECH_CORE_RATE;
    state.techPts = 0;
    if (!state.abyss) state.abyss = { floor: 1, best: 0, cores: 0, blessing: { atk: 0, hp: 0, drop: 0 } };
    state.abyss.cores = (state.abyss.cores || 0) + cores;
    log(state, '✦ 研究点兑换：' + pts + ' 研究点 → ' + cores + ' 星核（1:' + TECH_CORE_RATE + '）', 'loot');
    return cores;
  }

  function setZone(state, i) {
    if (i < 0 || i >= ZONES.length) return;
    if (state.hero.level < ZONES[i].req) return;
    if (state.activity.zone === i && state.activity.type === 'combat') return;
    state.activity.type = 'combat';
    state.activity.zone = i;
    state.combat.monster = null; state.combat.monsters = [];
    state.combat.killCount = 0;
    state.combat.atkT = 0; state.combat.mAtkT = 0;
  }

  // v2.5 自动推进：优先「当前难度未通关、墙达标、等级最高」的区域；没有才回落到「已达标最高级区域」
  // 避免旧版贪心只选最高级已达标区域、跳过带墙区域后永不回头导致主线堵死。
  // 返回新区域 index（-1 表示未切换），供日志/UI 提示。
  function autoAdvanceZone(state) {
    if (!state.autoAdvance || state.activity.type !== 'combat') return -1;
    const cl = (state.clears && state.clears[state.difficulty || 'normal']) || {};
    let best = -1, bestLvl = -1, any = -1, anyLvl = -1;
    for (let i = 0; i < ZONES.length; i++) {
      const z = ZONES[i];
      if (state.hero.level < z.req) continue;      // 等级不够
      if (!wallMet(state, z.boss)) continue;        // 关卡墙未达标，跳过
      if (z.lvl > anyLvl) { anyLvl = z.lvl; any = i; }
      if (!cl[i] && z.lvl > bestLvl) { bestLvl = z.lvl; best = i; }
    }
    const pick = best >= 0 ? best : any;
    if (pick < 0 || pick === state.activity.zone) return -1;
    const from = ZONES[state.activity.zone].name;
    setZone(state, pick);
    log(state, '⚑ 自动前往 ' + ZONES[pick].name + '（Lv' + ZONES[pick].lvl + '）· 离开 ' + from, 'level');
    return pick;
  }

  function setGather(state, key) {
    if (!GATHER[key]) return;
    state.activity.type = 'gather';
    state.activity.gather = key;
  }

  /* ================================ 转生 ================================ */

  /* v2.6 军衔：rankIndex 返回当前军衔下标（0=列兵）；rankInfo 返回当前 / 下一军衔与进度 */
  function rankIndex(state) {
    const p = (state && state.hero && state.hero.prestiges) || 0;
    let idx = 0;
    for (let i = 0; i < RANKS.length; i++) if (p >= RANKS[i].prestiges) idx = i;
    return idx;
  }

  function rankInfo(state) {
    const idx = rankIndex(state);
    const p = (state && state.hero && state.hero.prestiges) || 0;
    const r = RANKS[idx], nxt = RANKS[idx + 1] || null;
    return {
      idx: idx, name: r.name, rank: r, next: nxt, prestiges: p,
      max: !nxt,
      need: nxt ? nxt.prestiges : r.prestiges,
      remain: nxt ? Math.max(0, nxt.prestiges - p) : 0,
      progress: nxt ? Math.max(0, Math.min(1, (p - r.prestiges) / Math.max(1, nxt.prestiges - r.prestiges))) : 1,
      gold: RANK_GOLD_PER * idx, xp: RANK_XP_PER * idx, drop: RANK_DROP_PER * idx,
      bonusText: idx > 0 ? ('金币 +' + Math.round(RANK_GOLD_PER * idx * 100) + '% · 经验 +' + (RANK_XP_PER * idx * 100).toFixed(1).replace(/\.0$/, '') + '% · 掉率 +' + (RANK_DROP_PER * idx * 100).toFixed(1).replace(/\.0$/, '') + '%') : '无（列兵）'
    };
  }

  function prestigeGain(state) {
    if (state.hero.level < PRESTIGE_LEVEL) return 0;
    return Math.max(1, Math.floor((state.hero.level - 14) / 3));
  }

  function prestige(state) {
    const gain = prestigeGain(state);
    if (!gain) return 0;
    const rankBefore = rankIndex(state);          // v2.6 军衔晋升检测
    state.hero.marks += gain;
    state.hero.prestiges++;
    const rankAfter = rankIndex(state);
    // v2.5 当前难度独立转生计数 +1（关卡墙按难度读取；总印记 / 总转生仍全局累计）
    if (!state.prestigeByDiff) { state.prestigeByDiff = {}; DIFFICULTY_IDS.forEach(function (d) { state.prestigeByDiff[d] = 0; }); }
    const pdiff = state.difficulty || 'normal';
    state.prestigeByDiff[pdiff] = (state.prestigeByDiff[pdiff] || 0) + 1;
    state.lastPrestigeGain = gain;
    state.goldCores = 0;   // v2.5 金币熔铸星核：每次转生限 20 次（计数重置）
    state.hero.level = 1; state.hero.xp = 0; state.hero.points = 0;
    state.hero.gold = 0;
    state.gear = emptyGear();
    state.bag = [];
    state.inv = { wood: 0, ore: 0, herb: 0, potion: 3, dust: 0 };
    for (const k in state.skills) state.skills[k] = { lv: 1, xp: 0 };
    for (const k in state.talents) state.talents[k] = 0;
    state.activity = { type: 'combat', zone: 0, gather: 'wood' };
    state.combat = { monster: null, monsters: [], waveSize: 0, killCount: 0, waveDone: false, atkT: 0, mAtkT: 0, revive: 0, dpsShow: 0, dmgAcc: 0, winDmg: 0, winT: 0, hitSeq: 0, lastHitAt: -99, procSeq: 0, procType: '', procAt: -99, lastHitDmg: 0, lastCrit: false, lastProc: '', lastAoe: 0, odCd: 0, odT: 0, odSeq: 0, shield: 0, aegisT: 0, barT: 0, eventT: 0, chainProc: 0 };
    state.event = null;
    state.gatherT = 0;
    state.hero.hp = stats(state).hp;
    log(state, '✹ 重铸誓约：获得 ' + gain + ' 枚誓约印记（累计 ' + state.hero.marks + ' 枚）', 'oath');
    if (rankAfter > rankBefore) {
      const ri = rankInfo(state);
      log(state, '⬆ 军衔晋升：' + RANKS[rankBefore].name + ' → ' + RANKS[rankAfter].name + '（累计转生 ' + state.hero.prestiges + ' 次 · 军衔津贴 ' + ri.bonusText + '）', 'oath');
    }
    return gain;
  }

  /* ================================ 主循环 ================================ */

  function tick(state, dt) {
    state.records.time += dt;
    autoBuyPotTick(state);          // v1.2 自动补药：开战前先把修复液补足
    // v2.2 异常信号倒计时
    if (state.event) {
      state.event.ttl -= dt;
      if (state.event.ttl <= 0) { state.event = null; log(state, '📡 异常信号已消失。', 'info'); }
    }
    const s = stats(state);
    if (state.hero.hp > s.hp) state.hero.hp = s.hp;
    if (state.activity.type === 'combat' || state.activity.type === 'abyss') {
      combatTick(state, dt, s);
    } else {
      state.hero.hp = Math.min(s.hp, state.hero.hp + s.hp * 0.05 * dt);
      gatherTick(state, dt);
    }
    autoCombineTick(state);         // v1.2 自动三合一：战斗/掉落之后整理背包
    autoRuneCombineTick(state);     // v2.4 自动符文合成：3 同品质 → 1 高一档（可关闭）
  }

  function advance(state, seconds, quiet) {
    let remain = seconds;
    if (quiet) state._quiet = true;
    while (remain > 1e-9) {
      const dt = Math.min(TICK, remain);
      tick(state, dt);
      remain -= dt;
    }
    if (quiet) state._quiet = false;
  }

  /* ================================ 导出 ================================ */

  return {
    TICK: TICK, SAVE_VERSION: SAVE_VERSION, OFFLINE_CAP: OFFLINE_CAP, BOSS_WAVES: BOSS_WAVES, PRESTIGE_LEVEL: PRESTIGE_LEVEL,
    CLASSES: CLASSES, ZONES: ZONES, REALMS: REALMS, DIFFICULTIES: DIFFICULTIES, DIFFICULTY_IDS: DIFFICULTY_IDS,
    GATHER: GATHER, SKILLS: SKILLS, MATERIALS: MATERIALS,
    difficultyInfo: difficultyInfo, difficultyUnlocked: difficultyUnlocked, setDifficulty: setDifficulty,
    realmCleared: realmCleared, clearedRealmCount: clearedRealmCount,
    realmOf: realmOf, heroPower: heroPower, wallMet: wallMet, wallStatus: wallStatus,
    DIFF_WALL: DIFF_WALL, WALL_POWER_MUL: WALL_POWER_MUL, diffWallAdd: diffWallAdd, diffPrestigeCount: diffPrestigeCount, wallNeed: wallNeed,
    TALENTS: TALENTS, RARITIES: RARITIES, CRAFT_COST: CRAFT_COST, CRAFT_NAME: CRAFT_NAME,
    RARITY_PREFIX: RARITY_PREFIX, ITEM_NAMES: ITEM_NAMES, SLOTS: SLOTS, SLOT_WEIGHT: SLOT_WEIGHT,
    SHOP: SHOP, STAT_LABEL: STAT_LABEL, STAT_PCT: STAT_PCT,
    baseAtk: baseAtk, baseHp: baseHp, baseDef: baseDef, xpNeed: xpNeed, skillXpNeed: skillXpNeed,
    stats: stats, power: power, newGame: newGame, hydrate: hydrate,
    tick: tick, advance: advance, gainXp: gainXp, skillXp: skillXp,
    craft: craft, alch: alch, buy: buy, buyChest: buyChest, chestCost: chestCost, buyTalent: buyTalent, canPay: canPay,
    addToBag: addToBag, equipFromBag: equipFromBag, unequipSlot: unequipSlot, meltFromBag: meltFromBag, meltBagBy: meltBagBy,
    upgradeCost: upgradeCost, upgradeEquipped: upgradeEquipped, combineGroups: combineGroups, combine: combine,
    effStats: effStats, effScore: effScore, BAG_CAP: BAG_CAP, UP_MAX: UP_MAX, UP_STEP: UP_STEP, RARITY_LABEL: RARITY_LABEL,
    SOCKETS_BY_R: SOCKETS_BY_R, RUNE_STATS: RUNE_STATS, ITEM_FX: ITEM_FX, ITEM_FX_MAP: ITEM_FX_MAP, RUNE_CAP: RUNE_CAP,
    RUNE_CRAFT_COST: RUNE_CRAFT_COST, UNSOCKET_COST: UNSOCKET_COST, makeRune: makeRune, runeName: runeName,
    runeCraftCost: runeCraftCost, runeCombineCost: runeCombineCost,
    craftRune: craftRune, socketRune: socketRune, unsocketRune: unsocketRune, meltRune: meltRune, runeMeltValue: runeMeltValue, addRune: addRune, toggleLock: toggleLock,
    combineAllRunes: combineAllRunes, autoRuneCombineTick: autoRuneCombineTick,
    rollItemStats: rollItemStats, salvageYield: salvageYield, reforgeCost: reforgeCost, fxRerollCost: fxRerollCost,
    salvageFromBag: salvageFromBag, reforgeItem: reforgeItem, rerollFx: rerollFx,
    SHRINE_MAX: SHRINE_MAX, SHRINE_PER: SHRINE_PER, SHRINE_TIERS: SHRINE_TIERS, shrineNeed: shrineNeed, shrineBonus: shrineBonus, offerShrine: offerShrine,
    AUTO_MELT_LABELS: AUTO_MELT_LABELS, AUTO_POT_KEEP: AUTO_POT_KEEP, autoBuyPotTick: autoBuyPotTick, autoCombineTick: autoCombineTick,
    talentUnlocked: talentUnlocked, waveSize: waveSize, killMonster: killMonster, spawnWave: spawnWave,
    gatherRate: gatherRate, offlineCap: offlineCap, bagCap: bagCap,
    setZone: setZone, setGather: setGather, autoAdvanceZone: autoAdvanceZone, prestige: prestige, prestigeGain: prestigeGain,
    makeItem: makeItem, itemScore: itemScore, equipOrMelt: equipOrMelt, STAT_LABEL_KEYS: Object.keys(STAT_LABEL),
    /* v2.2 */
    THREAT_MAX: THREAT_MAX, THREAT_HP: THREAT_HP, THREAT_ATK: THREAT_ATK, THREAT_GAIN: THREAT_GAIN, THREAT_DROP: THREAT_DROP,
    ABYSS_WAVES: ABYSS_WAVES, ABYSS_BLESS_MAX: ABYSS_BLESS_MAX, ABYSS_BLESS_PER: ABYSS_BLESS_PER,
    OVERLOAD_CD: OVERLOAD_CD, OVERLOAD_MULT: OVERLOAD_MULT, OVERLOAD_BUFF: OVERLOAD_BUFF, OVERLOAD_BUFF_T: OVERLOAD_BUFF_T,
    EVENT_EVERY: EVENT_EVERY, EVENT_TTL: EVENT_TTL, EVENT_TITLE: EVENT_TITLE,
    ELITE_CHANCE: ELITE_CHANCE, UNIQUE_BOSS_CHANCE: UNIQUE_BOSS_CHANCE, UNIQUE_ELITE_CHANCE: UNIQUE_ELITE_CHANCE, UNIQUE_PITY: UNIQUE_PITY,
    UNIQUES: UNIQUES, UNIQUE_MAP: UNIQUE_MAP, makeUnique: makeUnique, grantUnique: grantUnique, makeItemGuaranteed: makeItemGuaranteed, pushLoot: pushLoot,
    RUNE_WORDS: RUNE_WORDS, RUNE_WORD_MAP: RUNE_WORD_MAP, runewordOf: runewordOf,
    runeGroups: runeGroups, combineRunes: combineRunes,
    threatInfo: threatInfo, setThreat: setThreat, currentZone: currentZone,
    abyssUnlocked: abyssUnlocked, abyssZoneIndex: abyssZoneIndex, abyssFloorInfo: abyssFloorInfo,
    enterAbyss: enterAbyss, exitAbyss: exitAbyss, abyssFloorClear: abyssFloorClear, abyssBlessCost: abyssBlessCost, buyAbyssBless: buyAbyssBless,
    useOverload: useOverload, spawnEvent: spawnEvent, eventInfo: eventInfo, resolveEvent: resolveEvent, makeElite: makeElite,
    /* v2.3 天赋扩展 / 科技树 / 深渊不封顶里程碑 */
    TECH: TECH, TECH_MAP: TECH_MAP, techUnlocked: techUnlocked, techCost: techCost, buyTech: buyTech,
    abyssBlessMax: abyssBlessMax, abyssCoresGain: abyssCoresGain, abyssMilestoneNext: abyssMilestoneNext,
    /* v2.5 平衡补丁 */
    GOLD_RATE: GOLD_RATE, GOLD_CORE_BASE: GOLD_CORE_BASE, GOLD_CORE_STEP: GOLD_CORE_STEP, GOLD_CORE_LIMIT: GOLD_CORE_LIMIT,
    TECH_CORE_RATE: TECH_CORE_RATE, LEGENDARY_PITY: LEGENDARY_PITY, ELITE_TECH_CHANCE: ELITE_TECH_CHANCE, BOSS_REPEAT_TECH_CHANCE: BOSS_REPEAT_TECH_CHANCE,
    goldCoreCost: goldCoreCost, buyGoldCore: buyGoldCore, techMaxed: techMaxed, techToCores: techToCores,
    /* v2.6 军衔系统 */
    RANKS: RANKS, RANK_GOLD_PER: RANK_GOLD_PER, RANK_XP_PER: RANK_XP_PER, RANK_DROP_PER: RANK_DROP_PER, rankIndex: rankIndex, rankInfo: rankInfo
  };
});
