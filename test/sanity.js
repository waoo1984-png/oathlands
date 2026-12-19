const G = require('../src/core.js');
const assert = require('assert');

// 1) 初始状态
let st = G.newGame('warrior');
assert.strictEqual(st.hero.level, 1);
let s = G.stats(st);
assert.ok(s.hp > 100 && s.atk > 5, 'stats ok: ' + JSON.stringify({hp:s.hp, atk:s.atk}));
assert.ok(st.hero.hp === s.hp);

// 2) 离线 8 小时（战斗）
st = G.newGame('mage');
G.tick(st, 0.5);
st.log = [];
let t0 = Date.now();
G.advance(st, 8*3600, true);
console.log('offline 8h battle -> lv', st.hero.level, 'kills', st.records.kills, 'boss', st.records.bosses,
  'lvl up in', Date.now()-t0, 'ms', 'deaths', st.records.deaths, 'gold', Math.round(st.hero.gold),
  'items', st.records.items, 'log len', st.log.length);
assert.ok(Number.isFinite(st.hero.hp) && st.hero.hp > 0, 'hp finite');
assert.ok(st.log.length === 0, 'quiet offline should not log');

// 3) 离线 8 小时（采集）
st = G.newGame('ranger');
G.setGather(st, 'wood');
G.advance(st, 8*3600, true);
console.log('offline 8h gather -> wood', Math.round(st.inv.wood), 'skill lv', st.skills.wood.lv);
assert.ok(st.inv.wood > 20000);

// 4) 转生
st = G.newGame('warrior');
G.advance(st, 600, true);
st.hero.level = 30; st.hero.xp = 0;
const gain = G.prestige(st);
console.log('prestige -> gain', gain, 'marks', st.hero.marks, 'lv', st.hero.level, 'gold', st.hero.gold, 'pot', st.inv.potion);
assert.ok(gain >= 1 && st.hero.level === 1 && st.hero.marks === gain);

// 5) 天赋前置
st = G.newGame('warrior'); st.hero.points = 10;
assert.strictEqual(G.buyTalent(st, 't_as'), false, 'locked behind t_crit');
assert.strictEqual(G.buyTalent(st, 't_atk'), true);
G.buyTalent(st, 't_atk'); // rank 2
assert.strictEqual(G.buyTalent(st, 't_crit'), true, 'unlocks after 2 ranks');
// v0.7 分支树：两条分支必须各自从根派生，互不为前置
assert.strictEqual(G.TALENTS.length, 32, '32 个天赋节点（v2.3：每系新增 4 层与 5 层终极节点）');
assert.strictEqual(G.buyTalent(st, 't_smash'), false, 'B 分支不能越过 t_break');
assert.strictEqual(G.buyTalent(st, 't_break'), true, '根 2 级后可点 B 分支起点');
assert.strictEqual(G.buyTalent(st, 't_undying'), false, '守系 B 分支仍锁定');
assert.ok(G.talentUnlocked(st, G.TALENTS.filter(t => t.id === 't_break')[0]), 'talentUnlocked 正确');
console.log('talents ok', JSON.stringify(st.talents));

// 6) 序列化往返
st = G.newGame('ranger'); G.advance(st, 600, true);
const json = JSON.stringify(st);
const st2 = G.hydrate(JSON.parse(json));
assert.ok(Math.abs(G.stats(st2).atk - G.stats(st).atk) < 1e-9);
console.log('hydrate ok, time', st2.records.time);

// 7) 制造 / 商店
st = G.newGame('warrior'); st.inv.wood = 99; st.inv.ore = 99;
assert.strictEqual(G.craft(st, 'weapon'), true);
assert.ok(st.gear.weapon);
st.inv.herb = 3; assert.ok(G.alch(st) === 1);
st.hero.gold = 5000; const c0 = G.chestCost(st); assert.ok(G.buyChest(st)); assert.ok(st.hero.gold === 5000 - c0);
console.log('craft ok', st.gear.weapon.name, G.RARITIES[st.gear.weapon.r].name, 'ilvl', st.gear.weapon.ilvl);

// 8) 长时间不 NaN：随机 4 小时 x 3 职业
for (const cls of ['warrior','mage','ranger']) {
  st = G.newGame(cls);
  for (let i=0;i<4*3600/0.5;i++) { G.tick(st, 0.5); if (i%120===0) { if (st.hero.points) G.buyTalent(st,'t_atk'); } }
  assert.ok(Number.isFinite(G.stats(st).atk) && Number.isFinite(st.hero.hp) && Number.isFinite(st.hero.xp));
  console.log(cls, '4h ok lv', st.hero.level, 'kills', st.records.kills, 'deaths', st.records.deaths);
}
// 9) v0.6 三大地图 / 难度 / 关卡墙
assert.strictEqual(G.REALMS.length, 3, '三大地图');
assert.strictEqual(G.ZONES.length, 18, '18 个区域（每大地图 6 关）');
assert.ok(G.REALMS.every(r => r.zones.length === 6), '每张大地图 6 个区域');
assert.strictEqual(G.DIFFICULTIES.length, 4, '4 档难度（v2.2 新增梦魇）');
assert.strictEqual(G.BOSS_WAVES, 10, '首领每清 10 波刷新（v2.5 按波次计数）');
assert.strictEqual(G.realmOf(0).id, 'continent');
assert.strictEqual(G.realmOf(5).id, 'ocean');
assert.strictEqual(G.realmOf(8).id, 'sky');
// v1.0 难度改为阶段解锁：普通默认；困难需普通 3 图通关；炼狱需困难 3 图通关
function killBossAt(s, zi) {
  s.activity.type = 'combat'; s.activity.zone = zi;
  const b = { name: 'B' + zi, lvl: 1, boss: true, hp: 1, maxHp: 1, atk: 1, def: 0, as: 1, xp: 0, gold: 0, wall: true, stun: 0, burn: 0, burnDmg: 0 };
  s.combat.monsters = [b]; s.combat.monster = b;
  G.killMonster(s, G.stats(s), b);
}
st = G.newGame('warrior');
assert.strictEqual(st.difficulty, 'normal', '默认普通难度');
assert.ok(G.difficultyUnlocked(st, 'normal'), '普通默认解锁');
assert.ok(!G.difficultyUnlocked(st, 'hard'), '未通关普通时困难锁定');
assert.ok(!G.difficultyUnlocked(st, 'hell'), '未通关时炼狱锁定');
st.hero.prestiges = 3;
assert.ok(!G.difficultyUnlocked(st, 'hard'), '转生次数不再直接解锁困难（改为阶段解锁）');
// 普通：通关 1 张地图（大陆）仍不解锁困难
G.REALMS[0].zones.forEach(zi => killBossAt(st, zi));
assert.strictEqual(G.clearedRealmCount(st, 'normal'), 1, '普通通关 1 张地图计数');
assert.ok(!G.difficultyUnlocked(st, 'hard'), '只通关 1 张地图时困难仍锁定');
// 普通：通关全部 3 张地图 → 解锁困难
G.REALMS.slice(1).forEach(r => r.zones.forEach(zi => killBossAt(st, zi)));
assert.strictEqual(G.clearedRealmCount(st, 'normal'), 3, '普通 3 张地图全部通关');
assert.ok(G.difficultyUnlocked(st, 'hard'), '普通 3 图通关后解锁困难');
assert.ok(!G.difficultyUnlocked(st, 'hell'), '困难未通关时炼狱仍锁定');
assert.ok(G.setDifficulty(st, 'hard'), '解锁后可切到困难难度');
// 困难：通关 1 张地图不解锁炼狱，3 张全通才解锁
G.REALMS[0].zones.forEach(zi => killBossAt(st, zi));
assert.ok(!G.difficultyUnlocked(st, 'hell'), '困难只通关 1 张地图时炼狱仍锁定');
G.REALMS.slice(1).forEach(r => r.zones.forEach(zi => killBossAt(st, zi)));
assert.ok(G.difficultyUnlocked(st, 'hell'), '困难 3 图通关后解锁炼狱');
assert.ok(G.setDifficulty(st, 'hell'), '解锁后可切到炼狱难度');
assert.strictEqual(G.hydrate(st).difficulty, 'hell', '难度写入存档');
assert.strictEqual(Object.keys(G.hydrate(st).clears.normal).length, 18, '通关记录写入存档');
st.difficulty = 'not-a-diff';
assert.strictEqual(G.hydrate(st).difficulty, 'normal', '非法难度回退普通');
// 旧存档（无 clears 字段）读入：难度回退普通、clears 补齐为空
const oldNoClears = JSON.parse(JSON.stringify(st));
delete oldNoClears.clears; oldNoClears.difficulty = 'hard';
assert.strictEqual(G.hydrate(oldNoClears).difficulty, 'normal', '旧存档无通关记录时困难回退普通');
assert.ok(G.hydrate(oldNoClears).clears && Object.keys(G.hydrate(oldNoClears).clears).length === 4, '旧存档 clears 补齐四档');
// 关卡墙：达标放行 / 未达标拦截 / 战力计算
const b4 = G.ZONES[3].boss;
st = G.newGame('warrior'); st.hero.level = 30; st.hero.prestiges = 0;
assert.ok(!G.wallMet(st, b4), '未转生时 BOSS 关卡墙拦截');
st.hero.prestiges = 1; st.hero.marks = 0; st.prestigeByDiff.normal = 1;
G.SLOTS.forEach(slot => { st.gear[slot] = G.makeItem(slot, 30, 0, 0); });
assert.ok(!G.wallMet(st, b4), 'v2.5：低品质+0 装备不再自动达标战力门槛（×1.35）');
st.hero.marks = 10;
G.SLOTS.forEach(slot => { st.gear[slot].up = 4; st.gear[slot].score = G.effScore(st.gear[slot]); });
assert.ok(G.wallMet(st, b4), '强化到稀有+4 + 本难度转生 1 次后关卡墙放行');
assert.ok(G.heroPower(st) > 4000 && Number.isFinite(G.heroPower(st)), '战力计算有效');
// BOSS 未达标时完全免伤（推进战斗后 HP 不掉）
st = G.newGame('warrior'); st.hero.level = 30; st.inv.potion = 99; G.setZone(st, 3);
st.combat.killCount = G.BOSS_WAVES; st.combat.monster = null;
G.tick(st, 0.5);
for (let i = 0; i < 40; i++) G.tick(st, 0.5);
assert.ok(st.combat.monster && st.combat.monster.boss && st.combat.monster.hp === st.combat.monster.maxHp, '关卡墙未达标 BOSS 满血免伤');
console.log('v0.6 realms/difficulty/wall ok');

// 10) v0.8 自动推进开关
st = G.newGame('warrior');
assert.strictEqual(st.autoAdvance, false, '自动推进默认关闭');
st.hero.level = 30;
assert.strictEqual(G.autoAdvanceZone(st), -1, '关闭时不推进');
st.autoAdvance = true;
assert.strictEqual(G.hydrate(st).autoAdvance, true, '自动推进写入存档');
const adv = G.autoAdvanceZone(st);
assert.ok(adv >= 0 && G.ZONES[adv].lvl >= 20, '开启后推进到已解锁的高等级区域');
// 关卡墙未达标的区域被跳过（停在可用最高而非墙前）
st = G.newGame('warrior'); st.autoAdvance = true; st.hero.level = 40; st.hero.prestiges = 0;
const adv2 = G.autoAdvanceZone(st);
assert.ok(adv2 >= 0 && G.wallMet(st, G.ZONES[adv2].boss), '推进目标必已通过关卡墙');
// 升级触发推进
st = G.newGame('warrior'); st.autoAdvance = true; st.hero.level = 6;
G.gainXp(st, 5000);
assert.ok(st.hero.level > 6 && st.activity.zone > 0, '升级后自动前往新关卡');
console.log('v0.8 auto-advance ok');
// 11) v0.9 群攻：波次多怪 + 群攻结算
st = G.newGame('warrior');
G.tick(st, 0.5);
assert.ok(st.combat.monsters.length >= 3 && st.combat.monsters.length <= 6, '首波刷出 3~6 只怪物');
assert.strictEqual(st.combat.monster, st.combat.monsters[0], '主目标兼容引用指向波次首只');
const waveN = st.combat.monsters.length;
assert.strictEqual(G.stats(st).splash, 0, '默认无溅射加成');
st.talents.t_sweep = 3; st.hero.talentPoints = 10;
const s2 = G.stats(st);
assert.ok(Math.abs(s2.splash - 0.18) < 1e-9, '横扫 3 级：溅射 +18%');
assert.strictEqual(s2.aoeSize, 1, '横扫 3 级：同屏目标 +1');
assert.ok(G.waveSize(st) >= 4, '波次规模随横扫增大');
st.talents.t_fate = 2;
assert.ok(Math.abs(G.stats(st).splash - 0.26) < 1e-9, '群猎 2 级：溅射再 +8%');
// 群攻一次命中全体：一次 hitSeq 让所有怪掉血
st = G.newGame('mage'); st.hero.level = 5; st.hero.talentPoints = 0;
G.tick(st, 0.5);
const before = st.combat.monsters.map(m => m.hp);
st.combat.atkT = 99; G.tick(st, 0.5);
const after = st.combat.monsters.map(m => m.hp);
const hurt = after.filter((hp, i) => hp < before[i]).length;
assert.ok(hurt >= 2 || st.combat.monsters.length < before.length, '一次普攻同时伤害多只怪物');
// 清波才推进 killCount：杀 1 只不推进
st = G.newGame('warrior'); G.tick(st, 0.5);
const kc0 = st.combat.killCount;
G.killMonster(st, G.stats(st), st.combat.monsters[0]);
assert.strictEqual(st.combat.killCount, kc0, '波次未清空时 killCount 不推进');
while (st.combat.monsters.length) G.killMonster(st, G.stats(st), st.combat.monsters[0]);
assert.strictEqual(st.combat.killCount, kc0 + 1, '清空一波 killCount +1');
assert.ok(st.records.waves >= 1, 'records.waves 统计波次');
// 旧存档兼容：无 monsters 字段的旧战斗状态被补齐
const oldSave = JSON.parse(JSON.stringify(G.newGame('warrior')));
delete oldSave.combat.monsters; oldSave.combat.monster = null;
const h = G.hydrate(oldSave);
assert.ok(Array.isArray(h.combat.monsters) && h.combat.monsters.length === 0, '旧存档兼容：monsters 补齐为空数组');
console.log('v0.9 aoe ok');
// 12) v1.1 装备系统（借鉴《塔斯克巴英雄》魔方）：孔位 / 符文镶嵌 / 传奇特效 / 锁定 / 合成跳级
st = G.newGame('warrior');
assert.deepStrictEqual(G.SOCKETS_BY_R, [0, 0, 1, 2, 3], '孔位数按品质：普通/精良 0，稀有 1，史诗 2，传说 3');
const r0 = G.makeItem('weapon', 20, 0, 0), r2 = G.makeItem('weapon', 20, 0, 2), r4 = G.makeItem('weapon', 20, 0, 4);
assert.strictEqual(r0.sockets, 0, '普通装备无孔');
assert.strictEqual(r2.sockets, 1, '稀有装备 1 孔');
assert.strictEqual(r4.sockets, 3, '传说装备 3 孔');
assert.ok(Array.isArray(r2.runes) && r2.runes.length === 1 && r2.runes[0] === null, '新装备孔位为空');
// 符文打造：消耗材料 + 金币 → 符文进符文背包
st.hero.gold = 5000; st.inv.ore = 20; st.inv.herb = 20; st.hero.level = 20;
const rnC = G.craftRune(st);
assert.ok(rnC && rnC.id > 0 && st.runes.length === 1 && st.hero.gold === 5000 - G.runeCraftCost(st).gold, '符文打造消耗材料并进入符文背包');
assert.ok(G.runeName(rnC).indexOf('符文') >= 0, '符文名称生成');
// 镶嵌：属性生效 + 评分上升
st.gear.weapon = r2; r2.uid = 99; st.nextUid = 100;
const atkA = G.stats(st).atk, scoreA = G.effScore(r2);
const rnAtk = { id: 5, k: 'atk', r: 2, ilvl: 20, v: 40 }; st.runes.push(rnAtk); st.nextRune = 10;
assert.ok(G.socketRune(st, 99, 5, 0), '符文镶入空孔');
assert.strictEqual(r2.runes[0].k, 'atk', '孔位记录已镶符文');
assert.ok(Math.abs(G.stats(st).atk - (atkA + 40)) < 1e-9, '镶嵌后攻击 +40');
assert.ok(G.effScore(r2) > scoreA, '镶嵌后装备评分上升');
st.runes.push({ id: 6, k: 'crit', r: 1, ilvl: 10, v: 0.02 });
assert.strictEqual(G.socketRune(st, 99, 6, 0), false, '已占用的孔位不能再镶');
// 移除：扣金币 + 销毁符文
const g0 = st.hero.gold;
assert.ok(G.unsocketRune(st, 99, 0), '移除符文');
assert.ok(st.hero.gold === g0 - G.UNSOCKET_COST && r2.runes[0] === null, '移除消耗金币并清空孔位');
// 传奇特效：史诗 60% / 传说必带 1 条
assert.ok(Array.isArray(r2.fx), '装备带 fx 字段');
let fxFound = false;
for (let i = 0; i < 60 && !fxFound; i++) { if (G.makeItem('armor', 10, 0, 4).fx.length >= 1) fxFound = true; }
assert.ok(fxFound, '传说装备必带传奇特效');
// 特效进 stats 计数
st.gear.armor = G.makeItem('armor', 20, 0, 4); st.gear.armor.uid = 101; st.gear.armor.fx = ['double', 'vamp'];
const sf = G.stats(st);
assert.strictEqual(sf.fx.double, 1, 'stats 收集连击特效');
assert.strictEqual(sf.fx.vamp, 1, 'stats 收集嗜魂特效');
// 锁定：锁定后不可熔解，解锁后可熔
const lk = G.makeItem('weapon', 5, 0, 0); G.addToBag(st, lk);
assert.strictEqual(G.toggleLock(st, lk.uid), true, '锁定装备');
assert.strictEqual(G.meltFromBag(st, lk.uid), 0, '锁定装备不可熔解');
assert.strictEqual(G.meltBagBy(st, 'all').n, 0, '全部熔解跳过锁定装备');
G.toggleLock(st, lk.uid);
assert.ok(G.meltFromBag(st, lk.uid) > 0, '解锁后可熔解');
// 合成跳级：注入随机数确保命中 15% 跳级
st = G.newGame('warrior');
for (let i = 0; i < 3; i++) G.addToBag(st, G.makeItem('weapon', 5, 0, 1));
const origR = Math.random;
Math.random = function () { return 0.01; };
const jmp = G.combine(st, 'weapon', 1);
Math.random = origR;
assert.ok(jmp && jmp.r === 3, '三合一 15% 概率跳级（精良 → 史诗）');
// 存档往返：符文 / 孔位 / 特效 / 锁定保留；旧存档按品质补齐孔位
st = G.newGame('warrior'); st.hero.gold = 5000; st.inv.ore = 20; st.inv.herb = 20;
G.craftRune(st);
const w11 = G.makeItem('weapon', 20, 0, 3); w11.uid = 50; st.gear.weapon = w11; st.nextUid = 51;
w11.fx = ['exec']; w11.lock = true;
G.socketRune(st, 50, st.runes[0].id, 0);
const h11 = G.hydrate(JSON.parse(JSON.stringify(st)));
assert.ok(h11.gear.weapon.runes[0] && h11.gear.weapon.runes[0].v > 0, '存档保留已镶嵌符文');
assert.deepStrictEqual(h11.gear.weapon.fx, ['exec'], '存档保留传奇特效');
assert.strictEqual(h11.gear.weapon.lock, true, '存档保留锁定');
assert.strictEqual(h11.runes.length, 0, '已镶嵌的符文不在符文背包');
const oldItem = JSON.parse(JSON.stringify(st));
delete oldItem.gear.weapon.sockets; delete oldItem.gear.weapon.runes; delete oldItem.gear.weapon.fx; delete oldItem.runes; delete oldItem.nextRune;
const hOld = G.hydrate(oldItem);
assert.strictEqual(hOld.gear.weapon.sockets, 2, '旧存档装备按品质补齐孔位');
assert.ok(hOld.gear.weapon.runes.length === 2 && hOld.gear.weapon.runes[0] === null, '旧存档装备补齐空孔');
assert.ok(Array.isArray(hOld.gear.weapon.fx) && Array.isArray(hOld.runes), '旧存档补齐 fx 与符文背包');
console.log('v1.1 gear runes/fx/lock ok');
// 13) v1.2 纳米工坊（分解/重铸/洗特效）+ 核心神殿充能 + 自动化策略
st = G.newGame('warrior');
const sv = G.makeItem('armor', 20, 0, 3); G.addToBag(st, sv);
const yv = G.salvageYield(sv);
const svRes = G.salvageFromBag(st, sv.uid);
assert.ok(svRes && st.inv.dust === yv.dust && st.inv.ore === yv.ore && st.inv.herb === yv.herb && st.bag.length === 0, '分解装备获得纳米尘/合金矿/星草');
assert.strictEqual(st.records.salvaged, 1, '分解计数');
const lk2 = G.makeItem('weapon', 10, 0, 2); G.addToBag(st, lk2); G.toggleLock(st, lk2.uid);
st.inv.dust = 500; st.hero.gold = 50000;
assert.strictEqual(G.salvageFromBag(st, lk2.uid), null, '锁定装备不可分解');
assert.strictEqual(G.reforgeItem(st, lk2.uid), false, '锁定装备不可重铸');
const rf = G.makeItem('weapon', 20, 0, 4); G.addToBag(st, rf);
rf.up = 2; rf.fx = ['exec']; const rc = G.reforgeCost(rf);
const rfD0 = st.inv.dust, rfG0 = st.hero.gold;
assert.ok(G.reforgeItem(st, rf.uid), '重铸词条成功');
assert.strictEqual(st.inv.dust, rfD0 - rc.dust, '重铸消耗纳米尘');
assert.strictEqual(st.hero.gold, rfG0 - rc.gold, '重铸消耗金币');
assert.ok(rf.up === 2 && rf.r === 4 && rf.ilvl === 20 && rf.sockets === 3 && rf.fx.join() === 'exec', '重铸保留强化/品质/装等/孔位/特效');
assert.ok(st.records.reforged >= 1, '重铸计数');
const fc = G.fxRerollCost(rf);
const fxD1 = st.inv.dust, fxG1 = st.hero.gold;
assert.ok(G.rerollFx(st, rf.uid), '洗练传奇特效成功');
assert.ok(rf.fx.length >= 1, '洗练后保底 1 条特效');
assert.strictEqual(st.inv.dust, fxD1 - fc.dust, '洗特效消耗纳米尘');
assert.strictEqual(st.hero.gold, fxG1 - fc.gold, '洗特效消耗金币');
const rfNorm = G.makeItem('armor', 20, 0, 1); G.addToBag(st, rfNorm);
assert.strictEqual(G.rerollFx(st, rfNorm.uid), false, '精良装备不可洗特效');
// 核心神殿充能
st = G.newGame('warrior'); st.hero.gold = 50000; st.inv.wood = 500; st.inv.ore = 500; st.inv.herb = 500;
const atkS0 = G.stats(st).atk;
const of1 = G.offerShrine(st, 'small');
assert.ok(of1.ok && st.shrine.xp === 12 && st.shrine.offers === 1 && st.inv.wood === 485 && st.inv.ore === 490 && st.hero.gold === 50000 - 150, '小充能扣材料金币并积累充能值');
assert.strictEqual(G.offerShrine(st, 'nope').ok, false, '非法充能档位拒绝');
const of2 = G.offerShrine(st, 'big');
assert.ok(of2.ok && of2.levels >= 1 && st.shrine.lv >= 1, '充能值满后核心神殿升级');
assert.ok(st.runes.length === of2.runes && of2.runes >= 1, '核心神殿升级奖励符文');
assert.ok(Math.abs(G.stats(st).atk - atkS0 * (1 + G.shrineBonus(st.shrine.lv).atk)) < 1e-9, '核心神殿加成计入攻击');
assert.ok(st.inv.dust > 0, '核心神殿升级奖励纳米尘');
st.shrine.lv = G.SHRINE_MAX; st.shrine.xp = 0;
assert.strictEqual(G.offerShrine(st, 'small').ok, false, '满级后不可再充能');
// 自动补药
st = G.newGame('warrior'); st.autoBuyPot = true; st.hero.gold = 1000; st.inv.potion = 1;
st.activity.type = 'gather';
G.tick(st, 0.5);
assert.strictEqual(st.inv.potion, G.AUTO_POT_KEEP, '自动补药把修复液补到 ' + G.AUTO_POT_KEEP + ' 瓶');
assert.strictEqual(st.hero.gold, 1000 - (G.AUTO_POT_KEEP - 1) * G.SHOP.potion.cost, '自动补药按商店价格扣金币');
st.hero.gold = 10; st.inv.potion = 1;
G.tick(st, 0.5);
assert.strictEqual(st.inv.potion, 1, '金币不足时自动补药不生效');
// 自动三合一
st = G.newGame('warrior'); st.autoCombine = true; st.autoEquip = false; st.autoMelt = false;
st.activity.type = 'gather';
for (let i = 0; i < 3; i++) G.addToBag(st, G.makeItem('gloves', 10, 0, 1));
G.tick(st, 0.5);
assert.ok(st.bag.length === 1 && (st.bag[0].r === 2 || st.bag[0].r === 3), '自动三合一：3 件精良合成 1 件稀有（15% 概率跳级为史诗）');
assert.strictEqual(G.autoCombineTick(st), 0, '无可合成时自动三合一返回 0');
// 自动熔解阈值
st = G.newGame('warrior'); st.autoEquip = false; st.autoMelt = true; st.autoMeltR = 1;
st.gear.weapon = G.makeItem('weapon', 30, 0, 4); st.gear.weapon.uid = 1;
const keepRare = G.makeItem('weapon', 10, 0, 2); G.equipOrMelt(st, keepRare);
assert.ok(st.bag.indexOf(keepRare) >= 0, '高于阈值的稀有装备不会被自动熔解');
const meltNorm = G.makeItem('weapon', 10, 0, 0); G.equipOrMelt(st, meltNorm);
assert.ok(st.bag.indexOf(meltNorm) < 0, '阈值内的普通装备劣于当前装备时自动熔解');
st.autoMeltR = 2;
const meltRare = G.makeItem('weapon', 10, 0, 2); G.equipOrMelt(st, meltRare);
assert.ok(st.bag.indexOf(meltRare) < 0, '阈值提高到稀有后，稀有装备也会被自动熔解');
// 存档：v1.2 字段往返 + 旧存档补齐 + 转生保留核心神殿
st = G.newGame('warrior'); st.hero.gold = 50000; st.inv.wood = 500; st.inv.ore = 500; st.inv.herb = 500;
G.offerShrine(st, 'mid');
const h12 = G.hydrate(JSON.parse(JSON.stringify(st)));
assert.deepStrictEqual(h12.shrine, st.shrine, '存档保留核心神殿充能进度');
assert.strictEqual(h12.autoMeltR, 1, '存档保留熔解阈值');
const old12 = JSON.parse(JSON.stringify(G.newGame('warrior')));
delete old12.shrine; delete old12.autoMeltR; delete old12.autoCombine; delete old12.autoBuyPot; delete old12.inv.dust; delete old12.records.salvaged; delete old12.records.reforged;
const hOld12 = G.hydrate(old12);
assert.deepStrictEqual(hOld12.shrine, { lv: 0, xp: 0, offers: 0 }, '旧存档补齐核心神殿');
assert.strictEqual(hOld12.inv.dust, 0, '旧存档补齐纳米尘');
assert.strictEqual(hOld12.autoMeltR, 1, '旧存档补齐熔解阈值');
assert.strictEqual(hOld12.autoCombine, false, '旧存档补齐自动三合一开关');
const ps = G.newGame('warrior'); ps.hero.gold = 50000; ps.inv.wood = 500; ps.inv.ore = 500; ps.inv.herb = 500;
G.offerShrine(ps, 'mid'); const pLv = ps.shrine.lv, pXp = ps.shrine.xp;
ps.hero.level = 30; G.prestige(ps);
assert.ok(ps.shrine.lv === pLv && ps.shrine.xp === pXp, '转生保留核心神殿充能');
assert.strictEqual(ps.inv.dust, 0, '转生后纳米尘重置为 0');
console.log('v1.2 alchemy/shrine/auto ok');
// 14) v2.2 威胁等级 / 梦魇难度 / 符文之语 / 符文合成 / 暗金装备 / 深渊裂隙 / 过载 / 异常信号
st = G.newGame('warrior');
assert.strictEqual(st.threat, 0, '威胁等级默认 0');
const origRand22 = Math.random;
Math.random = function () { return 0.42; };
st = G.newGame('warrior'); st.hero.level = 10; st.threat = 0; G.spawnWave(st); const th0 = st.combat.monsters[0].maxHp;
st = G.newGame('warrior'); st.hero.level = 10; G.setThreat(st, 5); G.spawnWave(st);
const th5 = st.combat.monsters[0].maxHp;
Math.random = origRand22;
assert.ok(Math.abs(th5 / th0 - (1 + G.THREAT_HP * 5)) < 0.03, '威胁等级 5：怪物生命约 +90%');
G.setThreat(st, 99);
assert.strictEqual(st.threat, G.THREAT_MAX, '威胁等级上限 10');
// 梦魇难度：炼狱 3 图通关后解锁
st = G.newGame('warrior');
G.REALMS.forEach(r => r.zones.forEach(zi => killBossAt(st, zi)));
assert.ok(G.setDifficulty(st, 'hard'), '普通 3 图 → 困难');
G.REALMS.forEach(r => r.zones.forEach(zi => killBossAt(st, zi)));
assert.ok(G.setDifficulty(st, 'hell'), '困难 3 图 → 炼狱');
assert.ok(!G.difficultyUnlocked(st, 'nightmare'), '炼狱未通关时梦魇锁定');
G.REALMS.forEach(r => r.zones.forEach(zi => killBossAt(st, zi)));
assert.ok(G.difficultyUnlocked(st, 'nightmare'), '炼狱 3 图通关后解锁梦魇');
assert.ok(G.setDifficulty(st, 'nightmare'), '可切换到梦魇难度');
assert.ok(G.abyssUnlocked(st), '通关万象王庭后解锁深渊');
// 符文之语：3 孔传说装备 攻+攻+暴击 → 狂战之魂
st = G.newGame('warrior');
const rwW = G.makeItem('weapon', 20, 0, 4); rwW.uid = 7; st.gear.weapon = rwW; st.nextUid = 20;
st.runes = [{ id: 1, k: 'atk', r: 2, ilvl: 20, v: 30 }, { id: 2, k: 'atk', r: 2, ilvl: 20, v: 30 }, { id: 3, k: 'crit', r: 2, ilvl: 20, v: 0.02 }];
st.nextRune = 10;
const atkBeforeRw = G.stats(st).atk;
assert.ok(G.socketRune(st, 7, 1, 0) && G.socketRune(st, 7, 2, 1) && G.socketRune(st, 7, 3, 2), '三孔镶满');
assert.strictEqual(G.runewordOf(rwW).id, 'rw_berserk', '符文之语判定：狂战之魂');
assert.ok(Math.abs(G.stats(st).atk - (atkBeforeRw + 60) * 1.10) < 1e-6, '符文之语攻击 +10% 生效（含两枚攻击符文 +60）');
assert.strictEqual(G.stats(st).rw.rw_berserk, 1, 'stats.rw 记录符文之语');
// 符文合成：3 枚精良 → 1 枚稀有（300 金）
st = G.newGame('warrior'); st.hero.gold = 1000;
st.runes = [{ id: 1, k: 'atk', r: 1, ilvl: 10, v: 5 }, { id: 2, k: 'hp', r: 1, ilvl: 10, v: 5 }, { id: 3, k: 'crit', r: 1, ilvl: 10, v: 0.01 }];
st.nextRune = 10;
assert.strictEqual(G.runeGroups(st).length, 1, '3 枚同品质符文可合成');
const nr22 = G.combineRunes(st, 1);
assert.ok(nr22 && (nr22.r === 2 || nr22.r === 3) && st.runes.length === 1 && st.hero.gold === 1000 - G.runeCombineCost(st), '符文合成扣金币并产出一枚高一档符文（12% 概率跳级到史诗）');
// 暗金装备：固定名称 / 传说品质 / 固定特效 / 存档往返 / 掉落滚动条
st = G.newGame('warrior'); st.autoEquip = true;
const uq = G.makeUnique('u_starfall', 30);
assert.ok(uq.name === '「星陨」等离子斩舰刀' && uq.r === 4 && uq.sockets === 3 && uq.fx.join(',') === 'chain,overload', '暗金装备生成（名字/品质/孔位/特效）');
G.equipOrMelt(st, uq);
assert.strictEqual(st.gear.weapon, uq, '暗金自动装备');
assert.ok(st.lootFeed.length === 1 && st.lootFeed[0].unique === 'u_starfall' && st.lootFeed[0].isNew, '战利品滚动条记录暗金新图鉴');
const uh = G.hydrate(JSON.parse(JSON.stringify(st)));
assert.ok(uh.gear.weapon.unique === 'u_starfall' && uh.gear.weapon.name === uq.name, '存档保留暗金装备');
assert.ok(G.stats(st).fx.chain === 1 && G.stats(st).fx.overload === 1, '暗金特效计入 stats.fx');
// 首领 5 杀保底史诗+
st = G.newGame('warrior'); st.autoEquip = false; st.bag.length = 0; st.hero.level = 30;
for (let i = 0; i < 5; i++) killBossAt(st, 0);
assert.ok(st.bag.some(it => it.r >= 3) || st.lootFeed.some(e => e.r >= 3), '首领 5 杀保底产出史诗以上装备');
// 过载：全体伤害 + 冷却
st = G.newGame('warrior'); st.hero.level = 5; G.spawnWave(st);
const odHp = st.combat.monsters.map(m => m.hp);
assert.strictEqual(G.useOverload(st), true, '过载释放成功');
assert.strictEqual(st.combat.odCd, G.OVERLOAD_CD, '过载进入冷却');
assert.ok(st.combat.monsters.some((m, i) => m.hp < odHp[i]) || st.combat.monsters.length < odHp.length, '过载对敌群造成伤害');
assert.strictEqual(G.useOverload(st), false, '冷却中不可再次释放');
// 异常信号：生成 / 选项 / 结算 / 过期
st = G.newGame('warrior'); st.hero.level = 20; st.hero.gold = 5000;
G.spawnEvent(st);
assert.ok(st.event && G.eventInfo(st).choices.length >= 2, '异常信号生成并带选项');
st.event = { id: 'supply', ttl: 10, gold: 300, cost: 0 };
assert.ok(G.resolveEvent(st, 1) && st.hero.gold === 5300 && st.event === null, '事件选项结算生效并关闭事件');
st.event = { id: 'shard', ttl: 0.4, cost: 0, gold: 0 }; st.activity.type = 'gather';
G.tick(st, 0.5);
assert.strictEqual(st.event, null, '事件超时自动消失');
// 深渊裂隙：进入 / 刷怪 / 每层 3 波推进 / 星核 / 祝福 / 存档往返
st = G.newGame('warrior');
G.REALMS.forEach(r => r.zones.forEach(zi => killBossAt(st, zi)));
st.hero.level = 120; G.SLOTS.forEach(sl => { st.gear[sl] = G.makeItem(sl, 120, 0, 4); });
assert.ok(G.enterAbyss(st) && st.activity.type === 'abyss', '进入深渊');
G.spawnWave(st);
assert.ok(st.combat.monsters.length >= 3, '深渊刷出波次');
assert.ok(st.combat.monsters[0].lvl >= 100, '深渊怪物等级随层数提升');
const fl0 = st.abyss.floor;
let guard22 = 0;
while (st.abyss.floor === fl0 && guard22++ < 4000) G.tick(st, 0.5);
assert.ok(st.abyss.floor === fl0 + 1 && st.abyss.cores > 0, '深渊清完 3 波推进层数并获得星核');
const cores0 = st.abyss.cores;
const atkB = G.stats(st).atk;
assert.ok(G.buyAbyssBless(st, 'atk') && st.abyss.cores === cores0 - G.abyssBlessCost(0), '星核兑换深渊祝福');
assert.ok(Math.abs(G.stats(st).atk - atkB * (1 + G.ABYSS_BLESS_PER)) < 1e-6, '深渊祝福攻击 +2% 生效');
const ah = G.hydrate(JSON.parse(JSON.stringify(st)));
assert.deepStrictEqual(ah.abyss, st.abyss, '存档保留深渊进度与祝福');
st.hero.level = 30; G.prestige(st);
assert.ok(st.abyss.blessing.atk === 1 && st.activity.type === 'combat', '转生保留深渊祝福并退出深渊');
// 旧存档补齐 v2.2 字段
const old22 = JSON.parse(JSON.stringify(G.newGame('warrior')));
delete old22.threat; delete old22.abyss; delete old22.pity; delete old22.lootFeed; delete old22.lootSeq; delete old22.codex.itemNames; delete old22.combat.odCd;
const hOld22 = G.hydrate(old22);
assert.ok(hOld22.threat === 0 && hOld22.abyss.floor === 1 && hOld22.pity.unique === 0 && Array.isArray(hOld22.lootFeed) && hOld22.codex.itemNames && hOld22.combat.odCd === 0, '旧存档补齐 v2.2 字段');
console.log('v2.2 threat/runeword/unique/abyss/overload/event ok');
// 15) v2.3 天赋树扩展 / 科技树 / 深渊不封顶里程碑
assert.strictEqual(G.TALENTS.length, 32, 'v2.3 天赋节点 32 个');
assert.strictEqual(G.TECH.length, 13, 'v2.3 科技树 13 个节点（战 4 / 工 5 / 渊 4）');
// 终极节点：需 A/B 两条路线各 2 级
st = G.newGame('warrior'); st.hero.points = 99;
['t_atk','t_crit','t_as','t_ls','t_surge'].forEach(id => { while (G.buyTalent(st, id)) {} });
assert.ok(st.talents.t_surge === 3, '新 4 层天赋「裂变」可点满');
assert.strictEqual(G.buyTalent(st, 't_war_god'), false, '终极节点需另一条路线也达标');
['t_break','t_smash','t_will','t_overwhelm'].forEach(id => { while (G.buyTalent(st, id)) {} });
assert.ok(st.talents.t_overwhelm === 3, '新 4 层天赋「压制」可点满');
assert.ok(G.buyTalent(st, 't_war_god'), '两条路线各 2 级后解锁终极节点「战神降临」');
assert.ok(G.buyTalent(st, 't_war_god') && G.buyTalent(st, 't_war_god'), '终极节点可升到 3 级');
assert.strictEqual(G.buyTalent(st, 't_war_god'), false, '终极节点满级后不可再点');
// 新天赋属性生效：战神降临 / 相位护盾 / 能量回流 / 以牙还牙 / 宝藏猎人 / 星陨
st = G.newGame('warrior');
const base23 = G.stats(st);
st.talents.t_war_god = 3; st.talents.t_ward = 3; st.talents.t_barrier = 3; st.talents.t_retaliate = 2; st.talents.t_hoard = 2; st.talents.t_starfall = 3; st.talents.t_aegis_core = 2;
const s23 = G.stats(st);
assert.ok(Math.abs(s23.atk / base23.atk - 1.15) < 1e-6, '战神降临 3 级：攻击 +15%');
assert.ok(Math.abs(s23.critDmg - base23.critDmg - 0.30) < 1e-6, '战神降临 暴击伤害 +10%/级');
assert.ok(s23.barrier === 0.18 && Math.abs(s23.dr - (0.10 + 0.09 + 0.04)) < 1e-9, '相位护盾 3 级(0.18) / 能量回流 / 不动堡垒 / 铁卫被动减伤生效');
assert.ok(Math.abs(s23.thorn - (0.08 + 0.24)) < 1e-9, '以牙还牙 反伤 +12%/级（含铁卫被动反伤 +8%）');
assert.ok(Math.abs(s23.gold - base23.gold - 0.24) < 1e-9 && Math.abs(s23.xp - base23.xp - 0.24) < 1e-9, '宝藏猎人 / 星陨 收益加成生效');
// 压制：高血量目标增伤（直接验证 playerHit 伤害差异）
st = G.newGame('warrior'); st.autoEquip = false; st.hero.level = 10;
Math.random = function () { return 0.99; }; // 不暴击、不触发技能
st.talents.t_overwhelm = 0; G.spawnWave(st);
st.combat.monsters.forEach(m => { m.def = 0; m.hp = m.maxHp; }); st.hero.hp = G.stats(st).hp;
G.tick(st, 0.5); G.tick(st, 0.5); const dmgA = st.combat.lastHitDmg;
st = G.newGame('warrior'); st.autoEquip = false; st.hero.level = 10; st.talents.t_overwhelm = 3;
G.spawnWave(st);
st.combat.monsters.forEach(m => { m.def = 0; m.hp = m.maxHp; }); st.hero.hp = G.stats(st).hp;
G.tick(st, 0.5); G.tick(st, 0.5); const dmgB = st.combat.lastHitDmg;
Math.random = origRand22;
assert.ok(Math.abs(dmgB / dmgA - 1.24) < 0.02, '压制 3 级对高血量目标伤害 +24%（实测 ' + (dmgB / dmgA).toFixed(3) + '）');
// 科技树：前置 / 研究点扣除 / 上限 / 属性生效
st = G.newGame('warrior');
assert.strictEqual(st.techPts, 0, '初始研究点 0');
assert.strictEqual(G.buyTech(st, 'th_pen'), false, '没有研究点不能研究');
st.techPts = 30;
assert.strictEqual(G.buyTech(st, 'th_crit'), false, '科技前置未达标锁定');
assert.ok(G.buyTech(st, 'th_pen') && st.tech.th_pen === 1 && st.techPts === 27, '研究「穿甲弹头」扣 3 点（v2.5 T1 成本）');
assert.ok(G.buyTech(st, 'th_crit') && st.tech.th_crit === 1 && st.techPts === 21, '前置达标后解锁「聚变准星」并扣 6 点（T2 成本）');
const stBase = G.stats(st);
st.tech.th_crit = 3; st.tech.th_fury = 3; st.tech.th_industry = 2; st.tech.th_drop = 2; st.tech.th_ascend = 3; st.tech.th_gather = 2; st.tech.th_salvage = 2; st.tech.th_offline = 2; st.tech.th_bag = 2; st.tech.th_bless = 2; st.tech.th_abyss = 2; st.tech.th_overload = 3;
const stS = G.stats(st);
assert.ok(Math.abs(stS.atk / stBase.atk - 1.18 * 1.12) < 1e-6, '战争机器 + 星海远航 攻击乘算生效');
assert.ok(Math.abs(stS.crit - stBase.crit - 0.03) < 1e-9, '聚变准星 1→3 级：暴击再 +3%');
assert.ok(Math.abs(stS.drop - stBase.drop - 0.08) < 1e-9, '战利品雷达 2 级：掉率 +8%');
assert.strictEqual(G.bagCap(st), G.BAG_CAP + 16, '空间扩容 2 级：背包上限 64');
assert.strictEqual(G.abyssBlessMax(st), G.ABYSS_BLESS_MAX + 10, '祝福共鸣 2 级：深渊祝福上限 30');
assert.ok(Math.abs(G.offlineCap(st) / G.OFFLINE_CAP - 1.30) < 1e-9, '科技跃迁续航 2 级：离线上限 +30%');
assert.ok(Math.abs(G.gatherRate(st, 'wood') / 1.10 - (1 + 0.20 + 0.16)) < 1e-9, '采集协议 / 工业母机 提升采集速率');
// 科技过载强化
st = G.newGame('warrior'); st.hero.level = 5; G.spawnWave(st);
assert.ok(G.useOverload(st) && st.combat.odCd === G.OVERLOAD_CD, '无科技过载冷却 25 秒');
st = G.newGame('warrior'); st.hero.level = 5; st.tech.th_overload = 3; G.spawnWave(st);
assert.ok(G.useOverload(st) && st.combat.odCd === Math.max(8, G.OVERLOAD_CD - 6) && st.combat.odT === G.OVERLOAD_BUFF_T + 3, '过载超频 3 级：冷却 -6 秒、增益 +3 秒');
// 科技熔解 / 分解加成
st = G.newGame('warrior'); st.bag = [];
const itA = G.makeItem('weapon', 20, 0, 0); G.addToBag(st, itA); G.meltFromBag(st, itA.uid); const goldA = st.hero.gold;
st.hero.gold = 0; st.tech.th_salvage = 2;
const itB = G.makeItem('weapon', 20, 0, 0); G.addToBag(st, itB); G.meltFromBag(st, itB.uid); const goldB = st.hero.gold;
assert.ok(goldB > goldA && Math.abs(goldB / goldA - 1.24) < 0.08, '纳米回收 2 级：熔解金币约 +24%');
const y0 = G.salvageYield(itA), y2 = G.salvageYield(itA, st);
assert.ok(y2.dust >= y0.dust && y2.dust / y0.dust > 1.2, '纳米回收 2 级：分解纳米尘 +24%');
// 研究点来源：区域首通 +2 / 首领首杀 +2 / 重复首领 8% +1 / 精英 15% +1 / 深渊层 +1
st = G.newGame('warrior'); const tp0 = st.techPts;
killBossAt(st, 0);
assert.strictEqual(st.techPts, tp0 + 4, '首次通关区域：区域首通 +2 + 首领首杀 +2 = 4 研究点');
Math.random = function () { return 0.05; };   // 命中重复首领 8%，不触发 4% 暗金
killBossAt(st, 0);
assert.strictEqual(st.techPts, tp0 + 5, '重复击败首领 8% 概率 +1 研究点');
Math.random = function () { return 0.5; };    // 未命中 8%
killBossAt(st, 0);
assert.strictEqual(st.techPts, tp0 + 5, '重复首领未命中 8% 时不加研究点');
Math.random = origRand22;
// 深渊：每层 +1 研究点 / 每 10 层里程碑额外星核 / 不封顶
st = G.newGame('warrior'); st.abyss.floor = 9; st.abyss.best = 9; st.abyss.cores = 0; st.techPts = 0;
const c9 = G.abyssCoresGain(st, 9), c10 = G.abyssCoresGain(st, 10);
assert.ok(c10 >= c9 + 5 + 1 - 3, '第 10 层触发里程碑额外星核（9 层 ' + c9 + ' → 10 层 ' + c10 + '）');
G.abyssFloorClear(st);
assert.ok(st.abyss.floor === 10 && st.techPts === 1, '深渊突破获得 1 研究点');
st.abyss.floor = 9999; st.abyss.best = 9999;
assert.ok(G.abyssFloorClear(st) === undefined && st.abyss.floor === 10000 && Number.isFinite(G.abyssFloorInfo(st.abyss.floor).lvl), '深渊层数不封顶（9999 → 10000 正常推进）');
assert.ok(G.abyssMilestoneNext(9999).floor === 10000, '深渊里程碑指向第 10000 层');
// 转生保留科技 / 研究点；旧存档补齐
st = G.newGame('warrior'); st.techPts = 7; st.tech.th_pen = 2; st.hero.level = 30; G.prestige(st);
assert.ok(st.tech.th_pen === 2 && st.techPts === 7, '转生保留科技等级与研究点');
const th1 = G.hydrate(JSON.parse(JSON.stringify(st)));
assert.ok(th1.tech.th_pen === 2 && th1.techPts === 7, '存档保留科技树进度');
const old23 = JSON.parse(JSON.stringify(G.newGame('warrior')));
delete old23.tech; delete old23.techPts;
const hOld23 = G.hydrate(old23);
assert.ok(hOld23.techPts === 0 && hOld23.tech.th_pen === 0 && hOld23.tech.th_ascend === 0 && Object.keys(hOld23.tech).length === G.TECH.length, '旧存档补齐 v2.3 科技树字段');
console.log('v2.3 talents/tech/abyss-milestone ok');
// 16) v2.4 符文背包自动合成 / 一键合成 / 满包保护 / 存档
st = G.newGame('warrior');
assert.strictEqual(st.autoRuneCombine, true, '自动符文合成默认开启');
const origRand24 = Math.random;
Math.random = function () { return 0.99; };   // 固定不触发 12% 跳级，便于断言级联次数
st.runes = []; st.hero.gold = 2000;
for (let i = 0; i < 9; i++) { const r = G.makeRune(10, 0, 0); r.r = 1; r.k = 'atk'; r.v = 5; r.id = st.nextRune++; st.runes.push(r); }
assert.strictEqual(G.runeGroups(st).length, 1, '9 枚精良符文可合成');
const cAll = G.autoRuneCombineTick(st);
assert.ok(cAll === 4 && st.runes.length === 1 && st.runes[0].r === 3, '自动符文合成级联：9 枚精良 → 3 枚稀有 → 1 枚史诗（' + cAll + ' 次合成）');
assert.ok(st.hero.gold === 2000 - cAll * G.runeCombineCost(st), '自动合成按次数扣金币');
Math.random = origRand24;
// 关闭自动：tick 不合成，手动一键合成仍可用
st = G.newGame('warrior'); st.autoRuneCombine = false; st.runes = []; st.hero.gold = 2000;
for (let i = 0; i < 3; i++) { const r = G.makeRune(10, 0, 0); r.r = 1; r.k = 'atk'; r.v = 5; r.id = st.nextRune++; st.runes.push(r); }
st.activity.type = 'gather';
G.tick(st, 0.5);
assert.strictEqual(st.runes.length, 3, '关闭自动合成后 tick 不消耗符文');
assert.strictEqual(G.combineAllRunes(st), 1, '手动一键合成仍可用');
// 金币不足：不合成
st = G.newGame('warrior'); st.runes = []; st.hero.gold = 100;
for (let i = 0; i < 3; i++) { const r = G.makeRune(10, 0, 0); r.r = 1; r.k = 'atk'; r.v = 5; r.id = st.nextRune++; st.runes.push(r); }
assert.strictEqual(G.autoRuneCombineTick(st), 0, '金币不足时不自动合成');
assert.strictEqual(st.runes.length, 3, '金币不足符文保留');
// 满包保护：开启自动合成时，满包新符文先合成腾位而不是直接熔解
st = G.newGame('warrior'); st.autoRuneCombine = true; st.runes = []; st.hero.gold = 100000;
for (let i = 0; i < G.RUNE_CAP; i++) { const r = G.makeRune(10, 0, 0); r.r = 0; r.k = 'hp'; r.v = 3; r.id = st.nextRune++; st.runes.push(r); }
const nr24 = G.addRune(st, G.makeRune(10, 0, 0));
assert.ok(nr24 && st.runes.length < G.RUNE_CAP, '满包自动合成腾位，新符文正常入包（剩余 ' + st.runes.length + ' 枚）');
// 关闭自动合成时满包仍熔解成金币
st = G.newGame('warrior'); st.autoRuneCombine = false; st.runes = []; st.hero.gold = 0;
for (let i = 0; i < G.RUNE_CAP; i++) { const r = G.makeRune(10, 0, 0); r.r = 0; r.k = 'hp'; r.v = 3; r.id = st.nextRune++; st.runes.push(r); }
assert.strictEqual(G.addRune(st, G.makeRune(10, 0, 0)), null, '关闭自动合成时满包新符文熔解');
assert.ok(st.hero.gold > 0, '满包熔解获得金币');
// 存档：autoRuneCombine 往返 + 旧档默认开启
st = G.newGame('warrior'); st.autoRuneCombine = false;
const h24 = G.hydrate(JSON.parse(JSON.stringify(st)));
assert.strictEqual(h24.autoRuneCombine, false, '存档保留关闭状态');
const old24 = JSON.parse(JSON.stringify(G.newGame('warrior')));
delete old24.autoRuneCombine;
assert.strictEqual(G.hydrate(old24).autoRuneCombine, true, '旧存档默认开启自动符文合成');
assert.strictEqual(G.runeMeltValue(G.makeRune(20, 0, 2)), Math.round((10 + 20 * 3) * G.RARITIES[2].mult), '符文熔解价值计算');
console.log('v2.4 rune auto-combine ok');

// 17) v2.5 平衡补丁：难度墙 / 科技预算 / 首领波次 / 金币 / 职业 / 自动推进 / 传说保底
// 17.1 首领按清波计数（每 10 波），群攻同杀多只只计 1 次
assert.strictEqual(G.BOSS_WAVES, 10, 'v2.5 首领每 10 波刷新');
st = G.newGame('warrior'); st.hero.level = 60; G.setZone(st, 0);
let bossWaves = [];
const sv5 = G.stats(st);
for (let w = 1; w <= 25; w++) {
  G.spawnWave(st);
  if (st.combat.monsters.some(m => m.boss)) bossWaves.push(w);
  st.combat.monsters.slice().forEach(m => { m.hp = 0; });
  st.combat.monsters.slice().forEach(m => G.killMonster(st, sv5, m));   // 同一批击杀多只（模拟群攻清波）
}
assert.deepStrictEqual(bossWaves, [11, 21], '首领只在清满 10 波后的下一波出现（群攻同杀多只不重复计数）');
assert.ok(st.combat.killCount === 5, '首领波清完后重新累计（第 25 波后为 5 / 10）');
// 17.2 每难度独立转生计数 + 关卡墙递增
st = G.newGame('warrior'); st.hero.level = 30;
assert.strictEqual(G.prestige(st) > 0, true, '普通难度转生成功');
assert.strictEqual(st.prestigeByDiff.normal, 1, '普通难度转生计数 +1');
assert.strictEqual(st.hero.prestiges, 1, '全局转生次数仍累计');
st.difficulty = 'hard'; st.hero.level = 30;
G.prestige(st);
assert.ok(st.prestigeByDiff.hard === 1 && st.prestigeByDiff.normal === 1, '困难转生只增加困难计数（普通保留）');
assert.strictEqual(st.hero.prestiges, 2, '全局转生次数累计到 2');
// 关卡墙按难度递增（b4：基础 Lv30 / 转生 1 / 战力 4600；战力整体 ×1.35）
const b4w = G.ZONES[3].boss;
[['normal', 30, 1, 1], ['hard', 40, 2, 1.8], ['hell', 55, 3, 3.2], ['nightmare', 70, 4, 5.5]].forEach(([d, lv, pr, pw]) => {
  st = G.newGame('warrior'); st.difficulty = d;
  const ws5 = G.wallStatus(st, b4w);
  assert.ok(ws5.levelNeed === lv && ws5.prestigeNeed === pr && ws5.powerNeed === Math.round(4600 * 1.35 * pw), d + ' 关卡墙递增：Lv ' + lv + ' / 转生 ' + pr + ' / 战力 ' + Math.round(4600 * 1.35 * pw));
});
// 当前难度转生计数决定墙是否放行（全局 prestiges 再多也不算）
st = G.newGame('warrior'); st.hero.level = 30; st.hero.prestiges = 9; st.hero.marks = 20;
G.SLOTS.forEach(slot => { st.gear[slot] = G.makeItem(slot, 30, 0, 3); });
assert.ok(!G.wallMet(st, b4w), '普通难度未转生时，即使全局转生 9 次也不放行普通关卡墙');
st.prestigeByDiff.normal = 1;
assert.ok(G.wallMet(st, b4w), '普通难度转生计数达标后放行');
// 存档：prestigeByDiff 往返 + 旧档补齐（累计转生归入当前难度）
const hp5 = G.hydrate(JSON.parse(JSON.stringify(st)));
assert.ok(hp5.prestigeByDiff.normal === 1 && hp5.prestigeByDiff.hard === 0, '存档保留 prestigeByDiff');
const oldP5 = JSON.parse(JSON.stringify(G.newGame('warrior')));
delete oldP5.prestigeByDiff; oldP5.hero.prestiges = 4;
const hop5 = G.hydrate(oldP5);
assert.ok(hop5.prestigeByDiff.normal === 4 && hop5.prestigeByDiff.hard === 0, '旧存档：累计转生归入当前难度（墙进度不倒退）');
// 17.3 科技成本 317 点 + 首杀来源 + 研究点兑换星核
assert.strictEqual(G.TECH.reduce((a, t) => a + t.max * t.cost, 0), 317, 'v2.5 科技总成本 317 点');
assert.ok(G.TECH.filter(t => t.tier === 1).every(t => t.cost === 3) && G.TECH.filter(t => t.tier === 2).every(t => t.cost === 6) && G.TECH.filter(t => t.tier === 3).every(t => t.cost === 10) && G.TECH.filter(t => t.tier === 4).every(t => t.cost === 16), '科技成本按层：T1=3 / T2=6 / T3=10 / T4=16');
st = G.newGame('warrior');
assert.strictEqual(G.techMaxed(st), false, '初始科技未满');
st.techPts = 10;
assert.strictEqual(G.techToCores(st), 0, '科技未满时不能把研究点兑换成星核');
G.TECH.forEach(t => { st.tech[t.id] = t.max; });
assert.strictEqual(G.techMaxed(st), true, '全部科技点满');
const coresBefore5 = st.abyss.cores;
assert.strictEqual(G.techToCores(st), 20, '科技全满后研究点 1:2 兑换星核（10 点 → 20 星核）');
assert.ok(st.abyss.cores === coresBefore5 + 20 && st.techPts === 0, '星核入账且研究点清零');
// 首领首杀记录：每难度 × 每区域 只发一次 +2
st = G.newGame('warrior'); killBossAt(st, 0);
assert.strictEqual(Object.keys(st.bossFirst.normal).length, 1, 'bossFirst 记录首领首杀');
const tpAfterFirst = st.techPts;
Math.random = function () { return 0.9; };
killBossAt(st, 0);
Math.random = origRand22;
assert.strictEqual(st.techPts, tpAfterFirst, '同一区域重复首领不重复发首杀点（8% 未命中）');
// 精英研究点 15%（0.17 不中，0.10 命中）
const mkElite5 = () => ({ name: '精英·测试', baseName: '测试', lvl: 5, boss: false, elite: true, hp: 1, maxHp: 1, atk: 1, def: 0, as: 1, xp: 0, gold: 0, stun: 0, burn: 0, burnDmg: 0, wall: true, rift: false });
st = G.newGame('warrior'); st.hero.level = 10;
st.combat.monsters = [mkElite5()];
Math.random = function () { return 0.17; };   // 精英 15% 不中（旧 20% 会命中）
G.killMonster(st, G.stats(st), st.combat.monsters[0]);
Math.random = origRand22;
assert.strictEqual(st.techPts, 0, '精英 15% 研究点：0.17 不命中');
st = G.newGame('warrior'); st.hero.level = 10;
st.combat.monsters = [mkElite5()];
Math.random = function () { return 0.10; };
G.killMonster(st, G.stats(st), st.combat.monsters[0]);
Math.random = origRand22;
assert.strictEqual(st.techPts, 1, '精英 15% 研究点：0.10 命中 +1');
// 17.4 金币经济：系数 / 首领倍率 / 成本公式 / 溢出出口
assert.strictEqual(G.GOLD_RATE, 1.6, '金币系数 1.6');
assert.ok(G.ZONES.every(z => z.boss.goldMul >= 3 && z.boss.goldMul <= 8), '首领金币倍率全部落在 3–8');
st = G.newGame('warrior'); st.hero.level = 50;
const itUp = G.makeItem('weapon', 40, 0, 2); st.gear.weapon = itUp;
for (let up = 0; up < G.UP_MAX; up++) {
  itUp.up = up;
  const uc = G.upgradeCost(st, 'weapon');
  assert.strictEqual(uc.gold, Math.round(80 * Math.pow(1.9, up) * (1 + 0.25 * 40)), '强化 +' + up + ' 金币随装等增长');
}
st.skills.forge.lv = 30; st.activity.zone = 0;
assert.strictEqual(G.chestCost(st), Math.round(60 + Math.pow(35, 1.8) * 14), '开箱成本 60 + ilvl^1.8 × 14');
const rfIt = G.makeItem('weapon', 40, 0, 2);
assert.strictEqual(G.reforgeCost(rfIt).gold, Math.round((40 + 40 * 12) * (1 + 0.6 * 2) * 2.5), '重铸金币 ×2.5');
assert.strictEqual(G.fxRerollCost(G.makeItem('weapon', 40, 0, 4)).gold, Math.round((120 + 40 * 25) * (1 + 0.5 * 4) * 2.5), '洗练金币 ×2.5');
st = G.newGame('warrior'); st.hero.level = 100; st.hero.gold = 5000; st.inv.ore = 20; st.inv.herb = 20;
assert.strictEqual(G.runeCraftCost(st).gold, 1500, '符文打造金币 300 + 12 × 等级（Lv100 = 1,500）');
assert.strictEqual(G.runeCombineCost(st), 750, '符文合成金币 150 + 6 × 等级（Lv100 = 750）');
const rnC5 = G.craftRune(st);
assert.ok(rnC5 && st.hero.gold === 5000 - 1500, '符文打造按等级扣金币');
// 金币熔铸星核：深渊解锁后开放，3,000 × 1.18^n，每次转生 20 次上限
st = G.newGame('warrior'); st.hero.gold = 1e9;
assert.strictEqual(G.buyGoldCore(st), false, '深渊未解锁时不能金币熔铸星核');
G.REALMS.forEach(r => r.zones.forEach(zi => killBossAt(st, zi)));
assert.strictEqual(G.goldCoreCost(st), 3000, '首次熔铸 3,000 金币');
const g0c = st.abyss.cores;
assert.ok(G.buyGoldCore(st) && st.abyss.cores === g0c + 1 && st.goldCores === 1, '金币熔铸星核 +1');
assert.strictEqual(G.goldCoreCost(st), Math.round(3000 * 1.18), '第二次熔铸价格 3,000 × 1.18');
let gcN = 1;
while (G.buyGoldCore(st)) gcN++;
assert.ok(gcN === G.GOLD_CORE_LIMIT && st.goldCores === G.GOLD_CORE_LIMIT && st.abyss.cores === g0c + G.GOLD_CORE_LIMIT, '每次转生限熔铸 20 次');
st.hero.level = 30; G.prestige(st);
assert.strictEqual(st.goldCores, 0, '转生重置金币熔铸次数');
// 17.5 职业平衡 + 铁卫被动 + 怪物攻击
st = G.newGame('warrior'); st.hero.level = 100;
const sw5 = G.stats(st);
assert.ok(G.CLASSES.warrior.atk === 1.12 && G.CLASSES.warrior.as === 1.00 && G.CLASSES.warrior.proc.mult === 1.75 && G.CLASSES.warrior.proc.stun === 1.4, '铁卫面板：atk 1.12 / as 1.00 / 技能 1.75× 晕 1.4s');
assert.ok(Math.abs(sw5.dr - 0.10) < 1e-9 && Math.abs(sw5.thorn - 0.08) < 1e-9, '铁卫被动「重装壁垒」：受伤 -10%、反伤 +8%');
st = G.newGame('mage'); st.hero.level = 100;
assert.ok(G.CLASSES.mage.atk === 1.20 && G.CLASSES.mage.hp === 0.86 && G.CLASSES.mage.proc.burn === 0.30, '术士面板：atk 1.20 / hp 0.86 / 灼烧 0.30');
st = G.newGame('ranger'); st.hero.level = 100;
assert.ok(G.CLASSES.ranger.as === 1.16 && G.CLASSES.ranger.crit === 0.10, '游骑面板：as 1.16 / crit 0.10');
st = G.newGame('warrior'); st.hero.level = 10; G.setZone(st, 0);
Math.random = function () { return 0.42; };
G.spawnWave(st);
Math.random = origRand22;
const m5 = st.combat.monsters[0];
assert.ok(Math.abs(m5.atk - 8.4 * Math.pow(1.25, 1.22) * 0.62) < 1e-6, '怪物攻击系数 8.4 × L^1.22（v2.5）');
// 17.6 自动推进：优先未通关区域 + 首次通关触发
st = G.newGame('warrior'); st.autoAdvance = true; st.hero.level = 30; st.activity.zone = 0;
st.clears.normal = { 0: true, 1: true, 2: true, 9: true, 10: true };
const adv5 = G.autoAdvanceZone(st);
assert.ok(adv5 >= 0 && G.ZONES[adv5].lvl === 28 && G.wallMet(st, G.ZONES[adv5].boss), '全部已通关时回落「已达标最高级区域」');
st = G.newGame('warrior'); st.autoAdvance = true; st.hero.level = 30; st.activity.zone = 0;
st.clears.normal = { 1: true, 2: true, 9: true, 10: true };   // 0 未通关
G.setZone(st, 0);
killBossAt(st, 0);
assert.ok(st.clears.normal[0] === true && st.activity.zone === 10, '首次通关区域后自动推进触发（切到已达标最高级区域）');
// 17.7 天赋上限 / 传说保底
const tmap5 = {}; G.TALENTS.forEach(t => { tmap5[t.id] = t; });
assert.ok(tmap5.t_barrier.max === 3 && tmap5.t_pot.max === 4 && tmap5.t_sweep.max === 4, '守系天赋上限：相位护盾 3 / 纳米亲和 4 / 横扫齐射 4');
assert.strictEqual(G.TALENTS.reduce((a, t) => a + t.max, 0), 138, '天赋总点数 138（原 142）');
st = G.newGame('warrior'); st.autoEquip = false; st.bag.length = 0; st.hero.level = 30;
Math.random = function () { return 0.5; };
for (let i = 0; i < 25; i++) killBossAt(st, 0);
Math.random = origRand22;
assert.ok(st.bag.some(it => it.r === 4 && !it.unique), '每 25 个首领必掉 1 件传说装备（保底）');
assert.strictEqual(st.pity.legendary, 0, '传说保底计数在触发后归零');
// 旧存档补齐 v2.5 字段
const old25 = JSON.parse(JSON.stringify(G.newGame('warrior')));
delete old25.prestigeByDiff; delete old25.bossFirst; delete old25.goldCores; delete old25.lastPrestigeGain; delete old25.pity.legendary;
const hOld25 = G.hydrate(old25);
assert.ok(hOld25.prestigeByDiff && hOld25.bossFirst && hOld25.goldCores === 0 && hOld25.lastPrestigeGain === 0 && hOld25.pity.legendary === 0, '旧存档补齐 v2.5 字段');
console.log('v2.5 balance patch ok');

// 18) v2.6 军衔系统：按累计转生次数晋升（列兵 → 全球上将），金币 / 经验 / 掉率津贴
assert.strictEqual(G.RANKS.length, 20, '军衔 20 阶');
assert.strictEqual(G.RANKS[0].name, '列兵', '起始军衔 列兵');
assert.strictEqual(G.RANKS[G.RANKS.length - 1].name, '全球上将', '最高军衔 全球上将');
assert.strictEqual(G.RANKS[G.RANKS.length - 1].prestiges, 190, '全球上将需累计转生 190 次');
for (let i = 1; i < G.RANKS.length; i++) assert.ok(G.RANKS[i].prestiges > G.RANKS[i - 1].prestiges, '军衔门槛严格递增 #' + i);
st = G.newGame('warrior');
assert.strictEqual(G.rankIndex(st), 0, '新角色军衔 = 列兵');
assert.ok(G.rankInfo(st).name === '列兵' && G.rankInfo(st).next.name === '上等兵' && G.rankInfo(st).remain === 1, '列兵 → 上等兵 还需转生 1 次');
assert.ok(G.rankInfo(st).gold === 0 && G.rankInfo(st).xp === 0 && G.rankInfo(st).drop === 0, '列兵无军衔津贴');
st.hero.prestiges = 2; assert.strictEqual(G.rankInfo(st).name, '上等兵', '累计转生 2 次 → 上等兵');
st.hero.prestiges = 3; assert.strictEqual(G.rankInfo(st).name, '下士', '累计转生 3 次 → 下士');
st.hero.prestiges = 35; assert.ok(G.rankInfo(st).name === '中尉' && G.rankInfo(st).remain === 1 && G.rankInfo(st).next.name === '上尉', '35 次 → 中尉（距上尉还差 1 次）');
st.hero.prestiges = 36; assert.strictEqual(G.rankInfo(st).name, '上尉', '累计转生 36 次 → 上尉');
st.hero.prestiges = 190; const rmax = G.rankInfo(st);
assert.ok(rmax.name === '全球上将' && rmax.max === true && rmax.progress === 1, '累计转生 190 次 → 全球上将（满阶）');
st.hero.prestiges = 999; assert.strictEqual(G.rankInfo(st).name, '全球上将', '超过 190 次仍是全球上将');
// 津贴：每阶 金币 +2% / 经验 +1.5% / 掉率 +0.5%，不加主属性
st = G.newGame('warrior');
const sR0 = G.stats(st);
st.hero.prestiges = 15;   // 军士长 = 第 6 阶（下标 5）
const sR10 = G.stats(st);
assert.ok(Math.abs((sR10.gold - sR0.gold) - 0.10) < 1e-9, '军衔 6 阶：金币 +10%');
assert.ok(Math.abs((sR10.xp - sR0.xp) - 0.075) < 1e-9, '军衔 6 阶：经验 +7.5%');
assert.ok(Math.abs((sR10.drop - sR0.drop) - 0.025) < 1e-9, '军衔 6 阶：掉率 +2.5%');
assert.ok(Math.abs(sR10.atk - sR0.atk) < 1e-9 && Math.abs(sR10.hp - sR0.hp) < 1e-9, '军衔不加主属性（不影响关卡墙）');
// 转生晋升 + 日志
st = G.newGame('warrior'); st.hero.level = 30; st.hero.prestiges = 2; st.log = [];
G.prestige(st);
assert.ok(st.hero.prestiges === 3 && G.rankInfo(st).name === '下士', '转生累计 +1 → 累计 3 次 晋升下士');
assert.ok(st.log.some(l => l.text && l.text.indexOf('军衔晋升') >= 0 && l.text.indexOf('下士') >= 0), '转生日志含「军衔晋升：上等兵 → 下士」');
// 非晋升门槛转生不写晋升日志
st = G.newGame('warrior'); st.hero.level = 30; st.hero.prestiges = 4; st.log = [];
G.prestige(st);
assert.ok(st.hero.prestiges === 5 && !st.log.some(l => l.text && l.text.indexOf('军衔晋升') >= 0), '未跨门槛转生不触发晋升日志');
// 存档往返保留军衔
st = G.newGame('ranger'); st.hero.prestiges = 45;
const backR = G.hydrate(JSON.parse(JSON.stringify(st)));
assert.strictEqual(G.rankInfo(backR).name, '少校', '存档往返保留军衔（45 次 → 少校）');
console.log('v2.6 rank system ok');

// 19) v2.7 锻造 / 合成产出强于当前装备 → 高亮标记（upgrade / source / 日志）
st = G.newGame('warrior');
st.inv.wood = 99; st.inv.ore = 99; st.inv.herb = 99; st.hero.gold = 99999;
// 当前仅装备一件 i1 普通武器，锻造产出应更强
st.gear.weapon = G.makeItem('weapon', 1, 0, 0);
st.log = []; st.lootFeed = [];
assert.strictEqual(G.craft(st, 'weapon'), true, '锻造成功');
const craftFeed = st.lootFeed[st.lootFeed.length - 1];
assert.ok(craftFeed.upgrade > 0 && craftFeed.source === 'craft', '锻造产出写入 lootFeed：upgrade>0 且 source=craft');
assert.ok(st.log.some(l => l.text && l.text.indexOf('强于当前') >= 0), '锻造日志含「▲ 强于当前 +N」');
// 存档往返保留 upgrade / source
const hLoot = G.hydrate(JSON.parse(JSON.stringify(st)));
assert.ok(hLoot.lootFeed.length && hLoot.lootFeed[hLoot.lootFeed.length - 1].upgrade === craftFeed.upgrade && hLoot.lootFeed[hLoot.lootFeed.length - 1].source === 'craft', '存档往返保留 lootFeed 的 upgrade / source');
// 三合一：3 件 i5 精良 → 稀有 i7，强于当前 i1 普通
st = G.newGame('warrior');
st.gear.weapon = G.makeItem('weapon', 1, 0, 0);
st.bag.length = 0;
for (let i = 0; i < 3; i++) G.addToBag(st, G.makeItem('weapon', 5, 0, 1));
st.log = []; st.lootFeed = [];
const comb = G.combine(st, 'weapon', 1);
assert.ok(comb && comb.r === 2, '三合一产出稀有装备');
const combFeed = st.lootFeed[st.lootFeed.length - 1];
assert.ok(combFeed && combFeed.upgrade > 0 && combFeed.source === 'combine', '合成产出写入 lootFeed：upgrade>0 且 source=combine');
assert.ok(st.log.some(l => l.text && l.text.indexOf('三合一') >= 0 && l.text.indexOf('强于当前') >= 0), '合成日志含「▲ 强于当前 +N」');
// 反例：产出弱于当前装备时 upgrade = 0（不误报高亮）
st = G.newGame('warrior');
st.autoEquip = false;
st.gear.weapon = G.makeItem('weapon', 60, 0, 4);
st.bag.length = 0;
for (let i = 0; i < 3; i++) G.addToBag(st, G.makeItem('weapon', 2, 0, 0));
st.lootFeed = [];
G.combine(st, 'weapon', 0);
const weakFeed = st.lootFeed[st.lootFeed.length - 1];
assert.ok(weakFeed && weakFeed.upgrade === 0, '合成产出弱于当前装备：upgrade=0 不高亮');
// 掉落来源默认为 drop（不破坏原行为）
st = G.newGame('warrior'); st.autoEquip = true; st.lootFeed = [];
G.equipOrMelt(st, G.makeItem('weapon', 30, 0, 4));
assert.ok(st.lootFeed.length && st.lootFeed[0].source === 'drop', '掉落来源标记为 drop');
console.log('v2.7 craft/combine upgrade highlight ok');
console.log('ALL SANITY PASS');
