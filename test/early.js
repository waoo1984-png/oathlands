const G = require('../src/core.js');
for (const cls of ['warrior','mage','ranger']) {
  const st = G.newGame(cls);
  const events = [];
  let lastLog = 0;
  for (let i = 0; i < 240; i++) {  // 120s
    G.tick(st, 0.5);
    if (st.log.length > lastLog) { lastLog = st.log.length; const l = st.log[st.log.length-1]; events.push(Math.round(st.records.time)+'s '+l.text); }
  }
  console.log('== ' + cls + ' 120s: lv' + st.hero.level + ' kills' + st.records.kills + ' deaths' + st.records.deaths + ' pot' + st.inv.potion + ' hp' + Math.round(st.hero.hp));
  console.log('   ' + events.slice(0, 14).join('\n   '));
}
