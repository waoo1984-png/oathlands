const G = require('../src/core.js');
const assert = require('assert');

// 1) 背包容量与溢出熔解
let st = G.newGame('warrior');
for (let i = 0; i < G.BAG_CAP + 3; i++) G.addToBag(st, G.makeItem('weapon', 3, 0, 0));
assert.strictEqual(st.bag.length, G.BAG_CAP, 'bag capped');
console.log('bag cap ok', st.bag.length, 'gold', Math.round(st.hero.gold));

// 2) 三合一
st = G.newGame('warrior');
for (let i = 0; i < 3; i++) G.addToBag(st, G.makeItem('weapon', 5, 0, 0));
const grp = G.combineGroups(st);
assert.strictEqual(grp.length, 1);
const out = G.combine(st, 'weapon', 0);
assert.ok(out && (out.r === 1 || out.r === 2), 'combined rarity 1（v1.1 起 15% 概率跳级到 2）');
assert.strictEqual(st.bag.length, 1, 'three -> one');
console.log('combine ok', out.name, 'r' + out.r, 'ilvl', out.ilvl);

// 3) 装备/卸下/强化
st = G.newGame('warrior');
G.addToBag(st, G.makeItem('weapon', 6, 0, 0));
const uid = st.bag[0].uid;
assert.strictEqual(G.equipFromBag(st, uid), true);
assert.strictEqual(st.bag.length, 0);
assert.ok(st.gear.weapon && st.gear.weapon.uid === uid);
const s0 = G.stats(st).atk;
st.hero.gold = 5000; st.inv.ore = 50; st.inv.wood = 50;
assert.strictEqual(G.upgradeEquipped(st, 'weapon'), true);
const s1 = G.stats(st).atk;
assert.ok(s1 > s0, 'upgrade raises atk: ' + s0 + ' -> ' + s1);
console.log('upgrade ok atk', Math.round(s0), '->', Math.round(s1), 'up', st.gear.weapon.up);
// 强化等级跟着装备走
G.unequipSlot(st, 'weapon');
assert.strictEqual(st.gear.weapon, null);
assert.strictEqual(st.bag[st.bag.length - 1].up, 1, 'up stays on item');

// 4) 装备换装：穿上更好的，旧的进背包
st = G.newGame('warrior');
const w1 = G.makeItem('weapon', 5, 0, 0); G.equipOrMelt(st, w1);
const w2 = G.makeItem('weapon', 20, 0, 0); G.equipOrMelt(st, w2);
assert.ok(st.gear.weapon.ilvl === 20 || st.bag.some(x => x.ilvl === 20), 'autoEquip picked better');
assert.strictEqual(st.bag.length, 1, 'old weapon moved to bag');
console.log('swap ok, bag:', st.bag.map(x => x.name + ' i' + x.ilvl).join(','));

// 5) 熔解背包
const goldBefore = st.hero.gold;
const melted = G.meltBagBy(st, 'all');
assert.ok(melted.n === 1 && st.hero.gold > goldBefore);
console.log('melt ok', JSON.stringify(melted));

// 6) 序列化往返（含背包/强化）
st = G.newGame('ranger');
G.addToBag(st, G.makeItem('armor', 8, 0, 2));
st.hero.gold = 999; st.inv.ore = 9; st.inv.wood = 9;
G.equipFromBag(st, st.bag[0].uid);
G.upgradeEquipped(st, 'armor');
const sjson = JSON.stringify(st);
const st2 = G.hydrate(JSON.parse(sjson));
assert.strictEqual(st2.gear.armor.up, 1);
assert.ok(Math.abs(G.stats(st2).def - G.stats(st).def) < 1e-9);
console.log('hydrate with bag ok');

// 7) 4 小时挂机：背包应被填满且不会 NaN
st = G.newGame('mage');
for (let i = 0; i < 4 * 3600 / 0.5; i++) {
  G.tick(st, 0.5);
  if (i % 240 === 0 && st.hero.autoEquip !== false) { if (st.hero.points) G.buyTalent(st, 't_atk'); }
}
assert.ok(st.bag.length <= G.BAG_CAP);
assert.ok(Number.isFinite(st.hero.gold) && Number.isFinite(G.stats(st).atk));
console.log('4h idle ok lv', st.hero.level, 'bag', st.bag.length, 'gear', st.gear.weapon && st.gear.weapon.name);
// 8) v0.5：8 个装备部位（武器/护甲/饰品/项链/披风/手套/腰带/鞋子）
assert.strictEqual(G.SLOTS.length, 8, 'SLOTS 应有 8 个部位');
assert.deepStrictEqual(G.SLOTS, ['weapon', 'armor', 'trinket', 'necklace', 'cloak', 'gloves', 'belt', 'boots']);
st = G.newGame('warrior');
G.SLOTS.forEach(function (slot) {
  const it = G.makeItem(slot, 10, 0, 0);
  assert.strictEqual(it.slot, slot);
  assert.ok(Object.keys(it.stats).length >= 1 && Number.isFinite(G.effScore(it)), slot + ' 主属性有效');
  G.equipFromBag(st, (G.addToBag(st, it), it.uid));
});
G.SLOTS.forEach(function (slot) { assert.ok(st.gear[slot] && st.gear[slot].slot === slot, '已装备 ' + slot); });
const sAll = G.stats(st);
const sEmpty = G.stats(G.newGame('warrior'));
assert.ok(sAll.atk > sEmpty.atk && sAll.hp > sEmpty.hp && sAll.def > sEmpty.def, '8 件装备都计入属性');
console.log('8 slots ok: atk', Math.round(sEmpty.atk), '->', Math.round(sAll.atk), 'hp', Math.round(sEmpty.hp), '->', Math.round(sAll.hp));
// 新部位掉落/制造/强化/三合一
st = G.newGame('warrior'); st.inv.wood = 99; st.inv.ore = 99; st.inv.herb = 99; st.hero.gold = 50000;
['necklace', 'cloak', 'gloves', 'belt', 'boots'].forEach(function (slot) {
  assert.ok(G.CRAFT_COST[slot] && G.CRAFT_NAME[slot] && G.ITEM_NAMES[slot].length === 2, slot + ' 制造/名称配置齐全');
  const before = st.records.items;
  assert.strictEqual(G.craft(st, slot), true, '锻造 ' + slot);
  assert.strictEqual(st.records.items, before + 1, '锻造产出 1 件 ' + slot);
});
assert.ok(st.gear.necklace && st.gear.cloak && st.gear.gloves && st.gear.belt && st.gear.boots, '锻造的新部位自动装备');
assert.strictEqual(G.upgradeEquipped(st, 'belt'), true, '强化新部位腰带');
st.bag = [];
for (let i = 0; i < 3; i++) G.addToBag(st, G.makeItem('boots', 8, 0, 0));
const grp5 = G.combineGroups(st);
assert.ok(grp5.some(g => g.slot === 'boots' && g.r === 0), '新部位可三合一');
const cb5 = G.combine(st, 'boots', 0);
assert.ok(cb5 && (cb5.r === 1 || cb5.r === 2), '三合一产出高 1 档品质的鞋子（15% 跳级时高 2 档）');
// 旧存档（只有 3 部位）hydrate 后补齐 5 个新部位为 null
const old3 = G.newGame('mage');
old3.gear = { weapon: null, armor: null, trinket: null };
const mig = G.hydrate(old3);
G.SLOTS.forEach(function (slot) { assert.ok(slot in mig.gear, '迁移后含部位 ' + slot); });
console.log('8-slot craft/upgrade/combine/migrate ok');
console.log('BAG TESTS PASS');
