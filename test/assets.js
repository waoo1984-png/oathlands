/* test/assets.js — 美术索引与游戏数据表的一致性检查（加怪/改表/换图后跑一遍） */
const fs = require('fs');
const path = require('path');
const assert = require('assert');
const G = require('../src/core.js');

const ROOT = path.join(__dirname, '..');
const idx = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets', 'index.json'), 'utf8'));
const byKindName = {};
for (const id in idx) {
  const a = idx[id];
  (byKindName[a.kind] = byKindName[a.kind] || {})[a.name] = a;
}

const missing = [];
function need(kind, name, label) {
  const a = byKindName[kind] && byKindName[kind][name];
  if (!a) { missing.push(kind + ':' + name + ' (' + label + ')'); return; }
  if (!fs.existsSync(path.join(ROOT, a.path))) missing.push('FILE ' + a.path);
  if (a.gif && !fs.existsSync(path.join(ROOT, a.gif))) missing.push('GIF ' + a.gif);
}
function needId(id, label) {
  const a = idx[id];
  if (!a) { missing.push('id:' + id + ' (' + label + ')'); return; }
  if (!fs.existsSync(path.join(ROOT, a.path))) missing.push('FILE ' + a.path);
  if (a.gif && !fs.existsSync(path.join(ROOT, a.gif))) missing.push('GIF ' + a.gif);
}

// 区域：小怪 / 首领 / 地图 / 战斗舞台背景（v0.4）
G.ZONES.forEach(function (z, zi) {
  z.mobs.forEach(function (m) { need('monster', m, 'zone' + (zi + 1)); });
  need('boss', z.boss.name, 'zone' + (zi + 1));
  needId('map_z' + (zi + 1), z.name);
  needId('stage_z' + (zi + 1), z.name + ' 战斗舞台');
});
needId('map_world', '世界地图');

// 界面图标（v0.4：9 个页签图标 + 空装备位徽记 + 誓约印记 + 纹章）
['fight', 'gather', 'craft', 'combine', 'gear', 'bag', 'talent', 'codex', 'oath'].forEach(function (t) {
  needId('ui_tab_' + t, '页签图标 ' + t);
});
['weapon', 'armor', 'trinket', 'necklace', 'cloak', 'gloves', 'belt', 'boots'].forEach(function (s) { needId('ui_slot_' + s, '空装备位 ' + s); });
needId('ui_mark', '誓约印记');
needId('ui_crest', '纹章');

// 战斗舞台闪效 GIF（暴击星爆 / 升级光柱）
['fx_crit', 'fx_levelup'].forEach(function (id) {
  needId(id, '舞台闪效');
  assert.ok(idx[id].gif, id + ' 需要 gif');
});

// 职业：立绘 / 战斗 / 普攻 GIF / 技能特效 GIF
Object.keys(G.CLASSES).forEach(function (c) {
  needId('char_' + c + '_portrait', c);
  needId('char_' + c + '_battle', c);
  needId('atk_' + c, c);
  assert.ok(idx['atk_' + c].gif, 'atk_' + c + ' 需要 gif');
  assert.ok(G.CLASSES[c].proc.fx, c + ' proc.fx 未配置');
  needId(G.CLASSES[c].proc.fx, c + ' proc fx');
  assert.ok(idx[G.CLASSES[c].proc.fx].gif, G.CLASSES[c].proc.fx + ' 需要 gif');
});

// 装备：8 部位 × 基型 × 5 品质（v0.5：新增 项链/披风/手套/腰带/鞋子 各 2 基型 = 13 + 10 = 23 基型 × 5 = 115）
let eq = 0;
['weapon', 'armor', 'trinket', 'necklace', 'cloak', 'gloves', 'belt', 'boots'].forEach(function (slot) {
  G.ITEM_NAMES[slot].forEach(function (base) {
    G.RARITIES.forEach(function (R, r) {
      need('equipment', G.RARITY_PREFIX[r] + base + '（' + R.name + '）', slot + '/r' + r);
      eq++;
    });
  });
});
assert.strictEqual(eq, 115, '装备组合数应为 115（8 部位 23 基型 × 5 品质）');

// 天赋 / 技能 / 物品
// v2.3 新增天赋节点暂无专属美术（noArt），UI 回退为纯文字；旧节点仍要求图标
G.TALENTS.forEach(function (t) { if (!t.noArt) needId('talent_' + t.id, t.name); });
// v2.3 科技树为纯 UI 节点（无美术资源）
G.TECH.forEach(function (t) { assert.ok(t.id && t.name && t.max > 0 && t.cost > 0, '科技节点数据完整: ' + t.id); });
Object.keys(G.SKILLS).forEach(function (k) { needId('skill_' + k, G.SKILLS[k]); });
['wood', 'ore', 'herb', 'potion'].forEach(function (k) { needId('item_' + k, k); });

if (missing.length) {
  console.error('缺少美术资源 ' + missing.length + ' 项:\n  ' + missing.join('\n  '));
  process.exit(1);
}
console.log('assets ok:', Object.keys(idx).length, 'indexed;', eq, 'equipment;', G.ZONES.length, 'zones + stages; 3 classes + proc fx; 9 tab icons + slots + mark');
console.log('ASSETS TEST PASS');
