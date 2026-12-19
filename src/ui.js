/* ui.js — 《铁誓 · 挂机编年史》界面层（v2.0 科幻机甲美术） */
(function () {
  'use strict';
  var G = window.Oathlands;
  var SAVE_KEY = 'oathlands_save_v1';
  var MINI_KEY = 'oathlands_mini_v1';
  var VERSION = 'v2.7';
  var SPEEDS = [1, 2, 4];

  var TABS = [
    { id: 'fight', label: '战斗', ico: '⚔' },
    { id: 'abyss', label: '深渊', ico: '✧' },
    { id: 'gather', label: '采集', ico: '✚' },
    { id: 'craft', label: '制造', ico: '⚒' },
    { id: 'combine', label: '合成', ico: '✧' },
    { id: 'gear', label: '装备', ico: '⛨' },
    { id: 'bag', label: '背包', ico: '▣' },
    { id: 'talent', label: '天赋', ico: '✦' },
    { id: 'tech', label: '科技', ico: '⚙' },
    { id: 'codex', label: '图鉴', ico: '▤' },
    { id: 'oath', label: '誓约', ico: '✹' }
  ];

  /* 左侧英雄卡：全身立绘缩略图（v0.5 起不再把装备图标叠在头像上，避免糊成一团） */
  function heroAvatarHtml() {
    var cls = G.CLASSES[state.cls];
    var base = artById('char_' + state.cls + '_battle') || artById('char_' + state.cls + '_portrait');
    if (!base) return '<div class="hero-avatar" title="' + cls.name + '">' + cls.glyph + '</div>';
    return '<div class="hero-avatar has-img hero-thumb" title="' + cls.name + '">' +
      '<img src="' + base.path + '" alt="" draggable="false"></div>';
  }

  var state = null;
  var tab = 'fight';
  var modal = null;
  var speedIdx = 0;
  var lastSave = 0;
  var meta = { lastPump: 0, lastRender: 0 };
  var simAcc = 0;          // 固定步长累加器：线上与离线共用 TICK=0.5s 步进
  var hiddenAt = 0;        // 页面切到后台的时间戳（用于返回时的离线结算）
  var hiddenGameAt = 0;    // 切到后台时的游戏内时间（小窗循环推进过的时间不重复结算）
  var gearFilter = 'all';  // 装备库筛选：all | 8 个部位 key
  var gearSlot = 'weapon'; // 装备界面当前选中的部位（点人物身上的方格切换）
  var chestFx = null;      // 黑市开箱互动反馈（展示数秒后自动消失）
  var lootQueue = [];      // v2.2 战利品横幅队列
  var lootSeen = 0;        // 已展示到 lootFeed 的哪个 seq
  var lootCur = null;      // 当前展示中的战利品横幅
  var miniMode = false;    // 页面内迷你挂机模式（固定在屏幕右下角）
  var miniTab = 'fight';   // 迷你窗页签：fight | gear
  var pip = null;          // Document Picture-in-Picture 置顶桌面小窗
  var popup = null;        // 独立小窗（PiP 不可用时的回退，定位到桌面右下角）
  var miniViews = { main: null };
  var paused = false;     // 测试钩子：暂停/恢复模拟推进（不影响线上）

  /* ---------------------------------- 工具 ---------------------------------- */

  function $(id) { return document.getElementById(id); }

  /* 美术索引：build.py 会把 assets/index.json 内联成 window.OATH_ASSETS（file:// 下不能 fetch） */
  var ASSETS = (typeof window !== 'undefined' && window.OATH_ASSETS) ? window.OATH_ASSETS : {};
  function artById(id) { return ASSETS[id] || null; }
  function artByName(kind, name) {
    for (var k in ASSETS) { var a = ASSETS[k]; if (a.kind === kind && a.name === name) return a; }
    return null;
  }

  function fmt(n) {
    n = Number(n) || 0;
    var a = Math.abs(n);
    // 后期数值（转生/炼狱叠加后可达 1e12+）用科学计数法，避免超长数字撑破布局
    if (a >= 1e12) {
      var exp = Math.floor(Math.log10(a));
      return (n / Math.pow(10, exp)).toFixed(2) + 'e' + exp;
    }
    if (a >= 1e8) return (n / 1e8).toFixed(2) + '亿';
    if (a >= 1e5) return (n / 1e4).toFixed(1) + '万';
    if (a >= 1000) return Math.round(n).toLocaleString('en-US');
    if (a >= 100 || Number.isInteger(n)) return String(Math.round(n));
    return n.toFixed(1);
  }
  function pct(v, d) { return (v * 100).toFixed(d === undefined ? 1 : d) + '%'; }
  function clampPct(v) { return Math.max(0, Math.min(100, v)); }
  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function setText(el, txt) { if (el && el._t !== txt) { el._t = txt; el.textContent = txt; } }
  function setWidth(el, p) { p = Math.round(p * 10) / 10; if (el && el._w !== p) { el._w = p; el.style.width = p + '%'; } }
  function itemArt(it) {
    if (it && it.unique) return artById('eq_' + it.slot + '_' + (it.artBase || 1) + '_r4');
    return artByName('equipment', it.name + '（' + G.RARITIES[it.r].name + '）');
  }
  function statLine(st) {
    return Object.keys(st).map(function (k) {
      return '<span>' + G.STAT_LABEL[k] + ' +' + (G.STAT_PCT[k] ? pct(st[k]) : fmt(st[k])) + '</span>';
    }).join('');
  }
  function retrigger(el, cls) {
    if (!el || !el.classList) return;
    el.classList.remove('hit', 'crit', 'cast', 'spawn', 'show');
    void el.offsetWidth; // 强制回流，让同一动画可以重新播放
    var parts = String(cls).split(' ');
    for (var i = 0; i < parts.length; i++) if (parts[i]) el.classList.add(parts[i]);
  }

  /* ---------------------------------- 存档 ---------------------------------- */

  function save() {
    if (!state) return;
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({ savedAt: Date.now(), v: G.SAVE_VERSION, state: state }));
      lastSave = performance.now();
    } catch (e) { /* 存储不可用时静默 */ }
  }

  /* ---------- 存档导出 / 导入（base64 文本，跨浏览器迁移用） ---------- */
  function b64encode(str) {
    var bytes = new TextEncoder().encode(str), bin = '';
    for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin);
  }
  function b64decode(b64) {
    var bin = atob(b64), bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }
  function encodeSave() {
    return b64encode(JSON.stringify({ savedAt: Date.now(), v: G.SAVE_VERSION, state: state }));
  }
  function decodeSave(text) {
    text = String(text || '').trim();
    if (!text) return null;
    var json;
    try { json = b64decode(text); } catch (e) { json = text; }
    try {
      var obj = JSON.parse(json);
      var st = obj && obj.state ? obj.state : obj;
      if (!st || typeof st !== 'object' || !st.hero) return null;
      return G.hydrate(st);
    } catch (e) { return null; }
  }
  function loadRaw() {
    try {
      var raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return null;
      var obj = JSON.parse(raw);
      if (!obj || !obj.state) return null;
      return obj;
    } catch (e) { return null; }
  }
  function snapshot() {
    return {
      level: state.hero.level, kills: state.records.kills, bosses: state.records.bosses,
      gold: state.records.goldEarned, items: state.records.items, deaths: state.records.deaths,
      inv: { wood: state.inv.wood, ore: state.inv.ore, herb: state.inv.herb, potion: state.inv.potion }
    };
  }

  function applyOffline(elapsed) {
    if (elapsed <= 45) return false;
    var before = snapshot();
    var used = Math.min(elapsed, G.offlineCap(state));
    G.advance(state, used, true);
    var after = snapshot();
    modal = { type: 'offline', elapsed: elapsed, used: used, before: before, after: after };
    return true;
  }

  function boot() {
    var saved = loadRaw();
    if (saved) {
      var oldV = (saved.state && saved.state.v) || 1;
      state = G.hydrate(saved.state);
      lootSeen = state.lootSeq || 0;
      if (oldV < G.SAVE_VERSION) {
        state.log.push({ t: Math.round(state.records.time), text: '存档格式 v' + oldV + ' 已升级到 v' + G.SAVE_VERSION, k: 'info' });
        if (state.log.length > 80) state.log.splice(0, state.log.length - 80);
      }
      applyOffline(Math.max(0, (Date.now() - (saved.savedAt || Date.now())) / 1000));
    } else {
      modal = { type: 'class' };
    }
    loadMiniPref();
    if (!state) miniMode = false;
  }

  /* 固定步长推进：无论 1×/2×/4× 或掉帧，模拟都按 TICK=0.5s 走，与离线快进完全同构 */
  function stepSim(seconds) {
    simAcc += seconds;
    var guard = 0;
    while (simAcc >= G.TICK && guard++ < 600) {
      G.tick(state, G.TICK);
      simAcc -= G.TICK;
    }
  }

  /* ---------- 战斗舞台：左侧机师 / 右侧怪物，普攻与技能动画只在各自槽位里播放，绝不重叠 ---------- */
  // v0.9 群攻：每个怪物槽位独立（立绘 / 受击抖动 / 飘字 / 暴击闪）
  function makeFoeSlot(doc) {
    var el = doc.createElement('div');
    el.className = 'bs-foe';
    el.innerHTML =
      '<div class="bs-actor"><img class="bs-img mon-img" alt="" draggable="false"><img class="bs-flash mon-flash" alt="" aria-hidden="true"><span class="bs-dmg"></span></div>' +
      '<div class="bs-shadow"></div>' +
      '<div class="bs-name mon-tag"></div>';
    return {
      el: el,
      actor: el.querySelector('.bs-actor'),
      img: el.querySelector('.mon-img'),
      flash: el.querySelector('.mon-flash'),
      tag: el.querySelector('.mon-tag'),
      dmg: el.querySelector('.bs-dmg'),
      key: '', hitSeq: -1
    };
  }

  function createStage(doc, compact) {
    var wrap = doc.createElement('div');
    wrap.className = 'battle-stage' + (compact ? ' compact' : '');
    wrap.innerHTML =
      '<div class="bs-side bs-hero">' +
        '<div class="bs-actor"><img class="bs-img hero-img" alt="" draggable="false"><img class="bs-flash hero-flash" alt="" aria-hidden="true"></div>' +
        '<div class="bs-shadow"></div>' +
        '<div class="bs-name hero-tag"></div>' +
      '</div>' +
      '<div class="bs-mid"><span class="bs-vs">⚔</span></div>' +
      '<div class="bs-side bs-mon">' +
        '<div class="bs-foes"></div>' +
        '<div class="bs-idle"></div>' +
      '</div>';
    var q = function (sel) { return wrap.querySelector(sel); };
    var foesWrap = q('.bs-foes');
    var foes = [];
    for (var i = 0; i < 3; i++) { var f = makeFoeSlot(doc); foes.push(f); foesWrap.appendChild(f.el); }
    var st = {
      el: wrap, doc: doc,
      heroActor: q('.bs-hero .bs-actor'),
      heroImg: q('.hero-img'), heroFlash: q('.hero-flash'), heroTag: q('.hero-tag'),
      foes: foes, idleEl: q('.bs-idle'),
      monActor: foes[0].actor, monImg: foes[0].img, monFlash: foes[0].flash, monTag: foes[0].tag, dmg: foes[0].dmg,
      heroKey: '', monKey: '', hitSeq: -1, procSeq: -1, bgKey: '',
      lv: (state && state.hero) ? state.hero.level : 1
    };
    wrap.addEventListener('animationend', function (ev) {
      var t = ev.target;
      if (!t || !t.classList) return;
      if (t.classList.contains('bs-actor')) t.classList.remove('hit', 'crit', 'cast', 'spawn');
      if (t.classList.contains('bs-flash')) t.classList.remove('show');
    });
    return st;
  }

  function updateStage(st) {
    if (!st || !state) return;
    var c = state.combat, now = state.records.time, cls = G.CLASSES[state.cls];
    var heroBase = artById('char_' + state.cls + '_battle');
    var atkArt = artById('atk_' + state.cls);
    var procArt = (c.procType && artById(c.procType)) || null;
    var sinceProc = now - (c.procAt === undefined ? -99 : c.procAt);
    var sinceHit = now - (c.lastHitAt === undefined ? -99 : c.lastHitAt);
    var procOn = !!(procArt && procArt.gif && sinceProc >= 0 && sinceProc < 0.7);
    var atkOn = !!(atkArt && atkArt.gif && sinceHit >= 0 && sinceHit < 0.5 && !procOn);

    // 舞台背景：当前区域的横版场景（v2.2 深渊沿用所在层的模板区域场景）；采集时回到默认渐变
    var bgKey = state.activity.type === 'combat' ? ('z' + (state.activity.zone + 1))
      : (state.activity.type === 'abyss' ? ('z' + (G.abyssZoneIndex(state) + 1)) : '');
    if (st.bgKey !== bgKey) {
      st.bgKey = bgKey;
      var bgArt = bgKey ? artById('stage_' + bgKey) : null;
      if (bgArt) { st.el.style.backgroundImage = 'url("' + bgArt.path + '")'; st.el.classList.add('has-bg'); }
      else { st.el.style.backgroundImage = ''; st.el.classList.remove('has-bg'); }
    }

    // 机师槽位：职业技能 GIF > 普攻 GIF > 战斗立绘（只替换自己的立绘，不去怪物那边）
    var hkey = procOn ? ('p:' + c.procSeq) : atkOn ? ('a:' + c.hitSeq) : ('b:' + state.cls);
    if (st.heroKey !== hkey) {
      st.heroKey = hkey;
      st.heroImg.src = procOn ? (procArt.gif + '?k=' + c.procSeq)
        : atkOn ? (atkArt.gif + '?k=' + c.hitSeq)
        : (heroBase ? heroBase.path : '');
    }
    var hcls = 'bs-img hero-img ' + (procOn ? 'is-proc' : atkOn ? 'is-atk' : 'is-idle');
    if (st.heroImg.className !== hcls) st.heroImg.className = hcls;
    if (procOn && st.procSeq !== c.procSeq) {
      st.procSeq = c.procSeq;
      retrigger(st.heroActor, 'cast');
    }
    // 升级：机师槽位闪一下金色光柱（复用已有 fx_levelup.gif）
    if (state.hero.level > st.lv) {
      st.lv = state.hero.level;
      var lvArt = artById('fx_levelup');
      if (lvArt && lvArt.gif) {
        st.heroFlash.src = lvArt.gif + '?k=' + state.hero.level;
        retrigger(st.heroFlash, 'show');
      }
    } else if (state.hero.level < st.lv) {
      st.lv = state.hero.level; // 导入存档 / 转生后同步，不补播
    }
    setText(st.heroTag, cls.name + ' · Lv' + state.hero.level);

    // 怪物槽位（v0.9 群攻：同屏最多 3 只，主怪居中放大；波次多于 3 只时余数用 +N 提示）
    var list = [];
    if (state.activity.type === 'combat' || state.activity.type === 'abyss') {
      list = (c.monsters && c.monsters.length) ? c.monsters : (c.monster ? [c.monster] : []);
    }
    var shown = list.slice(0, st.foes.length);
    var waveTag = state.records.waves || 0;
    for (var fi = 0; fi < st.foes.length; fi++) {
      var slot = st.foes[fi], m = shown[fi];
      if (!m) {
        if (slot.key !== '__none') {
          slot.key = '__none';
          slot.img.style.visibility = 'hidden';
          slot.el.style.display = 'none';
        }
        continue;
      }
      if (slot.el.style.display === 'none') slot.el.style.display = '';
      var isMain = fi === 0;
      var artName = m.baseName || String(m.name || '').replace(/^精英·/, '');
      var monArt = artByName(m.boss ? 'boss' : 'monster', artName);
      var mkey = (m.boss ? 'b:' : 'm:') + m.name + ':' + m.lvl + ':' + waveTag;
      var fcls = 'bs-foe' + (isMain ? ' main' : '') + (m.boss ? ' boss' : '') + (m.elite ? ' elite' : '');
      if (slot.el.className !== fcls) slot.el.className = fcls;
      if (slot.key !== mkey) {
        slot.key = mkey;
        if (monArt) { slot.img.src = monArt.path; slot.img.style.visibility = 'visible'; }
        else slot.img.style.visibility = 'hidden';
        slot.hitSeq = c.hitSeq;
        retrigger(slot.actor, 'spawn');
      }
      var mcls = 'bs-img mon-img' + (m.boss ? ' is-boss' : '') + (m.elite ? ' is-elite' : '');
      if (slot.img.className !== mcls) slot.img.className = mcls;
      setText(slot.tag, (m.boss ? '☠ ' : '') + m.name + (m.boss ? '' : ' · Lv' + m.lvl) + (m.elite ? ' · 精英' : ''));
      var mtcls = 'bs-name mon-tag' + (m.boss ? ' boss' : '') + (m.elite ? ' elite' : '');
      if (slot.tag.className !== mtcls) slot.tag.className = mtcls;
      if (slot.hitSeq !== c.hitSeq) {
        slot.hitSeq = c.hitSeq;
        retrigger(slot.actor, (isMain && c.lastCrit) ? 'hit crit' : 'hit');
        if (isMain && c.lastHitDmg) {
          slot.dmg.textContent = '-' + fmt(Math.round(c.lastHitDmg)) + (c.lastCrit ? '!' : '') + ((c.lastAoe || 1) > 1 ? ' ×' + c.lastAoe : '');
          slot.dmg.className = 'bs-dmg';
          void slot.dmg.offsetWidth;
          slot.dmg.className = 'bs-dmg show' + (c.lastCrit ? ' crit' : '') + (c.lastProc ? ' proc' : '');
        }
        // 暴击：主怪槽位闪一下金色星爆（复用已有 fx_crit.gif）
        if (isMain && c.lastCrit) {
          var critArt = artById('fx_crit');
          if (critArt && critArt.gif) {
            slot.flash.src = critArt.gif + '?k=' + c.hitSeq;
            retrigger(slot.flash, 'show');
          }
        }
      }
    }
    if (!shown.length) {
      var idleTag;
      if (state.activity.type === 'gather') {
        var g = G.GATHER[state.activity.gather] || G.GATHER.wood;
        idleTag = g.name + '中 · 暂无敌人';
      } else if (c.revive > 0) idleTag = '休整中 ' + c.revive.toFixed(1) + 's';
      else idleTag = '寻找目标…';
      setText(st.idleEl, idleTag);
    } else {
      var extra = list.length - shown.length;
      setText(st.idleEl, extra > 0 ? '+' + extra + ' 只' : '');
    }
  }

  /* ---------- 战斗页签：骨架只建一次，之后原地更新（HP 条、GIF、受击抖动都不会被整块重绘打断） ---------- */
  var fightView = null;

  function buildFightView() {
    var host = $('tabBody');
    host.innerHTML =
      '<div id="fightRoot">' +
        '<div id="fightGuide"></div>' +
        '<div class="sec-title">当前战斗<small>每清 ' + G.BOSS_WAVES + ' 波 → 首领现身</small></div>' +
        '<div class="fight-card">' +
          '<div id="stageMount"></div>' +
          '<div id="fightInfo">' +
            '<div class="mon-row"><span class="mon-name" id="fvMonName">—</span><span id="fvMonTag"></span><span class="mon-hp-num" id="fvMonHp"></span></div>' +
            '<div class="bar mob"><i id="fvMonBar" style="width:0%"></i></div>' +
            '<div class="fight-meta">' +
              '<span id="fvBoss">首领进度 0 / ' + G.BOSS_WAVES + '</span>' +
              '<span id="fvDps">每秒伤害 0</span>' +
              '<span id="fvPot">修复液 0</span>' +
              '<span id="fvKills">击杀 0</span>' +
            '</div>' +
            '<div class="od-row"><button class="btn od-btn" id="fvOverload" data-act="overload" title="主动技能：对全体敌人造成 3.5 倍攻击伤害，随后 8 秒攻击 +20%（冷却 ' + G.OVERLOAD_CD + ' 秒）">⚡ 过载</button><span id="fvOdHint" class="od-hint"></span></div>' +
          '</div>' +
          '<div id="fvRest" class="rest-text hidden"></div>' +
        '</div>' +
        '<div id="fightWarn"></div>' +
        '<div id="eventCard"></div>' +
        '<div class="switches" id="fightSwitches"></div>' +
        '<div class="sec-title">世界地图<small>选择大地图与狩猎区域</small></div>' +
        '<div class="realm-tabs" id="realmTabs"></div>' +
        '<div class="difficulty-row" id="difficultyRow"></div>' +
        '<div id="zoneWall"></div>' +
        '<div class="zones" id="zoneList"></div>' +
      '</div>';
    var v = {
      root: $('fightRoot'),
      stage: createStage(document, false),
      guide: $('fightGuide'), warn: $('fightWarn'), rest: $('fvRest'),
      monName: $('fvMonName'), monTag: $('fvMonTag'), monHp: $('fvMonHp'), monBar: $('fvMonBar'),
      boss: $('fvBoss'), dps: $('fvDps'), pot: $('fvPot'), kills: $('fvKills'),
      zonesEl: $('zoneList'), realmEl: $('realmTabs'), diffEl: $('difficultyRow'), wallEl: $('zoneWall'),
      switchesEl: $('fightSwitches'),
      overloadBtn: $('fvOverload'), odHint: $('fvOdHint'), odSig: '',
      eventEl: $('eventCard'), eventSig: '',
      zoneSig: '', realmSig: '', diffSig: '', wallSig: '', guideSig: '', warnSig: '', swSig: ''
    };
    $('stageMount').appendChild(v.stage.el);
    return v;
  }

  function updateFightView(v) {
    var h = state.hero, c = state.combat;
    var zd = G.currentZone(state);
    var inAbyss = state.activity.type === 'abyss';
    var inCombat = state.activity.type === 'combat' || inAbyss;
    var abyssProg = '深渊第 ' + state.abyss.floor + ' 层 · 本层进度 ' + Math.min(c.killCount, G.ABYSS_WAVES) + ' / ' + G.ABYSS_WAVES + (G.abyssFloorInfo(state.abyss.floor).boss ? ' · 首领层' : '');
    // v2.5 首领按清波计数：每清 BOSS_WAVES 波刷新；首领波现身时显示「首领现身！」
    var bossWaveNow = !!(c.monsters && c.monsters.some(function (m) { return m && m.boss; }));
    var bossProgTxt = bossWaveNow ? '首领现身！' : ('首领进度 ' + Math.min(c.killCount, G.BOSS_WAVES) + ' / ' + G.BOSS_WAVES);

    var guideSig = h.level < 5 ? '1' : '0';
    if (v.guideSig !== guideSig) {
      v.guideSig = guideSig;
      v.guide.innerHTML = guideSig === '1' ? '<div class="hint" style="border-left:2px solid var(--gold);padding-left:10px">开局指引：① 先挂机打怪升到 3 级 ② 去「采集」攒纤维木与合金矿 ③ 到「制造」锻造武器、炼制修复液 ④ 回「战斗」继续推图，每清 ' + G.BOSS_WAVES + ' 波会遇到首领。</div>' : '';
    }

    updateStage(v.stage);

    if (!inCombat) {
      var g = G.GATHER[state.activity.gather] || G.GATHER.wood;
      var gsk = state.skills[g.mat] || { lv: 1 };
      var grate = g.rate * (1 + 0.08 * (gsk.lv - 1)) * (1 + 0.02 * h.marks);
      setText(v.monName, g.name + '中 · ' + g.matName + ' +' + grate.toFixed(2) + '/秒');
      setText(v.monTag, '');
      setText(v.monHp, '不参与战斗');
      setWidth(v.monBar, 0);
      setText(v.rest, '采集时不参与战斗（也就没有掉落和金币），但会稳定产出材料。回「战斗」即可继续推图。');
      v.rest.className = 'rest-text';
      setText(v.boss, '首领进度 —');
      setText(v.dps, '每秒伤害 0');
      setText(v.pot, '修复液 ' + Math.floor(state.inv.potion));
      setText(v.kills, '击杀 ' + fmt(state.records.kills));
    } else if (c.revive > 0) {
      setText(v.monName, '休整中');
      setText(v.monTag, '');
      setText(v.monHp, c.revive.toFixed(1) + ' 秒');
      setWidth(v.monBar, 0);
      setText(v.rest, '你退到一旁包扎伤口，稍后重新投入战斗。');
      v.rest.className = 'rest-text';
      setText(v.boss, inAbyss ? abyssProg : bossProgTxt);
      setText(v.dps, '每秒伤害 ' + fmt(c.dpsShow));
      setText(v.pot, '修复液 ' + Math.floor(state.inv.potion));
      setText(v.kills, '击杀 ' + fmt(state.records.kills));
    } else if (c.monster) {
      var m = c.monster;
      var wave = (c.monsters && c.monsters.length) ? c.monsters : [m];
      var sumHp = 0, sumMax = 0;
      wave.forEach(function (x) { sumHp += Math.max(0, x.hp); sumMax += x.maxHp; });
      setText(v.monName, wave.length > 1 ? (m.name + ' 等 ' + wave.length + ' 只') : m.name);
      setText(v.monTag, (m.boss ? '首领' : 'Lv ' + m.lvl) + (m.elite ? ' · 精英' : '') + (wave.length > 1 ? ' · 群攻波次' : ''));
      v.monTag.className = m.boss ? 'tag boss' : (m.elite ? 'tag elite' : 'tag');
      setText(v.monHp, fmt(Math.round(sumHp)) + ' / ' + fmt(sumMax));
      setWidth(v.monBar, clampPct(sumHp / Math.max(1, sumMax) * 100));
      v.rest.className = 'rest-text hidden';
      if (inAbyss) {
        setText(v.boss, abyssProg);
      } else {
        var gate = c.killCount >= G.BOSS_WAVES && h.level < zd.lvl + 1;
        setText(v.boss, bossProgTxt + (gate ? '（升到 Lv ' + (zd.lvl + 1) + ' 后现身）' : ''));
      }
      setText(v.dps, '每秒伤害 ' + fmt(c.dpsShow));
      setText(v.pot, '修复液 ' + Math.floor(state.inv.potion));
      setText(v.kills, '击杀 ' + fmt(state.records.kills));
    } else {
      setText(v.monName, '寻找目标…');
      setText(v.monTag, '');
      setText(v.monHp, '');
      setWidth(v.monBar, 0);
      v.rest.className = 'rest-text hidden';
      setText(v.boss, inAbyss ? abyssProg : bossProgTxt);
      setText(v.dps, '每秒伤害 ' + fmt(c.dpsShow));
      setText(v.pot, '修复液 ' + Math.floor(state.inv.potion));
      setText(v.kills, '击杀 ' + fmt(state.records.kills));
    }

    // v2.2 过载按钮：冷却 / 增益倒计时
    if (v.overloadBtn) {
      var odCd = Math.ceil(c.odCd || 0), odT = Math.ceil(c.odT || 0);
      var odReady = inCombat && c.revive <= 0 && odCd <= 0;
      var odSig = (inCombat ? 1 : 0) + '|' + odCd + '|' + odT + '|' + (c.revive > 0 ? 1 : 0);
      if (v.odSig !== odSig) {
        v.odSig = odSig;
        v.overloadBtn.disabled = !odReady;
        v.overloadBtn.className = 'btn od-btn' + (odReady ? ' primary' : '');
        v.overloadBtn.textContent = odCd > 0 ? ('⚡ 过载 · 冷却 ' + odCd + 's') : (inCombat ? '⚡ 过载 · 就绪' : '⚡ 过载（战斗中可用）');
        v.odHint.textContent = odT > 0 ? ('攻击 +' + Math.round(G.OVERLOAD_BUFF * 100) + '% 剩余 ' + odT + 's') : ('对全体敌人造成 ' + G.OVERLOAD_MULT + ' 倍攻击伤害');
      }
    }

    // v2.2 异常信号事件卡：限时二选一
    var evSig = state.event ? (state.event.id + '|' + Math.ceil(state.event.ttl) + '|' + state.event.cost + '|' + state.event.gold) : '';
    if (v.eventSig !== evSig) {
      v.eventSig = evSig;
      if (!state.event) {
        v.eventEl.innerHTML = '';
      } else {
        var evInfo = G.eventInfo(state);
        v.eventEl.innerHTML = '<div class="event-card">' +
          '<div class="ev-head"><span class="ev-kicker">📡 异常信号 · 剩余 ' + Math.max(0, Math.ceil(state.event.ttl)) + 's</span><span class="ev-title">' + esc(evInfo.title) + '</span></div>' +
          '<div class="ev-desc">' + esc(evInfo.desc) + '</div>' +
          '<div class="ev-choices">' + evInfo.choices.map(function (ch, ci) {
            var dis = (state.event.id === 'merchant' && ci === 0 && state.hero.gold < state.event.cost) ? ' disabled' : '';
            return '<button class="btn sm' + (ci === 0 ? ' primary' : '') + '" data-act="event-choice" data-i="' + ci + '"' + dis + '>' + esc(ch.label) + ' <small>' + esc(ch.hint || '') + '</small></button>';
          }).join('') + '</div></div>';
      }
    }

    // 挂机开关（v1.0：从装备页移到主页面；v1.2：新增熔解阈值 / 自动三合一 / 自动补药）
    var swSig = [state.autoPot ? 1 : 0, state.autoEquip ? 1 : 0, state.autoMelt ? 1 : 0, state.autoMeltR,
      state.autoAdvance ? 1 : 0, state.autoCombine ? 1 : 0, state.autoRuneCombine ? 1 : 0, state.autoBuyPot ? 1 : 0].join('|');
    if (v.swSig !== swSig) {
      v.swSig = swSig;
      var meltLabel = G.AUTO_MELT_LABELS[state.autoMeltR] || G.AUTO_MELT_LABELS[1];
      v.switchesEl.innerHTML =
        '<button class="switch' + (state.autoPot ? ' on' : '') + '" data-act="toggle" data-k="autoPot"><i></i>自动饮药（低于 35% 生命）</button>' +
        '<button class="switch' + (state.autoEquip ? ' on' : '') + '" data-act="toggle" data-k="autoEquip"><i></i>自动装备更优装备</button>' +
        '<button class="switch' + (state.autoMelt ? ' on' : '') + '" data-act="toggle" data-k="autoMelt"><i></i>自动熔解劣质装备</button>' +
        '<button class="switch cfg" data-act="cycle-melt" title="自动熔解品质上限：点击切换（仅普通 → 普通+精良 → +稀有 → +史诗）">熔解阈值：≤ ' + meltLabel + '</button>' +
        '<button class="switch' + (state.autoAdvance ? ' on' : '') + '" data-act="toggle" data-k="autoAdvance"><i></i>自动前往新关卡 / 新地图</button>' +
        '<button class="switch' + (state.autoCombine ? ' on' : '') + '" data-act="toggle" data-k="autoCombine"><i></i>自动三合一（同部位同品质 3 件）</button>' +
        '<button class="switch' + (state.autoRuneCombine ? ' on' : '') + '" data-act="toggle" data-k="autoRuneCombine"><i></i>自动符文合成（3 同品质 → 高一档）</button>' +
        '<button class="switch' + (state.autoBuyPot ? ' on' : '') + '" data-act="toggle" data-k="autoBuyPot"><i></i>自动补药（少于 ' + G.AUTO_POT_KEEP + ' 瓶时金币购买）</button>';
    }

    var noPot = inCombat && state.inv.potion < 1;
    var bagFull = state.bag.length >= G.bagCap(state);
    var warnSig = (noPot ? 'p' : '') + (bagFull ? 'b' : '');
    if (v.warnSig !== warnSig) {
      v.warnSig = warnSig;
      var wHtml = '';
      if (noPot) wHtml += '<div class="hint" style="color:#cf6f62">没有修复液了：去「制造 → 纳米」（星草 ×3）或到商店购买，否则残血时只能撤退休整。</div>';
      if (bagFull) wHtml += '<div class="hint" style="color:#e0b25c">背包已满（' + state.bag.length + ' / ' + G.bagCap(state) + '）：新掉落的装备会被自动熔解，去「背包」页熔解 / 分解或到「合成」页三合一腾出空间。</div>';
      v.warn.innerHTML = wHtml;
    }

    // 大地图 tab（v0.8）
    var curRealm = G.realmOf(state.activity.zone).id;
    var rsig = curRealm + '|' + h.level + '|' + h.prestiges;
    if (v.realmSig !== rsig) {
      v.realmSig = rsig;
      v.realmEl.innerHTML = G.REALMS.map(function (r) {
        var on = r.id === curRealm;
        var reachable = r.zones.some(function (i) { return h.level >= G.ZONES[i].req; });
        return '<button class="realm-tab' + (on ? ' on' : '') + (reachable ? '' : ' locked') + '" data-act="realm" data-r="' + r.id + '">' +
          '<span class="realm-glyph">' + r.glyph + '</span><span class="realm-name">' + r.name + '</span>' +
          '<span class="realm-sub">' + (reachable ? r.zones.length + ' 个区域' : '尚未解锁') + '</span></button>';
      }).join('');
    }

    // 难度选择（v1.0：按阶段解锁——普通默认；困难需普通 3 图通关；炼狱需困难 3 图通关；v2.2：梦魇需炼狱 3 图通关）
    // v2.2：难度行右侧追加威胁等级控件（0..10，细分难度，越高怪物越强、收益与掉率越高）
    var th = G.threatInfo(state);
    var dsig = state.difficulty + '|' + G.clearedRealmCount(state, 'normal') + '|' + G.clearedRealmCount(state, 'hard') + '|' + G.clearedRealmCount(state, 'hell') + '|' + h.level + '|' + th.lv;
    if (v.diffSig !== dsig) {
      v.diffSig = dsig;
      var nextLocked = null;
      for (var di = 0; di < G.DIFFICULTIES.length; di++) {
        if (!G.difficultyUnlocked(state, G.DIFFICULTIES[di].id)) { nextLocked = G.DIFFICULTIES[di]; break; }
      }
      var diffHint = '';
      if (nextLocked) {
        var nidx = G.DIFFICULTY_IDS.indexOf(nextLocked.id);
        var prevId = G.DIFFICULTY_IDS[nidx - 1];
        diffHint = '<span class="diff-hint">🔒 ' + nextLocked.name + '：' + G.difficultyInfo(prevId).name + '难度通关 ' +
          G.clearedRealmCount(state, prevId) + ' / ' + G.REALMS.length + ' 张地图</span>';
      }
      var threatHtml = '<span class="threat-row" title="威胁等级：每级怪物生命 +' + Math.round(G.THREAT_HP * 100) + '% / 攻击 +' + Math.round(G.THREAT_ATK * 100) + '%，经验与金币 +' + Math.round(G.THREAT_GAIN * 100) + '% / 掉率 +' + Math.round(G.THREAT_DROP * 100) + '%">' +
        '<span class="threat-label">威胁</span>' +
        '<button class="threat-btn" data-act="threat" data-d="-1"' + (th.lv <= 0 ? ' disabled' : '') + '>−</button>' +
        '<b class="threat-val">Lv ' + th.lv + ' / ' + G.THREAT_MAX + '</b>' +
        '<button class="threat-btn" data-act="threat" data-d="1"' + (th.lv >= G.THREAT_MAX ? ' disabled' : '') + '>+</button>' +
        '<span class="threat-hint">怪 +' + Math.round((th.hp - 1) * 100) + '% 血 / +' + Math.round((th.atk - 1) * 100) + '% 攻 · 收益 +' + Math.round((th.gain - 1) * 100) + '% · 掉率 +' + Math.round(th.drop * 100) + '%</span>' +
        '</span>';
      v.diffEl.innerHTML = '<span class="diff-label">难度</span>' + G.DIFFICULTIES.map(function (d) {
        var unlocked = G.difficultyUnlocked(state, d.id);
        var on = state.difficulty === d.id;
        return '<button class="diff-btn' + (on ? ' on' : '') + (unlocked ? '' : ' locked') + '" data-act="difficulty" data-d="' + d.id + '"' +
          (unlocked ? '' : ' disabled') + ' title="' + esc(d.desc) + '">' + d.glyph + ' ' + d.name + (unlocked ? '' : ' 🔒') + '</button>';
      }).join('') + diffHint + threatHtml;
    }

    // 当前区域首领的关卡墙状态（v0.8）
    var wallZd = G.ZONES[state.activity.zone];
    var ws = inAbyss ? null : G.wallStatus(state, wallZd.boss);
    var wHtml = '';
    if (ws && !ws.ok) {
      wHtml = '<div class="wall-box"><div class="wall-title">⚑ 关卡墙 · ' + esc(wallZd.boss.name) + '</div>' +
        '<div class="wall-desc">' + esc(ws.text) + '</div><div class="wall-checks">' +
        (ws.level ? '<span class="' + (ws.levelOk ? 'yes' : 'no') + '">等级 ' + ws.levelNow + '/' + ws.levelNeed + '</span>' : '') +
        (ws.prestige ? '<span class="' + (ws.prestigeOk ? 'yes' : 'no') + '">转生 ' + ws.prestigeNow + '/' + ws.prestigeNeed + '</span>' : '') +
        (ws.power ? '<span class="' + (ws.powerOk ? 'yes' : 'no') + '">战力 ' + fmt(ws.powerNow) + '/' + fmt(ws.powerNeed) + '</span>' : '') +
        '</div></div>';
    } else if (ws && ws.ok) {
      wHtml = '<div class="wall-box wall-passed"><div class="wall-title">✦ 关卡墙已突破 · ' + esc(wallZd.boss.name) + '</div></div>';
    }
    if (v.wallSig !== wHtml) { v.wallSig = wHtml; v.wallEl.innerHTML = wHtml; }

    var zsig = curRealm + '|' + h.level + '|' + state.activity.type + '|' + state.activity.zone + '|' + state.threat + '|' + state.difficulty;
    if (v.zoneSig !== zsig) {
      v.zoneSig = zsig;
      var realm = G.REALMS.filter(function (r) { return r.id === curRealm; })[0] || G.REALMS[0];
      v.zonesEl.innerHTML = realm.zones.map(function (i) {
        var z = G.ZONES[i];
        var locked = h.level < z.req;
        var active = state.activity.type === 'combat' && state.activity.zone === i;
        var zmap = artById('map_z' + (i + 1));
        var zthumb = zmap ? '<img class="zone-thumb" src="' + zmap.path + '" alt="">' : '';
        var hasWall = z.boss && (z.boss.needLevel || z.boss.needPrestige || z.boss.needPower);
        return '<button class="zone' + (active ? ' active' : '') + (locked ? ' locked' : '') + '" data-act="zone" data-i="' + i + '"' + (locked ? ' disabled' : '') + '>' +
          zthumb +
          '<div class="zone-top"><span class="zone-name">' + z.name + '</span><span class="zone-req">' + (locked ? '需 Lv ' + z.req : 'Lv ' + z.lvl + ' 起') + '</span></div>' +
          '<div class="zone-mobs">' + z.mobs.join(' · ') + '</div>' +
          '<div class="zone-boss">☠ ' + z.boss.name + (hasWall ? ' <span class="boss-wall-tag">⚑关卡墙</span>' : '') + '</div>' +
          '</button>';
      }).join('');
    }
  }

  /* ---------------------------------- 迷你挂机面板 ---------------------------------- */
  /* 同一套面板同时用于：页面内右下角迷你模式 / Document Picture-in-Picture 置顶桌面小窗 / 回退独立弹窗 */

  function saveMiniPref() {
    try {
      localStorage.setItem(MINI_KEY, JSON.stringify({
        mode: miniMode ? 'page' : null, tab: miniTab, speed: SPEEDS[speedIdx]
      }));
    } catch (e) { /* 忽略 */ }
  }
  function loadMiniPref() {
    try {
      var o = JSON.parse(localStorage.getItem(MINI_KEY) || 'null');
      if (!o) return;
      if (o.tab === 'gear' || o.tab === 'fight') miniTab = o.tab;
      if (typeof o.speed === 'number' && SPEEDS.indexOf(o.speed) >= 0) speedIdx = SPEEDS.indexOf(o.speed);
      if (o.mode === 'page' && state) miniMode = true;
    } catch (e) { /* 忽略 */ }
  }

  function buildMiniView(doc, kind) {
    var root = doc.createElement('div');
    root.className = 'mini-panel ' + kind;
    var speedHtml = SPEEDS.map(function (x) {
      return '<button data-act="speed" data-v="' + x + '">' + x + '×</button>';
    }).join('');
    var miniCrest = artById('ui_crest');
    root.innerHTML =
      '<div class="mini-head">' +
        '<span class="mini-brand' + (miniCrest ? ' has-img' : '') + '">' + (miniCrest ? '<img src="' + miniCrest.path + '" alt="">' : '誓') + '</span>' +
        '<span class="mini-name">铁誓 · 挂机</span>' +
        '<span class="mini-lv"></span>' +
        '<button class="mini-x" data-act="' + (kind === 'page' ? 'mini-exit' : 'mini-zoom') + '" title="' + (kind === 'page' ? '展开完整界面' : '回到主界面') + '">' + (kind === 'page' ? '展开 ⤢' : '回主界面') + '</button>' +
        (kind === 'page' ? '' : '<button class="mini-x" data-act="mini-close" title="关闭小窗">✕</button>') +
      '</div>' +
      '<div class="mini-tabs">' +
        '<button class="mini-tab on" data-act="mini-tab" data-t="fight">⚔ 战斗</button>' +
        '<button class="mini-tab" data-act="mini-tab" data-t="gear">⛨ 装备</button>' +
        '<span class="mini-speed">' + speedHtml + '</span>' +
      '</div>' +
      '<div class="mini-fight">' +
        '<div class="mini-stage-mount"></div>' +
        '<div class="mini-bars">' +
          '<div class="bar hp"><i></i><span class="hp-t"></span></div>' +
          '<div class="bar xp"><i></i><span class="xp-t"></span></div>' +
        '</div>' +
        '<div class="mini-mon">' +
          '<div class="mini-mon-top"><span class="mon-name"></span><span class="mon-hp"></span></div>' +
          '<div class="bar mob"><i></i></div>' +
        '</div>' +
        '<div class="mini-log"></div>' +
      '</div>' +
      '<div class="mini-gear hidden"></div>' +
      '<div class="mini-foot"><span class="foot-l"></span><span class="foot-r"></span></div>';
    var q = function (sel) { return root.querySelector(sel); };
    var stage = createStage(doc, true);
    q('.mini-stage-mount').appendChild(stage.el);
    return {
      doc: doc, kind: kind, root: root, stage: stage,
      lv: q('.mini-lv'),
      fightTab: q('[data-t="fight"]'), gearTab: q('[data-t="gear"]'),
      fightPane: q('.mini-fight'), gearPane: q('.mini-gear'),
      speedBtns: root.querySelectorAll('.mini-speed button'),
      hpBar: q('.mini-bars .bar.hp'), hpFill: q('.mini-bars .bar.hp > i'), hpTxt: q('.hp-t'),
      xpFill: q('.mini-bars .bar.xp > i'), xpTxt: q('.xp-t'),
      monName: q('.mini-mon .mon-name'), monHp: q('.mini-mon .mon-hp'), monFill: q('.mini-mon .bar.mob > i'),
      logEl: q('.mini-log'), logSig: '',
      gearEl: q('.mini-gear'), gearSig: '',
      footL: q('.foot-l'), footR: q('.foot-r')
    };
  }

  function updateMiniGear(v) {
    var sig = state.cls + '|' + state.hero.level + '|' + SLOT_DEF.map(function (p) {
      var it = state.gear[p[0]];
      return it ? (it.uid + ':' + (it.up || 0) + ':' + it.r) : '-';
    }).join(',') + '|' + Math.round(G.power(G.stats(state)));
    if (v.gearSig === sig) return;
    v.gearSig = sig;
    v.gearEl.innerHTML = SLOT_DEF.map(function (p) {
      var it = state.gear[p[0]];
      if (!it) {
        var ph = artById('ui_slot_' + p[0]);
        return '<div class="mini-gslot"><div class="mini-gico ph">' + (ph ? '<img class="slot-ph" src="' + ph.path + '" alt="">' : p[2]) + '</div>' +
          '<div class="mini-gbody"><div class="mini-gname dim">' + p[1] + ' · 空</div></div></div>';
      }
      var a = itemArt(it);
      return '<div class="mini-gslot r' + it.r + '">' +
        '<div class="mini-gico">' + (a ? '<img src="' + a.path + '" alt="">' : p[2]) + '</div>' +
        '<div class="mini-gbody"><div class="mini-gname r' + it.r + '">' + it.name + (it.up ? ' +' + it.up : '') + '</div>' +
        '<div class="mini-gsub">' + p[1] + ' · i' + it.ilvl + ' · ' + G.RARITIES[it.r].name + ' · 评分 ' + fmt(G.effScore(it)) + '</div></div></div>';
    }).join('') + '<div class="mini-gtip">点右上「' + (v.kind === 'page' ? '展开' : '回主界面') + '」打开完整界面，在「装备」页更换 / 强化 / 熔解装备。</div>';
  }

  function updateMiniView(v) {
    if (!v || !state) return;
    var s = G.stats(state), h = state.hero, c = state.combat, cls = G.CLASSES[state.cls];
    var inCombat = state.activity.type === 'combat';
    setText(v.lv, 'Lv ' + h.level + ' · ' + cls.name);

    var fOn = miniTab === 'fight';
    if (v.fightTab._on !== fOn) { v.fightTab._on = fOn; v.fightTab.className = 'mini-tab' + (fOn ? ' on' : ''); }
    if (v.gearTab._on !== !fOn) { v.gearTab._on = !fOn; v.gearTab.className = 'mini-tab' + (!fOn ? ' on' : ''); }
    if (v.fightPane._show !== fOn) { v.fightPane._show = fOn; v.fightPane.className = 'mini-fight' + (fOn ? '' : ' hidden'); }
    if (v.gearPane._show !== !fOn) { v.gearPane._show = !fOn; v.gearPane.className = 'mini-gear' + (!fOn ? '' : ' hidden'); }
    for (var i = 0; i < v.speedBtns.length; i++) {
      var on = SPEEDS[i] === SPEEDS[speedIdx];
      if (v.speedBtns[i]._on !== on) { v.speedBtns[i]._on = on; v.speedBtns[i].className = on ? 'on' : ''; }
    }

    updateStage(v.stage);

    var hpRatio = h.hp / s.hp;
    setWidth(v.hpFill, clampPct(hpRatio * 100));
    var hpCls = 'bar hp' + (hpRatio < 0.3 ? ' low' : '');
    if (v.hpBar.className !== hpCls) v.hpBar.className = hpCls;
    setText(v.hpTxt, fmt(Math.round(Math.max(0, h.hp))) + ' / ' + fmt(s.hp));
    var need = G.xpNeed(h.level);
    setWidth(v.xpFill, clampPct(h.xp / need * 100));
    setText(v.xpTxt, fmt(h.xp) + ' / ' + fmt(need) + ' 经验');

    if (!inCombat) {
      var g = G.GATHER[state.activity.gather] || G.GATHER.wood;
      setText(v.monName, '⛏ ' + g.name + '中 · 暂无敌人');
      setText(v.monHp, '');
      setWidth(v.monFill, 0);
    } else if (c.revive > 0) {
      setText(v.monName, '休整中 ' + c.revive.toFixed(1) + 's');
      setText(v.monHp, '');
      setWidth(v.monFill, 0);
    } else if (c.monster) {
      var m = c.monster;
      var wave = (c.monsters && c.monsters.length) ? c.monsters : [m];
      var sumHp = 0, sumMax = 0;
      wave.forEach(function (x) { sumHp += Math.max(0, x.hp); sumMax += x.maxHp; });
      setText(v.monName, (m.boss ? '☠ ' : '') + m.name + (m.boss ? '' : ' Lv' + m.lvl) + (wave.length > 1 ? ' ×' + wave.length : ''));
      setText(v.monHp, fmt(Math.round(sumHp)) + ' / ' + fmt(sumMax));
      setWidth(v.monFill, clampPct(sumHp / Math.max(1, sumMax) * 100));
    } else {
      setText(v.monName, '寻找目标…');
      setText(v.monHp, '');
      setWidth(v.monFill, 0);
    }

    var logs = state.log.slice(-2).reverse();
    var lsig = logs.map(function (l) { return l.text; }).join('|');
    if (v.logSig !== lsig) {
      v.logSig = lsig;
      v.logEl.innerHTML = logs.map(function (l) {
        return '<div class="mini-log-line k-' + (l.k || 'info') + (l.text.indexOf('强于当前') >= 0 ? ' k-upgrade' : '') + '">' + l.text + '</div>';
      }).join('') || '<div class="mini-log-line">你醒了。远处传来狼嚎。</div>';
    }

    setText(v.footL, '金币 ' + fmt(h.gold) + ' · 战力 ' + fmt(G.power(s)));
    setText(v.footR, 'DPS ' + fmt(c.dpsShow) + ' · 击杀 ' + fmt(state.records.kills));

    if (!fOn) updateMiniGear(v);
  }

  function bindDoc(doc) {
    doc.addEventListener('pointerdown', function (ev) {
      var el = ev.target && ev.target.closest ? ev.target.closest('[data-act]') : null;
      if (!el) return;
      if (el.disabled) return;
      ev.preventDefault();
      handle(el.getAttribute('data-act'), el);
    });
  }

  function mountMiniInWindow(win, kind) {
    var doc = win.document;
    if (!doc.documentElement) return null;
    var head = doc.head || doc.getElementsByTagName('head')[0];
    if (!head) { head = doc.createElement('head'); doc.documentElement.appendChild(head); }
    if (!doc.body) doc.documentElement.appendChild(doc.createElement('body'));
    try { doc.title = '铁誓 · 挂机小窗'; } catch (e) {}
    if (!doc.querySelector('base')) {
      var base = doc.createElement('base');
      var href = location.href.replace(/[#?].*$/, '');
      base.href = href.substring(0, href.lastIndexOf('/') + 1);
      head.appendChild(base);
    }
    if (!doc.getElementById('miniStyle')) {
      var styleEl = doc.createElement('style');
      styleEl.id = 'miniStyle';
      var src = document.querySelector('style');
      styleEl.textContent = src ? src.textContent : '';
      head.appendChild(styleEl);
    }
    doc.body.className = 'mini-window ' + kind;
    doc.body.innerHTML = '';
    var view = buildMiniView(doc, kind);
    view.win = win;
    doc.body.appendChild(view.root);
    bindDoc(doc);
    win.addEventListener('pagehide', function () {
      if (pip === win) { pip = null; miniViews.pip = null; }
      if (popup === win) { popup = null; miniViews.popup = null; }
    });
    // 小窗自己也有 rAF：主标签页切到后台时由可见的小窗继续驱动模拟，挂机不会停
    if (kind !== 'page' && win.requestAnimationFrame) {
      var loop = function () {
        if (win.closed) return;
        pump();
        win.requestAnimationFrame(loop);
      };
      win.requestAnimationFrame(loop);
    }
    return view;
  }

  function closePip() {
    var w = pip; pip = null; miniViews.pip = null;
    if (w) { try { w.close(); } catch (e) {} }
  }
  function closePopup() {
    var w = popup; popup = null; miniViews.popup = null;
    if (w) { try { w.close(); } catch (e) {} }
  }
  function openPopup() {
    var w = 350, h = 560;
    var sw = (typeof screen !== 'undefined' && screen.availWidth) || 1280;
    var sh = (typeof screen !== 'undefined' && screen.availHeight) || 800;
    var left = Math.max(0, (window.screenX || 0) + (window.outerWidth || sw) - w - 20);
    var top = Math.max(0, (window.screenY || 0) + (window.outerHeight || sh) - h - 70);
    // 若主窗口没有屏幕坐标信息（部分环境为 0），直接贴主屏右下角
    if (!window.screenX && !window.outerWidth) { left = Math.max(0, sw - w - 20); top = Math.max(0, sh - h - 70); }
    var win = null;
    try {
      win = window.open('', 'oathlands_mini', 'popup=yes,width=' + w + ',height=' + h + ',left=' + Math.round(left) + ',top=' + Math.round(top) + ',resizable=yes,scrollbars=no');
    } catch (e) { win = null; }
    if (!win) { miniMode = true; saveMiniPref(); return false; }
    popup = win;
    try { win.focus(); } catch (e) {}
    return true;
  }
  function openPip() {
    closePip(); closePopup();
    var dpip = window.documentPictureInPicture;
    if (dpip && typeof dpip.requestWindow === 'function') {
      try {
        var p = dpip.requestWindow({ width: 350, height: 560 });
        if (p && typeof p.then === 'function') {
          p.then(function (win) {
            pip = win;
            renderMiniViews();
          }).catch(function () {
            if (!popup && !pip) { openPopup(); render(); }
          });
          return;
        }
      } catch (e) { /* 回退到独立弹窗 */ }
    }
    openPopup();
  }

  function renderMiniViews() {
    var host = $('miniRoot');
    if (miniMode) {
      if (!document.body.classList.contains('mini-on')) document.body.classList.add('mini-on');
      if (host.classList.contains('hidden')) host.classList.remove('hidden');
      if (!miniViews.main || !host.contains(miniViews.main.root)) {
        host.innerHTML = '';
        miniViews.main = buildMiniView(document, 'page');
        host.appendChild(miniViews.main.root);
      }
      updateMiniView(miniViews.main);
    } else {
      if (document.body.classList.contains('mini-on')) document.body.classList.remove('mini-on');
      if (host && !host.classList.contains('hidden')) host.classList.add('hidden');
    }

    if (pip) {
      if (pip.closed || !pip.document || !pip.document.documentElement) { pip = null; miniViews.pip = null; }
      else {
        if (!miniViews.pip || miniViews.pip.win !== pip) miniViews.pip = mountMiniInWindow(pip, 'pip');
        updateMiniView(miniViews.pip);
      }
    }
    if (popup) {
      if (popup.closed || !popup.document || !popup.document.documentElement) { popup = null; miniViews.popup = null; }
      else {
        if (!miniViews.popup || miniViews.popup.win !== popup) miniViews.popup = mountMiniInWindow(popup, 'popup');
        updateMiniView(miniViews.popup);
      }
    }
  }

  /* ---------------------------------- 渲染 ---------------------------------- */

  function render() {
    if (!state) { renderModal(); return; }
    renderChestFx();
    renderLootFx();
    renderMiniViews();
    // 主页面在后台且小窗正在挂机时，不必反复重绘不可见的主界面
    if (!miniMode && !document.hidden) {
      renderTop();
      renderHero();
      renderTabs();
      renderBody();
    }
    renderModal();
  }

  function renderTop() {
    var s = G.stats(state), h = state.hero, cls = G.CLASSES[state.cls];
    var crestArt = artById('ui_crest');
    $('topbar').innerHTML =
      '<div class="brand">' +
        '<div class="crest' + (crestArt ? ' has-img' : '') + '">' + (crestArt ? '<img src="' + crestArt.path + '" alt="">' : '誓') + '</div>' +
        '<div><div class="brand-name">铁誓</div><div class="brand-sub">机甲远征 · ' + VERSION + '</div></div>' +
      '</div>' +
      '<div class="chips">' +
        '<div class="chip"><b>Lv ' + h.level + '</b><span>' + cls.name + '</span></div>' +
        '<div class="chip"><b>' + fmt(h.gold) + '</b><span>金币</span></div>' +
        '<div class="chip"><b>' + fmt(G.power(s)) + '</b><span>战力</span></div>' +
        '<div class="chip"><b>' + h.marks + '</b><span>誓约印记</span></div>' +
        '<div class="chip chip-rank"><b>' + G.rankInfo(state).name + '</b><span>军衔</span></div>' +
        '<div class="speed">' + SPEEDS.map(function (x) {
          return '<button data-act="speed" data-v="' + x + '" class="' + (SPEEDS[speedIdx] === x ? 'on' : '') + '">' + x + '×</button>';
        }).join('') + '</div>' +
        '<button class="top-btn" data-act="mini-pip" title="在桌面右下角弹出置顶挂机小窗（Chrome / Edge）">桌面小窗</button>' +
        '<button class="top-btn" data-act="mini-open" title="把当前页面收成右下角迷你挂机面板">迷你模式</button>' +
      '</div>';
  }

  function renderHero() {
    var h = state.hero, s = G.stats(state), cls = G.CLASSES[state.cls], c = state.combat;
    var hpP = clampPct(h.hp / s.hp * 100);
    var need = G.xpNeed(h.level);
    var xpP = clampPct(h.xp / need * 100);
    var doing;
    if (state.activity.type === 'combat' || state.activity.type === 'abyss') {
      var doingZone = state.activity.type === 'abyss' ? ('深渊第 ' + state.abyss.floor + ' 层') : G.ZONES[state.activity.zone].name;
      if (c.revive > 0) doing = '休整中 · ' + c.revive.toFixed(0) + ' 秒';
      else if (c.monster) doing = doingZone + ' · ' + c.monster.name + ((c.monsters && c.monsters.length > 1) ? ' 等 ' + c.monsters.length + ' 只' : '');
      else doing = doingZone;
    } else {
      var g = G.GATHER[state.activity.gather] || G.GATHER.wood;
      var sk = state.skills[g.mat] || { lv: 1 };
      doing = g.name + ' · Lv ' + sk.lv;
    }
    var logs = state.log.slice(-7).reverse().map(function (l) {
      return '<div class="log-line k-' + (l.k || 'info') + (l.text.indexOf('强于当前') >= 0 ? ' k-upgrade' : '') + '">' + l.text + '</div>';
    }).join('') || '<div class="log-line">你醒了。远处传来狼嚎。</div>';

    var avatarHtml = heroAvatarHtml();
    $('heroPanel').innerHTML =
      '<div class="hero-top">' +
        avatarHtml +
        '<div>' +
          '<div class="hero-name">无名机师<span class="cls-pill">' + cls.name + '</span></div>' +
          '<div class="hero-sub">Lv ' + h.level + ' · 转生 ' + h.prestiges + ' 次<span class="rank-pill">' + G.rankInfo(state).name + '</span></div>' +
        '</div>' +
      '</div>' +
      '<div class="bar hp' + (hpP < 30 ? ' low' : '') + '"><i style="width:' + hpP + '%"></i><span>' + fmt(Math.round(Math.max(0, h.hp))) + ' / ' + fmt(s.hp) + '</span></div>' +
      '<div class="bar xp"><i style="width:' + xpP + '%"></i><span>' + fmt(h.xp) + ' / ' + fmt(need) + ' 经验</span></div>' +
      '<div class="stat-grid">' +
        '<div><b>攻击</b><span>' + fmt(s.atk) + '</span></div>' +
        '<div><b>生命</b><span>' + fmt(s.hp) + '</span></div>' +
        '<div><b>护甲</b><span>' + fmt(s.def) + '</span></div>' +
        '<div><b>攻速</b><span>' + s.as.toFixed(2) + ' 次/秒</span></div>' +
        '<div><b>暴击</b><span>' + pct(s.crit) + '</span></div>' +
        '<div><b>暴伤</b><span>' + pct(s.critDmg, 0) + '</span></div>' +
        '<div><b>吸血</b><span>' + pct(s.ls) + '</span></div>' +
        '<div><b>掉率</b><span>+' + pct(s.drop) + '</span></div>' +
        '<div><b>经验</b><span>+' + pct(s.xp) + '</span></div>' +
        '<div><b>金币</b><span>+' + pct(s.gold) + '</span></div>' +
      '</div>' +
      '<div class="doing">▶ <b>' + doing + '</b></div>' +
      '<div class="log">' + logs + '</div>';
  }

  function renderTabs() {
    $('tabs').innerHTML = TABS.map(function (t) {
      var a = artById('ui_tab_' + t.id);
      var ico = a ? '<img class="tab-ico" src="' + a.path + '" alt="">' : '<i>' + t.ico + '</i>';
      return '<button data-act="tab" data-tab="' + t.id + '" class="' + (tab === t.id ? 'on' : '') + '">' + ico + t.label + '</button>';
    }).join('');
  }

  function renderBody() {
    var host = $('tabBody');
    if (tab === 'fight') {
      if (!fightView || !host.contains(fightView.root)) fightView = buildFightView();
      updateFightView(fightView);
      return;
    }
    fightView = null; // 切到其他页签后旧引用失效，下次回战斗页重建
    var html;
    if (tab === 'abyss') html = tabAbyss();
    else if (tab === 'gather') html = tabGather();
    else if (tab === 'craft') html = tabCraft();
    else if (tab === 'gear') html = tabGear();
    else if (tab === 'combine') html = tabCombine();
    else if (tab === 'bag') html = tabBag();
    else if (tab === 'talent') html = tabTalent();
    else if (tab === 'tech') html = tabTech();
    else if (tab === 'codex') html = tabCodex();
    else html = tabOath();
    host.innerHTML = html;
  }

  /* ---------- 深渊裂隙（v2.2 终局无尽模式） ---------- */
  function tabAbyss() {
    var ab = state.abyss, unlocked = G.abyssUnlocked(state);
    var inAbyss = state.activity.type === 'abyss';
    var fi = G.abyssFloorInfo(ab.floor);
    var best = Math.max(ab.best || 0, ab.floor);
    var blessMax = G.abyssBlessMax(state);
    var ms = G.abyssMilestoneNext(ab.floor);
    var head = '<div class="abyss-hero">' +
      '<div class="abyss-title">✧ 深渊裂隙 <span class="abyss-inf">∞ 层数无上限</span></div>' +
      '<div class="abyss-sub">终局无尽挑战 · 每层 3 波 · 每 3 层首领层 · 层数不封顶 · 倒下退回上一层 · 转生保留层数 / 星核 / 祝福</div>' +
      '<div class="abyss-stats">' +
        '<div><b>第 ' + ab.floor + ' 层</b><span>当前层数</span></div>' +
        '<div><b>' + best + '</b><span>历史最高</span></div>' +
        '<div><b>' + fmt(ab.cores) + '</b><span>星核</span></div>' +
        '<div><b>' + (fi.boss ? '☠ 首领层' : '普通层') + '</b><span>本层类型</span></div>' +
      '</div>';
    if (!unlocked) {
      return head +
        '<div class="abyss-locked">' +
          '<div class="al-title">🔒 尚未解锁</div>' +
          '<div class="al-desc">通关任意难度下的最后一张大地图「' + esc(G.ZONES[G.ZONES.length - 1].name) + '」后，深渊裂隙将永久开启。<br>' +
          '当前进度：' + G.DIFFICULTY_IDS.map(function (id) {
            var cl = state.clears && state.clears[id] || {};
            return G.difficultyInfo(id).name + ' ' + (cl[G.ZONES.length - 1] ? '已通关' : '未通关');
          }).join(' · ') + '</div>' +
        '</div>' +
        '<div class="hint">深渊是通关之后的长期目标：层数无限、每层怪物等级 +3 且生命 / 攻击逐层递增；每层 3 波，每 3 层出现首领层，通关获得星核，星核可在下方兑换永久「深渊祝福」。</div>';
    }
    var c = state.combat;
    var prog = Math.min(c.killCount, G.ABYSS_WAVES);
    var actHtml = inAbyss
      ? '<div class="abyss-act on"><div><b>正在挑战：第 ' + ab.floor + ' 层</b><span>本层进度 ' + prog + ' / ' + G.ABYSS_WAVES + ' 波 · 怪物 Lv ' + fi.lvl + ' · 生命 ×' + fi.hp.toFixed(2) + ' · 攻击 ×' + fi.atk.toFixed(2) + ' · 收益 ×' + fi.gain.toFixed(2) + '</span></div>' +
        '<button class="btn" data-act="abyss-exit">撤离深渊</button></div>'
      : '<div class="abyss-act"><div><b>第 ' + ab.floor + ' 层 · 怪物 Lv ' + fi.lvl + '</b><span>生命 ×' + fi.hp.toFixed(2) + ' · 攻击 ×' + fi.atk.toFixed(2) + ' · 经验 / 金币 ×' + fi.gain.toFixed(2) + (fi.boss ? ' · ☠ 首领层' : '') + '</span></div>' +
        '<button class="btn primary" data-act="abyss-enter">进入深渊</button></div>';
    var coresGain = G.abyssCoresGain(state, ab.floor);
    var floorCard = '<div class="abyss-floor">' +
      '<div class="af-row"><span>本层奖励</span><b>星核 +' + coresGain + '</b>' + (ab.floor % 5 === 0 ? '<em>✦ 暗金馈赠（每 5 层）</em>' : '') + '</div>' +
      '<div class="af-row"><span>里程碑</span><b>第 ' + ms.floor + ' 层：星核额外 +' + ms.bonus + '</b><em>每 10 层</em></div>' +
      '<div class="af-row"><span>首领层</span><b>' + (fi.boss ? '第 ' + ab.floor + ' 层为本层首领' : '下一首领层：第 ' + (ab.floor + (3 - ab.floor % 3)) + ' 层') + '</b></div>' +
      '<div class="af-row"><span>失败惩罚</span><b>倒下后退回第 ' + Math.max(1, ab.floor - 1) + ' 层</b></div>' +
      '</div>';
    var bnames = { atk: '攻击', hp: '生命', drop: '掉率' };
    var bdesc = { atk: '每级 全攻击 +' + (G.ABYSS_BLESS_PER * 100).toFixed(0) + '%', hp: '每级 全生命 +' + (G.ABYSS_BLESS_PER * 100).toFixed(0) + '%', drop: '每级 掉率 +1%' };
    var blessHtml = '<div class="sec-title">深渊祝福<small>消耗星核 · 永久生效 · 转生保留 · 每项上限 Lv ' + blessMax + (blessMax > G.ABYSS_BLESS_MAX ? '（含科技加成）' : '') + '</small></div>' +
      '<div class="bless-grid">' + ['atk', 'hp', 'drop'].map(function (k) {
        var lv = ab.blessing[k] || 0;
        var maxed = lv >= blessMax;
        var cost = G.abyssBlessCost(lv);
        var can = !maxed && ab.cores >= cost;
        var cur = k === 'drop' ? ('+' + lv + '%') : ('+' + (lv * G.ABYSS_BLESS_PER * 100).toFixed(0) + '%');
        return '<div class="bless-card' + (maxed ? ' maxed' : '') + '">' +
          '<div class="bc-top"><span class="bc-name">' + bnames[k] + '祝福</span><span class="bc-lv">Lv ' + lv + ' / ' + blessMax + '</span></div>' +
          '<div class="bc-cur">当前 ' + cur + '</div>' +
          '<div class="bc-desc">' + bdesc[k] + '</div>' +
          '<button class="btn sm' + (can ? ' primary' : '') + '" data-act="abyss-bless" data-k="' + k + '"' + (can ? '' : ' disabled') + '>' +
            (maxed ? '已满级' : '升级 · ' + cost + ' 星核') + '</button>' +
          '</div>';
      }).join('') + '</div>';
    // v2.5 星核兑换：金币熔铸星核（每次转生限 20 次）+ 科技全满后研究点 1:2 兑换星核
    var gcCost = G.goldCoreCost(state);
    var gcUsed = state.goldCores || 0;
    var gcLeft = G.GOLD_CORE_LIMIT - gcUsed;
    var gcCan = gcLeft > 0 && state.hero.gold >= gcCost;
    var tRank = 0, tMax = 0;
    G.TECH.forEach(function (t) { tRank += (state.tech && state.tech[t.id]) || 0; tMax += t.max; });
    var tAll = G.techMaxed(state);
    var tpNow = Math.floor(state.techPts || 0);
    var tcCan = tAll && tpNow > 0;
    var exchangeHtml = '<div class="sec-title">星核兑换<small>金币与研究点的溢出出口 · 星核转生保留</small></div>' +
      '<div class="bless-grid">' +
        '<div class="bless-card' + (gcLeft <= 0 ? ' maxed' : '') + '">' +
          '<div class="bc-top"><span class="bc-name">金币熔铸星核</span><span class="bc-lv">本次转生 ' + gcUsed + ' / ' + G.GOLD_CORE_LIMIT + '</span></div>' +
          '<div class="bc-cur">' + fmt(gcCost) + ' 金币 → 星核 +1</div>' +
          '<div class="bc-desc">每次熔铸后价格 +18%；每次转生限 ' + G.GOLD_CORE_LIMIT + ' 次（转生重置）</div>' +
          '<button class="btn sm' + (gcCan ? ' primary' : '') + '" data-act="gold-to-cores"' + (gcCan ? '' : ' disabled') + '>' +
            (gcLeft <= 0 ? '本次转生已达上限' : '熔铸 · ' + fmt(gcCost) + ' 金币') + '</button>' +
        '</div>' +
        '<div class="bless-card' + (tAll ? '' : ' maxed') + '">' +
          '<div class="bc-top"><span class="bc-name">研究点兑换星核</span><span class="bc-lv">1 研究点 → ' + G.TECH_CORE_RATE + ' 星核</span></div>' +
          '<div class="bc-cur">研究点 ' + fmt(tpNow) + ' → 星核 +' + fmt(tpNow * G.TECH_CORE_RATE) + '</div>' +
          '<div class="bc-desc">' + (tAll ? '科技树已全部点满，可把溢出研究点兑换为星核' : '需先把科技树全部研究满（当前 ' + tRank + ' / ' + tMax + ' 级）') + '</div>' +
          '<button class="btn sm' + (tcCan ? ' primary' : '') + '" data-act="tech-to-cores"' + (tcCan ? '' : ' disabled') + '>' +
            (tAll ? (tpNow > 0 ? '全部兑换 · 星核 +' + fmt(tpNow * G.TECH_CORE_RATE) : '暂无研究点') : '科技未满') + '</button>' +
        '</div>' +
      '</div>';
    return head + actHtml + floorCard + blessHtml + exchangeHtml +
      '<div class="hint">深渊层数没有上限：每层怪物等级 +3，生命 / 攻击逐层递增，经验与金币倍率同步提高，是检验构筑与长线成长的终极考场。每 5 层通关额外赠送一件暗金装备，每 10 层触发里程碑额外星核；每层突破还会 +1 研究点（科技树）。金币与溢出研究点可在上方兑换星核。</div>';
  }

  /* ---------- 采集 ---------- */
  function tabGather() {
    var cards = Object.keys(G.GATHER).map(function (k) {
      var g = G.GATHER[k], sk = state.skills[k];
      var active = state.activity.type === 'gather' && state.activity.gather === k;
      var rate = G.gatherRate(state, k);
      var need = G.skillXpNeed(sk.lv);
      var sico = artById('skill_' + k);
      return '<button class="card' + (active ? ' active' : '') + '" data-act="gather" data-k="' + k + '">' +
        '<div class="card-top"><span class="card-name">' + (sico ? '<img class="t-ico" src="' + sico.path + '" alt="">' : '') + g.name + '</span><span class="lvl">Lv ' + sk.lv + '</span></div>' +
        '<div class="bar xpbar"><i style="width:' + clampPct(sk.xp / need * 100) + '%"></i></div>' +
        '<div class="card-sub">' + g.matName + ' ' + rate.toFixed(2) + ' / 秒 · 经验 +' + g.xp + '/秒</div>' +
        '<div class="card-foot">持有 ' + fmt(Math.floor(state.inv[k])) + ' ' + g.matName + '</div>' +
        '</button>';
    }).join('');
    return '<div class="sec-title">采集<small>切换后立即生效</small></div><div class="cards">' + cards + '</div>' +
      '<div class="hint">采集时不参与战斗（也就没有掉落和金币），但会稳定产出材料。材料够多就回「制造」锻造装备、熬制修复液，<br>再回「战斗」继续推图——这是本作的核心循环。</div>';
  }

  /* ---------- 制造 ---------- */
  function tabCraft() {
    var f = state.skills.forge, a = state.skills.alch;

    var recipes = SLOT_CRAFT.map(function (slot) {
      var cost = G.CRAFT_COST[slot];
      var ok = G.canPay(state, cost);
      var costHtml = Object.keys(cost).map(function (k) {
        var have = Math.floor(state.inv[k]);
        return '<span class="' + (have >= cost[k] ? 'ok' : 'lack') + '">' + G.MATERIALS[k] + ' ' + have + '/' + cost[k] + '</span>';
      }).join('');
      return '<div class="recipe">' +
        '<div class="recipe-main">' +
          '<div class="r-name">锻造' + G.CRAFT_NAME[slot] + '</div>' +
          '<div class="r-sub">产出装等 i' + (3 + f.lv) + ' · 品质随锻造等级提升</div>' +
          '<div class="r-cost">' + costHtml + '</div>' +
        '</div>' +
        '<button class="btn' + (ok ? ' primary' : '') + '" data-act="craft" data-slot="' + slot + '"' + (ok ? '' : ' disabled') + '>锻造</button>' +
        '</div>';
    }).join('');

    var alchOk = state.inv.herb >= 3;
    var alchN = 1 + Math.floor(a.lv / 8);
    var alchRow = '<div class="recipe">' +
      '<div class="recipe-main"><div class="r-name">炼制修复液</div>' +
      '<div class="r-sub">纳米 Lv ' + a.lv + ' · 每次产出 ' + alchN + ' 瓶（自动饮用的救命道具）</div>' +
      '<div class="r-cost"><span class="' + (alchOk ? 'ok' : 'lack') + '">星草 ' + Math.floor(state.inv.herb) + '/3</span></div></div>' +
      '<button class="btn' + (alchOk ? ' primary' : '') + '" data-act="alch"' + (alchOk ? '' : ' disabled') + '>纳米</button></div>';

    var chestCost = G.chestCost(state);
    var chestOk = state.hero.gold >= chestCost;
    var chestRow = '<div class="recipe">' +
      '<div class="recipe-main"><div class="r-name">黑市补给箱</div>' +
      '<div class="r-sub">随机部位 · 装等 i' + Math.max(3 + f.lv + 2, G.ZONES[state.activity.zone].lvl) + ' · 金币换运气</div>' +
      '<div class="r-cost"><span class="' + (chestOk ? 'ok' : 'lack') + '">金币 ' + fmt(state.hero.gold) + ' / ' + fmt(chestCost) + '</span></div></div>' +
      '<button class="btn' + (chestOk ? ' primary' : '') + '" data-act="chest"' + (chestOk ? '' : ' disabled') + '>开启</button></div>';

    var shop = Object.keys(G.SHOP).map(function (k) {
      var it = G.SHOP[k];
      var ok = state.hero.gold >= it.cost;
      return '<button class="btn sm" data-act="buy" data-k="' + k + '"' + (ok ? '' : ' disabled') + '>' + it.name + ' · ' + it.cost + ' 金</button>';
    }).join('');

    return '<div class="sec-title">锻造台<small>锻造 Lv ' + f.lv + '</small></div>' + recipes +
      '<div class="sec-title">纳米室<small>纳米 Lv ' + a.lv + '</small></div>' + alchRow +
      '<div class="sec-title">补给<small>金币回收</small></div>' + chestRow +
      '<div style="display:flex;gap:7px;flex-wrap:wrap;margin-top:8px">' + shop + '</div>' +
      '<div class="hint">材料来源：战斗掉落、采集，以及商店。装备品质分 普通 / 精良 / 稀有 / 史诗 / 传说，品质越高附加词条越多。</div>';
  }

  /* ---------- 装备界面 ---------- */
  /* v0.5：部位扩到 8 个。第 4/5 个数是方格中心在立绘舞台上的相对坐标（%），沿人物外围环绕，不遮挡面部与躯干 */
  var SLOT_DEF = [
    ['weapon', '武器', '⚔', 90, 58],
    ['armor', '护甲', '◈', 9, 50],
    ['trinket', '饰品', '✦', 9, 15],
    ['necklace', '项链', '❖', 50, 7],
    ['cloak', '披风', '❧', 91, 31],
    ['gloves', '手套', '✋', 91, 80],
    ['belt', '腰带', '⬖', 50, 95],
    ['boots', '鞋子', '👢', 10, 85]
  ];
  var SLOT_ICON = { weapon: '⚔', armor: '◈', trinket: '✦', necklace: '❖', cloak: '❧', gloves: '✋', belt: '⬖', boots: '👢' };
  var SLOT_LABEL = {
    all: '全部部位', weapon: '武器', armor: '护甲', trinket: '饰品',
    necklace: '项链', cloak: '披风', gloves: '手套', belt: '腰带', boots: '鞋子'
  };
  var SLOT_CRAFT = ['weapon', 'armor', 'trinket', 'necklace', 'cloak', 'gloves', 'belt', 'boots'];
  function slotDef(slot) {
    for (var i = 0; i < SLOT_DEF.length; i++) if (SLOT_DEF[i][0] === slot) return SLOT_DEF[i];
    return SLOT_DEF[0];
  }

  /* 人物全身立绘上的一个装备方格：已装备显示装备图标+强化，空位显示部位徽记；点击选中该部位 */
  function gearTile(slot, label, icon, px, py) {
    var it = state.gear[slot];
    var on = gearSlot === slot;
    var inner, rcls = '';
    if (it) {
      var a = itemArt(it);
      rcls = ' r' + it.r;
      inner = (a ? '<img src="' + a.path + '" alt="">' : '<span class="tile-glyph">' + icon + '</span>') +
        (it.up ? '<em class="tile-up">+' + it.up + '</em>' : '');
    } else {
      var ph = artById('ui_slot_' + slot);
      inner = ph ? '<img class="slot-ph" src="' + ph.path + '" alt="">' : '<span class="tile-glyph">' + icon + '</span>';
    }
    return '<button class="gear-tile tile-' + slot + rcls + (on ? ' on' : '') + (it ? '' : ' empty') + '"' +
      ' data-act="slot-pick" data-slot="' + slot + '"' +
      ' style="left:' + px + '%;top:' + py + '%"' +
      ' title="' + label + (it ? '：' + it.name : '：空（点击查看装备库）') + '">' +
      '<span class="tile-box">' + inner + '</span>' +
      '<span class="tile-name">' + label + '</span>' +
      '</button>';
  }

  /* v1.1 装备扩展显示：传奇特效标签 / 孔位圆点 / 符文属性文本；v2.2：暗金徽记 + 符文之语徽记 */
  function fxTagsHtml(it) {
    if (!it) return '';
    var head = '';
    if (it.unique) head += '<span class="uniq-badge" title="暗金独特装备：固定名字与特效，不可洗练">✦ 暗金</span>';
    var rw = G.runewordOf(it);
    if (rw) head += '<span class="rw-badge" title="符文之语：' + esc(rw.desc) + '">✦ 符文之语 · ' + esc(rw.name) + '</span>';
    var tags = (it.fx || []).map(function (id) {
      var f = G.ITEM_FX_MAP[id];
      if (!f) return '';
      return '<span class="fx-tag" style="border-color:' + f.color + ';color:' + f.color + '" title="' + esc(f.desc) + '">⚡ ' + f.name + '</span>';
    }).join('');
    if (!head && !tags) return '';
    return '<div class="fx-tags">' + head + tags + '</div>';
  }
  function runeStatText(rn) {
    return (G.STAT_LABEL[rn.k] || rn.k) + ' +' + (G.STAT_PCT[rn.k] ? pct(rn.v) : fmt(rn.v));
  }
  function sockDotsHtml(it) {
    if (!it || !it.sockets) return '';
    var out = '';
    for (var i = 0; i < it.sockets; i++) {
      var rn = it.runes && it.runes[i];
      out += '<span class="sock' + (rn ? ' on r' + rn.r : '') + '" title="' + (rn ? esc(G.runeName(rn)) : '空孔') + '">' + (rn ? '◈' : '◇') + '</span>';
    }
    return '<span class="sock-row">' + out + '</span>';
  }

  /* 右侧「当前部位」详情卡：选中部位的已装备详情 + 卸下 */
  function gearPickedCard() {
    var def = slotDef(gearSlot);
    var it = state.gear[def[0]];
    if (!it) {
      var ph = artById('ui_slot_' + def[0]);
      return '<div class="gpick empty">' +
        '<div class="gpick-ico">' + (ph ? '<img class="slot-ph" src="' + ph.path + '" alt="">' : def[2]) + '</div>' +
        '<div class="gpick-body"><div class="gpick-title">' + def[1] + ' · 未装备</div>' +
        '<div class="gpick-sub">点下方装备库里的「装备」换上，或去「制造」锻造 / 打怪掉落。</div></div></div>';
    }
    var a = itemArt(it);
    return '<div class="gpick r' + it.r + '">' +
      '<div class="gpick-ico">' + (a ? '<img src="' + a.path + '" alt="">' : def[2]) + '</div>' +
      '<div class="gpick-body">' +
        '<div class="gpick-title r' + it.r + '">' + it.name + (it.up ? ' <em class="up">+' + it.up + '</em>' : '') + '</div>' +
        '<div class="gpick-sub">' + def[1] + ' · 装等 i' + it.ilvl + ' · ' + G.RARITIES[it.r].name + ' · 评分 ' + fmt(G.effScore(it)) + '</div>' +
        '<div class="gpick-stats">' + statLine(G.effStats(it)) + '</div>' +
        fxTagsHtml(it) +
        (it.sockets > 0 ? '<div class="gpick-socks">' + (function () {
          var h = '';
          for (var si = 0; si < it.sockets; si++) {
            var rn = it.runes && it.runes[si];
            h += rn
              ? '<span class="sock-chip r' + rn.r + '">◈ ' + esc(G.runeName(rn)) + ' <em>' + esc(runeStatText(rn)) + '</em>' +
                '<button class="sock-x" data-act="rune-out" data-uid="' + it.uid + '" data-pi="' + si + '" title="移除符文（消耗 ' + G.UNSOCKET_COST + ' 金币，符文销毁）">×</button></span>'
              : '<span class="sock-chip empty">◇ 空孔</span>';
          }
          if (it.sockets >= 3) {
            var rwNow = G.runewordOf(it);
            h += '<div class="rw-hint' + (rwNow ? ' on' : '') + '">' + (rwNow
              ? '✦ 符文之语「' + esc(rwNow.name) + '」已激活：' + esc(rwNow.desc)
              : '符文之语：3 孔镶满对应符文组合（顺序不限）即可激活，例如 攻击 + 攻击 + 暴击 → 狂战之魂。完整列表见「合成」页。') + '</div>';
          }
          return h;
        })() + '</div>' : '') +
      '</div>' +
      '<button class="btn sm" data-act="unequip" data-slot="' + def[0] + '">卸下</button>' +
      '</div>';
  }

  function gearLibCard(it) {
    var cur = state.gear[it.slot];
    var curScore = cur ? G.effScore(cur) : 0;
    var diff = Math.round(G.effScore(it) - curScore);
    var better = !cur || diff > 0;
    var a = itemArt(it);
    var badge = !cur ? '<i class="up">空位可装</i>'
      : diff > 0 ? '<i class="up">▲ 更强 +' + fmt(diff) + '</i>'
      : diff < 0 ? '<i class="down">▼ 弱 ' + fmt(-diff) + '</i>'
      : '<i class="eq">≈ 持平</i>';
    var curHtml = cur ? '<small>当前 ' + cur.name + (cur.up ? '+' + cur.up : '') + '（' + fmt(curScore) + '）</small>' : '';
    return '<div class="lib-card r' + it.r + (better ? ' better' : '') + '">' +
      '<div class="lib-head">' +
        '<div class="lib-ico">' + (a ? '<img src="' + a.path + '" alt="">' : (SLOT_ICON[it.slot] || '?')) + '</div>' +
        '<div class="lib-info">' +
          '<div class="lib-name r' + it.r + '">' + it.name + (it.up ? ' <em class="up">+' + it.up + '</em>' : '') + '</div>' +
          '<div class="lib-meta">' + G.CRAFT_NAME[it.slot] + ' · i' + it.ilvl + ' · ' + G.RARITIES[it.r].name + ' · 评分 ' + fmt(G.effScore(it)) + '</div>' +
          '<div class="lib-diff">' + badge + curHtml + '</div>' +
        '</div>' +
      '</div>' +
      '<div class="lib-stats">' + statLine(G.effStats(it)) + '</div>' +
      fxTagsHtml(it) +
      (it.sockets ? '<div class="lib-socks">' + sockDotsHtml(it) + '<small>' + (it.runes.filter(function (x) { return !!x; }).length) + ' / ' + it.sockets + ' 孔已镶嵌</small></div>' : '') +
      '<div class="lib-btns"><button class="btn sm' + (better ? ' primary' : '') + '" data-act="equip-bag" data-uid="' + it.uid + '">装备</button>' +
        '<button class="btn sm" data-act="melt-bag" data-uid="' + it.uid + '">熔解</button></div>' +
      '</div>';
  }

  function tabGear() {
    var s = G.stats(state), cls = G.CLASSES[state.cls], h = state.hero;
    var doll = artById('char_' + state.cls + '_battle') || artById('char_' + state.cls + '_portrait');
    var tiles = SLOT_DEF.map(function (p) { return gearTile(p[0], p[1], p[2], p[3], p[4]); }).join('');

    var attrs = [
      ['攻击', fmt(s.atk)], ['生命', fmt(s.hp)], ['护甲', fmt(s.def)],
      ['攻速', s.as.toFixed(2) + '/秒'], ['暴击', pct(s.crit)], ['暴伤', pct(s.critDmg, 0)],
      ['吸血', pct(s.ls)], ['每秒伤害', fmt(state.combat.dpsShow)],
      ['掉率', '+' + pct(s.drop)], ['经验', '+' + pct(s.xp)], ['金币', '+' + pct(s.gold)],
      ['战力', fmt(G.power(s))]
    ];
    var attrsHtml = attrs.map(function (r) { return '<div><b>' + r[0] + '</b><span>' + r[1] + '</span></div>'; }).join('');
    var quick = [['攻击', fmt(s.atk)], ['生命', fmt(s.hp)], ['护甲', fmt(s.def)], ['攻速', s.as.toFixed(2)], ['暴击', pct(s.crit)]]
      .map(function (r) { return '<span><b>' + r[0] + '</b>' + r[1] + '</span>'; }).join('');

    var filters = [['all', '全部']].concat(SLOT_DEF.map(function (p) { return [p[0], p[1]]; }));
    var filterHtml = filters.map(function (f) {
      return '<button class="' + (gearFilter === f[0] ? 'on' : '') + '" data-act="gear-filter" data-f="' + f[0] + '">' + f[1] + '</button>';
    }).join('');
    var list = state.bag.filter(function (it) { return gearFilter === 'all' || it.slot === gearFilter; });
    list.sort(function (a, b) { return G.effScore(b) - G.effScore(a) || b.r - a.r || b.ilvl - a.ilvl; });
    var libEmpty = gearFilter === 'all'
      ? '装备库是空的 —— 打怪掉落、锻造或黑市补给箱开出的装备会先进入这里，点「装备」就能换上。'
      : '装备库里暂时没有备用的' + SLOT_LABEL[gearFilter] + '。打怪掉落、锻造，或点上方「全部」看看其他部位。';
    var libHtml = list.length
      ? '<div class="lib-grid">' + list.map(gearLibCard).join('') + '</div>'
      : '<div class="hint">' + libEmpty + '</div>';

    return '<div class="gear-layout">' +
      '<div class="gear-doll-panel">' +
        '<div class="gear-doll-stage">' +
          (doll ? '<img class="gear-doll-img" src="' + doll.path + '" alt="" draggable="false">' : '<div class="gear-doll-fallback">' + cls.glyph + '</div>') +
          tiles +
        '</div>' +
        '<div class="gear-hero-title">无名机师 <span class="cls-pill">' + cls.name + '</span><small>Lv ' + h.level + ' · 转生 ' + h.prestiges + '</small></div>' +
        '<div class="gear-power">战力<b>' + fmt(G.power(s)) + '</b></div>' +
        '<div class="gear-quick">' + quick + '</div>' +
        '<div class="hint">点人物身上的方格选中部位，右侧装备库只显示该部位；点卡片上的「装备」即可换上，旧装备自动回库。挂机开关已移到主页面「战斗」页。</div>' +
      '</div>' +
      '<div class="gear-side">' +
        '<div class="sec-title">当前部位<small>' + SLOT_LABEL[gearSlot] + ' · 强化在「合成」页</small></div>' +
        gearPickedCard() +
        '<div class="sec-title">属性<small>含装备、天赋与誓约加成</small></div><div class="attr-grid">' + attrsHtml + '</div>' +
        '<div class="sec-title">符文背包<small>' + state.runes.length + ' / ' + G.RUNE_CAP + ' 枚 · 镶嵌到当前部位「' + SLOT_LABEL[gearSlot] + '」</small></div>' +
        '<div class="rune-tools">' +
          '<button class="switch' + (state.autoRuneCombine ? ' on' : '') + '" data-act="toggle" data-k="autoRuneCombine"><i></i>自动合成</button>' +
          (function () {
            var gg = G.runeGroups(state);
            if (!gg.length) return '';
            var times = gg.reduce(function (a, g) { return a + Math.floor(g.count / 3); }, 0);
            var ok = state.hero.gold >= G.runeCombineCost(state);
            return '<button class="btn sm' + (ok ? ' primary' : '') + '" data-act="rune-combine-all"' + (ok ? '' : ' disabled') + '>一键合成（' + times + ' 次）</button>';
          })() +
        '</div>' +
        (function () {
          var curIt = state.gear[gearSlot];
          var runes = state.runes.slice().sort(function (a, b) { return b.r - a.r || b.v - a.v; });
          if (!runes.length) return '<div class="hint">还没有符文 —— 击败首领必掉 1 枚，或去「合成」页用合金矿 + 星草打造符文。稀有以上装备自带孔位（稀有 1 / 史诗 2 / 传说 3）。</div>';
          return '<div class="rune-grid">' + runes.map(function (rn) {
            var can = curIt && curIt.sockets > 0 && curIt.runes.indexOf(null) >= 0;
            var why = !curIt ? '未装备' : (curIt.sockets ? (curIt.runes.indexOf(null) >= 0 ? '' : '孔位已满') : '该部位无孔');
            return '<div class="rune-card r' + rn.r + '">' +
              '<div class="rune-top"><span class="rune-name r' + rn.r + '">◈ ' + esc(G.runeName(rn)) + '</span><span class="rune-stat">' + esc(runeStatText(rn)) + '</span></div>' +
              '<div class="rune-sub">装等 i' + rn.ilvl + ' · ' + G.RARITIES[rn.r].name + '</div>' +
              '<div class="rune-btns"><button class="btn sm' + (can ? ' primary' : '') + '" data-act="rune-in" data-rid="' + rn.id + '"' + (can ? '' : ' disabled') + '>' +
                (can ? '镶嵌到' + SLOT_LABEL[gearSlot] : why) + '</button>' +
                '<button class="btn sm" data-act="rune-melt" data-rid="' + rn.id + '">熔解</button></div></div>';
          }).join('') + '</div>';
        })() +
        '<div class="sec-title">装备库<small>' + SLOT_LABEL[gearFilter] + ' · ' + list.length + ' 件 · 背包 ' + state.bag.length + ' / ' + G.bagCap(state) + '</small></div>' +
        '<div class="gear-filters">' + filterHtml + '</div>' + libHtml +
      '</div>' +
    '</div>';
  }

  /* ---------- 背包（v2.2：总览面板 + 装备 / 符文 / 材料分项计数 + 48 格容量） ---------- */
  function tabBag() {
    var bag = state.bag.slice().sort(function (a, b) { return b.r - a.r || b.ilvl - a.ilvl || (a.slot < b.slot ? -1 : 1); });
    var cap = G.bagCap(state), used = state.bag.length;
    var usedPct = clampPct(used / cap * 100);
    var eqCounts = [0, 0, 0, 0, 0];
    bag.forEach(function (it) { eqCounts[it.r] = (eqCounts[it.r] || 0) + 1; });
    var eqDetail = G.RARITIES.map(function (R, i) {
      return eqCounts[i] ? '<span class="inv-r r' + i + '">' + R.name + ' ×' + eqCounts[i] + '</span>' : '';
    }).join('');
    var rnCounts = [0, 0, 0, 0, 0];
    state.runes.forEach(function (rn) { rnCounts[rn.r] = (rnCounts[rn.r] || 0) + 1; });
    var rnDetail = G.RARITIES.map(function (R, i) {
      return rnCounts[i] ? '<span class="inv-r r' + i + '">' + R.name + ' ×' + rnCounts[i] + '</span>' : '';
    }).join('');
    var matKeys = ['wood', 'ore', 'herb', 'potion', 'dust'];
    var matDetail = matKeys.map(function (k) {
      return '<span class="inv-m">' + G.MATERIALS[k] + ' <b>' + fmt(Math.floor(state.inv[k])) + '</b></span>';
    }).join('');
    var bagWarn = used >= cap
      ? '<div class="bag-warn">⚠ 背包已满（' + used + ' / ' + cap + '）：新掉落的装备会被自动熔解成金币！去「合成」三合一，或熔解 / 分解劣质装备腾出空间。</div>'
      : used >= Math.floor(cap * 0.8)
        ? '<div class="bag-warn soft">背包已用 ' + used + ' / ' + cap + ' 格，快满了。</div>' : '';
    var summary = '<div class="inv-box">' +
      '<div class="inv-head"><span class="inv-title">背包总览</span>' +
        '<span class="inv-cap">装备 <b>' + used + '</b> / ' + cap + ' 格 · 符文 <b>' + state.runes.length + '</b> / ' + G.RUNE_CAP + ' 枚</span></div>' +
      '<div class="inv-bar' + (used >= cap ? ' full' : '') + '"><i style="width:' + usedPct + '%"></i></div>' +
      '<div class="inv-rows">' +
        '<div class="inv-row"><b>装备</b><span class="inv-list">' + (used ? eqDetail : '<em class="inv-empty">空</em>') + '</span><em>' + used + ' 件</em></div>' +
        '<div class="inv-row"><b>符文</b><span class="inv-list">' + (state.runes.length ? rnDetail : '<em class="inv-empty">空</em>') + '</span><em>' + state.runes.length + ' 枚</em></div>' +
        '<div class="inv-row"><b>材料</b><span class="inv-list">' + matDetail + '</span><em>5 种</em></div>' +
      '</div>' + bagWarn + '</div>';

    var mats = matKeys.map(function (k) {
      var art = artById('item_' + k);
      return '<div class="mat"><div class="mat-img">' + (art ? '<img src="' + art.path + '" alt="">' : '<span class="mat-glyph">⚗</span>') + '</div><b>' + fmt(Math.floor(state.inv[k])) + '</b><span>' + G.MATERIALS[k] + '</span></div>';
    }).join('');
    var cards = bag.map(function (it) {
      var art = itemArt(it);
      var cur = state.gear[it.slot];
      var delta = cur ? Math.round(G.effScore(it) - G.effScore(cur)) : 9999;
      var st = G.effStats(it);
      var stats = Object.keys(st).map(function (k) {
        return '<span>' + G.STAT_LABEL[k] + ' +' + (G.STAT_PCT[k] ? pct(st[k]) : fmt(st[k])) + '</span>';
      }).join('');
      var badge = cur ? (delta > 0 ? '<i class="up">▲ 更强</i>' : '') : '<i class="up">空位</i>';
      return '<div class="bag-card r' + it.r + (it.lock ? ' locked' : '') + '">' +
        '<div class="bag-head">' + (art ? '<img class="bag-ico" src="' + art.path + '" alt="">' : '<div class="bag-ico ph">' + (SLOT_ICON[it.slot] || '?') + '</div>') +
          '<div class="bag-name r' + it.r + '">' + it.name + (it.up ? ' <em>+' + it.up + '</em>' : '') + (it.lock ? ' <span class="lock-ico" title="已锁定：不会被熔解">🔒</span>' : '') + '</div>' +
          '<div class="bag-meta">i' + it.ilvl + ' · ' + G.RARITIES[it.r].name + ' · 评分 ' + fmt(G.effScore(it)) + ' · ' + badge + (it.sockets ? ' · ' + sockDotsHtml(it) : '') + '</div></div>' +
        fxTagsHtml(it) +
        '<div class="bag-stats">' + stats + '</div>' +
        '<div class="bag-btns"><button class="btn sm primary" data-act="equip-bag" data-uid="' + it.uid + '">装备</button>' +
          '<button class="btn sm" data-act="melt-bag" data-uid="' + it.uid + '"' + (it.lock ? ' disabled' : '') + '>熔解</button>' +
          '<button class="btn sm" data-act="lock-bag" data-uid="' + it.uid + '">' + (it.lock ? '解锁' : '锁定') + '</button></div>' +
        '</div>';
    }).join('') || '<div class="hint">背包里没有装备 —— 打怪掉落或锻造的装备会先放进这里。</div>';

    var runes = state.runes.slice().sort(function (a, b) { return b.r - a.r || b.v - a.v; });
    // v2.4 符文背包：按品质分组 + 自动合成开关 + 一键合成 + 容量条 / 满包警告
    var rnByR = [[], [], [], [], []];
    runes.forEach(function (rn) { rnByR[rn.r].push(rn); });
    var rnGroupHtml = '';
    for (var rr = 4; rr >= 0; rr--) {
      if (!rnByR[rr].length) continue;
      rnGroupHtml += '<div class="rune-group"><div class="rune-group-h"><span class="r' + rr + '">' + G.RARITIES[rr].name + '符文</span><em>×' + rnByR[rr].length + '</em></div>' +
        '<div class="rune-grid">' + rnByR[rr].map(function (rn) {
          return '<div class="rune-card r' + rn.r + '">' +
            '<div class="rune-top"><span class="rune-name r' + rn.r + '">◈ ' + esc(G.runeName(rn)) + '</span><span class="rune-stat">' + esc(runeStatText(rn)) + '</span></div>' +
            '<div class="rune-sub">装等 i' + rn.ilvl + ' · ' + G.RARITIES[rn.r].name + '</div>' +
            '<div class="rune-btns"><button class="btn sm" data-act="rune-melt" data-rid="' + rn.id + '">熔解 +' + G.runeMeltValue(rn) + ' 金</button>' +
              '<button class="btn sm" data-act="rune-to-gear" title="去装备页并自动选中可镶嵌的部位">去镶嵌 →</button></div></div>';
        }).join('') + '</div></div>';
    }
    var rGroups = G.runeGroups(state);
    var rnCombCost = G.runeCombineCost(state);
    var canCombineAny = rGroups.length > 0 && state.hero.gold >= rnCombCost;
    var rnMax = G.RUNE_CAP;
    var rnPct = clampPct(state.runes.length / rnMax * 100);
    var rnWarn = state.runes.length >= rnMax
      ? '<div class="bag-warn">⚠ 符文背包已满（' + state.runes.length + ' / ' + rnMax + ' 枚）：新掉落的符文会被自动熔解成金币！开启自动合成或到「合成」页合成 / 熔解。</div>'
      : state.runes.length >= Math.floor(rnMax * 0.8)
        ? '<div class="bag-warn soft">符文背包已用 ' + state.runes.length + ' / ' + rnMax + ' 枚，快满了。</div>' : '';
    var rnCanTimes = rGroups.reduce(function (a, g) { return a + Math.floor(g.count / 3); }, 0);
    var runeTools = '<div class="rune-tools">' +
      '<button class="switch' + (state.autoRuneCombine ? ' on' : '') + '" data-act="toggle" data-k="autoRuneCombine"><i></i>自动合成符文</button>' +
      '<button class="btn sm' + (canCombineAny ? ' primary' : '') + '" data-act="rune-combine-all"' + (canCombineAny ? '' : ' disabled') + '>一键合成' + (rnCanTimes ? '（可合 ' + rnCanTimes + ' 次）' : '') + '</button>' +
      '<span class="rune-tip">3 枚同品质 → 1 枚高一档 · ' + rnCombCost + ' 金 · 12% 跳级</span></div>';
    var runeHtml = '<div class="sec-title">符文背包<small>' + state.runes.length + ' / ' + rnMax + ' 枚 · 自动合成：' + (state.autoRuneCombine ? '开' : '关') + ' · 镶嵌 / 移除在「装备」页选中部位后操作</small></div>' +
      '<div class="rune-bar' + (state.runes.length >= rnMax ? ' full' : '') + '"><i style="width:' + rnPct + '%"></i></div>' +
      runeTools + rnWarn +
      (runes.length ? '<div class="bag-runes">' + rnGroupHtml + '</div>'
        : '<div class="hint">符文背包是空的 —— 击败首领 / 精英必掉符文，也可在「合成」页打造或合成符文。</div>');

    return summary +
      '<div class="sec-title">装备背包<small>' + used + ' / ' + cap + ' 格 · 按品质与装等排序</small></div>' +
      '<div class="bag-tools"><button class="btn sm" data-act="melt-worse">熔解劣质（不如已装备的）</button>' +
      '<button class="btn sm danger" data-act="melt-all">全部熔解</button></div>' +
      '<div class="bag-grid">' + cards + '</div>' +
      runeHtml +
      '<div class="sec-title">材料<small>采集 / 分解 / 商店获得</small></div><div class="mats">' + mats + '</div>' +
      '<div class="hint">装备背包 ' + cap + ' 格、符文背包 ' + G.RUNE_CAP + ' 枚；已装备的件不占背包。背包里的 3 件同部位同品质装备可在「合成」里三合一升品；3 枚同品质符文可合成 1 枚高一档（开启「自动合成符文」后自动执行）；背包满了之后新掉落会自动熔解成金币。</div>';
  }

  /* ---------- 合成 ---------- */
  function tabCombine() {
    var groups = G.combineGroups(state);
    var comboHtml = groups.length ? groups.map(function (g) {
      return '<div class="recipe"><div class="recipe-main">' +
        '<div class="r-name">' + G.CRAFT_NAME[g.slot] + ' · ' + G.RARITY_LABEL[g.r] + ' → ' + G.RARITY_LABEL[g.r + 1] + '</div>' +
        '<div class="r-sub">消耗背包里 ' + G.RARITY_LABEL[g.r] + ' 品质的' + G.CRAFT_NAME[g.slot] + ' 3 件（现有 ' + g.count + ' 件）→ 产出 1 件' + G.RARITY_LABEL[g.r + 1] + '品质</div></div>' +
        '<button class="btn primary" data-act="combine" data-slot="' + g.slot + '" data-r="' + g.r + '">三合一</button></div>';
    }).join('') : '<div class="hint">背包里凑够 3 件同部位、同品质的装备就能三合一升一档品质（普通→精良→稀有→史诗→传说）。多打怪、多锻造攒材料。</div>';

    var upHtml = SLOT_CRAFT.map(function (slot) {
      var it = state.gear[slot];
      if (!it) return '<div class="recipe"><div class="recipe-main"><div class="r-name">' + G.CRAFT_NAME[slot] + '</div><div class="r-sub">未装备</div></div></div>';
      var cost = G.upgradeCost(state, slot);
      var maxed = (it.up || 0) >= G.UP_MAX;
      var can = !maxed && state.hero.gold >= cost.gold && state.inv.ore >= cost.ore && state.inv.wood >= cost.wood;
      return '<div class="recipe"><div class="recipe-main">' +
        '<div class="r-name r' + it.r + '">' + it.name + ' <small>强化 +' + (it.up || 0) + ' / ' + G.UP_MAX + '</small></div>' +
        '<div class="r-sub">每级强化全属性 +' + Math.round(G.UP_STEP * 100) + '%</div>' +
        '<div class="r-cost">' + (maxed ? '<span class="ok">已满级</span>' :
          '<span class="' + (state.inv.ore >= cost.ore ? 'ok' : 'lack') + '">合金矿 ' + Math.floor(state.inv.ore) + '/' + cost.ore + '</span>' +
          '<span class="' + (state.inv.wood >= cost.wood ? 'ok' : 'lack') + '">纤维木 ' + Math.floor(state.inv.wood) + '/' + cost.wood + '</span>' +
          '<span class="' + (state.hero.gold >= cost.gold ? 'ok' : 'lack') + '">金币 ' + fmt(cost.gold) + '</span>') + '</div></div>' +
        '<button class="btn' + (can ? ' primary' : '') + '" data-act="upgrade" data-slot="' + slot + '"' + (can ? '' : ' disabled') + '>强化</button></div>';
    }).join('');

    var rc = G.runeCraftCost(state);
    var canRune = state.hero.gold >= rc.gold && state.inv.ore >= rc.ore && state.inv.herb >= rc.herb;
    var runeCraftHtml = '<div class="sec-title">符文打造<small>合金矿 ' + rc.ore + ' + 星草 ' + rc.herb + ' + ' + rc.gold + ' 金币 → 随机符文</small></div>' +
      '<div class="recipe"><div class="recipe-main">' +
      '<div class="r-name">随机符文（装等 i' + state.hero.level + '）</div>' +
      '<div class="r-sub">品质随机（锻造技能等级越高越容易出高品质）；镶嵌到稀有以上装备的孔位（稀有 1 / 史诗 2 / 传说 3）获得额外属性</div>' +
      '<div class="r-cost">' +
        '<span class="' + (state.inv.ore >= rc.ore ? 'ok' : 'lack') + '">合金矿 ' + Math.floor(state.inv.ore) + '/' + rc.ore + '</span>' +
        '<span class="' + (state.inv.herb >= rc.herb ? 'ok' : 'lack') + '">星草 ' + Math.floor(state.inv.herb) + '/' + rc.herb + '</span>' +
        '<span class="' + (state.hero.gold >= rc.gold ? 'ok' : 'lack') + '">金币 ' + fmt(rc.gold) + '</span></div></div>' +
      '<button class="btn' + (canRune ? ' primary' : '') + '" data-act="craft-rune"' + (canRune ? '' : ' disabled') + '>打造</button></div>';

    // v2.2 符文合成（3 同品质 → 1 高一档，12% 跳级）+ 符文之语图鉴；v2.4 增加自动合成开关与一键合成
    var rg = G.runeGroups(state);
    var rgTimes = rg.reduce(function (a, g) { return a + Math.floor(g.count / 3); }, 0);
    var rgCost = G.runeCombineCost(state);
    var rgCanAll = rg.length > 0 && state.hero.gold >= rgCost;
    var runeCombineHtml = '<div class="sec-title">符文合成<small>3 枚同品质 → 1 枚高一档 · ' + rgCost + ' 金币 · 12% 概率跳级</small></div>' +
      '<div class="rune-tools">' +
        '<button class="switch' + (state.autoRuneCombine ? ' on' : '') + '" data-act="toggle" data-k="autoRuneCombine"><i></i>自动合成符文</button>' +
        '<button class="btn sm' + (rgCanAll ? ' primary' : '') + '" data-act="rune-combine-all"' + (rgCanAll ? '' : ' disabled') + '>一键合成全部' + (rgTimes ? '（' + rgTimes + ' 次）' : '') + '</button>' +
      '</div>' +
      (rg.length ? rg.map(function (g) {
        var ok = state.hero.gold >= rgCost;
        var toR = Math.min(4, g.r + 1);
        return '<div class="recipe"><div class="recipe-main">' +
          '<div class="r-name">' + G.RARITIES[g.r].name + '符文 ×3 → ' + G.RARITIES[toR].name + '符文</div>' +
          '<div class="r-sub">现有 ' + g.count + ' 枚' + G.RARITIES[g.r].name + '符文（取属性最低的 3 枚）· 12% 概率再跳一级</div>' +
          '<div class="r-cost"><span class="' + (ok ? 'ok' : 'lack') + '">金币 ' + fmt(state.hero.gold) + ' / ' + rgCost + '</span></div></div>' +
          '<button class="btn' + (ok ? ' primary' : '') + '" data-act="rune-combine" data-r="' + g.r + '"' + (ok ? '' : ' disabled') + '>合成</button></div>';
      }).join('') : '<div class="hint">集齐 3 枚同品质符文就能合成 1 枚更高品质的符文（消耗 ' + rgCost + ' 金币，12% 概率再跳一级）。符文来自首领 / 精英必掉、符文打造与「数据残片」事件。</div>');

    var runeWordsHtml = '<div class="sec-title">符文之语<small>' + G.RUNE_WORDS.length + ' 条 · 3 孔传说装备镶满对应符文（顺序不限）自动激活</small></div>' +
      '<div class="rw-list">' + G.RUNE_WORDS.map(function (w) {
        var names = w.runes.map(function (k) { return (G.STAT_LABEL[k] || k) + '符文'; }).join(' + ');
        return '<div class="rw-item">' +
          '<div class="rw-item-head"><span class="rw-item-name">✦ ' + esc(w.name) + '</span><span class="rw-item-req">' + esc(names) + '</span></div>' +
          '<div class="rw-item-desc">' + esc(w.desc) + '</div></div>';
      }).join('') + '</div>';

    // v1.2 纳米工坊：分解 / 重铸词条 / 洗练传奇特效
    var alchList = state.bag.slice().sort(function (a, b) { return b.r - a.r || b.ilvl - a.ilvl || (a.slot < b.slot ? -1 : 1); });
    var alchRows = alchList.map(function (it) {
      var a = itemArt(it);
      var y = G.salvageYield(it, state);
      var rc = G.reforgeCost(it);
      var canRef = !it.lock && state.hero.gold >= rc.gold && state.inv.dust >= rc.dust;
      var fxBtn = '';
      if (it.r >= 3) {
        var fc = G.fxRerollCost(it);
        var canFx = !it.lock && state.hero.gold >= fc.gold && state.inv.dust >= fc.dust;
        fxBtn = '<button class="btn sm" data-act="reroll-fx" data-uid="' + it.uid + '"' + (canFx ? '' : ' disabled') +
          ' title="洗练 ⚡传奇特效（消耗 纳米尘 ' + fc.dust + ' + ' + fc.gold + ' 金，保底 1 条）">洗特效 ' + fc.dust + '尘/' + fc.gold + '金</button>';
      }
      return '<div class="alch-row r' + it.r + (it.lock ? ' locked' : '') + '">' +
        '<div class="alch-ico">' + (a ? '<img src="' + a.path + '" alt="">' : (SLOT_ICON[it.slot] || '?')) + '</div>' +
        '<div class="alch-info">' +
          '<div class="alch-name r' + it.r + '">' + it.name + (it.up ? ' <em>+' + it.up + '</em>' : '') + (it.lock ? ' 🔒' : '') + '</div>' +
          '<div class="alch-meta">' + G.CRAFT_NAME[it.slot] + ' · i' + it.ilvl + ' · ' + G.RARITIES[it.r].name + ' · 评分 ' + fmt(G.effScore(it)) + '</div>' +
          fxTagsHtml(it) +
        '</div>' +
        '<div class="alch-btns">' +
          '<button class="btn sm" data-act="salvage" data-uid="' + it.uid + '"' + (it.lock ? ' disabled' : '') +
            ' title="分解为 纳米尘 +' + y.dust + ' · 合金矿 +' + y.ore + ' · 星草 +' + y.herb + (it.runes && it.runes.some(Boolean) ? '（已镶嵌符文会一并销毁）' : '') + '">分解 +' + y.dust + '尘</button>' +
          '<button class="btn sm" data-act="reforge" data-uid="' + it.uid + '"' + (canRef ? '' : ' disabled') +
            ' title="重摇随机词条（消耗 纳米尘 ' + rc.dust + ' + ' + rc.gold + ' 金；保留品质/装等/强化/孔位/符文/特效）">重铸 ' + rc.dust + '尘/' + rc.gold + '金</button>' +
          fxBtn +
        '</div></div>';
    }).join('');
    var alchHtml = '<div class="sec-title">纳米工坊 · 分解 / 重铸<small>纳米 Lv ' + state.skills.alch.lv + ' · 纳米尘 ' + fmt(Math.floor(state.inv.dust)) + '</small></div>' +
      '<div class="hint">分解：把背包装备拆成 <b>纳米尘 + 合金矿 + 星草</b>（锁定装备不可分解，已镶嵌符文会一并销毁）。重铸：花纳米尘与金币重摇词条，品质 / 装等 / 强化 / 孔位 / 符文 / 特效全部保留。洗特效：史诗与传说装备可花纳米尘洗练 ⚡ 传奇特效（保底 1 条）。</div>' +
      (alchRows ? '<div class="alch-list">' + alchRows + '</div>'
        : '<div class="hint">背包里没有可分解的装备 —— 打怪掉落、锻造或开黑市补给箱后再来。</div>');

    return '<div class="sec-title">三合一 · 品质进阶<small>3 件同部位同品质 → 1 件高一档，15% 概率跳级</small></div>' + comboHtml +
      alchHtml +
      runeCraftHtml +
      runeCombineHtml +
      runeWordsHtml +
      '<div class="sec-title">装备强化<small>上限 +' + G.UP_MAX + '，每级全属性 +' + Math.round(G.UP_STEP * 100) + '%</small></div>' + upHtml +
      '<div class="hint">强化只作用于当前已装备的装备；强化等级跟着装备走，卸下再穿回来不会丢。符文在「装备」页镶嵌 / 移除；史诗与传说装备还会附带传奇特效（⚡）；3 孔传说装备镶满对应符文可激活符文之语。</div>';
  }

  /* ---------- 天赋（v2.3：每条路线新增 4 层 + 每系 5 层终极节点） ---------- */
  function talentNameById(id) {
    var t = G.TALENTS.filter(function (x) { return x.id === id; })[0];
    return t ? t.name : id;
  }
  function talentNode(t) {
    var rank = state.talents[t.id] || 0;
    var unlocked = G.talentUnlocked(state, t);
    var maxed = rank >= t.max;
    var can = unlocked && !maxed && state.hero.points > 0;
    var pips = '';
    for (var j = 0; j < t.max; j++) pips += j < rank ? '●' : '<em>○</em>';
    var tico = artById('talent_' + t.id);
    var tierLabel = t.tier === 0 ? '根' : (t.path === 'A' ? '路线 A' : t.path === 'B' ? '路线 B' : '终极') + ' · ' + t.tier + ' 层';
    var needTxt = '';
    if (!unlocked) {
      var parts = [];
      if (t.parent) parts.push('「' + talentNameById(t.parent) + '」' + t.need + ' 级');
      if (Array.isArray(t.also)) t.also.forEach(function (a) { parts.push('「' + talentNameById(a.id) + '」' + a.need + ' 级'); });
      needTxt = '需 ' + parts.join(' + ');
    }
    return '<div class="talent tnode tier-' + t.tier + ' path-' + t.path +
      (unlocked ? '' : ' locked') + (maxed ? ' maxed' : '') + (can ? ' can' : '') + '">' +
      '<div class="tn-tier">' + tierLabel + '</div>' +
      '<div class="t-name"><span>' + (tico ? '<img class="t-ico" src="' + tico.path + '" alt="">' : '') + t.name + '</span><span class="pips">' + pips + '</span></div>' +
      '<div class="t-desc">' + t.desc + '</div>' +
      '<div class="t-row"><span class="t-need">' +
        (maxed ? '已满级' : (unlocked ? '等级 ' + rank + ' / ' + t.max : needTxt)) +
        '</span><button class="btn sm' + (can ? ' primary' : '') + '" data-act="talent" data-id="' + t.id + '"' + (can ? '' : ' disabled') + '>+1</button></div>' +
      '</div>';
  }

  function tabTalent() {
    var branches = ['战', '守', '运'];
    var cols = branches.map(function (br) {
      var all = G.TALENTS.filter(function (t) { return t.branch === br; });
      var root = all.filter(function (t) { return t.tier === 0; })[0];
      var pathA = all.filter(function (t) { return t.path === 'A'; }).sort(function (a, b) { return a.tier - b.tier; });
      var pathB = all.filter(function (t) { return t.path === 'B'; }).sort(function (a, b) { return a.tier - b.tier; });
      var cap = all.filter(function (t) { return t.path === 'C'; }).sort(function (a, b) { return a.tier - b.tier; });
      return '<div class="talent-col"><h4>' + br + ' 之 道</h4>' +
        '<div class="talent-tree">' +
          '<div class="tree-root">' + talentNode(root) + '</div>' +
          '<div class="tree-split"></div>' +
          '<div class="tree-paths">' +
            '<div class="tree-path"><div class="path-label">路线 A</div>' + pathA.map(talentNode).join('<div class="tree-link"></div>') + '</div>' +
            '<div class="tree-path"><div class="path-label">路线 B</div>' + pathB.map(talentNode).join('<div class="tree-link"></div>') + '</div>' +
          '</div>' +
          (cap.length ? '<div class="tree-cap-link"></div><div class="tree-cap">' + cap.map(talentNode).join('') + '</div>' : '') +
        '</div></div>';
    }).join('');
    return '<div class="sec-title">天赋<small>每升 1 级获得 1 点 · 根 → 路线 A / B → 5 层终极（需两条路线各 2 级）· 转生重置</small>' +
      '<span class="points-badge">剩余 ' + state.hero.points + ' 点</span></div>' +
      '<div class="talent-cols">' + cols + '</div>';
  }

  /* ---------- 科技树（v2.3：转生保留的永久研究进度） ---------- */
  function techNode(t) {
    var rank = (state.tech && state.tech[t.id]) || 0;
    var unlocked = G.techUnlocked(state, t);
    var maxed = rank >= t.max;
    var cost = G.techCost(t);
    var can = unlocked && !maxed && (state.techPts || 0) >= cost;
    var pips = '';
    for (var j = 0; j < t.max; j++) pips += j < rank ? '●' : '<em>○</em>';
    var parentName = t.parent ? (G.TECH.filter(function (x) { return x.id === t.parent; })[0] || {}).name : '';
    return '<div class="talent tnode tech-node tier-' + t.tier +
      (unlocked ? '' : ' locked') + (maxed ? ' maxed' : '') + (can ? ' can' : '') + '">' +
      '<div class="tn-tier">T' + t.tier + ' · ' + t.branch + ' 学科</div>' +
      '<div class="t-name"><span>' + t.name + '</span><span class="pips">' + pips + '</span></div>' +
      '<div class="t-desc">' + t.desc + '</div>' +
      '<div class="t-row"><span class="t-need">' +
        (maxed ? '已满级' : (unlocked ? '等级 ' + rank + ' / ' + t.max : '需「' + parentName + '」' + t.need + ' 级')) +
        '</span><button class="btn sm' + (can ? ' primary' : '') + '" data-act="tech" data-id="' + t.id + '"' + (can ? '' : ' disabled') + '>' +
        (maxed ? '已满级' : '研究 · ' + cost + ' 点') + '</button></div>' +
      '</div>';
  }

  function tabTech() {
    var cols = [['战', '武装协议', '穿甲 / 暴击 / 过载强化 / 终局火力'],
                ['工', '后勤工程', '采集 / 空间扩容 / 纳米回收 / 离线续航'],
                ['渊', '深空探索', '星核 / 掉率 / 深渊祝福 / 终局属性']].map(function (b) {
      var all = G.TECH.filter(function (t) { return t.branch === b[0]; }).sort(function (a, c) { return a.tier - c.tier || (a.parent < c.parent ? -1 : 1); });
      return '<div class="tech-col"><h4>' + b[1] + '</h4>' +
        '<div class="tech-sub">' + b[2] + '</div>' +
        '<div class="tech-chain">' + all.map(techNode).join('<div class="tree-link"></div>') + '</div></div>';
    }).join('');
    var totalRanks = 0, maxRanks = 0;
    G.TECH.forEach(function (t) { totalRanks += (state.tech && state.tech[t.id]) || 0; maxRanks += t.max; });
    return '<div class="sec-title">科技树<small>转生保留 · 研究点：区域首通 +2 / 每难度每区域首领首杀 +2 / 重复首领 8% +1 / 精英 15% +1 / 深渊每层 +1 · 科技全满后可在深渊页 1:2 兑换星核</small>' +
      '<span class="points-badge">研究点 ' + fmt(state.techPts || 0) + ' · 已研究 ' + totalRanks + ' / ' + maxRanks + '</span></div>' +
      '<div class="tech-cols">' + cols + '</div>' +
      '<div class="hint">科技是跨转生的永久成长：每条学科 4 层链式解锁，后一层需要前一层达到指定等级。研究点不会因转生清空，但不会在战斗页直接显示——回到「科技」页即可继续投入。</div>';
  }

  /* ---------- 图鉴 ---------- */
  function tabCodex() {
    var zonesHtml = G.ZONES.map(function (z) {
      var mobs = z.mobs.concat([z.boss.name]);
      var cells = mobs.map(function (name) {
        var rec = state.codex.monsters[name];
        var isBoss = name === z.boss.name;
        if (!rec) return '<div class="codex-mob unknown"><span>' + (isBoss ? '☠ ' : '') + '？？？</span><b>—</b></div>';
        return '<div class="codex-mob' + (isBoss ? ' boss' : '') + '"><span>' + (isBoss ? '☠ ' : '') + name + ' <small>Lv' + rec.lvl + '</small></span><b>' + fmt(rec.kills) + '</b></div>';
      }).join('');
      return '<div class="codex-zone"><h5>' + z.name + ' · Lv ' + z.lvl + '</h5><div class="codex-grid">' + cells + '</div></div>';
    }).join('');

    var r = state.records;
    var recs = [
      ['最高等级', 'Lv ' + r.maxLevel], ['累计击杀', fmt(r.kills)], ['击败首领', fmt(r.bosses)],
      ['倒下次数', fmt(r.deaths)], ['获得装备', fmt(r.items)], ['熔解装备', fmt(r.melted || 0)], ['累计金币', fmt(r.goldEarned)],
      ['分解装备', fmt(r.salvaged || 0)], ['重铸次数', fmt(r.reforged || 0)], ['充能次数', fmt(state.shrine ? state.shrine.offers : 0)],
      ['峰值每秒伤害', fmt(r.bestDps)], ['深渊最高层', fmt(Math.max(r.abyssBest || 0, state.abyss ? state.abyss.best : 0))],
      ['游戏时长', Math.floor(r.time / 60) + ' 分钟'], ['发现图鉴', Object.keys(state.codex.monsters).length + ' 种'],
      ['发现装备', fmt(state.codex.items || 0) + ' 种']
    ].map(function (x) { return '<div class="rec"><b>' + x[1] + '</b><span>' + x[0] + '</span></div>'; }).join('');

    // v2.2 暗金图鉴
    var names = state.codex.itemNames || {};
    var gotU = 0;
    var uniqCells = G.UNIQUES.map(function (u) {
      var got = !!names[u.name];
      if (got) gotU++;
      return got
        ? '<div class="codex-mob boss uniq-got"><span>✦ ' + esc(u.name) + '</span><b>' + esc(u.desc) + '</b></div>'
        : '<div class="codex-mob unknown"><span>？？？</span><b>' + G.CRAFT_NAME[u.slot] + '</b></div>';
    }).join('');
    var uniqHtml = '<div class="sec-title">暗金图鉴<small>' + gotU + ' / ' + G.UNIQUES.length + ' 件 · 首领 4% / 精英 1.5% / 20 杀保底 / 深渊每 5 层赠送</small></div>' +
      '<div class="codex-grid uniq-grid">' + uniqCells + '</div>';

    return '<div class="sec-title">怪物图鉴<small>' + Object.keys(state.codex.monsters).length + ' / ' + (G.ZONES.reduce(function (a, z) { return a + z.mobs.length + 1; }, 0)) + ' 种</small></div>' + zonesHtml +
      uniqHtml +
      '<div class="sec-title">生涯纪录</div><div class="rec-grid">' + recs + '</div>';
  }

  /* ---------- 誓约 ---------- */
  function tabOath() {
    var h = state.hero;
    var gain = G.prestigeGain(state);
    var need = G.PRESTIGE_LEVEL;
    var ok = gain > 0;
    var bonus = '全属性 +' + (h.marks * 3) + '% · 经验 +' + (h.marks * 2) + '% · 金币 +' + (h.marks * 2) + '%';
    var markArt = artById('ui_mark');
    // v1.2 核心神殿充能：消耗材料与金币积累充能值 → 升级给永久加成（转生保留）
    var sh = state.shrine || { lv: 0, xp: 0, offers: 0 };
    var shMax = sh.lv >= G.SHRINE_MAX;
    var shNeed = G.shrineNeed(sh.lv);
    var shPct = shMax ? 100 : clampPct((sh.xp / shNeed) * 100);
    var shBonusTxt = sh.lv
      ? '全属性 +' + (sh.lv * G.SHRINE_PER.atk * 100).toFixed(1) + '% · 金币/经验 +' + (sh.lv * G.SHRINE_PER.gold * 100).toFixed(0) + '% · 掉率 +' + (sh.lv * G.SHRINE_PER.drop * 100).toFixed(1) + '%'
      : '尚未充能，核心神殿沉寂。充能可积累永久加成（转生不重置）。';
    var shTiers = G.SHRINE_TIERS.map(function (t) {
      var costOk = state.hero.gold >= t.gold && G.canPay(state, t.cost);
      var costTxt = Object.keys(t.cost).map(function (k) {
        return '<span class="' + (state.inv[k] >= t.cost[k] ? 'ok' : 'lack') + '">' + G.MATERIALS[k] + ' ' + Math.floor(state.inv[k]) + '/' + t.cost[k] + '</span>';
      }).join('') + '<span class="' + (state.hero.gold >= t.gold ? 'ok' : 'lack') + '">金币 ' + fmt(state.hero.gold) + '/' + fmt(t.gold) + '</span>';
      return '<div class="recipe"><div class="recipe-main">' +
        '<div class="r-name">' + t.name + ' <small>充能值 +' + t.xp + '</small></div>' +
        '<div class="r-cost">' + costTxt + '</div></div>' +
        '<button class="btn' + (costOk && !shMax ? ' primary' : '') + '" data-act="offer" data-t="' + t.id + '"' + (costOk && !shMax ? '' : ' disabled') + '>充能</button></div>';
    }).join('');
    var shrineHtml = '<div class="sec-title">核心神殿充能<small>永久加成 · 转生保留 · 已充能 ' + fmt(sh.offers) + ' 次</small></div>' +
      '<div class="shrine-box">' +
        '<div class="shrine-head"><span class="shrine-lv">⛩ 核心神殿 Lv ' + sh.lv + ' / ' + G.SHRINE_MAX + '</span><span class="shrine-bonus">' + shBonusTxt + '</span></div>' +
        '<div class="shrine-bar"><i style="width:' + shPct + '%"></i></div>' +
        '<div class="shrine-next">' + (shMax ? '核心神殿已满级 —— 充能之力已臻圆满。' : '距下一级还需 ' + fmt(Math.ceil(shNeed - sh.xp)) + ' 充能值（' + Math.floor(sh.xp) + ' / ' + fmt(shNeed) + '）· 升级奖励：纳米尘 + 符文 ×1') + '</div>' +
        shTiers +
      '</div>';
    // v2.6 军衔卡片：当前军衔 / 下一军衔进度 / 全阶一览
    var rk = G.rankInfo(state);
    var rankList = G.RANKS.map(function (r, i) {
      var rcls = i === rk.idx ? ' cur' : (i < rk.idx ? ' got' : '');
      return '<span class="rank-chip' + rcls + '" title="累计转生 ' + r.prestiges + ' 次">' + r.name + '</span>';
    }).join('');
    var rankHtml = '<div class="sec-title">军衔<small>按累计转生次数晋升 · 永久津贴（转生保留）</small></div>' +
      '<div class="rank-box">' +
        '<div class="rank-head"><span class="rank-badge">' + rk.name + '</span>' +
          '<span class="rank-next">' + (rk.max ? '已达最高军衔 —— 全球上将' : '下一军衔：<b>' + rk.next.name + '</b>（累计转生 ' + rk.next.prestiges + ' 次，还需 ' + rk.remain + ' 次）') + '</span></div>' +
        '<div class="rank-bar"><i style="width:' + (rk.progress * 100).toFixed(1) + '%"></i></div>' +
        '<div class="rank-bonus">当前军衔津贴：' + rk.bonusText + '　｜　累计转生 ' + h.prestiges + ' 次 · 第 ' + (rk.idx + 1) + ' / ' + G.RANKS.length + ' 阶</div>' +
        '<div class="rank-list">' + rankList + '</div>' +
      '</div>';
    return '<div class="oath-box">' +
      (markArt ? '<img class="oath-watermark" src="' + markArt.path + '" alt="">' : '') +
      '<div class="oath-mark">' + (markArt ? '<img class="oath-ico" src="' + markArt.path + '" alt="">' : '') + h.marks + ' <span style="font-size:13px;color:var(--muted)">枚誓约印记</span></div>' +
      '<div class="oath-desc">' + (h.marks ? '当前加成：' + bonus : '尚未立下誓约。') + '</div>' +
      '<div class="oath-desc" style="margin-top:8px">' +
        '重铸誓约会重置：等级、经验、金币、装备、材料（含纳米尘）、技能、天赋。<br>' +
        '保留：誓约印记、各难度独立转生计数、符文背包、核心神殿充能、深渊层数 / 星核 / 深渊祝福、暗金与装备图鉴、怪物图鉴、生涯纪录。<br>' +
        '每枚印记：全属性 +3%，经验与金币 +2%，掉率 +1%。' +
      '</div>' +
      '<div class="oath-actions">' +
        '<button class="btn' + (ok ? ' primary' : '') + '" data-act="prestige-open"' + (ok ? '' : ' disabled') + '>' +
          (ok ? '重铸誓约 · 获得 ' + gain + ' 枚印记' : '需要 Lv ' + need + '（当前 Lv ' + h.level + '）') +
        '</button>' +
      '</div>' +
      (function () {
        // v2.5 转生时机提示：本次可得印记 ≥ 上次 且 当前难度仍有未通关区域
        var clCur = (state.clears && state.clears[state.difficulty]) || {};
        var un = 0;
        for (var zi = 0; zi < G.ZONES.length; zi++) if (!clCur[zi]) un++;
        var lastG = state.lastPrestigeGain || 0;
        if (ok && un > 0 && gain >= lastG) {
          return '<div class="hint" style="border-left:2px solid var(--gold);padding-left:10px">提示：当前难度还有 ' + un + ' 个区域未通关——现在转生会重置进度，但可获得 ' + gain + ' 枚印记（不少于上次 ' + lastG + ' 枚），且当前难度转生计数 +1。</div>';
        }
        return '';
      })() +
      '</div>' +
      rankHtml +
      shrineHtml +
      '<div class="sec-title">原型说明</div>' +
      '<div class="oath-desc">这是一份玩法骨架的验证版本：3 职业（铁卫被动「重装壁垒」）· 3 张大地图 18 个区域 · 4 档难度（普通 / 困难 / 炼狱 / 梦魇，关卡墙随难度递增）+ 威胁等级 0~10 · 精英怪 · 5 条技能线（伐木 / 采矿 / 采药 / 锻造 / 纳米）· 8 个装备部位 5 档品质 · 10 件暗金独特装备 · 14 条传奇特效 · 8 条符文之语 · 符文合成 · 32 节点天赋树 · 13 节点科技树 · 纳米工坊与核心神殿充能 · 主动技能「过载」· 限时异常信号事件 · 深渊裂隙无尽层数 · 转生循环 · 离线收益。<br>' +
      '所有数值都在 <b>src/core.js</b> 的常量表里，改表即可调平衡。</div>' +
      '<div class="sec-title">存档</div>' +
      '<div class="oath-desc">进度保存在本机浏览器 localStorage。换浏览器/清缓存前，先导出一段存档文本；新环境里用「导入存档」粘贴即可恢复。</div>' +
      '<div class="oath-actions"><button class="btn" data-act="export-save">导出存档</button>' +
      '<button class="btn" data-act="import-save">导入存档</button></div>' +
      '<div class="sec-title">危险区域</div>' +
      '<div class="oath-actions"><button class="btn danger" data-act="reset-open">删除存档，重新开始</button></div>';
  }

  /* ---------------------------------- 开箱互动 ---------------------------------- */
  /* 黑市补给箱开出好装备时弹出战利品横幅（r≥2 稀有以上有强闪光），4.2 秒后自动淡出 */

  function renderChestFx() {
    var el = $('chestFx');
    if (!el) return;
    if (!chestFx || !state) { el.className = 'chest-fx hidden'; return; }
    var age = Date.now() - chestFx.t;
    if (age > 4200) { chestFx = null; el.className = 'chest-fx hidden'; el.innerHTML = ''; return; }
    if (el.dataset.rarity === String(chestFx.rarity)) return; // 同一次开箱不重建 DOM（保住入场动画）
    el.dataset.rarity = String(chestFx.rarity);
    var it = chestFx.item, r = it.r;
    var R = G.RARITIES[r];
    var art = artById('eq_' + it.slot + '_' + itemBaseIndex(it) + '_r' + r);
    var icon = art ? '<img src="' + art.path + '" alt="">' : '<span>' + (SLOT_ICON[it.slot] || '✦') + '</span>';
    var statLine = Object.keys(it.stats).map(function (k) {
      return (G.STAT_LABEL[k] || k) + ' +' + (G.STAT_PCT[k] ? (it.stats[k] * 100).toFixed(1) + '%' : it.stats[k]);
    }).join(' · ');
    var where = state.gear[it.slot] && state.gear[it.slot].uid === it.uid ? '已自动装备' : '已放入背包';
    var grade = r >= 4 ? 'legend' : r >= 3 ? 'epic' : r >= 2 ? 'rare' : 'common';
    el.className = 'chest-fx r' + r + ' ' + grade;
    el.innerHTML =
      '<div class="cfx-rays"></div>' +
      '<div class="cfx-card">' +
        '<div class="cfx-kicker">' + (r >= 3 ? '✦ 稀有发现 ✦' : '黑市补给箱') + '</div>' +
        '<div class="cfx-icon">' + icon + '</div>' +
        '<div class="cfx-rarity" style="color:' + R.color + '">' + R.name + '</div>' +
        '<div class="cfx-name" style="color:' + R.color + '">' + esc(it.name) + '</div>' +
        '<div class="cfx-stats">' + esc(statLine) + '</div>' +
        '<div class="cfx-foot">' + where + ' · 评分 ' + Math.round(it.score) + '</div>' +
      '</div>';
    setTimeout(function () { if (chestFx && chestFx.item === it) { chestFx = null; el.className = 'chest-fx hidden'; el.innerHTML = ''; if (el.dataset) delete el.dataset.rarity; } }, 4300);
  }

  function itemBaseIndex(it) {
    // 根据装备名匹配 ITEM_NAMES 中的基型序号（1-based），找不到回退 1
    var names = G.ITEM_NAMES[it.slot] || [];
    for (var i = 0; i < names.length; i++) {
      if (it.name.indexOf(names[i]) >= 0) return i + 1;
    }
    return 1;
  }

  /* v2.2 战利品横幅：史诗以上 / 暗金 / 新图鉴掉落时从顶部滑入，逐条展示 3 秒 */
  function lootIcon(e) {
    if (e.unique && G.UNIQUE_MAP[e.unique]) return artById('eq_' + e.slot + '_' + G.UNIQUE_MAP[e.unique].base + '_r4');
    return artById('eq_' + e.slot + '_' + itemBaseIndex({ slot: e.slot, name: e.name }) + '_r' + e.r);
  }
  function showLootFx(el, e) {
    var R = G.RARITIES[e.r];
    var art = lootIcon(e);
    var icon = art ? '<img src="' + art.path + '" alt="">' : '<span>' + (SLOT_ICON[e.slot] || '✦') + '</span>';
    var srcLabel = e.source === 'craft' ? '锻造' : (e.source === 'combine' ? '合成' : '掉落');
    var up = Math.max(0, Math.floor(e.upgrade || 0));
    var kicker = e.unique ? '✦ 暗金' + srcLabel + ' ✦' : (e.r >= 4 ? '✦ 传说' + srcLabel + ' ✦' : (e.r >= 3 ? '✦ 史诗' + srcLabel + ' ✦' : '✦ ' + srcLabel + ' ✦'));
    var tags = (e.fx || []).map(function (id) {
      var f = G.ITEM_FX_MAP[id];
      return f ? '<span class="fx-tag" style="border-color:' + f.color + ';color:' + f.color + '">⚡ ' + f.name + '</span>' : '';
    }).join('');
    var grade = e.unique ? 'unique' : (e.r >= 4 ? 'legend' : (e.r >= 3 ? 'epic' : 'common'));
    el.className = 'loot-fx r' + e.r + ' ' + grade + (up > 0 ? ' upgraded' : '');
    el.innerHTML = '<div class="loot-ico">' + icon + '</div>' +
      '<div class="loot-body">' +
        '<div class="loot-kicker">' + kicker + (e.isNew ? '<span class="loot-new">新图鉴</span>' : '') + (up > 0 ? '<span class="loot-up">▲ 强于当前 +' + up + '</span>' : '') + '</div>' +
        '<div class="loot-name" style="color:' + R.color + '">' + esc(e.name) + '</div>' +
        '<div class="loot-meta">' + srcLabel + ' · ' + G.CRAFT_NAME[e.slot] + ' · i' + e.ilvl + ' · ' + R.name + ' · ' + (e.where === 'equip' ? '已自动装备' : '已放入背包') + '</div>' +
        (tags ? '<div class="fx-tags">' + tags + '</div>' : '') +
      '</div>';
  }
  function renderLootFx() {
    var el = $('lootFx');
    if (!el) return;
    if (!state) { el.className = 'loot-fx hidden'; return; }
    // 消费 lootFeed 中尚未展示的新条目
    if (Array.isArray(state.lootFeed) && state.lootFeed.length) {
      for (var i = 0; i < state.lootFeed.length; i++) {
        var e = state.lootFeed[i];
        if (e.seq > lootSeen) {
          lootSeen = e.seq;
          if (e.unique || e.r >= 3 || (e.isNew && e.r >= 2) || (e.upgrade || 0) > 0) {
            lootQueue.push(e);
            if (lootQueue.length > 4) lootQueue.shift();
          }
        }
      }
    }
    if (typeof state.lootSeq === 'number' && state.lootSeq > lootSeen) lootSeen = state.lootSeq;
    if (!lootCur && lootQueue.length) {
      lootCur = lootQueue.shift();
      lootCur.t = Date.now();
      showLootFx(el, lootCur);
    }
    if (lootCur) {
      if (Date.now() - lootCur.t > 2400) {
        lootCur = null;
        el.className = 'loot-fx hidden';
        el.innerHTML = '';
        if (lootQueue.length) {
          lootCur = lootQueue.shift();
          lootCur.t = Date.now();
          showLootFx(el, lootCur);
        }
      }
    } else if (el.className.indexOf('hidden') < 0) {
      el.className = 'loot-fx hidden';
    }
  }

  /* ---------------------------------- 弹窗 ---------------------------------- */

  function renderModal() {
    var el = $('modal');
    if (!modal) { el.className = 'modal hidden'; el.innerHTML = ''; return; }
    el.className = 'modal';
    var box = '';

    if (modal.type === 'class') {
      box = '<div class="modal-box">' +
        '<div class="modal-title">选择你的出身</div>' +
        '<div class="modal-sub">铁誓协议已激活，无名机师总得选一条路走。三条路线都能通关，只是火力配置不同。</div>' +
        '<div class="cls-grid">' + ['warrior', 'mage', 'ranger'].map(function (id) {
          var c = G.CLASSES[id];
          var bars = '生命 ' + (c.hp >= 1.2 ? '高' : c.hp >= 1 ? '中' : '低') + ' · 攻击 ' + (c.atk >= 1.2 ? '高' : c.atk >= 1 ? '中' : '低') +
            ' · 护甲 ' + (c.def >= 1.2 ? '高' : c.def >= 1 ? '中' : '低');
          var pa = artById('char_' + id + '_portrait');
          return '<button class="cls-card" data-act="pick-class" data-cls="' + id + '">' +
            '<div class="cls-portrait">' + (pa ? '<img src="' + pa.path + '" alt="">' : '<div class="cls-glyph">' + c.glyph + '</div>') + '</div>' +
            '<div class="cls-name">' + c.name + '</div>' +
            '<div class="cls-tag">' + c.tag + '</div>' +
            '<div class="cls-desc">' + c.desc + '</div>' +
            '<div class="cls-stats">' + bars + '</div>' +
            '</button>';
        }).join('') + '</div></div>';
    } else if (modal.type === 'offline') {
      var b = modal.before, a = modal.after;
      var hh = Math.floor(modal.elapsed / 3600), mm = Math.floor((modal.elapsed % 3600) / 60);
      var usedH = Math.floor(modal.used / 3600), usedM = Math.floor((modal.used % 3600) / 60);
      var rows = [
        ['等级', 'Lv ' + b.level + (a.level > b.level ? ' → Lv ' + a.level : '')],
        ['击杀敌人', '+' + fmt(a.kills - b.kills)],
        ['击败首领', '+' + fmt(a.bosses - b.bosses)],
        ['金币收入', '+' + fmt(a.gold - b.gold)],
        ['获得装备', '+' + fmt(a.items - b.items)],
        ['纤维木', '+' + fmt(Math.floor(a.inv.wood - b.inv.wood))],
        ['合金矿', '+' + fmt(Math.floor(a.inv.ore - b.inv.ore))],
        ['星草', '+' + fmt(Math.floor(a.inv.herb - b.inv.herb))],
        ['修复液', '+' + fmt(Math.floor(a.inv.potion - b.inv.potion))]
      ];
      if (a.deaths > b.deaths) rows.push(['倒下', fmt(a.deaths - b.deaths) + ' 次']);
      box = '<div class="modal-box sm">' +
        '<div class="modal-title">离线归来</div>' +
        '<div class="modal-sub">你离开了 ' + (hh ? hh + ' 小时 ' : '') + mm + ' 分钟' + (modal.used < modal.elapsed - 60 ? '，其中 ' + (usedH ? usedH + ' 小时 ' : '') + usedM + ' 分钟计入收益（离线上限 8 小时）' : '，这段时间的冒险成果如下') + '。</div>' +
        '<ul class="off-list">' + rows.map(function (r) { return '<li><span>' + r[0] + '</span><b>' + r[1] + '</b></li>'; }).join('') + '</ul>' +
        '<div class="modal-actions"><button class="btn primary" data-act="close-modal">继续冒险</button></div>' +
        '</div>';
    } else if (modal.type === 'confirm') {
      box = '<div class="modal-box sm">' +
        '<div class="modal-title">' + modal.title + '</div>' +
        '<div class="modal-sub">' + modal.body + '</div>' +
        '<div class="modal-actions"><button class="btn" data-act="close-modal">再想想</button>' +
        '<button class="btn ' + (modal.danger ? 'danger' : 'primary') + '" data-act="modal-ok">' + modal.okText + '</button></div>' +
        '</div>';
    } else if (modal.type === 'export') {
      box = '<div class="modal-box sm">' +
        '<div class="modal-title">导出存档</div>' +
        '<div class="modal-sub">复制下面这段文本妥善保存；换浏览器 / 清缓存后，在「誓约 → 导入存档」粘贴即可恢复。</div>' +
        '<textarea id="exportText" class="save-area" readonly>' + esc(modal.text) + '</textarea>' +
        '<div class="modal-actions"><button class="btn" data-act="close-modal">关闭</button>' +
        '<button class="btn primary" data-act="copy-save">复制</button></div>' +
        '</div>';
    } else if (modal.type === 'import') {
      box = '<div class="modal-box sm">' +
        '<div class="modal-title">导入存档</div>' +
        '<div class="modal-sub">粘贴之前导出的存档文本，导入后当前进度会被覆盖。</div>' +
        '<textarea id="importText" class="save-area" placeholder="在此粘贴存档文本…">' + esc(modal.text || '') + '</textarea>' +
        (modal.err ? '<div class="save-err">' + esc(modal.err) + '</div>' : '') +
        '<div class="modal-actions"><button class="btn" data-act="close-modal">取消</button>' +
        '<button class="btn primary" data-act="import-ok">导入并覆盖</button></div>' +
        '</div>';
    }

    el.innerHTML = box;
  }

  /* ---------------------------------- 交互 ---------------------------------- */

  function handle(act, el) {
    if (!state && act !== 'pick-class') return;
    switch (act) {
      case 'tab': tab = el.getAttribute('data-tab'); break;
      case 'gear-filter':
        gearFilter = el.getAttribute('data-f') || 'all';
        if (gearFilter !== 'all') gearSlot = gearFilter;
        break;
      case 'slot-pick':
        var picked = el.getAttribute('data-slot');
        if (SLOT_LABEL[picked]) {
          gearSlot = picked;
          gearFilter = picked;
        }
        break;
      case 'zone': G.setZone(state, Number(el.getAttribute('data-i'))); break;
      case 'realm':
        var rid = el.getAttribute('data-r');
        var realm = G.REALMS.filter(function (r) { return r.id === rid; })[0];
        if (realm) {
          var target = -1;
          // 优先留在当前区域（若属于该 realm），否则跳到该 realm 第一个已解锁区域
          if (G.realmOf(state.activity.zone).id === rid) target = state.activity.zone;
          else realm.zones.some(function (i) { if (state.hero.level >= G.ZONES[i].req) { target = i; return true; } return false; });
          if (target >= 0) G.setZone(state, target);
          else { modal = { type: 'confirm', title: realm.name, body: realm.desc + '<br><br>尚未达到进入条件（需 Lv ' + G.ZONES[realm.zones[0]].req + '）。', okText: '知道了', danger: false, hideCancel: true }; }
        }
        break;
      case 'difficulty': G.setDifficulty(state, el.getAttribute('data-d')); break;
      case 'threat':
        G.setThreat(state, (state.threat || 0) + Number(el.getAttribute('data-d')));
        break;
      case 'overload': G.useOverload(state); break;
      case 'event-choice': G.resolveEvent(state, Number(el.getAttribute('data-i'))); break;
      case 'abyss-enter':
        if (G.enterAbyss(state)) tab = 'fight';
        break;
      case 'abyss-exit': G.exitAbyss(state); break;
      case 'abyss-bless': G.buyAbyssBless(state, el.getAttribute('data-k')); break;
      case 'gold-to-cores': G.buyGoldCore(state); break;
      case 'tech-to-cores': G.techToCores(state); break;
      case 'rune-combine': G.combineRunes(state, Number(el.getAttribute('data-r'))); break;
      case 'rune-combine-all': G.combineAllRunes(state); break;
      case 'rune-to-gear':
        var rslot = -1;
        for (var ri2 = 0; ri2 < G.SLOTS.length; ri2++) {
          var sit = state.gear[G.SLOTS[ri2]];
          if (sit && sit.sockets > 0 && sit.runes && sit.runes.indexOf(null) >= 0) { rslot = G.SLOTS[ri2]; break; }
        }
        if (rslot < 0) { for (var ri3 = 0; ri3 < G.SLOTS.length; ri3++) if (state.gear[G.SLOTS[ri3]]) { rslot = G.SLOTS[ri3]; break; } }
        if (rslot >= 0) { gearSlot = rslot; gearFilter = rslot; }
        tab = 'gear';
        break;
      case 'gather': G.setGather(state, el.getAttribute('data-k')); break;
      case 'craft': G.craft(state, el.getAttribute('data-slot')); break;
      case 'alch': G.alch(state); break;
      case 'chest':
        var got = G.buyChest(state);
        if (got) chestFx = { item: got, t: Date.now(), rarity: got.r };
        break;
      case 'buy': G.buy(state, el.getAttribute('data-k')); break;
      case 'equip-bag':
        var eqIt = state.bag.filter(function (x) { return x.uid === Number(el.getAttribute('data-uid')); })[0];
        if (eqIt) { gearSlot = eqIt.slot; gearFilter = eqIt.slot; }
        G.equipFromBag(state, Number(el.getAttribute('data-uid')));
        break;
      case 'unequip': G.unequipSlot(state, el.getAttribute('data-slot')); break;
      case 'melt-bag': G.meltFromBag(state, Number(el.getAttribute('data-uid'))); break;
      case 'melt-all':
        var nUnlocked = state.bag.filter(function (x) { return !x.lock; }).length;
        if (nUnlocked > 0) {
          modal = {
            type: 'confirm', title: '全部熔解',
            body: '将熔解背包里全部 ' + nUnlocked + ' 件未锁定装备，换成金币（锁定装备保留）。此操作不可撤销，确定吗？',
            okText: '全部熔解', danger: true, op: 'melt-all'
          };
        }
        break;
      case 'melt-worse': G.meltBagBy(state, 'worse'); break;
      case 'combine': G.combine(state, el.getAttribute('data-slot'), Number(el.getAttribute('data-r'))); break;
      case 'upgrade': G.upgradeEquipped(state, el.getAttribute('data-slot')); break;
      case 'craft-rune': G.craftRune(state); break;
      case 'rune-in':
        var rIt = state.gear[gearSlot];
        if (rIt) G.socketRune(state, rIt.uid, Number(el.getAttribute('data-rid')));
        break;
      case 'rune-out': G.unsocketRune(state, Number(el.getAttribute('data-uid')), Number(el.getAttribute('data-pi'))); break;
      case 'rune-melt': G.meltRune(state, Number(el.getAttribute('data-rid'))); break;
      case 'lock-bag': G.toggleLock(state, Number(el.getAttribute('data-uid'))); break;
      case 'talent': G.buyTalent(state, el.getAttribute('data-id')); break;
      case 'tech': G.buyTech(state, el.getAttribute('data-id')); break;
      case 'toggle':
        var k = el.getAttribute('data-k');
        state[k] = !state[k];
        // 打开自动推进时立即跳到当前应去区域，不必等下次升级
        if (k === 'autoAdvance' && state.autoAdvance) G.autoAdvanceZone(state);
        if (k === 'autoCombine' && state.autoCombine) G.autoCombineTick(state);
        if (k === 'autoRuneCombine' && state.autoRuneCombine) G.autoRuneCombineTick(state);
        if (k === 'autoBuyPot' && state.autoBuyPot) G.autoBuyPotTick(state);
        break;
      case 'cycle-melt':
        state.autoMeltR = ((state.autoMeltR || 0) + 1) % G.AUTO_MELT_LABELS.length;
        if (!state.autoMelt) state.autoMelt = true;
        break;
      case 'salvage': G.salvageFromBag(state, Number(el.getAttribute('data-uid'))); break;
      case 'reforge': G.reforgeItem(state, Number(el.getAttribute('data-uid'))); break;
      case 'reroll-fx': G.rerollFx(state, Number(el.getAttribute('data-uid'))); break;
      case 'offer': G.offerShrine(state, el.getAttribute('data-t')); break;
      case 'speed':
        var v = Number(el.getAttribute('data-v'));
        speedIdx = SPEEDS.indexOf(v) >= 0 ? SPEEDS.indexOf(v) : 0;
        saveMiniPref();
        break;
      case 'mini-open':
        miniMode = true;
        closePopup(); closePip();
        saveMiniPref();
        break;
      case 'mini-exit':
        miniMode = false;
        saveMiniPref();
        break;
      case 'mini-pip':
        openPip();
        saveMiniPref();
        break;
      case 'mini-tab':
        miniTab = el.getAttribute('data-t') === 'gear' ? 'gear' : 'fight';
        saveMiniPref();
        break;
      case 'mini-zoom':
        closePip(); closePopup();
        miniMode = false;
        saveMiniPref();
        try { window.focus(); } catch (e) {}
        break;
      case 'mini-close':
        closePip(); closePopup();
        break;
      case 'prestige-open': {
        // v2.6 军衔晋升预告
        var rkNow = G.rankInfo(state);
        var rkNext = G.rankInfo({ hero: { prestiges: state.hero.prestiges + 1 } });
        var rankTxt = rkNext.idx > rkNow.idx ? '；转生后军衔晋升：' + rkNow.name + ' → ' + rkNext.name + '（津贴 ' + rkNext.bonusText + '）' : '';
        modal = {
          type: 'confirm', title: '重铸誓约',
          body: '将重置等级、装备、材料、技能与天赋，获得 ' + G.prestigeGain(state) + ' 枚誓约印记（当前难度「' + G.difficultyInfo(state.difficulty).name + '」转生计数 +1）' + rankTxt + '。图鉴、纪录与深渊层数 / 星核 / 祝福保留。确定吗？',
          okText: '重铸', danger: false, op: 'prestige'
        };
        break;
      }
      case 'reset-open':
        modal = {
          type: 'confirm', title: '删除存档',
          body: '所有进度（包括誓约印记与图鉴）将被永久删除。确定要从零开始吗？',
          okText: '删除并重来', danger: true, op: 'reset'
        };
        break;
      case 'modal-ok':
        if (modal && modal.op === 'prestige') { G.prestige(state); modal = null; tab = 'fight'; }
        else if (modal && modal.op === 'melt-all') { G.meltBagBy(state, 'all'); modal = null; }
        else if (modal && modal.op === 'reset') {
          try { localStorage.removeItem(SAVE_KEY); } catch (e) {}
          closePip(); closePopup();
          miniMode = false; saveMiniPref();
          state = null; modal = { type: 'class' };
        }
        break;
      case 'close-modal': modal = null; break;
      case 'export-save':
        modal = { type: 'export', text: encodeSave() };
        break;
      case 'import-save':
        modal = { type: 'import', text: '' };
        break;
      case 'copy-save':
        var ta = $('exportText');
        if (ta) {
          ta.focus(); ta.select();
          var copied = false;
          try { copied = document.execCommand('copy'); } catch (e) { copied = false; }
          if (!copied && navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(ta.value).catch(function () {});
          }
        }
        break;
      case 'import-ok':
        var raw = $('importText') ? $('importText').value : '';
        var imported = decodeSave(raw);
        if (!imported) {
          modal = { type: 'import', text: raw, err: '存档文本无效：请确认完整复制了导出的内容。' };
          render();
          return;
        }
        state = imported;
        simAcc = 0;
        lootSeen = state.lootSeq || 0; lootQueue = []; lootCur = null;
        modal = null; tab = 'fight';
        save();
        break;
      case 'pick-class':
        state = G.newGame(el.getAttribute('data-cls'));
        lootSeen = 0; lootQueue = []; lootCur = null;
        modal = null; tab = 'fight'; save();
        break;
    }
    render();
    if (act !== 'tab' && act !== 'speed' && act !== 'gear-filter' && act !== 'slot-pick' && act !== 'mini-tab') save();
  }

  bindDoc(document);

  /* ---------------------------------- 主循环 ---------------------------------- */

  /* 主循环（主页面 rAF 与小窗 rAF 共用；多路同时驱动时按真实时间差推进，不会重复计时） */
  function pump() {
    var now = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
    if (!meta.lastPump) meta.lastPump = now;
    var dt = Math.max(0, Math.min(0.5, (now - meta.lastPump) / 1000));
    meta.lastPump = now;
    if (state && !modal && !paused) stepSim(dt * SPEEDS[speedIdx]);
    if (now - meta.lastRender > 170) {
      meta.lastRender = now;
      // 弹窗打开时状态暂停，不需要周期重绘（也避免滚动位置/输入框被重置）
      if (!modal) render();
    }
    if (state && now - lastSave > 8000) save();
  }

  function frame() {
    pump();
    window.requestAnimationFrame(frame);
  }

  function init() {
    window.addEventListener('error', function (e) { window.__lastError = (e.message || '') + ' @ ' + (e.filename || '') + ':' + (e.lineno || ''); });
    boot();
    window.addEventListener('beforeunload', save);
    // 切到后台：存档并记下时间；回到前台：只补「小窗循环没有推进到」的那部分时长（45 秒内静默快进，超过弹结算）
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) { save(); hiddenAt = Date.now(); hiddenGameAt = state ? state.records.time : 0; return; }
      meta.lastPump = 0; simAcc = 0;
      if (!state || !hiddenAt) return;
      var away = (Date.now() - hiddenAt) / 1000;
      var done = Math.max(0, state.records.time - hiddenGameAt); // 后台期间由小窗 rAF 推进的游戏时间
      hiddenAt = 0;
      var remain = away - done;
      if (modal || remain <= 1) { render(); return; }
      if (remain > 45) applyOffline(remain);
      else G.advance(state, remain, true);
      render();
    });
    window.addEventListener('resize', function () { if (state && !modal) render(); });
    render();
    window.requestAnimationFrame(frame);
    window.__oath = {
      version: VERSION,
      get state() { return state; },
      G: G, save: save, encodeSave: encodeSave, decodeSave: decodeSave, render: render,
      get miniMode() { return miniMode; },
      get gearSlot() { return gearSlot; },
      get gearFilter() { return gearFilter; },
      get chestFx() { return chestFx; },
      get miniTab() { return miniTab; },
      get pipOpen() { return !!pip; },
      get popupOpen() { return !!popup; },
      openMini: function () { miniMode = true; saveMiniPref(); render(); },
      exitMini: function () { miniMode = false; saveMiniPref(); render(); },
      openPip: function () { openPip(); },
      simulateOffline: function (sec) { applyOffline(sec); render(); },
      pause: function (v) { paused = !!v; meta.lastPump = 0; },
      clearLootFx: function () {
        lootQueue = []; lootCur = null; lootSeen = state ? (state.lootSeq || 0) : 0;
        var el = $('lootFx'); if (el) { el.className = 'loot-fx hidden'; el.innerHTML = ''; }
      }
    };
  }

  init();
})();
