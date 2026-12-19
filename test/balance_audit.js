/* balance_audit.js — 平衡性审计工具（只读，不改存档/不改源码）
 * 用法: node test/balance_audit.js [--sim 8]
 * 输出: 职业面板 / 区域怪与玩家 TTK·TTD / 关卡墙战力需求 / 天赋与科技点数预算 / 经济成本 / 转生 / 深渊 / 自动游玩曲线
 */
const path = require('path');
const CORE_ARG = (function () { const i = process.argv.indexOf('--core'); return i > 0 ? process.argv[i + 1] : null; })();
const ONLY_ROUTE = process.argv.indexOf('--route') > 0;
const G = require(CORE_ARG ? path.resolve(CORE_ARG) : path.join(__dirname, '..', 'src', 'core.js'));

const SIM_HOURS = (function () {
  const i = process.argv.indexOf('--sim');
  return i > 0 ? Number(process.argv[i + 1]) || 8 : 8;
})();
const pct = v => (v * 100).toFixed(1) + '%';
const n0 = v => Math.round(v).toLocaleString('en-US');
const f1 = v => (Math.round(v * 10) / 10).toString();
const f2 = v => (Math.round(v * 100) / 100).toString();

/* 与 core.js 常量保持一致的直算系数（改 core 常量时同步改这里） */
const K = { MON_HP_BASE: 48, MON_HP_POW: 1.18, MON_ATK: 8.4, MON_ATK_POW: 1.22, MON_DEF: 2.2, WAVE_SCALE: 0.62 };

function hitDmg(atk, def) { return atk * (100 / (100 + def)); }
function redRate(def, L) { return def / (def + 12 + 14 * L); }

/* 1) 职业基础面板（裸装） */
function classBase(L) {
  const out = [];
  for (const id of ['warrior', 'mage', 'ranger']) {
    const st = G.newGame(id);
    st.hero.level = L;
    const s = G.stats(st);
    const red = redRate(s.def, L);
    const dps = s.atk * s.as * (1 + s.crit * (s.critDmg - 1));
    out.push({
      cls: G.CLASSES[id].name, L, atk: n0(s.atk), hp: n0(s.hp), def: n0(s.def), as: f2(s.as),
      crit: pct(s.crit), cdmg: pct(s.critDmg), dps: n0(dps), red: pct(red), ehp: n0(s.hp / (1 - red))
    });
  }
  return out;
}

/* 2) 区域怪 vs 同等级玩家（裸装，单只小怪 / 首领，普通难度） */
function zoneCurve() {
  const rows = [];
  const seen = {};
  for (let zi = 0; zi < G.ZONES.length; zi++) {
    const zd = G.ZONES[zi];
    const L = zd.lvl;
    const key = zd.realm + ':' + L;
    if (seen[key]) continue; seen[key] = 1;
    const st = G.newGame('warrior');
    st.hero.level = L + 1;
    const s = G.stats(st);
    const mHp = Math.round(K.MON_HP_BASE * Math.pow(L, K.MON_HP_POW) * K.WAVE_SCALE);
    const mAtk = K.MON_ATK * Math.pow(L, K.MON_ATK_POW) * K.WAVE_SCALE;
    const mDef = K.MON_DEF * L;
    const bHp = Math.round(K.MON_HP_BASE * Math.pow(L + 0.5, K.MON_HP_POW) * zd.boss.hpMul);
    const bAtk = K.MON_ATK * Math.pow(L + 0.5, K.MON_ATK_POW) * zd.boss.atkMul;
    const red = redRate(s.def, L + 1);
    const pDmgM = Math.max(1, hitDmg(s.atk, mDef));
    const pDmgB = Math.max(1, hitDmg(s.atk, K.MON_DEF * (L + 0.5)));
    const ttkM = mHp / pDmgM / s.as;
    const ttkB = bHp / pDmgB / s.as;
    const mDps = mAtk * (1 - red);
    rows.push({
      zone: zd.name, L, '怪HP': n0(mHp), '怪攻': n0(mAtk), '裸装DPS': n0(s.atk * s.as),
      '杀小怪s': f1(ttkM), '杀BOSSs': f1(ttkB), '怪DPS': n0(mDps), '裸装EHP': n0(s.hp / (1 - red)),
      '小怪TTD s': f1(s.hp / (1 - red) / mDps), 'BOSS TTD s': f1(s.hp / (1 - red) / (bAtk * (1 - red)))
    });
  }
  return rows;
}

/* 3) 关卡墙：在 needLevel / needPrestige 下，需要多少战力；不同品质×强化能到多少 */
function wallTable() {
  const rows = [];
  const avgScore = (L, r, up, n) => {
    let t = 0;
    for (let i = 0; i < n; i++) for (const slot of G.SLOTS) { const it = G.makeItem(slot, L, 0, r); it.up = up; t += G.effScore(it); }
    return t / n;
  };
  const st0 = G.newGame('warrior');
  for (const zd of G.ZONES) {
    const b = zd.boss;
    if (!b.needPower) continue;
    const L = b.needLevel, P = b.needPrestige;
    const base = L * 12 + (P * 3) * 200 + (L - 1) * 25; // 等级 + 印记(按 25 级转生得 3 枚/次) + 天赋(每级 1 点)
    const pow = (r, up) => Math.round(base + avgScore(L, r, up, 60) * 3);
    const wn = G.wallNeed(st0, b);   // 普通难度有效门槛（v2.5：×1.35）
    rows.push({
      zone: zd.name, L, P, '普通墙需求': n0(wn.power), '困难': n0(Math.round(b.needPower * 1.35 * 1.8)), '炼狱': n0(Math.round(b.needPower * 1.35 * 3.2)), '梦魇': n0(Math.round(b.needPower * 1.35 * 5.5)),
      '稀有+0': n0(pow(2, 0)), '稀有+5': n0(pow(2, 5)),
      '史诗+0': n0(pow(3, 0)), '史诗+5': n0(pow(3, 5)),
      '传说+5': n0(pow(4, 5)),
      '稀有+0达标': pow(2, 0) >= wn.power ? '✓' : '✗',
      '史诗+0达标': pow(3, 0) >= wn.power ? '✓' : '✗'
    });
  }
  return rows;
}

/* 4) 天赋 / 科技点数预算 */
function budget() {
  const tal = { '战': 0, '守': 0, '运': 0 };
  let talTotal = 0;
  for (const t of G.TALENTS) { tal[t.branch] += t.max; talTotal += t.max; }
  const tech = { '战': 0, '工': 0, '渊': 0 };
  let techTotal = 0;
  for (const t of G.TECH) { tech[t.branch] += t.max * (t.cost || 1); techTotal += t.max * (t.cost || 1); }
  const ptsAt = L => L - 1;
  // v2.5 科技研究点：一次难度全通 = 18 区域首通×2 + 18 首领首杀×2 = 72（另加精英 15% + 重复首领 8%）
  const techFirstClear = G.ZONES.length * 2 + G.ZONES.length * 2;
  return {
    talents: { byBranch: tal, total: talTotal, atLv50: ptsAt(50), atLv100: ptsAt(100), atLv150: ptsAt(150) },
    tech: { byBranch: tech, total: techTotal, firstClear: techFirstClear, fourDiffs: techFirstClear * 4, eliteExtra: '精英 15% +1 / 重复首领 8% +1 / 深渊每层 +1' }
  };
}

/* 5) 经济成本 */
function economy() {
  const upTotal = { gold: 0, ore: 0, wood: 0 };
  // v2.5 强化金币随装等：以 i50 为例
  for (let up = 0; up < G.UP_MAX; up++) { upTotal.gold += Math.round(80 * Math.pow(1.9, up) * (1 + 0.25 * 50)); upTotal.ore += 4 + up * 3; upTotal.wood += 2 + up * 2; }
  const chest = [16, 34, 58, 78, 96].map(lv => {
    const st = G.newGame('warrior'); st.hero.level = lv; st.skills.forge.lv = Math.max(1, lv - 3); st.activity.zone = G.ZONES.reduce((a, z, i) => (Math.abs(z.lvl - lv) < Math.abs(G.ZONES[a].lvl - lv) ? i : a), 0);
    return { '区域Lv': lv, '开箱金币': n0(G.chestCost(st)) };
  });
  const rune = [20, 50, 90].map(il => {
    const st = G.newGame('warrior'); st.hero.level = il;
    const rc = G.runeCraftCost(st);
    return { ilvl: il, '熔解金币(普通)': G.runeMeltValue(G.makeRune(il, 0, 0)), '熔解金币(史诗)': G.runeMeltValue(G.makeRune(il, 0, 3)), '合成一次': G.runeCombineCost(st), '打造一次': rc.gold + '金+' + rc.ore + '矿+' + rc.herb + '草' };
  });
  const reforge = [20, 50, 90].map(il => {
    const mk = r => { const it = G.makeItem('weapon', il, 0, r); return { ilvl: il, r, '重铸': G.reforgeCost(it).dust + '尘/' + G.reforgeCost(it).gold + '金', '洗特效': G.fxRerollCost(it).dust + '尘/' + G.fxRerollCost(it).gold + '金' }; };
    return [mk(2), mk(4)];
  }).flat();
  return { upgradeFullOneSlot: upTotal, upgradeFull8Slots: { gold: upTotal.gold * 8, ore: upTotal.ore * 8, wood: upTotal.wood * 8 }, chest, rune, reforge };
}

/* 6) 转生收益 */
function prestigeTable() {
  return [25, 30, 40, 50, 60, 80, 100, 120].map(L => {
    const st = G.newGame('warrior'); st.hero.level = L;
    const g = G.prestigeGain(st);
    st.hero.marks = g;
    const s = G.stats(st);
    return { '转生等级': L, '获得印记': g, '主属性加成': pct(1 + 0.03 * g - 1), '经验/金币加成': pct(0.02 * g), '累计到Lv100印记(每次25级转)': g * Math.floor(100 / 25) };
  });
}

/* 7) 深渊曲线 */
function abyssTable() {
  return [1, 3, 5, 10, 20, 30, 50, 80].map(fl => {
    const fi = G.abyssFloorInfo(fl);
    const st = G.newGame('warrior'); st.hero.level = 100;
    st.tech.th_abyss = 3;
    const cores = G.abyssCoresGain(st, fl);
    const mHp = Math.round(K.MON_HP_BASE * Math.pow(fi.lvl, K.MON_HP_POW) * K.WAVE_SCALE * fi.hp);
    const mAtk = K.MON_ATK * Math.pow(fi.lvl, K.MON_ATK_POW) * K.WAVE_SCALE * fi.atk;
    return { '层': fl, '怪Lv': fi.lvl, '怪HP(单只)': n0(mHp), '怪攻(单只)': n0(mAtk), '首领层': fi.boss ? '是' : '', '星核(含科技3)': cores, '下个里程碑': G.abyssMilestoneNext(fl) };
  });
}

/* 8) 自动游玩：三职业 0..SIM_HOURS 小时（普通难度，自动换装/自动熔解/自动三合一/自动补药/自动推进 + 自动点天赋/科技/锻造/开箱） */
const TALENT_ORDER = ['t_atk', 't_hp', 't_crit', 't_as', 't_ls', 't_smash', 't_break', 't_will', 't_def', 't_regen', 't_pot', 't_tough', 't_thorn', 't_undying', 't_sweep', 't_xp', 't_gold', 't_drop', 't_off', 't_insight', 't_fortune', 't_fate', 't_surge', 't_overwhelm', 't_war_god', 't_barrier', 't_ward', 't_retaliate', 't_aegis_core', 't_hoard', 't_omen', 't_starfall'];
const TECH_ORDER = ['th_pen', 'th_crit', 'th_overload', 'th_fury', 'th_gather', 'th_bag', 'th_salvage', 'th_offline', 'th_industry', 'th_abyss', 'th_drop', 'th_bless', 'th_ascend'];
const CRAFT_ORDER = ['weapon', 'armor', 'gloves', 'belt', 'boots', 'cloak', 'necklace', 'trinket'];

function bot(st) {
  let spent = true, guard = 0;
  while (spent && guard++ < 400) {
    spent = false;
    for (const id of TALENT_ORDER) if (G.buyTalent(st, id)) { spent = true; break; }
  }
  for (const id of TECH_ORDER) { let g = 0; while (g++ < 8 && G.buyTech(st, id)) { /* 连续点 */ } }
  while (st.inv.herb >= 3) G.alch(st);
  for (const slot of CRAFT_ORDER) if (G.canPay(st, G.CRAFT_COST[slot])) G.craft(st, slot);
  if (st.inv.potion < 8 && st.hero.gold > G.SHOP.potion.cost * 12) G.buy(st, 'potion');
  if (st.hero.gold > G.chestCost(st) * 3) G.buyChest(st);
}

function runSim(cls, hours) {
  const st = G.newGame(cls);
  st.autoMelt = true; st.autoMeltR = 1; st.autoCombine = true; st.autoAdvance = true; st.autoBuyPot = true; st.autoRuneCombine = true;
  const dt = G.TICK, steps = Math.floor(hours * 3600 / dt);
  const rows = [];
  const marks = [0.5, 1, 2, 4, 6, 8].filter(h => h <= hours);
  let next = 0, nextBot = 0;
  let lv25 = 0, lv50 = 0;
  for (let i = 0; i < steps; i++) {
    G.tick(st, dt);
    if (!lv25 && st.hero.level >= 25) lv25 = st.records.time / 60;
    if (!lv50 && st.hero.level >= 50) lv50 = st.records.time / 60;
    if (st.records.time >= nextBot) {
      bot(st);
      if (shouldPrestige(st)) { G.prestige(st); bot(st); }
      nextBot += 20;
    }
    if (next < marks.length && st.records.time >= marks[next] * 3600 - 1e-6) {
      const s = G.stats(st);
      const dps = s.atk * s.as * (1 + s.crit * (s.critDmg - 1));
      rows.push({
        t: marks[next] + 'h', lv: st.hero.level, zone: G.ZONES[st.activity.zone].name,
        kills: st.records.kills, deaths: st.records.deaths, gold: n0(st.hero.gold),
        '理论DPS': n0(dps), '装备评分': n0(G.SLOTS.reduce((a, sl) => a + (st.gear[sl] ? G.effScore(st.gear[sl]) : 0), 0)),
        '天赋点': Object.values(st.talents).reduce((a, b) => a + b, 0),
        '科技点': Object.values(st.tech).reduce((a, b) => a + b, 0),
        '已通关': Object.keys(st.clears.normal).length + '/18', 'techPts余': st.techPts
      });
      next++;
    }
  }
  return { st, rows, lv25, lv50 };
}

function prestigeLoop(cls) {
  const st = G.newGame(cls);
  st.autoMelt = true; st.autoMeltR = 1; st.autoCombine = true; st.autoAdvance = true; st.autoBuyPot = true;
  const dt = G.TICK; const rows = [];
  let nextBot = 0, legStart = 0, leg = 0, guard = 0;
  while (leg < 3 && guard++ < 4 * 3600 * 2 / dt) {
    G.tick(st, dt);
    if (st.records.time >= nextBot) { bot(st); nextBot += 20; }
    if (st.hero.level >= 25 && st.records.time - legStart > 600) {
      const gain = G.prestigeGain(st);
      const used = (st.records.time - legStart) / 60;
      rows.push({ '周目': leg + 1, '本次用时(分)': f1(used), '转生等级': st.hero.level, '获得印记': gain, '累计印记': st.hero.marks + gain });
      G.prestige(st);
      leg++; legStart = st.records.time;
      nextBot = st.records.time;
    }
  }
  return rows;
}

/* 10) 预期路线（按「先清未通关区域、卡转生墙才转生、全通后切下一档难度」推进） */
function pickZone(st) {
  let best = -1, bestLvl = -1;
  for (let i = 0; i < G.ZONES.length; i++) {
    const z = G.ZONES[i];
    if (st.hero.level < z.req) continue;
    if (!G.wallMet(st, z.boss)) continue;
    const cleared = st.clears[st.difficulty] && st.clears[st.difficulty][i];
    if (!cleared && z.lvl > bestLvl) { bestLvl = z.lvl; best = i; }
  }
  if (best < 0) {
    for (let i = 0; i < G.ZONES.length; i++) {
      const z = G.ZONES[i];
      if (st.hero.level < z.req || !G.wallMet(st, z.boss)) continue;
      if (z.lvl > bestLvl) { bestLvl = z.lvl; best = i; }
    }
  }
  if (best >= 0 && (st.activity.zone !== best || st.activity.type !== 'combat')) G.setZone(st, best);
}
// v2.5 审计 bot：只在「确实卡在转生墙」时转生 ——
// ① 当前没有可通关的未通关区域（有就继续推，不转生）；
// ② 至少有一个未通关区域已经满足等级与战力、只差转生次数（转生能立刻解开）。
function shouldPrestige(st) {
  if (st.hero.level < G.PRESTIGE_LEVEL) return false;
  const curPr = G.diffPrestigeCount(st);
  const pw = G.heroPower(st);
  let anyClearable = false, blockedByPrestige = false;
  for (let i = 0; i < G.ZONES.length; i++) {
    const z = G.ZONES[i];
    if (st.clears[st.difficulty][i]) continue;
    if (st.hero.level < z.req) continue;
    if (G.wallMet(st, z.boss)) { anyClearable = true; continue; }
    const n = G.wallNeed(st, z.boss);
    if (n.prestige > curPr && st.hero.level >= n.level && pw >= n.power) blockedByPrestige = true;
  }
  return !anyClearable && blockedByPrestige;
}
function runRoute(cls, hours) {
  const st = G.newGame(cls);
  st.autoMelt = true; st.autoMeltR = 1; st.autoCombine = true; st.autoAdvance = false; st.autoBuyPot = true;
  const dt = G.TICK, steps = Math.floor(hours * 3600 / dt);
  const log = [];
  let nextBot = 0, guard = 0;
  let lastDiff = st.difficulty, lastPrestiges = 0, lastCleared = 0;
  for (let i = 0; i < steps; i++) {
    G.tick(st, dt);
    if (st.records.time >= nextBot) {
      bot(st); pickZone(st);
      if (shouldPrestige(st) && guard++ < 40) {
        const before = st.records.time;
        const lvBefore = st.hero.level;
        const g = G.prestige(st);
        log.push({ t: (before / 60).toFixed(0) + 'm', ev: '转生', info: 'Lv' + lvBefore + '→1 获得印记 +' + g + '（累计 ' + st.hero.marks + '，本难度第 ' + G.diffPrestigeCount(st) + ' 次）' });
        nextBot = st.records.time;
      }
      nextBot += 20;
    }
    const cl = Object.keys(st.clears[st.difficulty]).length;
    if (cl > lastCleared) { lastCleared = cl; if (cl % 6 === 0) log.push({ t: (st.records.time / 60).toFixed(0) + 'm', ev: '通关进度', info: G.difficultyInfo(st.difficulty).name + ' ' + cl + '/18 区域' }); }
    const nx = G.DIFFICULTY_IDS[G.DIFFICULTY_IDS.indexOf(st.difficulty) + 1];
    if (nx && cl === 18 && G.difficultyUnlocked(st, nx)) {
      G.setDifficulty(st, nx); lastCleared = 0;
      log.push({ t: (st.records.time / 60).toFixed(0) + 'm', ev: '解锁难度', info: G.difficultyInfo(nx).name + '（Lv' + st.hero.level + ' / 转生 ' + st.hero.prestiges + ' 次 / 印记 ' + st.hero.marks + '）' });
    }
  }
  return { st, log };
}

/* ================================ 输出 ================================ */
if (!ONLY_ROUTE) {
console.log('================ 铁誓 · 挂机编年史 平衡性审计 ================');
console.log('\n【1】职业基础面板（裸装）');
for (const L of [10, 30, 60, 100]) console.table(classBase(L));

console.log('\n【2】区域曲线：同等级裸装玩家 vs 单只小怪 / 首领（普通难度，无天赋装备）');
console.table(zoneCurve());

console.log('\n【3】关卡墙战力需求 vs 同等级典型装备战力（v2.5：普通 ×1.35，困难 ×1.8 / 炼狱 ×3.2 / 梦魇 ×5.5 再叠加）');
console.table(wallTable());

console.log('\n【4】点数预算');
console.log('天赋：', JSON.stringify(budget().talents));
console.log('科技：', JSON.stringify(budget().tech));

console.log('\n【5】经济成本');
const eco = economy();
console.log('单槽强化满 5 级：', JSON.stringify(eco.upgradeFullOneSlot), ' 8 槽合计：', JSON.stringify(eco.upgradeFull8Slots));
console.table(eco.chest);
console.table(eco.rune);
console.table(eco.reforge);

console.log('\n【6】转生收益');
console.table(prestigeTable());

console.log('\n【7】深渊曲线（按 Lv100 基准看怪物数值，星核含裂隙测绘 3 级）');
console.table(abyssTable());

console.log('\n【8】自动游玩曲线（普通难度，0..' + SIM_HOURS + 'h，三职业）');
for (const cls of ['warrior', 'mage', 'ranger']) {
  const r = runSim(cls, SIM_HOURS);
  console.log('--- ' + G.CLASSES[cls].name + ' | 首次 Lv25：' + (r.lv25 ? f1(r.lv25) + ' 分钟' : '未达到') + ' | 首次 Lv50：' + (r.lv50 ? f1(r.lv50) + ' 分钟' : '未达到') + ' ---');
  console.table(r.rows);
  console.log('  通关区域：', Object.keys(r.st.clears.normal).join(',') || '(无)', ' | 首领击杀：', r.st.records.bosses, ' | 累计金币：', n0(r.st.records.goldEarned), ' | 转生可得：', G.prestigeGain(r.st));
}

console.log('\n【9】转生循环（铁卫，到 Lv25 即转生，连续 3 周目）');
console.table(prestigeLoop('warrior'));

}
console.log('\n【10】预期路线（铁卫，24h 上限：先清未通关区域 → 卡转生墙才转生 → 全通切下一档难度）');
const route = runRoute('warrior', 24);
console.table(route.log);
console.log('最终：Lv' + route.st.hero.level + ' / 转生 ' + route.st.hero.prestiges + ' 次 / 印记 ' + route.st.hero.marks +
  ' / 难度 ' + route.st.difficulty + ' / 该难度已通关 ' + Object.keys(route.st.clears[route.st.difficulty]).length + '/18' +
  ' / 用时 ' + (route.st.records.time / 3600).toFixed(1) + 'h / 首领击杀 ' + route.st.records.bosses +
  ' / 累计金币 ' + n0(route.st.records.goldEarned) + ' / 死亡 ' + route.st.records.deaths);
