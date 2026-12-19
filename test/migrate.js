/* test/migrate.js — 存档迁移 / 脏数据清洗 / 固定步长一致性 回归测试 */
const G = require('../src/core.js');
const assert = require('assert');

function withSeed(seed, fn) {
  const orig = Math.random;
  let s = seed >>> 0;
  Math.random = function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  try { return fn(); } finally { Math.random = orig; }
}

// 1) v1 旧存档：缺少 v2 字段，hydrate 后应补齐并升级版本号
let st = G.newGame('mage');
G.advance(st, 120, true);
const v1 = JSON.parse(JSON.stringify(st));
v1.v = 1;
delete v1.records.melted;
delete v1.combat.procSeq;
delete v1.combat.procType;
delete v1.combat.procAt;
delete v1.nextUid;                 // v1 某些早期存档可能没有
v1.skills = { wood: { lv: 3, xp: 4 } };  // 缺 ore/herb/forge/alch
v1.inv = { wood: 10 };             // 缺 ore/herb/potion
const m1 = G.hydrate(v1);
assert.strictEqual(m1.v, G.SAVE_VERSION, 'version upgraded');
assert.strictEqual(m1.records.melted, 0, 'melted default');
assert.strictEqual(m1.combat.procSeq, 0, 'procSeq default');
assert.strictEqual(m1.skills.wood.lv, 3, 'kept existing skill');
['wood', 'ore', 'herb', 'forge', 'alch'].forEach(k => assert.ok(m1.skills[k] && m1.skills[k].lv >= 1, 'skill ' + k));
assert.strictEqual(m1.inv.potion, 5, 'potion default restored');
assert.ok(Number.isFinite(G.stats(m1).atk), 'stats finite after migration');
console.log('v1 -> v2 migration ok, lv', m1.hero.level, 'skills', Object.keys(m1.skills).join('/'));

// 2) 脏存档：越界/NaN/重复 uid/超容量/非法枚举，全部要收口
const dirty = JSON.parse(JSON.stringify(G.newGame('warrior')));
dirty.cls = 'necromancer';
dirty.hero = { level: -3, xp: NaN, gold: -50, marks: '9', prestiges: 2.7, points: -1, hp: 1e9 };
dirty.activity = { type: 'fly', zone: 99, gather: 'diamond' };
dirty.gear = { weapon: { slot: 'weapon', name: '坏剑', ilvl: 'x', r: 99, up: 77, stats: { atk: NaN, crit: 'bad', hack: 1 } }, armor: null, trinket: null };
dirty.bag = [];
for (let i = 0; i < G.BAG_CAP + 16; i++) dirty.bag.push({ uid: 7, slot: 'weapon', ilvl: 5, r: 1, up: 9, stats: { atk: 10 } });
dirty.bag.push({ slot: 'bogus', stats: { atk: 1 } });
dirty.talents = { t_atk: 99, t_hp: -5, t_xp: 'abc' };
dirty.records = { kills: -1, time: NaN, maxLevel: 0, deaths: 'x' };
dirty.combat = { monster: { name: '测试怪', lvl: 3, maxHp: 10, hp: 999, atk: NaN, def: -1, as: 0, xp: 1, gold: 1 }, revive: -2, killCount: 1e9, hitSeq: -5 };
dirty.log = [{ t: 1, text: 'ok' }, { t: 'x' }, null, 'junk', { t: 2, text: 123 }];
dirty.gatherT = NaN;
dirty.nextUid = -10;

const d = G.hydrate(dirty);
assert.strictEqual(d.cls, 'warrior', 'unknown class falls back');
assert.ok(d.hero.level >= 1 && Number.isFinite(d.hero.xp) && d.hero.gold >= 0, 'hero numbers sane');
assert.ok(Number.isFinite(d.hero.hp) && d.hero.hp <= G.stats(d).hp, 'hp clamped');
assert.strictEqual(d.activity.zone, G.ZONES.length - 1, 'zone clamped');
assert.strictEqual(d.activity.gather, 'wood', 'gather fallback');
assert.strictEqual(d.activity.type, 'combat', 'activity type fallback');
assert.strictEqual(d.bag.length, G.BAG_CAP, 'bag capped to ' + G.BAG_CAP);
const uids = d.bag.map(x => x.uid);
assert.strictEqual(new Set(uids).size, uids.length, 'bag uids unique');
assert.ok(uids.every(u => u >= 1 && u < d.nextUid), 'uids below nextUid');
assert.ok(!d.gear.weapon || (Number.isFinite(G.stats(d).atk) && d.gear.weapon.up <= G.UP_MAX), 'gear sanitized');
assert.strictEqual(d.talents.t_atk, 5, 'talent clamped to max');
assert.strictEqual(d.talents.t_hp, 0, 'talent negative clamped');
assert.ok(Number.isFinite(d.records.time) && d.records.time >= 0 && d.records.maxLevel >= 1, 'records sane');
assert.ok(d.combat.monster && d.combat.monster.hp <= d.combat.monster.maxHp && Number.isFinite(d.combat.monster.atk), 'monster sanitized');
assert.ok(d.combat.monster.atk >= 0 && d.combat.monster.def >= 0 && d.combat.monster.as >= 0.1, 'monster numbers non-negative');
assert.strictEqual(d.combat.revive, 0, 'revive non-negative');
assert.ok(d.log.length === 1 && d.log[0].text === 'ok', 'log filtered');
assert.ok(Number.isFinite(d.gatherT), 'gatherT finite');
assert.ok(Number.isFinite(G.stats(d).atk) && Number.isFinite(G.stats(d).def) && Number.isFinite(G.stats(d).hp), 'stats finite');
console.log('dirty save sanitized ok: bag', d.bag.length, 'nextUid', d.nextUid, 'lv', d.hero.level);

// 2b) 反复 hydrate 幂等（不会每次升级都改出不同结果）
const again = G.hydrate(JSON.parse(JSON.stringify(d)));
assert.strictEqual(JSON.stringify(again), JSON.stringify(d), 'hydrate idempotent');
console.log('hydrate idempotent ok');

// 3) 固定步长一致性：advance(120) 必须与 240 次 tick(0.5) 逐字节一致
const a = G.newGame('ranger');
const b = G.newGame('ranger');
withSeed(20261218, () => G.advance(a, 120, false));
withSeed(20261218, () => { for (let i = 0; i < 240; i++) G.tick(b, G.TICK); });
assert.strictEqual(JSON.stringify(a), JSON.stringify(b), 'advance == fixed 0.5s ticks');
console.log('fixed-step parity ok, time', a.records.time, 'kills', a.records.kills, 'lv', a.hero.level);

// 4) 转生后战斗特效/连击字段归零，印记与图鉴保留
let p = G.newGame('warrior');
G.advance(p, 300, true);
p.hero.level = 30;
p.combat.hitSeq = 42; p.combat.procSeq = 7; p.combat.procType = 'fx_shield_bash'; p.combat.procAt = 12;
p.codex.monsters['异星猎狼'] = { kills: 9, lvl: 1, boss: false };
const gain = G.prestige(p);
assert.ok(gain >= 1 && p.hero.marks === gain, 'marks gained');
assert.strictEqual(p.combat.hitSeq, 0, 'hitSeq reset');
assert.strictEqual(p.combat.procSeq, 0, 'procSeq reset');
assert.strictEqual(p.combat.procType, '', 'procType reset');
assert.ok(p.codex.monsters['异星猎狼'], 'codex kept');
console.log('prestige reset ok, gain', gain);

// 5) 熔解计数
let s = G.newGame('warrior');
G.addToBag(s, G.makeItem('weapon', 5, 0, 0));
const before = s.records.melted || 0;
G.meltBagBy(s, 'all');
assert.strictEqual(s.records.melted, before + 1, 'melt counter');
console.log('melt counter ok');

console.log('MIGRATE TESTS PASS');
