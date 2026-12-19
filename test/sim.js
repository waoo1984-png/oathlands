/* sim.js — 平衡性测试：自动游玩 N 小时，打印成长曲线 */
const path = require('path');
const G = require(path.join(__dirname, '..', 'src', 'core.js'));

function autoplay(st, st2) {
  const lv = st.hero.level;
  // 选择最合适的已解锁区域：推荐等级不超过当前等级 +1
  let best = 0;
  for (let i = 0; i < G.ZONES.length; i++) if (lv + 1 >= G.ZONES[i].req) best = i;
  G.setZone(st, best);
  // 天赋
  const order = ['t_atk', 't_hp', 't_xp', 't_drop', 't_gold', 't_crit', 't_as', 't_def', 't_ls', 't_regen', 't_pot', 't_off'];
  let spent = true;
  while (spent && st.hero.points > 0) {
    spent = false;
    for (const id of order) if (G.buyTalent(st, id)) { spent = true; break; }
  }
  // 制造
  while (st.inv.herb >= 3) G.alch(st);
  if (G.canPay(st, G.CRAFT_COST.weapon)) G.craft(st, 'weapon');
  if (G.canPay(st, G.CRAFT_COST.armor)) G.craft(st, 'armor');
  if (G.canPay(st, G.CRAFT_COST.trinket)) G.craft(st, 'trinket');
  // 花钱
  if (st.hero.gold > 150) G.buy(st, 'potion');
  if (st.hero.gold > G.chestCost(st) * 2.2) G.buyChest(st);
}

function run(hours, cls) {
  const st = G.newGame(cls);
  const dt = G.TICK;
  const steps = Math.floor(hours * 3600 / dt);
  let next = 0;
  const rows = [];
  const t0 = Date.now();
  for (let i = 0; i < steps; i++) {
    G.tick(st, dt);
    if (i % 60 === 0) autoplay(st);
    if (st.records.time >= next) {
      rows.push({
        t: (st.records.time / 60).toFixed(0) + 'm',
        lv: st.hero.level,
        zone: G.ZONES[st.activity.zone].name,
        kills: st.records.kills,
        deaths: st.records.deaths,
        gold: Math.round(st.hero.gold),
        gear: ['weapon', 'armor', 'trinket'].map(k => (st.gear[k] ? 'i' + st.gear[k].ilvl : '-')).join('/'),
        dps: Math.round(st.combat.dpsShow),
        pot: Math.floor(st.inv.potion),
        forge: st.skills.forge.lv
      });
      next += 300;
    }
  }
  const ms = Date.now() - t0;
  console.log('=== ' + cls + ' | ' + hours + 'h | ' + ms + 'ms (offline 8h ≈ ' + Math.round(ms * 8 / hours) + 'ms) ===');
  console.table(rows);
  return st;
}

const which = process.argv[2] || 'all';
const hrs = Number(process.argv[3] || 1.5);
if (which === 'all') { run(hrs, 'warrior'); run(hrs, 'mage'); run(hrs, 'ranger'); }
else run(hrs, which);
