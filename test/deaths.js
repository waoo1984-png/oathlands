const G = require('../src/core.js');
for (const cls of ['warrior','mage','ranger']) {
  const st = G.newGame(cls);
  let deaths = [];
  const origDeaths = st.records.deaths;
  let lastDeaths = 0;
  for (let i = 0; i < 3600/0.5; i++) {
    const before = st.records.deaths;
    const name = st.combat.monster ? st.combat.monster.name + (st.combat.monster.boss?'[B]':'') : '-';
    G.tick(st, 0.5);
    if (st.records.deaths > before) deaths.push(Math.round(st.records.time) + 's L' + st.hero.level + ' vs ' + name);
    if (i % 120 === 0) {
      // autoplay light
      let best = 0; for (let z=0;z<G.ZONES.length;z++) if (st.hero.level + 1 >= G.ZONES[z].req) best = z;
      G.setZone(st, best);
      if (st.hero.points) G.buyTalent(st, 't_atk');
      if (G.canPay(st, G.CRAFT_COST.weapon)) G.craft(st,'weapon');
      if (G.canPay(st, G.CRAFT_COST.armor)) G.craft(st,'armor');
      while (st.inv.herb >= 3) G.alch(st);
      if (st.hero.gold > 150) G.buy(st,'potion');
    }
  }
  console.log(cls, 'deaths=' + st.records.deaths, 'lv=' + st.hero.level, deaths.slice(0,12).join(' | '));
}
