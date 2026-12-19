/* test/smoke.js — 无头浏览器冒烟测试（不依赖 Playwright 包，直接用 CDP）
 *
 * 用法: node test/smoke.js [--shots <dir>]
 * 需要本机存在 chrome-headless-shell 或 chrome（可用环境变量 CHROME_BIN 指定）。
 * 覆盖：选职业 → 各页签渲染 → 制造/采集/切区/天赋/转生确认框 → 控制台零报错 → 截图。
 */
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');
const http = require('http');

const ROOT = path.join(__dirname, '..');
const GAME = 'file:///' + path.join(ROOT, 'oathlands.html').replace(/\\/g, '/');

function findChrome() {
  if (process.env.CHROME_BIN && fs.existsSync(process.env.CHROME_BIN)) return process.env.CHROME_BIN;
  const base = path.join(os.homedir(), 'AppData', 'Local', 'ms-playwright');
  if (fs.existsSync(base)) {
    const dirs = fs.readdirSync(base).filter(d => d.startsWith('chromium_headless_shell-')).sort().reverse();
    for (const d of dirs) {
      const p = path.join(base, d, 'chrome-headless-shell-win64', 'chrome-headless-shell.exe');
      if (fs.existsSync(p)) return p;
    }
  }
  const candidates = [
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
  ];
  for (const c of candidates) if (fs.existsSync(c)) return c;
  throw new Error('找不到 Chrome/Chromium，可设置 CHROME_BIN');
}

function getJson(url) {
  return new Promise((resolve, reject) => {
    http.get(url, res => {
      let body = '';
      res.on('data', c => body += c);
      res.on('end', () => { try { resolve(JSON.parse(body)); } catch (e) { reject(e); } });
    }).on('error', reject);
  });
}

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function waitFor(fn, timeout, label) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    try { const v = await fn(); if (v) return v; } catch (e) { /* retry */ }
    await sleep(120);
  }
  throw new Error('timeout waiting for ' + label);
}

async function main() {
  const shotsIdx = process.argv.indexOf('--shots');
  const shotsDir = shotsIdx >= 0 ? path.resolve(process.argv[shotsIdx + 1]) : null;
  if (shotsDir) fs.mkdirSync(shotsDir, { recursive: true });

  const bin = findChrome();
  const port = 9300 + Math.floor(Math.random() * 400);
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'oath-smoke-'));
  const child = spawn(bin, [
    '--remote-debugging-port=' + port,
    '--user-data-dir=' + profile,
    '--window-size=1440,900',
    '--hide-scrollbars',
    '--disable-gpu',
    '--no-first-run',
    '--no-default-browser-check',
    '--allow-file-access-from-files',
    'about:blank'
  ], { stdio: ['ignore', 'ignore', 'pipe'] });

  let wsUrl = null;
  const cleanup = () => { try { child.kill(); } catch (e) {} };
  process.on('exit', cleanup);

  try {
    const list = await waitFor(async () => {
      const j = await getJson('http://127.0.0.1:' + port + '/json/list');
      return j && j.find(x => x.type === 'page');
    }, 15000, 'devtools');
    wsUrl = list.webSocketDebuggerUrl;

    const ws = new WebSocket(wsUrl);
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });

    let seq = 0;
    const pending = new Map();
    const errors = [];
    ws.onmessage = ev => {
      const msg = JSON.parse(ev.data);
      if (msg.id && pending.has(msg.id)) {
        const p = pending.get(msg.id); pending.delete(msg.id);
        if (msg.error) p.rej(new Error(JSON.stringify(msg.error))); else p.res(msg.result);
      } else if (msg.method === 'Runtime.exceptionThrown') {
        const d = msg.params.exceptionDetails;
        errors.push('EXCEPTION: ' + (d.exception && d.exception.description || d.text));
      } else if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
        errors.push('CONSOLE.ERROR: ' + msg.params.args.map(a => a.value || a.description || '').join(' '));
      } else if (msg.method === 'Log.entryAdded' && msg.params.entry.level === 'error') {
        errors.push('LOG.ERROR: ' + msg.params.entry.text + ' ' + (msg.params.entry.url || ''));
      }
    };
    const send = (method, params) => new Promise((res, rej) => {
      const id = ++seq; pending.set(id, { res, rej });
      ws.send(JSON.stringify({ id, method, params: params || {} }));
    });
    const evalJs = async (expression) => {
      const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
      if (r.exceptionDetails) throw new Error('eval failed: ' + (r.exceptionDetails.exception && r.exceptionDetails.exception.description || r.exceptionDetails.text));
      return r.result.value;
    };
    const shot = async (name) => {
      if (!shotsDir) return;
      const r = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
      fs.writeFileSync(path.join(shotsDir, name + '.png'), Buffer.from(r.data, 'base64'));
    };

    await send('Page.enable');
    await send('Runtime.enable');
    await send('Log.enable');
    await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });

    await send('Page.navigate', { url: GAME });
    await waitFor(() => evalJs('document.readyState === "complete" && !!window.__oath'), 10000, 'game boot');
    await sleep(300);

    const assert = (cond, msg) => { if (!cond) throw new Error('ASSERT: ' + msg); console.log('  ok -', msg); };

    // 1) 选职业（v0.4：职业卡显示立绘）
    await shot('01-class');
    const clsCards = await evalJs('document.querySelectorAll("[data-act=pick-class]").length');
    assert(clsCards === 3, '3 个职业卡片');
    assert(await evalJs('document.querySelectorAll(".cls-card .cls-portrait img").length') === 3, '职业卡显示三职业立绘');
    await evalJs('document.querySelector("[data-cls=mage]").dispatchEvent(new PointerEvent("pointerdown", {bubbles:true}))');
    await sleep(250);
    assert(await evalJs('window.__oath.state.cls === "mage"'), '选择等离子术士成功');
    await sleep(1600);
    await shot('02-fight');

    // 1b) 战斗舞台：机师在左、怪物在右；普攻 GIF 只在机师槽位替换自身立绘，不压到怪物身上
    await waitFor(() => evalJs('window.__oath.state.combat.hitSeq > 0'), 6000, 'first hit');
    const stageInfo = await evalJs(`(function(){
      var root = document.querySelector('#fightRoot');
      if (!root) return null;
      var hero = root.querySelector('.bs-hero .hero-img'), mon = root.querySelector('.bs-mon .mon-img');
      var hr = hero.getBoundingClientRect(), mr = mon.getBoundingClientRect();
      return { heroSrc: hero.getAttribute('src') || '', monSrc: mon.getAttribute('src') || '',
               heroCls: hero.className, gap: mr.left - hr.right, heroRight: hr.right, monLeft: mr.left,
               monHasHeroImg: !!root.querySelector('.bs-mon .hero-img') };
    })()`);
    assert(!!stageInfo && stageInfo.heroRight > 0 && stageInfo.monLeft > 0, '战斗舞台已渲染（左机师 / 右怪物）');
    assert(stageInfo.gap >= -2, '机师与怪物槽位水平不重叠（间距 ' + stageInfo.gap.toFixed(1) + 'px）');
    assert(!stageInfo.monHasHeroImg && stageInfo.monSrc.indexOf('atk_') < 0 && stageInfo.monSrc.indexOf('fx_') < 0, '怪物槽位只放怪物图（不含攻击/技能 GIF）');
    const slashSeen = await waitFor(() => evalJs('(function(){var n=document.querySelector("#fightRoot .bs-hero .hero-img"); if(n && n.getAttribute("src").indexOf("atk_mage.gif")>=0 && n.classList.contains("is-atk")){window.__heroImgRef=n; return true;} return false;})()'), 4000, 'atk gif on hero slot');
    assert(slashSeen, '普攻 GIF 在机师槽位播放（is-atk）');
    await shot('02b-atk-slot');
    await sleep(420);
    assert(await evalJs('window.__heroImgRef === document.querySelector("#fightRoot .bs-hero .hero-img")'), '机师 GIF 节点跨多次重绘复用（未被重建）');

    // 1c) 职业技能 GIF（直接注入一次触发事件，避免等随机概率）
    await evalJs('(function(){var s=window.__oath.state; s.combat.procSeq=1; s.combat.procType="fx_aoe_meteor"; s.combat.procAt=s.records.time;})()');
    await sleep(240);
    const procSeen = await evalJs('(function(){var n=document.querySelector("#fightRoot .bs-hero .hero-img"); return !!n && n.getAttribute("src").indexOf("fx_aoe_meteor.gif")>=0 && n.classList.contains("is-proc");})()');
    assert(procSeen, '群攻技能 GIF 在机师槽位播放（等离子术士·陨石）');
    await shot('02c-proc-slot');

    // 1c-2) 新素材接线：区域战斗舞台背景 + 暴击星爆 GIF + 升级光柱 GIF
    const stageBg = await evalJs('(function(){var el=document.querySelector("#fightRoot .battle-stage"); return {has:el.classList.contains("has-bg"), bg:getComputedStyle(el).backgroundImage};})()');
    assert(stageBg.has && stageBg.bg.indexOf("assets/stages/stage_z1.png") >= 0, '战斗舞台使用区域场景背景（异星丛林 stage_z1）');
    // 用 60ms 定时器反复注入"暴击命中"事件，避免恰好被真实普攻覆盖 lastCrit
    await evalJs('window.__critTimer = setInterval(function(){ var s=window.__oath.state; if(!s.combat.monster) return; s.combat.lastCrit=true; s.combat.lastProc=""; s.combat.lastHitDmg=999; s.combat.lastHitAt=s.records.time; s.combat.hitSeq++; }, 60)');
    const critSeen = await waitFor(() => evalJs('(function(){var n=document.querySelector("#fightRoot .bs-mon .mon-flash"); return !!n && n.classList.contains("show") && (n.getAttribute("src")||"").indexOf("fx_crit.gif")>=0;})()'), 3000, 'crit flash');
    await evalJs('clearInterval(window.__critTimer)');
    assert(critSeen, '暴击时怪物槽位播放 fx_crit 星爆');
    await shot('02d-crit-flash');
    await evalJs('(function(){var s=window.__oath.state; s.hero.level += 1;})()');
    const lvSeen = await waitFor(() => evalJs('(function(){var n=document.querySelector("#fightRoot .bs-hero .hero-flash"); return !!n && n.classList.contains("show") && (n.getAttribute("src")||"").indexOf("fx_levelup.gif")>=0;})()'), 2500, 'levelup flash');
    assert(lvSeen, '升级时机师槽位播放 fx_levelup 光柱');
    await shot('02e-levelup-flash');

    // 1e) v0.6 三大地图 + 难度 + 关卡墙
    assert(await evalJs('window.__oath.G.REALMS.length === 3 && window.__oath.G.ZONES.length === 18 && window.__oath.G.REALMS.every(function(r){return r.zones.length===6;})'), '三大地图 / 18 个区域（每图 6 关）已加载');
    const realmTabs = await evalJs('document.querySelectorAll("#realmTabs .realm-tab").length');
    assert(realmTabs === 3, '战斗页显示 3 张大地图切换按钮');
    assert(await evalJs('document.querySelectorAll("#difficultyRow .diff-btn").length') === 4, '战斗页显示 4 档难度按钮（v2.2 新增梦魇）');
    assert(await evalJs('window.__oath.state.difficulty === "normal"'), '默认难度为普通');
    // v1.0 主页面开关：挂机开关位于战斗页（v1.2 增至 7 个：含熔解阈值 / 自动三合一 / 自动补药）
    const swUi = await evalJs('(function(){var cfg=document.querySelector("#fightSwitches .switch.cfg"); return {n:document.querySelectorAll("#fightSwitches .switch").length, keys:Array.prototype.map.call(document.querySelectorAll("#fightSwitches .switch[data-k]"),function(b){return b.getAttribute("data-k");}).join(","), cfg:cfg?cfg.textContent:"", hint:document.querySelector("#difficultyRow .diff-hint")?document.querySelector("#difficultyRow .diff-hint").textContent:""};})()');
    assert(swUi.n === 8 && swUi.keys === 'autoPot,autoEquip,autoMelt,autoAdvance,autoCombine,autoRuneCombine,autoBuyPot' && swUi.cfg.indexOf('熔解阈值') >= 0, '挂机开关位于主页面战斗页（含 v1.2 熔解阈值 / 自动三合一 / 自动补药 + v2.4 自动符文合成）');
    assert(swUi.hint.indexOf('困难') >= 0 && swUi.hint.indexOf('0 / 3') >= 0, '难度行显示下一档解锁进度（' + swUi.hint + '）');
    // 困难/炼狱未通关时锁定，点击无效
    await evalJs('document.querySelector("[data-act=difficulty][data-d=hell]").dispatchEvent(new PointerEvent("pointerdown",{bubbles:true}))');
    await sleep(200);
    assert(await evalJs('window.__oath.state.difficulty === "normal"'), '未通关时炼狱难度不可选');
    // v1.0 难度按阶段解锁：模拟通关普通 3 张大地图 → 困难解锁
    await evalJs('(function(){var G=window.__oath.G,s=window.__oath.state; function kb(zi){s.activity.type="combat";s.activity.zone=zi;var b={name:"B"+zi,lvl:1,boss:true,hp:1,maxHp:1,atk:1,def:0,as:1,xp:0,gold:0,wall:true,stun:0,burn:0,burnDmg:0};s.combat.monsters=[b];s.combat.monster=b;G.killMonster(s,G.stats(s),b);} G.REALMS.forEach(function(r){r.zones.forEach(kb);}); s.hero.level=40; s.hero.prestiges=3; window.__oath.render&&window.__oath.render();})()');
    await sleep(220);
    assert(await evalJs('window.__oath.G.difficultyUnlocked(window.__oath.state,"hard") && !window.__oath.G.difficultyUnlocked(window.__oath.state,"hell")'), '通关普通 3 张地图后解锁困难（炼狱仍锁定）');
    await evalJs('(function(){var b=document.querySelector("[data-act=difficulty][data-d=hard]"); if(b) b.dispatchEvent(new PointerEvent("pointerdown",{bubbles:true}));})()');
    await sleep(260);
    assert(await evalJs('window.__oath.state.difficulty === "hard"'), '通关普通后切换到困难难度生效');
    await shot('02e-diff-hard');
    // BOSS 关卡墙：把角色丢到 z4（有墙），未达标时应显示关卡墙提示
    await evalJs('window.__oath.G.setZone(window.__oath.state, 3); window.__oath.state.hero.level = 20; window.__oath.state.hero.prestiges = 0;');
    await sleep(360);
    const wallUi = await evalJs('(function(){var e=document.querySelector("#zoneWall .wall-box"); return {has:!!e, text:e?e.textContent:""};})()');
    assert(wallUi.has && wallUi.text.indexOf('关卡墙') >= 0, '未达标 BOSS 显示关卡墙提示');
    await shot('02f-wall');
    // 切回普通难度与 z1，恢复测试基线
    await evalJs('window.__oath.state.difficulty="normal"; window.__oath.state.hero.level=12; window.__oath.G.setZone(window.__oath.state,0);');
    await sleep(260);

    // 1d) 4× 加速：固定步长下 1.25 秒真实时间应推进约 5 秒游戏时间（容差 3~6.5）
    await evalJs('document.querySelector("[data-act=speed][data-v=\\"4\\"]").dispatchEvent(new PointerEvent("pointerdown",{bubbles:true}))');
    const sp0 = await evalJs('window.__oath.state.records.time');
    await sleep(1250);
    const sp1 = await evalJs('window.__oath.state.records.time');
    assert(sp1 - sp0 >= 3.0 && sp1 - sp0 <= 6.5, '4× 加速 1.25s 推进 ' + (sp1 - sp0).toFixed(1) + ' 游戏秒');
    await evalJs('document.querySelector("[data-act=speed][data-v=\\"1\\"]").dispatchEvent(new PointerEvent("pointerdown",{bubbles:true}))');

    // 2) 遍历页签（v0.4：原「角色」页签改为「装备」界面）
    const tabs = ['fight', 'abyss', 'gather', 'craft', 'combine', 'gear', 'bag', 'talent', 'tech', 'codex', 'oath'];
    for (const t of tabs) {
      await evalJs(`document.querySelector('[data-act=tab][data-tab=${t}]').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}))`);
      await sleep(260);
      const ok = await evalJs(`!!document.querySelector('#tabBody').innerHTML.trim()`);
      assert(ok, '页签 ' + t + ' 有内容');
      if (t === 'bag' || t === 'gear' || t === 'talent' || t === 'tech' || t === 'oath') await shot('03-' + t);
      if (t === 'talent') {
        const tree = await evalJs('(function(){var b=document.querySelector("#tabBody");return {cols:b.querySelectorAll(".talent-col").length,nodes:b.querySelectorAll(".talent.tnode").length,roots:b.querySelectorAll(".tree-root .talent").length,paths:b.querySelectorAll(".tree-path").length,links:b.querySelectorAll(".tree-link").length,caps:b.querySelectorAll(".tree-cap .talent").length};})()');
        assert(tree.cols === 3 && tree.nodes === 32 && tree.roots === 3 && tree.paths === 6 && tree.links >= 12 && tree.caps === 3, '天赋页显示 3 系分支树（v2.3：32 节点 + 3 个终极节点）');
        await evalJs('(function(){var e=document.querySelector("#tabBody .tree-cap"); if(e && e.scrollIntoView) e.scrollIntoView({block:"center"});})()');
        await sleep(180);
        await shot('03-talent-cap');
        await evalJs('window.scrollTo(0, 0);');
      }
      if (t === 'tech') {
        const techTree = await evalJs('(function(){var b=document.querySelector("#tabBody");return {cols:b.querySelectorAll(".tech-col").length,nodes:b.querySelectorAll(".tech-node").length,badge:b.querySelector(".points-badge")?b.querySelector(".points-badge").textContent:""};})()');
        assert(techTree.cols === 3 && techTree.nodes === 13 && techTree.badge.indexOf("研究点") >= 0, '科技页显示 3 学科 13 个科技节点与研究点徽章');
      }
      if (t === 'oath') {
        const oathArt = await evalJs('(function(){var b=document.querySelector("#tabBody"); return {ico:!!b.querySelector(".oath-ico"), wm:!!b.querySelector(".oath-watermark")};})()');
        assert(oathArt.ico && oathArt.wm, '誓约页使用 ui_mark 印记图标与水印');
        // v2.6 军衔：卡片 / 20 阶列表 / 顶栏 chip / 英雄面板徽章
        const rkUi = await evalJs('(function(){var b=document.querySelector("#tabBody"); return {box:!!b.querySelector(".rank-box"), badge:b.querySelector(".rank-badge")?b.querySelector(".rank-badge").textContent:"", chips:b.querySelectorAll(".rank-chip").length, cur:b.querySelectorAll(".rank-chip.cur").length, topChip:!!document.querySelector("#topbar .chip-rank"), pill:document.querySelector("#heroPanel .rank-pill")?document.querySelector("#heroPanel .rank-pill").textContent:""};})()');
        assert(rkUi.box && rkUi.chips === 20 && rkUi.cur === 1 && rkUi.badge.length > 0, '誓约页显示军衔卡片（20 阶军衔列表 + 当前军衔高亮）');
        assert(rkUi.topChip && rkUi.pill === rkUi.badge, '顶栏军衔 chip 与英雄面板军衔徽章一致（' + rkUi.badge + '）');
      }
    }
    assert(await evalJs('document.querySelectorAll("#tabs img.tab-ico").length') === 9, '9 个页签全部使用新生成的图标（ui_tab_*）');
    assert(await evalJs('document.querySelectorAll("#tabs button").length') === 11, '共 11 个页签（v2.3 新增「科技」页，emoji 图标回退）');

    // 2a2) v2.2 难度层次 / 娱乐性：威胁等级、过载按钮、深渊页、符文之语 / 暗金展示、战利品横幅
    await evalJs('document.querySelector("[data-act=tab][data-tab=fight]").dispatchEvent(new PointerEvent("pointerdown",{bubbles:true}))');
    await sleep(240);
    const thUi0 = await evalJs('(function(){var r=document.querySelector("#difficultyRow .threat-row"); var ov=document.querySelector("#fvOverload"); return {has:!!r, val:r?r.querySelector(".threat-val").textContent:"", btns:r?r.querySelectorAll(".threat-btn").length:0, ov:!!ov, ovText:ov?ov.textContent:""};})()');
    assert(thUi0.has && thUi0.val.indexOf("Lv 0") >= 0 && thUi0.btns === 2, '战斗页难度行显示威胁等级控件（Lv 0 / 10）');
    assert(thUi0.ov && thUi0.ovText.indexOf("过载") >= 0, '战斗视图显示主动技能「过载」按钮');
    await evalJs('document.querySelector("[data-act=threat][data-d=\\"1\\"]").dispatchEvent(new PointerEvent("pointerdown",{bubbles:true}))');
    await sleep(240);
    assert(await evalJs('window.__oath.state.threat === 1 && document.querySelector("#difficultyRow .threat-val").textContent.indexOf("Lv 1") >= 0'), '点「+」提高威胁等级并刷新显示');
    await evalJs('document.querySelector("[data-act=threat][data-d=\\"-1\\"]").dispatchEvent(new PointerEvent("pointerdown",{bubbles:true}))');
    await sleep(200);
    assert(await evalJs('window.__oath.state.threat === 0'), '点「−」降低威胁等级');
    await shot('02g-threat');
    // 深渊页（普通难度全图通关后已解锁）
    await evalJs('document.querySelector("[data-act=tab][data-tab=abyss]").dispatchEvent(new PointerEvent("pointerdown",{bubbles:true}))');
    await sleep(260);
    const abyssUi = await evalJs('(function(){var b=document.querySelector("#tabBody"); return {hero:!!b.querySelector(".abyss-hero"), stats:b.querySelectorAll(".abyss-stats > div").length, bless:b.querySelectorAll(".bless-card").length, grids:b.querySelectorAll(".bless-grid").length, enter:!!b.querySelector("[data-act=abyss-enter]"), title:b.querySelector(".abyss-title")?b.querySelector(".abyss-title").textContent:"", inf:b.querySelector(".abyss-inf")?b.querySelector(".abyss-inf").textContent:"", rows:b.querySelectorAll(".abyss-floor .af-row").length, gc:!!b.querySelector("[data-act=gold-to-cores]"), tc:!!b.querySelector("[data-act=tech-to-cores]")};})()');
    assert(abyssUi.hero && abyssUi.stats === 4 && abyssUi.bless === 5 && abyssUi.grids === 2 && abyssUi.enter, '深渊页显示层数面板 / 星核 / 3 项深渊祝福 + 2 项星核兑换与「进入深渊」按钮');
    assert(abyssUi.gc && abyssUi.tc, '深渊页显示「金币熔铸星核」与「研究点兑换星核」入口（v2.5 溢出出口）');
    assert(abyssUi.inf.indexOf("无上限") >= 0 && abyssUi.rows >= 4, '深渊页显示「∞ 层数无上限」标识与里程碑信息');
    await shot('03-abyss');
    // v2.5 金币熔铸星核：3,000 金 → 星核 +1
    await evalJs('window.__oath.pause(true)');
    await evalJs('(function(){var s=window.__oath.state; s.hero.gold=999999; window.__oath.render();})()');
    await sleep(160);
    await evalJs('document.querySelector("#tabBody [data-act=gold-to-cores]").dispatchEvent(new PointerEvent("pointerdown",{bubbles:true}))');
    await sleep(220);
    const gcoreUi = await evalJs('(function(){var s=window.__oath.state; return {cores:s.abyss.cores, gold:s.hero.gold, used:s.goldCores};})()');
    assert(gcoreUi.used === 1 && gcoreUi.cores === 1 && gcoreUi.gold === 999999 - 3000, '点「金币熔铸星核」扣 3,000 金币换 1 星核（本次转生 1 / 20）');
    await evalJs('(function(){var s=window.__oath.state; s.goldCores=0; s.abyss.cores=0; s.hero.gold=50000; window.__oath.render();})()');
    await sleep(160);
    await evalJs('window.__oath.pause(false)');
    await evalJs('document.querySelector("#tabBody [data-act=abyss-enter]").dispatchEvent(new PointerEvent("pointerdown",{bubbles:true}))');
    await sleep(360);
    assert(await evalJs('window.__oath.state.activity.type === "abyss" && !!document.querySelector("#fightRoot .bs-hero")'), '点「进入深渊」切换到深渊战斗');
    await shot('03-abyss-fight');
    await evalJs('document.querySelector("[data-act=tab][data-tab=abyss]").dispatchEvent(new PointerEvent("pointerdown",{bubbles:true}))');
    await sleep(240);
    await evalJs('document.querySelector("#tabBody [data-act=abyss-exit]").dispatchEvent(new PointerEvent("pointerdown",{bubbles:true}))');
    await sleep(220);
    assert(await evalJs('window.__oath.state.activity.type === "combat"'), '点「撤离深渊」回到普通战斗');
    // v2.3 科技树：点击研究消耗研究点、提升科技等级；空间扩容提升背包上限
    await evalJs('window.__oath.pause(true)');
    await evalJs('(function(){var s=window.__oath.state; s.techPts=5; window.__oath.render();})()');
    await evalJs('document.querySelector("[data-act=tab][data-tab=tech]").dispatchEvent(new PointerEvent("pointerdown",{bubbles:true}))');
    await sleep(280);
    const techUi2 = await evalJs('(function(){var b=document.querySelector("#tabBody"); return {cols:b.querySelectorAll(".tech-col").length, nodes:b.querySelectorAll(".tech-node").length, badge:b.querySelector(".points-badge")?b.querySelector(".points-badge").textContent:"", btn:!!b.querySelector("[data-act=tech][data-id=th_pen]"), locked:b.querySelectorAll(".tech-node.locked").length};})()');
    assert(techUi2.cols === 3 && techUi2.nodes === 13 && techUi2.badge.indexOf("研究点 5") >= 0 && techUi2.btn && techUi2.locked > 0, '科技页显示 3 学科 13 节点 / 研究点 5 / 锁定节点');
    await shot('03-tech');
    await evalJs('document.querySelector("#tabBody [data-act=tech][data-id=th_pen]").dispatchEvent(new PointerEvent("pointerdown",{bubbles:true}))');
    await sleep(240);
    assert(await evalJs('window.__oath.state.tech.th_pen === 1 && window.__oath.state.techPts === 2'), '点击「研究」消耗 3 研究点（v2.5 T1 成本）并提升科技等级');
    await evalJs('(function(){var G=window.__oath.G,s=window.__oath.state; s.tech.th_gather=1; s.techPts=9; G.buyTech(s,"th_bag"); window.__oath.render();})()');
    await sleep(200);
    assert(await evalJs('window.__oath.G.bagCap(window.__oath.state) === 56'), '科技「空间扩容」提升背包上限 48 → 56');
    await shot('03-tech-after');
    await evalJs('window.__oath.state.tech.th_bag = 0; window.__oath.pause(false)'); // 还原背包上限，后续背包测试按基础 48 格断言
    // 符文之语 / 暗金 / 战利品横幅
    await evalJs('window.__oath.pause(true)');
    await evalJs('(function(){var G=window.__oath.G,s=window.__oath.state; s.bag.length=0; s.runes.length=0; s.gear.weapon=null; var w=G.makeItem("weapon",30,0,4); w.fx=["double"]; w.runes=[null,null,null]; G.addToBag(s,w); G.equipFromBag(s,w.uid); var mk=function(k,v){var r=G.makeRune(30,0,2); r.k=k; r.v=v; r.id=s.nextRune++; return r;}; w.runes[0]=mk("atk",30); w.runes[1]=mk("atk",30); w.runes[2]=mk("crit",0.02); window.__oath.render();})()');
    await sleep(280);
    await evalJs('document.querySelector("[data-act=tab][data-tab=gear]").dispatchEvent(new PointerEvent("pointerdown",{bubbles:true}))');
    await evalJs('document.querySelector("[data-act=slot-pick][data-slot=weapon]").dispatchEvent(new PointerEvent("pointerdown",{bubbles:true}))');
    await sleep(300);
    const rwUi = await evalJs('(function(){var b=document.querySelector("#tabBody"); return {badge:b.querySelectorAll(".gpick .rw-badge").length, badgeTxt:b.querySelector(".gpick .rw-badge")?b.querySelector(".gpick .rw-badge").textContent:"", hint:!!b.querySelector(".gpick .rw-hint.on")};})()');
    assert(rwUi.badge === 1 && rwUi.badgeTxt.indexOf("狂战之魂") >= 0 && rwUi.hint, '装备页显示已激活的符文之语徽记与提示（狂战之魂）');
    await shot('03d-runeword');
    // 暗金装备掉落 → 战利品横幅
    await evalJs('window.__oath.clearLootFx()');
    await evalJs('(function(){var G=window.__oath.G,s=window.__oath.state; var u=G.makeUnique("u_starfall",30); window.__uniqUid=u.uid; G.equipOrMelt(s,u);})()');
    await sleep(420);
    const lootUi = await evalJs('(function(){var e=document.querySelector("#lootFx"); return {shown:!!e && !e.classList.contains("hidden"), cls:e?e.className:"", name:e&&e.querySelector(".loot-name")?e.querySelector(".loot-name").textContent:"", kicker:e&&e.querySelector(".loot-kicker")?e.querySelector(".loot-kicker").textContent:"", uniqBadge:!!document.querySelector("#tabBody .uniq-badge")};})()');
    assert(lootUi.shown && lootUi.name.indexOf("星陨") >= 0 && lootUi.kicker.indexOf("暗金") >= 0, '暗金装备掉落时弹出战利品横幅（' + lootUi.name + '）');
    assert(lootUi.uniqBadge, '暗金装备在装备界面显示「✦ 暗金」徽记');
    await shot('03e-loot-fx');
    await evalJs('document.querySelector("#tabBody [data-act=gear-filter][data-f=all]").dispatchEvent(new PointerEvent("pointerdown",{bubbles:true}))');
    await sleep(200);
    // 合成页：符文合成 + 符文之语列表
    await evalJs('(function(){var G=window.__oath.G,s=window.__oath.state; s.hero.gold=20000; for(var i=0;i<3;i++){var r=G.makeRune(20,0,0); r.k="atk"; r.v=10; r.id=s.nextRune++; s.runes.push(r);} window.__oath.render();})()');
    await evalJs('document.querySelector("[data-act=tab][data-tab=combine]").dispatchEvent(new PointerEvent("pointerdown",{bubbles:true}))');
    await sleep(280);
    const rwcUi = await evalJs('(function(){var b=document.querySelector("#tabBody"); return {words:b.querySelectorAll(".rw-list .rw-item").length, btn:!!b.querySelector("[data-act=rune-combine]"), list:!!b.querySelector(".rw-list")};})()');
    assert(rwcUi.words === 8 && rwcUi.btn && rwcUi.list, '合成页显示 8 条符文之语列表与符文合成按钮');
    await evalJs('(function(){var e=document.querySelector("#tabBody .rw-list"); if(e && e.scrollIntoView) e.scrollIntoView({block:"center"});})()');
    await sleep(160);
    await shot('04b-runewords');
    // 背包系统（v2.2）：总览面板（装备 / 符文 / 材料分项计数）+ 48 格容量 + 符文背包 + 全部熔解确认
    await evalJs('(function(){var G=window.__oath.G,s=window.__oath.state; s.bag.length=0; G.addToBag(s, G.makeItem("armor", 20, 0, 2)); G.addToBag(s, G.makeItem("weapon", 20, 0, 3)); G.addToBag(s, G.makeItem("boots", 20, 0, 0)); s.runes=[]; s.hero.level=20; s.hero.gold=2000; s.autoRuneCombine=true; var mk=function(r,k,v){var x=G.makeRune(20,0,0); x.r=r; x.k=k; x.v=v; x.id=s.nextRune++; return x;}; s.runes.push(mk(0,"atk",10),mk(0,"hp",5),mk(0,"crit",0.01),mk(1,"atk",12)); window.__oath.render();})()');
    await evalJs('document.querySelector("[data-act=tab][data-tab=bag]").dispatchEvent(new PointerEvent("pointerdown",{bubbles:true}))');
    await sleep(280);
    const bagUi = await evalJs('(function(){var b=document.querySelector("#tabBody"); var cap=b.querySelector(".inv-cap"); return {box:!!b.querySelector(".inv-box"), cap:cap?cap.textContent:"", rows:b.querySelectorAll(".inv-row").length, bar:!!b.querySelector(".inv-bar"), runeCards:b.querySelectorAll(".bag-runes .rune-card").length, runeGroups:b.querySelectorAll(".bag-runes .rune-group").length, runeTools:!!b.querySelector(".rune-tools [data-act=toggle][data-k=autoRuneCombine]"), runeBar:!!b.querySelector(".rune-bar"), runeAllBtn:!!b.querySelector("[data-act=rune-combine-all]"), runeToGear:!!b.querySelector("[data-act=rune-to-gear]"), cards:b.querySelectorAll(".bag-card").length, mats:b.querySelectorAll(".mat").length, bagCap:window.__oath.G.BAG_CAP};})()');
    assert(bagUi.box && bagUi.bar && bagUi.rows === 3 && bagUi.cap.indexOf("装备") >= 0 && bagUi.cap.indexOf("符文") >= 0, '背包页显示总览面板（装备 / 符文 / 材料分项计数与容量条）');
    assert(bagUi.bagCap === 48 && bagUi.cap.indexOf("/ 48") >= 0, '背包容量扩到 48 格（' + bagUi.cap + '）');
    assert(bagUi.cards === 3 && bagUi.runeCards === 4 && bagUi.mats === 5, '背包页同时列出装备卡片、符文背包（4 枚）与 5 种材料');
    assert(bagUi.runeGroups === 2 && bagUi.runeTools && bagUi.runeBar && bagUi.runeAllBtn && bagUi.runeToGear, '符文背包按品质分组，带容量条 / 自动合成开关 / 一键合成按钮');
    await evalJs('window.__oath.clearLootFx(); window.scrollTo(0, 0);');
    await sleep(260);
    await shot('03f-bag-overview');
    // v2.4 符文背包：一键合成 + 自动合成开关 + 去镶嵌自动选部位
    await evalJs('(function(){var e=document.querySelector("#tabBody .bag-runes"); if(e && e.scrollIntoView) e.scrollIntoView({block:"center"});})()');
    await sleep(200);
    await shot('03g-rune-bag');
    await evalJs('document.querySelector("#tabBody [data-act=rune-combine-all]").dispatchEvent(new PointerEvent("pointerdown",{bubbles:true}))');
    await sleep(260);
    const runeBagAfter = await evalJs('(function(){var s=window.__oath.state; return {runes:s.runes.length, gold:s.hero.gold, rs:s.runes.map(function(x){return x.r;})};})()');
    assert(runeBagAfter.runes === 2 && runeBagAfter.gold === 1730 && runeBagAfter.rs.filter(function(r){return r >= 1;}).length === 2, '点「一键合成」把 3 枚普通符文合成 1 枚精良以上（Lv20 扣 270 金，剩 2 枚）');
    await evalJs('document.querySelector("#tabBody [data-act=toggle][data-k=autoRuneCombine]").dispatchEvent(new PointerEvent("pointerdown",{bubbles:true}))');
    await sleep(220);
    assert(await evalJs('window.__oath.state.autoRuneCombine === false'), '背包页可关闭「自动合成符文」');
    await evalJs('document.querySelector("#tabBody [data-act=toggle][data-k=autoRuneCombine]").dispatchEvent(new PointerEvent("pointerdown",{bubbles:true}))');
    await sleep(220);
    assert(await evalJs('window.__oath.state.autoRuneCombine === true'), '再次点击重新开启自动合成符文');
    await evalJs('document.querySelector("#tabBody [data-act=rune-to-gear]").dispatchEvent(new PointerEvent("pointerdown",{bubbles:true}))');
    await sleep(260);
    assert(await evalJs('!!document.querySelector("#tabBody .gear-layout") && document.querySelector("#tabs button.on").getAttribute("data-tab") === "gear"'), '点符文「去镶嵌 →」跳到装备页并自动选中可镶嵌部位');
    await evalJs('document.querySelector("[data-act=tab][data-tab=bag]").dispatchEvent(new PointerEvent("pointerdown",{bubbles:true}))');
    await sleep(240);
    await evalJs('window.scrollTo(0, 0);');
    // 全部熔解需要二次确认
    await evalJs('document.querySelector("[data-act=melt-all]").dispatchEvent(new PointerEvent("pointerdown",{bubbles:true}))');
    await sleep(220);
    const meltModal = await evalJs('(function(){var m=document.querySelector("#modal"); return {open:!!m && !m.classList.contains("hidden"), title:m&&m.querySelector(".modal-title")?m.querySelector(".modal-title").textContent:"", bag:window.__oath.state.bag.length};})()');
    assert(meltModal.open && meltModal.title.indexOf("全部熔解") >= 0 && meltModal.bag === 3, '点「全部熔解」先弹出二次确认（装备尚未熔解）');
    await evalJs('document.querySelector("#modal [data-act=modal-ok]").dispatchEvent(new PointerEvent("pointerdown",{bubbles:true}))');
    await sleep(220);
    assert(await evalJs('window.__oath.state.bag.length === 0'), '确认后背包内未锁定装备全部熔解');
    await evalJs('window.__oath.pause(false)');

    // 2b) 装备界面（v0.5）：左侧人物全身立绘 + 身上 8 个独立部位方格；右侧当前部位详情 + 装备库
    await evalJs('window.__oath.pause(true)'); // 暂停模拟：避免实时掉落打乱装备库计数断言
    await evalJs('(function(){var G=window.__oath.G,s=window.__oath.state; s.bag.length=0; s.gear={weapon:null,armor:null,trinket:null,necklace:null,cloak:null,gloves:null,belt:null,boots:null}; var slots=["weapon","armor","trinket","weapon","necklace","cloak","gloves","belt","boots","necklace"]; for(var i=0;i<slots.length;i++) G.addToBag(s, G.makeItem(slots[i], 24, 0, i%5)); s.autoEquip=false; s.autoMelt=false;})()');
    await evalJs('document.querySelector("[data-act=tab][data-tab=gear]").dispatchEvent(new PointerEvent("pointerdown",{bubbles:true}))');
    await sleep(260);
    const gearUi = await evalJs('(function(){var b=document.querySelector("#tabBody"); var tiles=b.querySelectorAll(".gear-tile"); var st=b.querySelector(".gear-doll-stage"); var sr=st?st.getBoundingClientRect():null; return {layout:!!b.querySelector(".gear-layout"), doll:b.querySelector(".gear-doll-img")?b.querySelector(".gear-doll-img").getAttribute("src"):"", tiles:tiles.length, acts:Array.prototype.map.call(tiles,function(t){return t.getAttribute("data-act")+":"+t.getAttribute("data-slot");}), cards:b.querySelectorAll(".lib-card").length, filters:b.querySelectorAll(".gear-filters button").length, better:b.querySelectorAll(".lib-card.better").length, pick:!!b.querySelector(".gpick"), stage:sr?{l:sr.left,t:sr.top,r:sr.right,b:sr.bottom,w:sr.width}:null, pos:Array.prototype.map.call(tiles,function(t){var r=t.getBoundingClientRect(); return {slot:t.getAttribute("data-slot"), cx:r.left+r.width/2, cy:r.top+r.height/2, l:r.left, t:r.top, r:r.right, b:r.bottom};})};})()');
    assert(gearUi.layout && gearUi.doll.indexOf("char_mage_battle") >= 0, '装备界面左侧显示机师全身立绘');
    assert(gearUi.tiles === 8 && gearUi.acts.join(",") === "slot-pick:weapon,slot-pick:armor,slot-pick:trinket,slot-pick:necklace,slot-pick:cloak,slot-pick:gloves,slot-pick:belt,slot-pick:boots", '全身立绘上渲染 8 个独立可点的部位方格（武器/护甲/饰品/项链/披风/手套/腰带/鞋子）');
    const tileCenters = new Set(gearUi.pos.map(p => Math.round(p.cx) + ',' + Math.round(p.cy)));
    const inside = gearUi.pos.every(p => gearUi.stage && p.cx > gearUi.stage.l && p.cx < gearUi.stage.r && p.cy > gearUi.stage.t && p.cy < gearUi.stage.b);
    assert(tileCenters.size === 8 && inside, '8 个部位方格分散在全身立绘的不同位置且位于立绘舞台内（不挤在一个框里）');
    assert(gearUi.cards >= 10 && gearUi.filters === 9, '装备库列出 ' + gearUi.cards + ' 件备用装备 + 9 个部位筛选（全部 + 8 部位）');
    assert(gearUi.better >= 1, '装备库标出比当前更强的装备（' + gearUi.better + ' 件）');
    assert(gearUi.pick, '右侧显示当前选中部位的详情卡');
    await shot('03b-gear-lib');
    // 点人物身上的「护甲」方格：选中部位切换，装备库只显示护甲
    await evalJs('document.querySelector("[data-act=slot-pick][data-slot=armor]").dispatchEvent(new PointerEvent("pointerdown",{bubbles:true}))');
    await sleep(220);
    const pickArmor = await evalJs('(function(){var b=document.querySelector("#tabBody"),s=window.__oath.state; return {slot:window.__oath.gearSlot, filter:window.__oath.gearFilter, onTile:!!b.querySelector(".gear-tile.tile-armor.on"), pickText:b.querySelector(".gpick")?b.querySelector(".gpick").textContent:"", onFilter:b.querySelector(".gear-filters button.on")?b.querySelector(".gear-filters button.on").getAttribute("data-f"):"", cards:b.querySelectorAll(".lib-card").length, armor:s.bag.filter(function(it){return it.slot==="armor";}).length};})()');
    assert(pickArmor.slot === 'armor' && pickArmor.onTile && pickArmor.pickText.indexOf('护甲') >= 0, '点击立绘上的护甲方格选中该部位（右侧显示护甲详情）');
    assert(pickArmor.filter === 'armor' && pickArmor.onFilter === 'armor' && pickArmor.cards === pickArmor.armor && pickArmor.cards >= 1, '选中部位后装备库自动只显示该部位（' + pickArmor.cards + ' 件护甲）');
    await shot('03b2-gear-slot-armor');
    // 新部位：点「腰带」方格 → 详情卡显示腰带，装备库筛出腰带
    await evalJs('document.querySelector("[data-act=slot-pick][data-slot=belt]").dispatchEvent(new PointerEvent("pointerdown",{bubbles:true}))');
    await sleep(220);
    const pickBelt = await evalJs('(function(){var b=document.querySelector("#tabBody"),s=window.__oath.state; return {slot:window.__oath.gearSlot, filter:window.__oath.gearFilter, onTile:!!b.querySelector(".gear-tile.tile-belt.on"), pickText:b.querySelector(".gpick")?b.querySelector(".gpick").textContent:"", cards:b.querySelectorAll(".lib-card").length, belt:s.bag.filter(function(it){return it.slot==="belt";}).length};})()');
    assert(pickBelt.slot === 'belt' && pickBelt.onTile && pickBelt.pickText.indexOf('腰带') >= 0, '点击立绘上的腰带方格选中新部位（右侧显示腰带详情）');
    assert(pickBelt.filter === 'belt' && pickBelt.cards === pickBelt.belt && pickBelt.cards >= 1, '新部位腰带出现在装备库筛选结果里（' + pickBelt.cards + ' 件）');
    await shot('03b3-gear-slot-belt');
    // 点筛选「全部」：显示全部备用装备（当前选中部位保持不变）
    await evalJs('document.querySelector("[data-act=gear-filter][data-f=all]").dispatchEvent(new PointerEvent("pointerdown",{bubbles:true}))');
    await sleep(200);
    const filterAll = await evalJs('(function(){return {slot:window.__oath.gearSlot, filter:window.__oath.gearFilter, cards:document.querySelectorAll("#tabBody .lib-card").length};})()');
    assert(filterAll.filter === 'all' && filterAll.cards >= 10 && filterAll.slot === 'belt', '筛选「全部」列出所有备用装备（' + filterAll.cards + ' 件），不影响当前选中部位');
    // 装备库点「装备」：新装备上身，旧装备回到装备库，选中部位跟随该装备
    const swapBefore = await evalJs('(function(){var s=window.__oath.state; var best=null; s.bag.forEach(function(it){ if(it.slot==="weapon" && (!best || window.__oath.G.effScore(it)>window.__oath.G.effScore(best))) best=it; }); window.__swapUid=best.uid; return {uid:best.uid, name:best.name, cur:s.gear.weapon?s.gear.weapon.name:null, bag:s.bag.length};})()');
    await evalJs('document.querySelector("[data-act=equip-bag][data-uid=\\"" + window.__swapUid + "\\"]").dispatchEvent(new PointerEvent("pointerdown",{bubbles:true}))');
    await sleep(220);
    const swapAfter = await evalJs('(function(){var s=window.__oath.state,b=document.querySelector("#tabBody"); return {cur:s.gear.weapon?s.gear.weapon.name:null, uid:s.gear.weapon?s.gear.weapon.uid:0, bag:s.bag.length, slot:window.__oath.gearSlot, onTile:!!b.querySelector(".gear-tile.tile-weapon.on"), title:b.querySelector(".gpick-title")?b.querySelector(".gpick-title").textContent:""};})()');
    assert(swapAfter.uid === swapBefore.uid, '装备库「装备」把选中的武器换上（' + swapBefore.name + '）');
    assert(swapAfter.bag === swapBefore.bag - (swapBefore.cur === null ? 1 : 0), '换下的旧装备回到装备库（背包 ' + swapBefore.bag + ' -> ' + swapAfter.bag + '）');
    assert(swapAfter.slot === 'weapon' && swapAfter.onTile && swapAfter.title.indexOf(swapBefore.name) >= 0, '换上装备后自动选中该部位并刷新详情卡');
    // 卸下 → 回装备库
    await evalJs('document.querySelector("[data-act=unequip][data-slot=weapon]").dispatchEvent(new PointerEvent("pointerdown",{bubbles:true}))');
    await sleep(200);
    assert(await evalJs('window.__oath.state.gear.weapon === null'), '「卸下」把装备放回装备库');
    const slotPh = await evalJs('(function(){var b=document.querySelector("#tabBody"); var imgs=b.querySelectorAll(".gear-tile .slot-ph"); var pick=b.querySelector(".gpick"); return {n:imgs.length, src:imgs[0]?imgs[0].getAttribute("src"):"", emptyTile:!!b.querySelector(".gear-tile.tile-weapon.empty"), pickText:pick?pick.textContent:"", pickPh:!!pick&&!!pick.querySelector(".slot-ph"), phSrcs:Array.prototype.map.call(b.querySelectorAll(".gear-tile.empty .slot-ph"),function(i){return i.getAttribute("src");})};})()');
    assert(slotPh.n >= 1 && slotPh.src.indexOf("assets/ui/ui_slot_weapon.png") >= 0 && slotPh.emptyTile, '空装备位显示新生成的部位徽记（ui_slot_*）');
    assert(slotPh.phSrcs.some(s => s.indexOf("ui_slot_") >= 0) && slotPh.pickPh && slotPh.pickText.indexOf('未装备') >= 0, '卸下后当前部位详情卡显示「未装备」徽记');
    await shot('03c-gear-after-unequip');
    // 左侧英雄卡（用户截图处）：改成干净的全身立绘缩略图，不再叠装备图标
    const heroCard = await evalJs('(function(){var p=document.querySelector("#heroPanel"); var a=p?p.querySelector(".hero-avatar"):null; return {has:!!a, img:a&&a.querySelector("img")?a.querySelector("img").getAttribute("src"):"", overlays:a?a.querySelectorAll(".pd-gear").length:-1, frame:!!p.querySelector(".pd-frame")};})()');
    assert(heroCard.has && heroCard.img.indexOf("char_") >= 0 && heroCard.overlays === 0 && !heroCard.frame, '左侧英雄卡改为干净的全身立绘缩略图（不再叠纸娃娃装备图标）');

    // 2d) v1.1 装备扩展（借鉴《塔斯克巴英雄》魔方）：孔位 / 符文镶嵌 / 传奇特效 / 锁定
    await evalJs('(function(){var G=window.__oath.G,s=window.__oath.state; s.bag.length=0; s.runes.length=0; var w=G.makeItem("weapon",24,0,4); w.fx=["double"]; G.addToBag(s,w); G.equipFromBag(s,w.uid); window.__oath.__wuid=w.uid; var r=G.makeRune(24,0,2); r.k="atk"; r.v=40; r.id=s.nextRune++; s.runes.push(r); window.__oath.__rid=r.id; window.__oath.render();})()');
    await evalJs('document.querySelector("[data-act=slot-pick][data-slot=weapon]").dispatchEvent(new PointerEvent("pointerdown",{bubbles:true}))');
    await sleep(240);
    const runeUi = await evalJs('(function(){var b=document.querySelector("#tabBody"); return {grid:!!b.querySelector(".rune-grid"), cards:b.querySelectorAll(".rune-card").length, btn:!!b.querySelector("[data-act=rune-in]"), chips:b.querySelectorAll(".gpick .sock-chip").length, fx:b.querySelectorAll(".gpick .fx-tag").length};})()');
    assert(runeUi.grid && runeUi.cards >= 1 && runeUi.btn, '装备页显示符文背包与「镶嵌」按钮');
    assert(runeUi.chips === 3, '当前部位详情卡显示 3 个孔位（传说装备 3 孔）');
    assert(runeUi.fx >= 1, '传说装备显示传奇特效标签（⚡ 连击）');
    await shot('03b4-rune-before');
    const atkBefore = await evalJs('window.__oath.G.stats(window.__oath.state).atk');
    await evalJs('document.querySelector("#tabBody [data-act=rune-in]").dispatchEvent(new PointerEvent("pointerdown",{bubbles:true}))');
    await sleep(240);
    const runeAfter = await evalJs('(function(){var s=window.__oath.state,w=s.gear.weapon; return {inGear:!!(w.runes&&w.runes[0]), bagRunes:s.runes.length, atk:window.__oath.G.stats(s).atk, chipsOn:document.querySelectorAll("#tabBody .gpick .sock-chip:not(.empty)").length};})()');
    assert(runeAfter.inGear && runeAfter.bagRunes === 0 && runeAfter.chipsOn === 1, '点「镶嵌」把符文镶入当前部位孔位');
    assert(Math.abs(runeAfter.atk - (atkBefore + 40)) < 1e-6, '镶嵌后攻击 +40（' + Math.round(atkBefore) + ' → ' + Math.round(runeAfter.atk) + '）');
    await shot('03b4-rune-socket');
    await evalJs('window.__oath.state.hero.gold = 5000; window.__oath.render();');
    await evalJs('document.querySelector("#tabBody [data-act=rune-out]").dispatchEvent(new PointerEvent("pointerdown",{bubbles:true}))');
    await sleep(200);
    assert(await evalJs('!window.__oath.state.gear.weapon.runes[0] && window.__oath.state.hero.gold === 5000 - window.__oath.G.UNSOCKET_COST'), '点 × 移除符文（清空孔位并扣金币）');
    // 背包锁定
    await evalJs('(function(){var G=window.__oath.G,s=window.__oath.state; var it=G.makeItem("armor",24,0,2); G.addToBag(s,it); window.__oath.render();})()');
    await evalJs('document.querySelector("[data-act=tab][data-tab=bag]").dispatchEvent(new PointerEvent("pointerdown",{bubbles:true}))');
    await sleep(240);
    const lockBefore = await evalJs('(function(){var c=document.querySelector("#tabBody .bag-card [data-act=lock-bag]"); return {has:!!c, text:c?c.textContent:""};})()');
    assert(lockBefore.has && lockBefore.text === '锁定', '背包卡片显示「锁定」按钮');
    await evalJs('document.querySelector("#tabBody .bag-card [data-act=lock-bag]").dispatchEvent(new PointerEvent("pointerdown",{bubbles:true}))');
    await sleep(200);
    const lockAfter = await evalJs('(function(){var s=window.__oath.state; var c=document.querySelector("#tabBody .bag-card [data-act=lock-bag]"); var m=document.querySelector("#tabBody .bag-card [data-act=melt-bag]"); return {locked:!!(s.bag[0]&&s.bag[0].lock), text:c?c.textContent:"", meltDisabled:!!(m&&m.disabled)};})()');
    assert(lockAfter.locked && lockAfter.text === '解锁' && lockAfter.meltDisabled, '锁定后显示「解锁」且熔解按钮禁用');
    await evalJs('document.querySelector("[data-act=melt-all]").dispatchEvent(new PointerEvent("pointerdown",{bubbles:true}))');
    await sleep(200);
    assert(await evalJs('document.querySelector("#modal").classList.contains("hidden") && window.__oath.state.bag.length === 1 && !!window.__oath.state.bag[0].lock'), '只剩锁定装备时「全部熔解」不弹确认且跳过锁定装备');
    await shot('03b5-bag-lock');
    await evalJs('(function(){var G=window.__oath.G,s=window.__oath.state; G.toggleLock(s, s.bag[0].uid); s.bag.length=0;})()');

    // 2e) v1.2 纳米工坊（分解 / 重铸 / 洗特效）+ 核心神殿充能 + 自动化策略
    await evalJs('(function(){var G=window.__oath.G,s=window.__oath.state; s.bag.length=0; s.inv.dust=0; s.inv.ore=0; s.inv.herb=0; s.inv.wood=0; s.hero.gold=20000; s.autoCombine=false; s.autoBuyPot=false; var a=G.makeItem("armor",20,0,3); G.addToBag(s,a); window.__alchUid=a.uid; var b=G.makeItem("weapon",20,0,2); G.addToBag(s,b); window.__refUid=b.uid; var c=G.makeItem("armor",20,0,4); G.addToBag(s,c); window.__fxUid=c.uid; window.__oath.render();})()');
    await evalJs('document.querySelector("[data-act=tab][data-tab=combine]").dispatchEvent(new PointerEvent("pointerdown",{bubbles:true}))');
    await sleep(260);
    const alchUi = await evalJs('(function(){var b=document.querySelector("#tabBody"); return {list:!!b.querySelector(".alch-list"), rows:b.querySelectorAll(".alch-row").length, sal:!!b.querySelector("[data-act=salvage]"), ref:!!b.querySelector("[data-act=reforge]"), fx:!!b.querySelector("[data-act=reroll-fx]"), dust:b.textContent.indexOf("纳米尘")>=0};})()');
    assert(alchUi.list && alchUi.rows >= 3 && alchUi.sal && alchUi.ref && alchUi.fx && alchUi.dust, '合成页显示纳米工坊（分解 / 重铸 / 洗特效按钮）');
    await evalJs('(function(){var e=document.querySelector("#tabBody .alch-list"); if(e && e.scrollIntoView) e.scrollIntoView({block:"center"});})()');
    await sleep(160);
    await shot('04-alchemy');
    const dust0 = await evalJs('window.__oath.state.inv.dust');
    await evalJs('document.querySelector("#tabBody [data-act=salvage][data-uid=\\"" + window.__alchUid + "\\"]").dispatchEvent(new PointerEvent("pointerdown",{bubbles:true}))');
    await sleep(220);
    const salvAfter = await evalJs('(function(){var s=window.__oath.state; return {dust:s.inv.dust, ore:s.inv.ore, herb:s.inv.herb, has:!!s.bag.filter(function(x){return x.uid===window.__alchUid;}).length, n:s.records.salvaged};})()');
    assert(salvAfter.dust > dust0 && salvAfter.ore > 0 && salvAfter.herb > 0 && !salvAfter.has && salvAfter.n === 1, '点「分解」把装备拆成纳米尘 + 合金矿 + 星草');
    await evalJs('window.__oath.state.inv.dust = 500; window.__oath.state.hero.gold = 20000; window.__oath.render();');
    await sleep(200);
    const refBefore = await evalJs('(function(){var s=window.__oath.state; var it=s.bag.filter(function(x){return x.uid===window.__refUid;})[0]; return {dust:s.inv.dust, gold:s.hero.gold, cost:window.__oath.G.reforgeCost(it)};})()');
    await evalJs('document.querySelector("#tabBody [data-act=reforge][data-uid=\\"" + window.__refUid + "\\"]").dispatchEvent(new PointerEvent("pointerdown",{bubbles:true}))');
    await sleep(220);
    const refAfter = await evalJs('(function(){var s=window.__oath.state; return {dust:s.inv.dust, gold:s.hero.gold, n:s.records.reforged};})()');
    assert(refAfter.dust === refBefore.dust - refBefore.cost.dust && refAfter.gold === refBefore.gold - refBefore.cost.gold && refAfter.n >= 1, '点「重铸」消耗纳米尘与金币重摇词条');
    await evalJs('document.querySelector("#tabBody [data-act=reroll-fx][data-uid=\\"" + window.__fxUid + "\\"]").dispatchEvent(new PointerEvent("pointerdown",{bubbles:true}))');
    await sleep(220);
    assert(await evalJs('(function(){var s=window.__oath.state; var it=s.bag.filter(function(x){return x.uid===window.__fxUid;})[0]; return !!it && it.fx.length>=1;})()'), '点「洗特效」重摇传奇特效（保底 1 条）');
    // 核心神殿充能（誓约页）
    await evalJs('document.querySelector("[data-act=tab][data-tab=oath]").dispatchEvent(new PointerEvent("pointerdown",{bubbles:true}))');
    await sleep(260);
    const shrineUi = await evalJs('(function(){var b=document.querySelector("#tabBody"); return {box:!!b.querySelector(".shrine-box"), btns:b.querySelectorAll("[data-act=offer]").length, lv:b.querySelector(".shrine-lv")?b.querySelector(".shrine-lv").textContent:"", bar:!!b.querySelector(".shrine-bar")};})()');
    assert(shrineUi.box && shrineUi.btns === 3 && shrineUi.bar && shrineUi.lv.indexOf('核心神殿 Lv 0') >= 0, '誓约页显示核心神殿充能（3 档充能按钮 + 进度条）');
    await evalJs('(function(){var s=window.__oath.state; s.inv.wood=1000; s.inv.ore=1000; s.inv.herb=1000; s.hero.gold=20000; s.runes.length=0; window.__oath.render();})()');
    await sleep(200);
    await evalJs('(function(){var e=document.querySelector("#tabBody .shrine-box"); if(e && e.scrollIntoView) e.scrollIntoView({block:"center"});})()');
    await sleep(160);
    await shot('03b-shrine');
    await evalJs('document.querySelector("#tabBody [data-act=offer][data-t=small]").dispatchEvent(new PointerEvent("pointerdown",{bubbles:true}))');
    await sleep(220);
    const shrineAfter = await evalJs('(function(){var s=window.__oath.state; return {xp:s.shrine.xp, offers:s.shrine.offers, wood:s.inv.wood, gold:s.hero.gold};})()');
    assert(shrineAfter.xp === 12 && shrineAfter.offers === 1 && shrineAfter.wood === 985 && shrineAfter.gold === 19850, '点「小充能」扣除材料与金币并增加充能值');
    await evalJs('document.querySelector("#tabBody [data-act=offer][data-t=big]").dispatchEvent(new PointerEvent("pointerdown",{bubbles:true}))');
    await sleep(220);
    const shrineUp = await evalJs('(function(){var s=window.__oath.state; return {lv:s.shrine.lv, xp:s.shrine.xp, runes:s.runes.length, dust:s.inv.dust, bonus:document.querySelector("#tabBody .shrine-bonus")?document.querySelector("#tabBody .shrine-bonus").textContent:"", lvTxt:document.querySelector("#tabBody .shrine-lv")?document.querySelector("#tabBody .shrine-lv").textContent:""};})()');
    assert(shrineUp.lv >= 2 && shrineUp.runes >= 1 && shrineUp.dust > 0 && shrineUp.bonus.indexOf('全属性 +') >= 0, '大充能累积满后核心神殿升级（奖励符文与纳米尘，面板显示永久加成）');
    await shot('03c-shrine-up');
    // 回到战斗页：熔解阈值 / 自动三合一 / 自动补药
    await evalJs('(function(){var G=window.__oath.G,s=window.__oath.state; s.bag.length=0; s.autoEquip=false; for(var i=0;i<3;i++) G.addToBag(s,G.makeItem("gloves",10,0,1)); s.autoMelt=false; s.autoMeltR=0; window.__oath.render();})()');
    await evalJs('document.querySelector("[data-act=tab][data-tab=fight]").dispatchEvent(new PointerEvent("pointerdown",{bubbles:true}))');
    await sleep(260);
    const sw12a = await evalJs('(function(){var cfg=document.querySelector("#fightSwitches .switch.cfg"); return {n:document.querySelectorAll("#fightSwitches .switch").length, cfg:cfg?cfg.textContent:""};})()');
    assert(sw12a.n === 8 && sw12a.cfg.indexOf('仅普通') >= 0, '主页面显示熔解阈值开关（当前 ≤ 仅普通）');
    await evalJs('document.querySelector("#fightSwitches [data-act=cycle-melt]").dispatchEvent(new PointerEvent("pointerdown",{bubbles:true}))');
    await sleep(200);
    const meltR1 = await evalJs('(function(){return {r:window.__oath.state.autoMeltR, on:window.__oath.state.autoMelt, cfg:document.querySelector("#fightSwitches .switch.cfg").textContent};})()');
    assert(meltR1.r === 1 && meltR1.on && meltR1.cfg.indexOf('普通+精良') >= 0, '点击熔解阈值循环切换品质上限（' + meltR1.cfg + '）');
    await evalJs('document.querySelector("#fightSwitches [data-act=toggle][data-k=autoCombine]").dispatchEvent(new PointerEvent("pointerdown",{bubbles:true}))');
    await sleep(220);
    const comb12 = await evalJs('(function(){var s=window.__oath.state; return {on:s.autoCombine, bag:s.bag.length, r:s.bag[0]?s.bag[0].r:0};})()');
    assert(comb12.on && comb12.bag === 1 && (comb12.r === 2 || comb12.r === 3), '打开「自动三合一」后立即把 3 件精良合成 1 件稀有（15% 概率跳级为史诗）');
    // v2.4 自动符文合成开关（战斗页）：3 枚同品质符文 + 金币，打开后立即合成
    await evalJs('(function(){var G=window.__oath.G,s=window.__oath.state; s.runes=[]; s.hero.level=20; s.hero.gold=1000; s.autoRuneCombine=false; for(var i=0;i<3;i++){var r=G.makeRune(10,0,0); r.r=1; r.k="atk"; r.v=5; r.id=s.nextRune++; s.runes.push(r);} window.__oath.render();})()');
    await sleep(200);
    await evalJs('document.querySelector("#fightSwitches [data-act=toggle][data-k=autoRuneCombine]").dispatchEvent(new PointerEvent("pointerdown",{bubbles:true}))');
    await sleep(240);
    const rcomb12 = await evalJs('(function(){var s=window.__oath.state; return {on:s.autoRuneCombine, runes:s.runes.length, r:s.runes[0]?s.runes[0].r:0, gold:s.hero.gold};})()');
    assert(rcomb12.on && rcomb12.runes === 1 && (rcomb12.r === 2 || rcomb12.r === 3) && rcomb12.gold === 730, '打开「自动符文合成」后立即把 3 枚精良符文合成 1 枚稀有以上（Lv20 扣 270 金）');
    await evalJs('(function(){var s=window.__oath.state; s.hero.gold=1000; s.inv.potion=1; window.__oath.render();})()');
    await sleep(200);
    await evalJs('document.querySelector("#fightSwitches [data-act=toggle][data-k=autoBuyPot]").dispatchEvent(new PointerEvent("pointerdown",{bubbles:true}))');
    await sleep(220);
    const pot12 = await evalJs('(function(){var s=window.__oath.state; return {on:s.autoBuyPot, pot:s.inv.potion, gold:s.hero.gold, keep:window.__oath.G.AUTO_POT_KEEP, cost:window.__oath.G.SHOP.potion.cost};})()');
    assert(pot12.on && pot12.pot === pot12.keep && pot12.gold === 1000 - (pot12.keep - 1) * pot12.cost, '打开「自动补药」后用金币把修复液补到 ' + pot12.keep + ' 瓶');
    // 还原测试基线
    await evalJs('(function(){var s=window.__oath.state; s.autoCombine=false; s.autoBuyPot=false; s.autoMelt=false; s.autoMeltR=1; s.autoEquip=true; s.bag.length=0; s.inv.potion=5; s.hero.gold=50000; window.__oath.render();})()');

    // 2c) v1.0 自动推进开关：已从装备页移到主页面战斗页
    await evalJs('document.querySelector("[data-act=tab][data-tab=gear]").dispatchEvent(new PointerEvent("pointerdown",{bubbles:true}))');
    await sleep(220);
    const gearNoSw = await evalJs('document.querySelectorAll("#tabBody .switches").length');
    assert(gearNoSw === 0, '装备页不再有挂机开关（已移到主页面）');
    await evalJs('document.querySelector("[data-act=tab][data-tab=fight]").dispatchEvent(new PointerEvent("pointerdown",{bubbles:true}))');
    await sleep(240);
    const autoSw = await evalJs('(function(){var b=document.querySelector("#fightSwitches [data-act=toggle][data-k=autoAdvance]");return {has:!!b, on:b?b.classList.contains("on"):false};})()');
    assert(autoSw.has && !autoSw.on, '主页面显示「自动前往新关卡/新地图」开关且默认关闭');
    await evalJs('window.__oath.state.hero.level = 30; window.__oath.state.hero.prestiges = 1; window.__oath.state.hero.marks = 5; window.__oath.render();');
    await evalJs('document.querySelector("#fightSwitches [data-act=toggle][data-k=autoAdvance]").dispatchEvent(new PointerEvent("pointerdown",{bubbles:true}))');
    await sleep(260);
    const afterAdv = await evalJs('(function(){return {on:window.__oath.state.autoAdvance, zone:window.__oath.state.activity.zone, sw:document.querySelector("#fightSwitches [data-act=toggle][data-k=autoAdvance]").classList.contains("on")};})()');
    assert(afterAdv.on && afterAdv.sw && afterAdv.zone >= 0, '打开自动推进开关后立即前往新关卡（区域 ' + (afterAdv.zone + 1) + '）');
    await shot('03c-auto-advance');
    // 关掉开关避免影响后续测试基线
    await evalJs('window.__oath.state.autoAdvance = false; window.__oath.G.setZone(window.__oath.state, 0); window.__oath.state.hero.level = 30; window.__oath.state.hero.prestiges = 0;');
    await evalJs('window.__oath.pause(false)'); // 恢复模拟
    // 恢复自动装备/熔解开关，供后续制造用例使用
    await evalJs('(function(){var s=window.__oath.state; s.autoEquip=true; s.autoMelt=true;})()');

    // 3) 切到采集，挂几秒，验证材料增长
    await evalJs('document.querySelector("[data-act=tab][data-tab=gather]").dispatchEvent(new PointerEvent("pointerdown",{bubbles:true}))');
    await sleep(120);
    await evalJs('document.querySelector("[data-act=gather][data-k=wood]").dispatchEvent(new PointerEvent("pointerdown",{bubbles:true}))');
    const wood0 = await evalJs('window.__oath.state.inv.wood');
    await sleep(2200);
    const wood1 = await evalJs('window.__oath.state.inv.wood');
    assert(wood1 > wood0, '采集纤维木增长 ' + wood0.toFixed(1) + ' -> ' + wood1.toFixed(1));
    await shot('04-gather');

    // 4) 给资源后制造 / 强化 / 三合一
    await evalJs('(function(){var s=window.__oath.state; s.inv.wood=99; s.inv.ore=99; s.inv.herb=30; s.hero.gold=50000; s.hero.points=6; s.hero.level=30; s.hero.xp=0;})()');
    await evalJs('document.querySelector("[data-act=tab][data-tab=craft]").dispatchEvent(new PointerEvent("pointerdown",{bubbles:true}))');
    await sleep(260);
    await evalJs('document.querySelector("[data-act=craft][data-slot=weapon]").dispatchEvent(new PointerEvent("pointerdown",{bubbles:true}))');
    await sleep(120);
    assert(await evalJs('!!window.__oath.state.gear.weapon'), '锻造并自动装备武器');
    await shot('05-craft');

    // 4aa) v2.7 锻造 / 合成产出强于当前装备 → 高亮横幅「▲ 强于当前 +N」+ 来源标签
    await evalJs('window.__oath.clearLootFx()');
    await evalJs('(function(){var G=window.__oath.G,s=window.__oath.state; s.gear.weapon=G.makeItem("weapon",1,0,0); s.inv.wood=99; s.inv.ore=99; s.hero.gold=99999; s.autoEquip=true;})()');
    await evalJs('document.querySelector("[data-act=craft][data-slot=weapon]").dispatchEvent(new PointerEvent("pointerdown",{bubbles:true}))');
    await sleep(420);
    const upCraftUi = await evalJs('(function(){var e=document.querySelector("#lootFx"); return {shown:!!e && !e.classList.contains("hidden"), cls:e?e.className:"", up:!!e && !!e.querySelector(".loot-up"), upTxt:e&&e.querySelector(".loot-up")?e.querySelector(".loot-up").textContent:"", kicker:e&&e.querySelector(".loot-kicker")?e.querySelector(".loot-kicker").textContent:""};})()');
    assert(upCraftUi.shown && upCraftUi.up && upCraftUi.kicker.indexOf('锻造') >= 0 && upCraftUi.upTxt.indexOf('强于当前') >= 0, '锻造产出强于当前装备 → 高亮横幅（' + upCraftUi.kicker + ' / ' + upCraftUi.upTxt + '）');
    await shot('05aa-craft-upgrade');
    // 三合一合成产出强于当前装备 → 来源「合成」+ 升级标记
    await evalJs('window.__oath.clearLootFx()');
    await evalJs('(function(){var G=window.__oath.G,s=window.__oath.state; s.gear.weapon=G.makeItem("weapon",1,0,0); s.bag=s.bag.filter(function(it){return it.slot!=="weapon";}); for(var i=0;i<3;i++)G.addToBag(s,G.makeItem("weapon",5,0,1));})()');
    await evalJs('document.querySelector("[data-act=tab][data-tab=combine]").dispatchEvent(new PointerEvent("pointerdown",{bubbles:true}))');
    await sleep(260);
    await evalJs('(function(){var b=document.querySelector("[data-act=combine][data-r=\\"1\\"]"); if(b)b.dispatchEvent(new PointerEvent("pointerdown",{bubbles:true}));})()');
    await sleep(420);
    const upCombUi = await evalJs('(function(){var e=document.querySelector("#lootFx"); return {shown:!!e && !e.classList.contains("hidden"), up:!!e && !!e.querySelector(".loot-up"), kicker:e&&e.querySelector(".loot-kicker")?e.querySelector(".loot-kicker").textContent:""};})()');
    assert(upCombUi.shown && upCombUi.up && upCombUi.kicker.indexOf('合成') >= 0, '三合一产出强于当前装备 → 高亮横幅（' + upCombUi.kicker + '）');
    await shot('05ab-combine-upgrade');
    // 还原到制造页，保持后续黑市开箱用例的上下文
    await evalJs('document.querySelector("[data-act=tab][data-tab=craft]").dispatchEvent(new PointerEvent("pointerdown",{bubbles:true}))');
    await sleep(260);

    // 4a) v0.6 黑市补给箱互动：开箱后弹出战利品横幅
    await evalJs('window.__oath.state.hero.gold = 999999;');
    await evalJs('document.querySelector("[data-act=chest]").dispatchEvent(new PointerEvent("pointerdown",{bubbles:true}))');
    await sleep(220);
    const chestUi = await evalJs('(function(){var e=document.querySelector("#chestFx"); return {shown:!!e && !e.classList.contains("hidden"), card:!!document.querySelector("#chestFx .cfx-card"), name:document.querySelector("#chestFx .cfx-name")?document.querySelector("#chestFx .cfx-name").textContent:""};})()');
    assert(chestUi.shown && chestUi.card && chestUi.name.length > 0, '黑市开箱后弹出战利品互动横幅（' + chestUi.name + '）');
    await shot('05b-chest-fx');
    await evalJs('window.__oath.state.hero.gold = 50000;');

    // 4b) 舞台背景随区域切换（毒雾沼泽 z3 / 冰封研究站 z5）
    await evalJs('document.querySelector("[data-act=tab][data-tab=fight]").dispatchEvent(new PointerEvent("pointerdown",{bubbles:true}))');
    await sleep(260);
    const savedLv = await evalJs('window.__oath.state.hero.level');
    await evalJs('window.__oath.state.hero.level = 90'); // v0.6：新区需要更高等级，临时提级以便切区
    for (const [zi, shotName] of [[2, '05b-stage-z3'], [4, '05c-stage-z5'], [7, '05d-stage-z8']]) {
      await evalJs(`window.__oath.G.setZone(window.__oath.state, ${zi})`);
      await sleep(420);
      const bg = await evalJs('(function(){var el=document.querySelector("#fightRoot .battle-stage"); return {has:el.classList.contains("has-bg"), bg:getComputedStyle(el).backgroundImage, zone:window.__oath.state.activity.zone};})()');
      assert(bg.zone === zi && bg.has && bg.bg.indexOf('assets/stages/stage_z' + (zi + 1) + '.png') >= 0, '切换区域后舞台背景换成 stage_z' + (zi + 1));
      await shot(shotName);
    }
    await evalJs('window.__oath.G.setZone(window.__oath.state, 0); window.__oath.state.hero.level = ' + savedLv);
    await sleep(260);

    // 5) 转生确认框
    await evalJs('document.querySelector("[data-act=tab][data-tab=oath]").dispatchEvent(new PointerEvent("pointerdown",{bubbles:true}))');
    await sleep(260);
    await evalJs('document.querySelector("[data-act=prestige-open]").dispatchEvent(new PointerEvent("pointerdown",{bubbles:true}))');
    await sleep(200);
    assert(await evalJs('!document.querySelector("#modal").classList.contains("hidden")'), '转生确认弹窗打开');
    await shot('06-prestige-modal');
    await evalJs('document.querySelector("[data-act=close-modal]").dispatchEvent(new PointerEvent("pointerdown",{bubbles:true}))');
    await sleep(120);

    // 5b) 导出 / 导入存档
    await evalJs('document.querySelector("[data-act=export-save]").dispatchEvent(new PointerEvent("pointerdown",{bubbles:true}))');
    await sleep(160);
    const exportText = await evalJs('(function(){var t=document.querySelector("#exportText"); if(!t) return ""; window.__exported=t.value; var st=window.__oath.decodeSave(t.value); window.__expLv=st.hero.level; window.__expGold=st.hero.gold; return t.value;})()');
    assert(exportText.length > 40, '导出存档文本非空（' + exportText.length + ' 字符）');
    await shot('07-export');
    await evalJs('document.querySelector("[data-act=close-modal]").dispatchEvent(new PointerEvent("pointerdown",{bubbles:true}))');
    await sleep(100);
    // 篡改当前进度，再导入恢复
    await evalJs('window.__oath.state.hero.level = 5; window.__oath.state.hero.gold = 1;');
    await evalJs('document.querySelector("[data-act=import-save]").dispatchEvent(new PointerEvent("pointerdown",{bubbles:true}))');
    await sleep(160);
    await evalJs('(function(){var t=document.querySelector("#importText"); t.value=window.__exported;})()');
    await evalJs('document.querySelector("[data-act=import-ok]").dispatchEvent(new PointerEvent("pointerdown",{bubbles:true}))');
    await sleep(200);
    const impInfo = await evalJs('(function(){var s=window.__oath.state; return {lv:s.hero.level, gold:s.hero.gold, expLv:window.__expLv, expGold:window.__expGold};})()');
    assert(impInfo.lv === impInfo.expLv && impInfo.lv === 30 && Math.abs(impInfo.gold - impInfo.expGold) < 60 && impInfo.gold > 1000, '导入存档恢复等级与金币（Lv ' + impInfo.lv + ' / ' + Math.round(impInfo.gold) + ' 金币）');
    assert(await evalJs('document.querySelector("#modal").classList.contains("hidden")'), '导入后弹窗关闭');

    // 5c) 离线结算：模拟离开 120 秒，应弹出结算且模拟时间前进
    const tBefore = await evalJs('window.__oath.state.records.time');
    await evalJs('window.__oath.simulateOffline(120)');
    await sleep(160);
    assert(await evalJs('!document.querySelector("#modal").classList.contains("hidden") && document.querySelector("#modal").textContent.indexOf("离线归来") >= 0'), '离线结算弹窗出现');
    assert(await evalJs('window.__oath.state.records.time >= ' + (tBefore + 119)), '离线 120 秒推进模拟时间');
    await shot('08-offline');
    await evalJs('document.querySelector("[data-act=close-modal]").dispatchEvent(new PointerEvent("pointerdown",{bubbles:true}))');
    await sleep(120);

    // 6) 存档往返 + 版本号
    await evalJs('window.__oath.save()');
    const savedInfo = await evalJs('(function(){var o=JSON.parse(localStorage.getItem("oathlands_save_v1")); return {ok:!!o, v:o&&o.v, sv:o&&o.state&&o.state.v};})()');
    assert(savedInfo.ok && savedInfo.v === 2 && savedInfo.sv === 2, 'localStorage 写入成功且版本为 v2');

    // 8) 迷你挂机模式（页面右下角）
    await evalJs('document.querySelector("[data-act=tab][data-tab=fight]").dispatchEvent(new PointerEvent("pointerdown",{bubbles:true}))');
    await sleep(320);
    await evalJs('document.querySelector("[data-act=mini-open]").dispatchEvent(new PointerEvent("pointerdown",{bubbles:true}))');
    await sleep(420);
    const miniInfo = await evalJs(`(function(){
      var root = document.querySelector('#miniRoot');
      var panel = root.querySelector('.mini-panel');
      var r = panel ? panel.getBoundingClientRect() : null;
      return { mini: window.__oath.miniMode, hidden: root.classList.contains('hidden'), on: document.body.classList.contains('mini-on'),
        appHidden: getComputedStyle(document.querySelector('#app')).display === 'none',
        rect: r ? { right: r.right, bottom: r.bottom, w: r.width, h: r.height, left: r.left, top: r.top } : null,
        vw: innerWidth, vh: innerHeight,
        stage: !!root.querySelector('.battle-stage.compact'),
        heroImg: !!root.querySelector('.bs-hero .hero-img'), monImg: !!root.querySelector('.bs-mon .mon-img') };
    })()`);
    assert(miniInfo.mini && !miniInfo.hidden && miniInfo.on && miniInfo.appHidden, '迷你模式：主界面收起，右下角迷你面板显示');
    assert(miniInfo.rect && miniInfo.rect.w >= 300 && miniInfo.rect.right <= miniInfo.vw && miniInfo.rect.bottom <= miniInfo.vh &&
      (miniInfo.vw - miniInfo.rect.right) <= 40 && (miniInfo.vh - miniInfo.rect.bottom) <= 40,
      '迷你面板固定在视口右下角（右边距 ' + Math.round(miniInfo.vw - miniInfo.rect.right) + 'px / 下边距 ' + Math.round(miniInfo.vh - miniInfo.rect.bottom) + 'px）');
    assert(miniInfo.stage && miniInfo.heroImg && miniInfo.monImg, '迷你面板内嵌紧凑战斗舞台（机师 / 怪物分槽）');
    await shot('09-mini-fight');

    // 迷你窗内切到「装备」页
    await evalJs('document.querySelector("#miniRoot [data-act=mini-tab][data-t=gear]").dispatchEvent(new PointerEvent("pointerdown",{bubbles:true}))');
    await sleep(280);
    const miniGear = await evalJs('(function(){var g=document.querySelector("#miniRoot .mini-gear"); return {tab:window.__oath.miniTab, hidden:g.classList.contains("hidden"), slots:g.querySelectorAll(".mini-gslot").length, fightHidden:document.querySelector("#miniRoot .mini-fight").classList.contains("hidden")};})()');
    assert(miniGear.tab === 'gear' && !miniGear.hidden && miniGear.slots === 8 && miniGear.fightHidden, '迷你窗「装备」页显示 8 个槽位');
    await shot('09b-mini-gear');

    // 迷你窗内倍速
    await evalJs('document.querySelector("#miniRoot [data-act=speed][data-v=\\"2\\"]").dispatchEvent(new PointerEvent("pointerdown",{bubbles:true}))');
    await sleep(220);
    assert(await evalJs('document.querySelector("#miniRoot [data-act=speed][data-v=\\"2\\"]").classList.contains("on")'), '迷你窗内倍速按钮生效');
    await evalJs('document.querySelector("#miniRoot [data-act=speed][data-v=\\"1\\"]").dispatchEvent(new PointerEvent("pointerdown",{bubbles:true}))');
    await sleep(140);

    // 迷你模式下模拟继续推进
    const mt0 = await evalJs('window.__oath.state.records.time');
    await sleep(900);
    const mt1 = await evalJs('window.__oath.state.records.time');
    assert(mt1 > mt0, '迷你模式下挂机模拟继续推进（+' + (mt1 - mt0).toFixed(1) + ' 秒）');

    // 展开回主界面
    await evalJs('document.querySelector("#miniRoot [data-act=mini-exit]").dispatchEvent(new PointerEvent("pointerdown",{bubbles:true}))');
    await sleep(340);
    assert(await evalJs('!window.__oath.miniMode && !document.body.classList.contains("mini-on") && document.querySelector("#miniRoot").classList.contains("hidden") && !!document.querySelector("#fightRoot")'), '「展开」回到完整主界面');
    await shot('09c-back-main');

    // 8b) 桌面小窗：Document Picture-in-Picture，不可用时回退为独立弹窗（贴屏幕右下角）
    await evalJs('document.querySelector("[data-act=mini-pip]").dispatchEvent(new PointerEvent("pointerdown",{bubbles:true}))');
    await sleep(800);
    const pipInfo = await evalJs(`(function(){
      var o = window.__oath, panel = false, stage = false;
      try {
        var w = window.open('', 'oathlands_mini');
        if (w && w.document) { panel = !!w.document.querySelector('.mini-panel'); stage = !!w.document.querySelector('.mini-panel .battle-stage'); }
      } catch (e) {}
      return { pip: o.pipOpen, popup: o.popupOpen, mini: o.miniMode, panel: panel, stage: stage };
    })()`);
    assert(pipInfo.pip || pipInfo.popup || pipInfo.mini, '「桌面小窗」打开置顶小窗（PiP=' + pipInfo.pip + ' / 弹窗=' + pipInfo.popup + ' / 页面内回退=' + pipInfo.mini + '）');
    if (pipInfo.popup || pipInfo.pip) {
      assert(pipInfo.panel && pipInfo.stage, '小窗文档内挂载了迷你面板与战斗舞台');
      const imgOk = await waitFor(() => evalJs(`(function(){
        try {
          var w = window.open('', 'oathlands_mini');
          var img = w && w.document && w.document.querySelector('.mini-panel .bs-hero .hero-img');
          return !!(img && img.complete && img.naturalWidth > 0 && (img.getAttribute('src') || '').indexOf('assets/') === 0);
        } catch (e) { return false; }
      })()`), 4000, 'popup hero image loaded');
      assert(imgOk, '小窗内美术资源按 <base> 正常加载（英雄图已解码）');
      // 小窗自身 rAF 驱动模拟：主页面后台时也能继续挂机
      const pt0 = await evalJs('window.__oath.state.records.time');
      await sleep(900);
      const pt1 = await evalJs('window.__oath.state.records.time');
      assert(pt1 > pt0, '小窗打开期间模拟继续推进（+' + (pt1 - pt0).toFixed(1) + ' 秒）');
      await evalJs('(function(){ try { var w = window.open("", "oathlands_mini"); var b = w.document.querySelector("[data-act=mini-close]"); if (b) b.dispatchEvent(new PointerEvent("pointerdown",{bubbles:true})); } catch(e){} })()');
      await sleep(420);
      assert(await evalJs('!window.__oath.pipOpen && !window.__oath.popupOpen'), '小窗「关闭」后清理引用');
    } else {
      await evalJs('window.__oath.exitMini()');
      await sleep(240);
    }

    // 9) 三职业战斗舞台视觉回归：通过导入存档切换成战士 / 游侠，各截一张出招中的舞台
    for (const clsId of ['warrior', 'ranger']) {
      await evalJs(`(function(){
        var s = window.__oath.state;
        var copy = JSON.parse(JSON.stringify(s));
        copy.cls = '${clsId}'; copy.activity.type = 'combat'; copy.activity.zone = 0;
        copy.combat.monster = null; copy.combat.revive = 0;
        var json = JSON.stringify({ savedAt: Date.now(), v: window.__oath.G.SAVE_VERSION, state: copy });
        var bytes = new TextEncoder().encode(json), bin = '';
        for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
        window.__importB64 = btoa(bin);
      })()`);
      await evalJs('document.querySelector("[data-act=tab][data-tab=oath]").dispatchEvent(new PointerEvent("pointerdown",{bubbles:true}))');
      await sleep(200);
      await evalJs('document.querySelector("[data-act=import-save]").dispatchEvent(new PointerEvent("pointerdown",{bubbles:true}))');
      await sleep(180);
      await evalJs('(function(){ var t = document.querySelector("#importText"); t.value = window.__importB64; })()');
      await evalJs('document.querySelector("[data-act=import-ok]").dispatchEvent(new PointerEvent("pointerdown",{bubbles:true}))');
      await sleep(280);
      assert(await evalJs('window.__oath.state.cls === "' + clsId + '"'), '导入存档切换职业 ' + clsId);
      const seen = await waitFor(() => evalJs(`(function(){var n=document.querySelector('#fightRoot .bs-hero .hero-img'); return !!n && (n.getAttribute('src')||'').indexOf('atk_${clsId}.gif')>=0 && n.classList.contains('is-atk');})()`), 7000, clsId + ' atk gif');
      assert(seen, clsId + ' 普攻 GIF 在机师槽位播放');
      await shot('10-' + clsId + '-atk');
      await sleep(300);
    }

    // 7) 控制台零报错
    assert(errors.length === 0, '控制台零报错' + (errors.length ? ': ' + errors.join(' | ') : ''));
    console.log('SMOKE PASS');
    ws.close();
  } finally {
    cleanup();
    try { fs.rmSync(profile, { recursive: true, force: true }); } catch (e) {}
  }
}

main().catch(e => { console.error('SMOKE FAIL:', e.message); process.exit(1); });
