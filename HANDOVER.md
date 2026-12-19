# 铁誓 · 挂机编年史 — 接手文档（v2.7）

> 交接对象：Hermes 的 v0.2 原型 → WorkBuddy 接手维护（v0.3 审计修复 → v0.4 桌面挂机 UI / 战斗舞台 / 装备界面 → v0.5 装备 8 部位 + 英雄卡修复 + 55 张新素材 → v0.6 三大地图 / 难度 / 关卡墙 / 开箱互动）
> 交接日期：2026-12-18　｜　项目目录：`C:\Users\waoo1\oathlands`

---

## 1. 一句话现状

原型是完整可玩的：3 职业、18 区域 / 3 大地图（72 小怪 + 18 首领）、5 条生活技能线、背包 / 装备（8 部位）/ 三合一 / 强化、32 节点分支天赋树（含 5 层终极节点）、13 节点科技树、25 级转生、4 档难度、BOSS 关卡墙、8 小时离线结算、318 张美术资产、深空蓝青响应式界面。
v0.3 完成 **代码审计 → 7 项缺陷修复 → 存档 v2 迁移 → 存档导出导入 → 职业特效接线 → 自动化测试 + 打包**；v0.4 按用户要求完成 **桌面右下角挂机小窗（页面内迷你模式 + Document PiP 置顶小窗 + 回退弹窗）→ 战斗舞台左右分槽修复人物重叠 → 装备界面与装备库 → 用 MOSS-FET V10 新生成 13 张素材（区域战斗舞台背景 / 页签图标 / 空装备位徽记 / 誓约印记）并接入界面**。v1.1 按用户要求**借鉴《塔斯克巴英雄》重做装备系统**：装备按品质带符文孔（稀有 1 / 史诗 2 / 传说 3）→ 10 种符文镶嵌/移除/熔解/打造 → 史诗·传说带 9 种 ⚡传奇特效 → 背包装备锁定防熔解 → 三合一 15% 跳级。v1.2 按用户要求**继续借鉴《塔斯克巴英雄》**：新增炼金工坊（分解→炼金尘/矿石/草药、重铸基础属性、洗传奇特效）→ 神龛供奉（三档供奉累积供奉值升级，永久加成且转生保留，满级 Lv20）→ 自动化策略（熔解品质阈值 4 档循环、自动三合一、自动补药到 8 瓶），战斗页开关区 4 → 7 按钮。v2.0 按用户确认**全量重做美术**：MOSS-PaxSinica V3（12 步）重出全部 318 张素材，近未来科幻机甲 × 外星人、电影级写实概念设计、深蓝灰科技底（取代品红底），取消像素化、rembg 抠底 + 平滑缩放；UI 主题同步改为深空蓝青（玩法与数值不变）。v2.2 按用户要求（「加娱乐性和难度设置、流程有点短、装备和镶嵌系统不完善、爆装备没新鲜感」「背包系统好像有问题，要能看见具体有多少东西，背包太小」）完成一次大版本：第 4 档难度**梦魇** + **威胁等级 0~10** + **精英怪**；**10 件暗金独特装备** + 5 条新传奇特效 + 首领/精英必掉与保底（20 杀暗金 / 5 杀史诗+）+ **战利品横幅** + 暗金图鉴；**8 条符文之语** + **符文合成** + 符文之语列表；主动技能**过载** + 限时**异常信号事件**（4 种）；终局无尽模式**深渊裂隙**（层数 / 星核 / 深渊祝福，转生保留）；**背包 24 → 48 格** + 背包总览（装备/符文/材料分项计数）+ 符文背包进背包页 + 满包警告 + 全部熔解二次确认。v2.3 按用户要求（「天赋树多加天赋，再加上科技树，深渊爬塔不封顶，看看卖多少钱合适、能不能放 Steam 卖」）完成：**天赋树 22 → 32 节点**（每条路线新增第 4 层 + 每系 5 层终极节点，需 A/B 路线各 2 级）；新增「**科技**」页签与 `TECH` 13 节点三学科（武装协议 / 后勤工程 / 深空探索），研究点由首领 / 首通 / 精英 / 深渊产出，科技等级与研究点**转生保留**；深渊明确**层数无上限**并新增每 10 层里程碑星核与「∞ 层数无上限」标识；新增 `STEAM.md`（Steam 上架流程、费用、定价建议与改造清单）。v2.4 按用户要求（「符文背包也有问题，可以自动合成」）完成：符文背包**按品质分组** + 容量条 + 满包警告 + 每卡显示熔解金币与「去镶嵌 →」自动选中空孔部位；新增**自动符文合成**开关（默认开启，每 tick 自动 3 合 1 级联，满包先合成腾位，仍满才熔解金币）与**一键合成**按钮（战斗 / 背包 / 合成 / 装备页均有入口）。v2.5 按用户批准的设计文档 `DESIGN.md` 第 3 节实施**平衡补丁**（不改玩法框架、不改存档结构）：① 难度关卡墙改为**每档难度独立累计转生**并递增（`prestigeByDiff` + `DIFF_WALL` 等级 +10/+25/+40、转生 +1/+2/+3、战力 ×1.8/×3.2/×5.5）；② 科技树按层成本 3/6/10/16（总 317），研究点改为区域首通 +2 / 每难度首领首杀 +2 / 重复首领 8% +1 / 精英 15% +1 / 深渊每层 +1，并新增研究点 1:2 兑换星核；③ 首领改为**每清 10 波**出现（`BOSS_WAVES` + `combat.waveDone` 修群攻多杀多计）；④ 金币经济重做（系数 1.6、首领 3~8 倍、强化/开箱/重铸/洗练/符文打造与合成涨价、新增金币熔铸星核 `3,000×1.18^n` 每次转生 20 次）；⑤ 三职业重调 + 铁卫被动「重装壁垒」+ 怪物攻击 8.4·L^1.22；⑥ `autoAdvanceZone` 优先未通关且墙达标的区域并在首通后触发；⑦ 关卡墙战力 ×1.35、天赋 142→138、25 首领必掉传说、转生时机提示。审计工具 `test/balance_audit.js` 同步并修正 bot，实测输出 `art/preview/balance_audit_v25.txt`（验收对照见 `DESIGN.md` 末尾「v2.5 实施状态」）。v2.6 按用户要求（「配图有点太差了，重新生成人物配图，描述详细点，然后用本机 OLLAMA 检查；加入军衔系统，比如转生到多少级别就升军衔，从列兵开始，到全球上将等等」）完成：① **6 张角色配图全部重做**——提示词重写为每张约 150–200 字细节描述（年龄 / 面孔 / 头盔面甲 / 装甲配色 / 发光核心 / 武器 / 姿态 / 构图），新增 `NEG_CHAR` 负向词（排除多人、怪物、野兽、坐骑、残影、剪影、背景建筑、火焰背景等）与 `CHAR_TAIL_P/B` 收尾（立绘半身胸像 / 战斗全身完整入画、单人独占画面中央），6 条 `character` 资产换新 seed，`art/build_manifest.js` 的 `CLASS_EN / CHAR_SEED / NEG_CHAR / CHAR_TAIL_*` 同步；ComfyUI（MOSS-PaxSinica V3，12 步）重新出图 → `art/raw/char_*.png` → `postprocess.py`（rembg 抠底 + 平滑缩放）→ `assets/characters/*.png`（384²）；新增 `art/ollama_check.py` 用本机 OLLAMA 视觉模型（`huihui_ai/qwen3-vl-abliterated:4b`）逐张质检（成品 `art/preview/ollama_check_v26_final.txt`、原图 `art/preview/ollama_check_v26_raw.txt`）；② **军衔系统**：`RANKS` 20 阶（列兵 → 上等兵 → 下士 → 中士 → 上士 → 军士长 → 少尉 → 中尉 → 上尉 → 少校 → 中校 → 上校 → 准将 → 少将 → 中将 → 上将 → 大将 → 元帅 → 大元帅 → 全球上将，按累计转生次数 0 / 1 / 3 / 6 / 10 / 15 / 21 / 28 / 36 / 45 / 55 / 66 / 78 / 91 / 105 / 120 / 136 / 153 / 171 / 190 晋升），`rankIndex / rankInfo`，每阶津贴 金币 +2% / 经验 +1.5% / 掉率 +0.5%（不加主属性、不影响战力与关卡墙）；顶栏 chip、英雄面板徽章、誓约页军衔卡片（进度条 + 20 阶列表）、转生弹窗晋升预告、转生晋升日志；旧档按 `hero.prestiges` 直接推导无需迁移。v2.7 按用户要求（「锻造出高于自身的，或者合成出高于自身的也高亮提示」）完成：锻造 / 三合一合成产出的装备若评分高于当前已装备，与掉落好装备一样弹高亮横幅——`pushLoot` 新增 `upgrade`（评分差）与 `source`（`drop`/`craft`/`combine`）字段；`equipOrMelt` 在替换装备前算差值并写「▲ 强于当前 +N」日志；`combine` 主动 `pushLoot`；横幅消费条件加 `upgrade > 0`，显示来源标签 + 绿色升级徽章 + 绿色描边；日志行 `.k-upgrade` 高亮；弱于当前装备不误报。当前产物为 `oathlands.html`（v2.7）与 `dist/oathlands-v2.7.zip`；历史快照在 `backup/v0.2/` … `backup/v1.2/`、`backup/v2.0/`、`backup/v2.1/`、`backup/v2.2/`、`backup/v2.3/`、`backup/v2.4/`、`backup/v2.5/`、`backup/v2.6/`、`backup/v2.7/`。

---

## 2. 快速开始

```bash
cd C:/Users/waoo1/oathlands

# 直接玩：双击 oathlands.html（必须与 assets/ 同目录）

# 改完 src/ 之后
python build.py              # 拼装单文件 HTML（约 411KB）
node test/run_all.js         # 全部回归：sanity + bag + migrate + assets + smoke（约 15 秒）
node test/sim.js all 1.5     # 三职业各自动玩 1.5 小时，看成长曲线
python package.py            # 打包 dist/oathlands-v2.7.zip

# 无头冒烟单独跑（需要本机 Chromium / Chrome / Edge；可指定 CHROME_BIN）
node test/smoke.js --shots art/preview/smoke_v04
```

---

## 3. 架构与数据流

```
src/core.js   (1000 行, 无 DOM, UMD 导出 window.Oathlands)
  ├─ 数据表: CLASSES / ZONES / GATHER / SKILLS / MATERIALS / TALENTS / RARITIES / AFFIXES / CRAFT_COST / SHOP
  ├─ 派生:   stats(state) → 最终属性；power(s) → 战力；effStats/effScore → 强化后装备
  ├─ 规则:   gainXp / spawnMonster / playerHit / killMonster / combatTick / gatherTick
  │          craft / alch / buyChest / buy / buyTalent / setZone / setGather / prestige
  ├─ 物品:   makeItem / equipOrMelt / equipFromBag / unequipSlot / meltFromBag / meltBagBy
  │          upgradeEquipped / combineGroups / combine
  ├─ 存档:   newGame / hydrate(含 v1→v2 迁移与逐字段清洗) / SAVE_VERSION = 2
  └─ 主循环: tick(state, dt) / advance(state, seconds, quiet)   ← 离线与线上共用同一 tick

src/ui.js     (1418 行)
  ├─ 渲染:   renderTop / renderHero / renderTabs / renderBody / renderModal
  │          战斗页原地更新（buildFightView/updateFightView + setText/setWidth 脏检查）；其余页签每 170ms 整块重绘
  ├─ 舞台:   createStage(doc, compact) / updateStage(st) —— 左佣兵 / 右怪物分槽，GIF 只替换佣兵槽位，怪物槽位受击抖动 + 飘字
  ├─ 迷你窗: buildMiniView / updateMiniView / renderMiniViews —— 同一面板用于 #miniRoot 页面内迷你模式、Document PiP、回退弹窗
  ├─ 装备页: tabGear()（左：佣兵全身立绘 .gear-doll-stage + 身上 3 个可点部位方格 gearTile()（饰品/护甲/武器，选中 gearSlot 高亮）；右：当前部位详情卡 gearPickedCard()（卸下）+ 属性 + 开关 + 装备库 gearLibCard()（gearFilter 筛选/对比/换装/熔解））
  ├─ 事件:   bindDoc(doc) pointerdown 委托 [data-act]（主文档与小窗文档共用）
  ├─ 时间:   stepSim() 固定 0.5s 累加器；pump() 由主页面 rAF 与小窗 rAF 共同驱动；visibilitychange 按「离开时长 − 小窗已推进」补结算
  └─ 存档:   localStorage["oathlands_save_v1"] → {savedAt, v:2, state}；encodeSave/decodeSave；小窗偏好 localStorage["oathlands_mini_v1"]

src/style.css (698 行)   src/shell.html (27 行，含 #miniRoot、#modal 挂载点)
build.py     把 src 四件套 + assets/index.json 内联成 oathlands.html
package.py   把 oathlands.html + assets/ + README + HANDOVER 打成 dist/oathlands-v1.1.zip
```

### 状态模型（`state`）

| 字段 | 说明 |
|---|---|
| `v` | 存档格式版本，现为 2 |
| `cls` | `warrior` / `mage` / `ranger` |
| `hero` | `level, xp, hp, gold, marks, prestiges, points` |
| `activity` | `{ type: 'combat' | 'gather' | 'abyss', zone: 0..17, gather: 'wood'|'ore'|'herb' }` |
| `gear` / `bag` | 已装备 8 槽 / 背包 ≤ 48 件（科技「空间扩容」每级 +8，最多 64；`uid, slot, name, ilvl, r, up, stats, score, runes, fx, lock`） |
| `inv` | `wood, ore, herb, potion`（采集为浮点，显示取整） |
| `skills` | `wood, ore, herb, forge, alch` 各 `{lv, xp}` |
| `talents` | 32 个天赋 id → 0..max（3 或 5） |
| `tech` / `techPts` | v2.3 科技树 13 个节点 id → 0..max（2 或 3）/ 研究点；转生保留 |
| `abyss` | v2.2 深渊 `{floor, best, cores, blessing:{atk,hp,drop}}`；层数无上限，转生保留 |
| `threat` / `pity` / `lootFeed` / `event` | v2.2 威胁等级 0..10 / 暗金与史诗保底计数 / 战利品横幅队列 / 当前异常信号事件 |
| `codex` | `monsters[name] = {kills, lvl, boss}`、`items` |
| `records` | `kills, bosses, deaths, items, goldEarned, bestDps, time, maxLevel, melted` |
| `combat` | `monster, killCount, atkT, mAtkT, revive, dpsShow, dmgAcc, winDmg, winT, hitSeq, lastHitAt, procSeq, procType, procAt, lastHitDmg, lastCrit, lastProc`（后 3 个供舞台飘字/暴击样式） |
| 开关 | `autoPot, autoEquip, autoMelt, autoAdvance, autoCombine, autoBuyPot, autoRuneCombine`（v2.4 自动符文合成，默认 true，旧档缺省也按 true；另有 `autoMeltR` 熔解阈值 0..3） |
| UI 偏好（不在存档里） | `localStorage["oathlands_mini_v1"]` = `{mode:'page'|null, tab:'fight'|'gear', speed:1|2|4}` |

### 时间与离线语义

- 固定步长 `TICK = 0.5s`：线上 `stepSim` 累加真实 dt × 倍速后按 0.5s 消费；离线 `advance` 同样按 0.5s 步进 → 线上/离线逐字节同构（`test/migrate.js` 用种子随机数验证 `advance(120) === 240 × tick(0.5)`）。
- 切后台：`visibilitychange` 存盘并记 `hiddenAt` 与 `hiddenGameAt`（当时的游戏内时间）；回到前台时 `remain = 离开真实秒数 − (records.time − hiddenGameAt)`：>45s 走 `applyOffline(remain)`（弹「离线归来」结算），1–45s 静默 `advance`，≤1s 忽略。
- 小窗挂机：Document PiP / 弹窗打开后，小窗文档里另起一个 rAF 调用同一个 `pump()`；主标签页切到后台时由可见的小窗继续推进模拟，回前台时 `remain ≈ 0` 不会重复结算；两路 rAF 同时运行时按 `meta.lastPump` 真实时间差推进，不会双倍计时。
- 离线上限 `8h × (1 + 0.08 × t_off)`，静默模式不写日志（`state._quiet`），8 小时结算约 65ms。

---

## 4. 本轮改动清单（v0.2 → v0.3）

| # | 问题（接手时实测/审计发现） | 根因 | 修复 | 位置 |
|---|---|---|---|---|
| F1 | 线上模拟与离线不同构：4× 时 `tick(dt*4)` 单步可达 2s，攻击/回复/灼烧按 2s 块结算 | `frame()` 直接调 `G.tick(state, sdt)` | 固定步长累加器 `stepSim`；线上永远以 `TICK=0.5` 步进 | `ui.js:157, 801` |
| F2 | 切到后台（最小化/切标签）数小时回来没有任何离线收益 | 隐藏时 rAF 停止，回来 dt 被钳到 0.5s | `visibilitychange` 记录离开时间，返回时按真实时长结算（>45s 弹窗） | `ui.js:820` |
| F3 | 普攻 GIF 永远停在第一帧、技能特效不显示 | 170ms 整块 `innerHTML` 重建 `<img>`，GIF 反复从头播；`fx_*` 素材从未接线 | 独立 `#fxLayer` 固定浮层，节点复用，仅 `hitSeq`/`procSeq` 变化时换 `src`；接通盾击/炎爆/连珠 GIF | `ui.js:184`、`style.css`、`core.js:560` |
| F4 | 存档无迁移无校验：NaN、越界、重复 uid、背包 >24、非法枚举会污染模拟 | `hydrate` 仅 `Object.assign` | `SAVE_VERSION=2`；`hydrate` 重写：默认值快照 + 逐字段清洗 + uid 去重 + 怪物字段收口 + 幂等 | `core.js:286-330, 330+` |
| F5 | 转生后 `hitSeq/procSeq/winDmg/winT` 等战斗字段残留 | `prestige()` 手写 combat 字面量缺字段 | 补齐全部字段 | `core.js:prestige` |
| F6 | 弹窗打开时每 170ms 重绘 modal（滚动位置/输入框被重置） | `frame()` 无条件 `render()` | `modal` 打开时跳过周期重绘，改由交互显式 render | `ui.js:801` |
| F7 | 小问题：首领进度在等级门槛未满足时显示 10/10 却不出首领；`stats` 注释 2% 与实现 3% 不符；熔解无统计 | — | 进度条加「升到 Lv N 后现身」；注释统一；`records.melted` 计数并入图鉴 | `ui.js tabFight`、`core.js:613` |
| N1 | 进度只在 localStorage，清缓存即丢 | — | 誓约页新增「导出存档 / 导入存档」（base64 文本，兼容旧存档，失败保留输入并提示） | `ui.js:98-101, 752-769` |
| N2 | 无自动化 UI 回归、无美术一致性检查、无打包 | — | 新增 `test/smoke.js`（无头 Chromium/CDP，零 npm 依赖）、`test/migrate.js`、`test/assets.js`、`test/run_all.js`、`package.py` | `test/`、`package.py` |

> 说明：接手过程中我自己的 `hydrate` 重写一度因 `Object.assign(base, obj)` 返回 `base` 本身、后续 `out.skills = {}` 把默认技能表覆盖成空对象，导致 `renderHero` 崩溃；被 `test/smoke.js` 的导出/导入用例当场抓到，已改为先拍默认值快照再合并，并补了防御性读取。该案例已写入 `test/migrate.js` 的幂等/字段齐全断言。

---

## 4b. v0.4 改动清单（v0.3 → v0.4，按用户三点要求）

| # | 用户要求 | 实现 | 位置 |
|---|---|---|---|
| V1 | 战斗动画人物重叠 | 旧版把含完整人物的 `atk_*.gif` / `fx_*.gif` 浮层直接盖在怪物图上 → 两个人物叠在一起。改为**左右分槽的 `.battle-stage`**：左 `.bs-hero` 槽位只放佣兵立绘，普攻/技能 GIF 只替换佣兵自己的立绘（优先级：职业技能 GIF > 普攻 GIF > 战斗立绘）；右 `.bs-mon` 槽位只放怪物图，受击/暴击用 CSS 抖动，伤害飘字 `.bs-dmg` 浮在怪物头顶。骨架只建一次原地更新，GIF 节点不被重绘打断。 | `ui.js:createStage/updateStage/buildFightView/updateFightView`、`style.css .battle-stage/.bs-*`、`core.js combat.lastHitDmg/lastCrit/lastProc` |
| V2 | 改成桌面侧面/下面一点的挂机 UI | ① 顶栏「迷你模式」→ `#miniRoot` 固定在视口右下角（340px 面板：紧凑战斗舞台 + HP/经验 + 怪物血条 + 2 行日志 + 倍速 + 战斗/装备页签 + 展开按钮），主界面 `body.mini-on #app` 收起，偏好写入 `oathlands_mini_v1` 刷新后保持；② 顶栏「桌面小窗」→ `documentPictureInPicture.requestWindow()` 置顶小窗（Chrome/Edge 116+），不可用时 `window.open` 独立弹窗定位到当前窗口右下角，再失败回退页面内迷你模式；③ 小窗文档注入 `<base>` + 主样式副本，自带 rAF 循环驱动 `pump()`，主标签页在后台也能继续挂机 | `ui.js:buildMiniView/updateMiniView/mountMiniInWindow/openPip/openPopup/renderMiniViews/pump`、`style.css .mini-*`、`shell.html #miniRoot` |
| V3 | 装备界面 | 原「角色」页签改为「装备」：**左侧佣兵全身立绘 `.gear-doll-stage`（方形 1:1 舞台，`char_{cls}_battle` 铺满）**，立绘上按部位浮 3 个**独立方格 `.gear-tile`**（`.tile-trinket` 左上 21%/12%、`.tile-armor` 左中 19%/43%、`.tile-weapon` 右中 81%/55%，`translate(-50%,-50%)` 定位；已装备=装备图标+品质边框+强化角标 `.tile-up`，空位=`ui_slot_*` 徽记+虚线框，选中 `.on` 金色描边发光）；点方格 `data-act="slot-pick"` 切换 `gearSlot` 并同步 `gearFilter`，右侧「当前部位」详情卡 `.gpick`（图标/名称/装等/品质/评分/词条/卸下）+ 属性总览 + 三个自动开关 + **装备库**（全部/武器/护甲/饰品筛选、评分降序、▲更强 +差值 / ▼弱 / ≈持平、一键装备（旧装备回库，`gearSlot/gearFilter` 跟随该装备部位）/熔解）。窄屏 ≤860px 单列堆叠。 | `ui.js:gearTile/gearPickedCard/gearLibCard/tabGear/handle(slot-pick)`、`style.css .gear-layout/.gear-doll-*/.gear-tile/.tile-*/.gpick*` |
| V4 | 顺带修复 | 弹窗打开时离线结算只补「真实离开时长 − 小窗已推进」避免重复计时；后台且小窗挂机时跳过不可见主界面的重绘；`resize` 改为重新 render（旧 `attachFx` 引用已移除）；`window.__oath` 增加 `miniMode/miniTab/pipOpen/popupOpen/openMini/exitMini/openPip` 调试口 | `ui.js` |

| V5 | 用 MOSS-FET V10 生图丰富游戏 | 启动本机 ComfyUI（`F:/ComfyUI/ComfyUI main.py --port 8188`），`art/gen.py` 默认引擎已是 MOSS（`moss\MOSS-FET_V10_INT8turbo.safetensors`，8 步，~6–60s/张），**新生成 13 张**（153 → 166）：① `stage_z1..z6` 六区域横版战斗舞台背景（768×384，中下方留空地，`post.mode='map'` 平滑缩放不抠底）；② `ui_tab_combine / ui_tab_gear / ui_tab_bag` 补全 9 个页签图标；③ `ui_slot_weapon / ui_slot_armor / ui_slot_trinket` 空装备位徽记；④ `ui_mark` 誓约印记。**接入**：`updateStage` 按当前区域把 `stage_z*` 设为 `.battle-stage` 背景（`has-bg` + 压暗渐变保证立绘可读，采集时回默认渐变）；`renderTabs` 用 `ui_tab_*` 替换字符图标；装备页/迷你装备页空槽显示 `ui_slot_*`；誓约页 `ui_mark` 图标 + 水印；顶栏与迷你窗标题改用 `ui_crest`；职业选择卡显示三职业立绘；另把已有 `fx_crit.gif` / `fx_levelup.gif` 接到舞台「暴击星爆 / 升级光柱」（`.bs-flash`，`updateStage` 依据 `lastCrit` 与 `hero.level` 变化触发）。 | `art/build_manifest.js`、`art/postprocess.py`、`art/contact_sheet.py`、`ui.js:updateStage/renderTabs/gearSlotRow/updateMiniGear/tabOath/renderModal/renderTop`、`style.css` |
| V6 | 美术流水线小修 | `build_manifest.js` 重跑时保留旧条目 seed/status（不再把已完成条目清成 todo）；`postprocess.py` `KIND_DIR` 加 `stage→stages`；`contact_sheet.py` 对 map/stage 用 384px 大格 3 列；`test/assets.js` 增加 stage / 9 页签图标 / 空槽徽记 / 誓约印记 / fx_crit+fx_levelup gif 校验。 | `art/*`、`test/assets.js` |
| V7 | 装备栏改成「人物全身 + 部位方格」；铁卫战斗 GIF 是女性 | ① 装备页重做：左列人物全身立绘 + 3 个独立方格（见 V3 更新行），不再把三件装备挤在同一个框里；② 铁卫（warrior）普攻 GIF `atk_warrior` 原为紫发少女、技能 GIF `fx_shield_bash` 也含女角色 → `build_manifest.js` 顶部加 `NO_FEMALE` 负向提示词，重写 `ATK_ANIM.atk_warrior`（金边钢盔钢甲+猩红罩袍男骑士双手劈砍）与 `FX_EN.fx_shield_bash`（持塔盾男骑士 + 金色冲击环，单人居中），`gen.py --id ... --force` 用 MOSS-FET V10 重出、`postprocess.py` + `make_gifs.py` 重建 11 个 GIF，目检 4 帧一致、无品红残留；③ `window.__oath` 暴露 `gearSlot/gearFilter`；`test/smoke.js` 装备页断言改为新布局（立绘 `char_mage_battle`、3 方格 data-act=slot-pick、方格中心互不相同且在舞台内、点护甲方格→`gearSlot='armor'`+详情卡+筛选同步、筛选「全部」不改选中部位、换装后选中跟随、卸下后空位徽记与「未装备」），60 → 67 条断言。 | `src/ui.js`、`src/style.css`、`art/build_manifest.js`、`assets/fx/atk_warrior.*`、`assets/fx/fx_shield_bash.*`、`test/smoke.js` |

> 素材说明：首版 `ui_tab_combine`（偏淡）与 `ui_slot_weapon`（偏暗）用 `gen.py --id ... --force` 换提示词重 roll 一次后定稿。原始 `art/raw/*.png` 与 `*.json`（seed/提示词/底模）均在，可复现。`fx_hit / fx_death / fx_loot / ui_icon_* / item_chest / map_world / skill_forge / skill_alch` 等仍未接入界面，可按需继续接线或用同一流程出新图。

---

## 4c. v0.5 改动清单（v0.4 → v0.5，按用户两点要求）

| # | 用户要求 | 实现 | 位置 |
|---|---|---|---|
| V8 | 左侧英雄卡头像那块要改 | 用户截图指向左侧英雄卡 `.hero-top` 的头像：旧版把「立绘 + 3 件装备图标」叠在 56px 头像上（`.pd-frame/.pd-gear.pd-w|pd-a|pd-t`），三件装备糊在角色脸上，完全看不清人。改为**干净的全身立绘缩略图** `.hero-avatar.hero-thumb`（62px，`object-fit:contain` + `object-position:50% 18%`，留白显示全身），纸娃娃叠层代码与 CSS 全部移除；装备信息统一到「装备」页的部位方格里看。 | `src/ui.js:heroAvatarHtml`、`src/style.css .hero-thumb` |
| V9 | 装备要加上腰带、手套、披风、鞋子、项链 | ① **core.js 部位从 3 扩到 8**：`SLOTS = [weapon, armor, trinket, necklace, cloak, gloves, belt, boots]`，`SLOT_WEIGHT`（18/18/12/12/12/10/10/8）、`ITEM_NAMES` 每部位 2 个新基型（兽牙项链/符文颈环、旅者斗篷/战纹披风、皮护手/铁护手、皮质腰带/铁扣束带、旅者长靴/铁履战靴）、`CRAFT_COST`/`CRAFT_NAME` 全覆盖；`emptyGear()/stats()/hydrate()/prestige()/sanitizeItem()` 全部改用 `SLOTS` 循环，**旧存档自动迁移**（新部位补 null）；`makeItem` 新增部位主属性曲线：手套→攻击、披风→生命+护甲、腰带→生命+护甲、项链→暴击/暴伤/掉率、鞋子→攻速/掉率/金币；`randSlot()` 按权重随机。② **UI 层 8 部位**：`SLOT_DEF` 扩到 8 项并带方格坐标（武器 90%/58%、护甲 9%/50%、饰品 9%/15%、项链 50%/7%、披风 91%/31%、手套 91%/80%、腰带 50%/95%、鞋子 10%/85%），立绘缩到 78% 让方格环绕人物外围、不压脸不重叠；装备库筛选 9 项（全部 + 8 部位）；制造页 8 个配方、合成页 8 行强化、迷你窗 8 槽位（`.mini-gear` 加滚动）。③ **美术**：MOSS-FET V10 新生成 55 张（5 部位 × 2 基型 × 5 品质 = 50 装备图 + 5 个 `ui_slot_*` 空位徽记），索引 166 → 221。④ **测试**：`test/bag.js` 新增 8 部位断言（属性计入 / 锻造 / 强化 / 三合一 / 旧存档迁移），`test/assets.js` 装备组合数 65 → 115、8 个 `ui_slot_*`，`test/smoke.js` 断言 67 → 71（8 方格 data-act=slot-pick、方格中心互异且在舞台内、点腰带方格选中新部位、英雄卡无 `.pd-gear` 叠层、迷你窗 8 槽位）。 | `src/core.js`、`src/ui.js`、`src/style.css`、`art/build_manifest.js`、`test/*.js` |

---

## 4d. v0.6 改动清单（v0.5 → v0.6，按用户两点要求 + 追加）

| # | 用户要求 | 实现 | 位置 |
|---|---|---|---|
| V10 | 黑市装备匣开到好装备有点互动 | `buyChest` 改为返回本次生成的装备（即使自动装备/熔解也返回）；UI `handle chest` 收到后设 `chestFx={item,t,rarity}`，`renderChestFx()` 在 `#chestFx` 层弹出战利品横幅（装备图标 `eq_<slot>_<base>_r<r>` + 品质色 + 名称 + 词条 + 评分 + 自动装备/入库提示），稀有以上加金色射线旋转与脉冲发光动画，4.3s 自动淡出；同一次开箱不重建 DOM（保住入场动画）。 | `src/core.js:buyChest`、`src/ui.js:handle/renderChestFx`、`src/shell.html`、`src/style.css .chest-fx` |
| V11 | 战斗时间需要拉长 | `BOSS_EVERY` 10→16；怪物 hp 基数 30→48、等级指数 1.15→1.18；经验系数 5→3.6、金币系数 3.2→2.8；9 个区域 level 曲线整体后移（1/8/16/25/35/46/58/68/78）；`xpNeed` 等未动。实测铁卫 50 分钟约 Lv25（v0.5 同期约 Lv35），节奏明显放缓。 | `src/core.js` 常量 + `ZONES` + `makeMonster/spawnMonster` |
| V12 | 做 3 个大地图（大陆/海上/天空） | 新增 `REALMS` 三张地图（大陆 3 区 / 海上 3 区 / 天空 3 区），`ZONES` 扩到 9 区并加 `realm` 字段；`ZONES[3..8]` 为全新区域（黑石哨塔→沉没修道院→龙骨荒原→云上天梯→浮空神殿→天穹王座）；UI 战斗页加 `.realm-tabs`，点地图 tab 自动切到该地图首个已解锁区域，区域列表按 realm 过滤。美术 MOSS-FET V10 再生成 21 张（12 怪 + 3 BOSS + 3 地图 + 3 舞台），清单 221→242。 | `src/core.js:REALMS/ZONES/realmOf`、`src/ui.js:buildFightView/updateFightView/handle realm`、`art/build_manifest.js` |
| V13 | 做难度：普通、困难、炼狱 | 新增 `DIFFICULTIES`（普通 1×、困难 hp2/atk1.5/xp1.6/gold1.5、炼狱 hp3.5/atk2.2/xp2.4/gold2.2）与解锁条件（困难需转生 1 次、炼狱需转生 3 次）；`state.difficulty` 持久化，`hydrate` 校验非法/未解锁值回退普通；`spawnMonster` 按难度给怪物与 BOSS 加成（BOSS 额外 `bossHp/bossAtk`）；切难度重置当前战斗。UI `.difficulty-row` 三个按钮，未解锁显示 🔒 且 disabled。 | `src/core.js:DIFFICULTIES/setDifficulty/difficultyUnlocked`、`src/ui.js:updateFightView/handle difficulty`、`src/style.css .diff-btn` |
| V14 | BOSS 难度增加，到 XX 关不转生/没好装备过不了关 | z4~z9 六个后期 BOSS 带 `needLevel/needPrestige/needPower` 门槛（如瓦伦 Lv30/转生1/战力4600，阿斯特拉 Lv80/转生6/战力21500）；`wallMet` 三项全达标才放行，`wallStatus` 给出逐项实时状态；未达标 BOSS 在 `playerHit` 完全免伤（含灼烧，`combatTick` 强制满血），每 12s 日志提示；战力 `heroPower` = 装备评分×3 + 等级×12 + 印记×200 + 天赋×25。UI `.wall-box` 红框显示三项达标情况，区域卡片标 `⚑关卡墙`。求解路径明确：转生堆印记 + 堆装备战力。 | `src/core.js:heroPower/wallMet/wallStatus/spawnMonster/playerHit/combatTick`、`src/ui.js:updateFightView`、`src/style.css .wall-box` |
| V15 | 后期数值可以用科学计数（追加） | `fmt()` 在 `a>=1e12` 时用 `x.xx e{exp}`（`Math.log10` 求指数），保留 <1e12 的万/亿/千分位显示；金币/战力/击杀/关卡墙需求等所有 fmt 调用点自动生效。 | `src/ui.js:fmt` |

---

## 4r. v2.7 改动清单（v2.6 → v2.7：产出升级高亮）

| # | 需求 | 实现 | 位置 |
|---|---|---|---|
| V71 | 锻造高于当前装备时高亮 | `pushLoot(state, item, isNew, where, upgrade, source)` 增加 `upgrade`（相对当前已装备评分差）与 `source` 字段；`equipOrMelt(state, item, source)` 在替换 `state.gear[slot]` 前计算 `upgrade = max(0, round(effScore(item) - effScore(cur)))`，日志追加 `upTag = ' ▲ 强于当前 +N'`；`craft()` 调用 `equipOrMelt(..., 'craft')` | `src/core.js`（`pushLoot` / `equipOrMelt` / `craft` / `hydrate`） |
| V72 | 合成高于当前装备时高亮 | `combine()` 在 `addToBag(better)` 后计算 `upgrade = effScore(better) - effScore(state.gear[slot])`，日志追加「▲ 强于当前 +N」，并调用 `pushLoot(state, better, false, 'bag', upgrade, 'combine')`（此前合成产物无横幅）；弱于当前装备时 `upgrade=0` 不误报 | `src/core.js:combine` |
| V73 | 横幅与日志高亮 | `renderLootFx` 消费条件加 `(e.upgrade||0) > 0`；`showLootFx` 的 kicker 与 meta 行显示来源「锻造 / 合成 / 掉落」，增加 `<span class="loot-up">▲ 强于当前 +N</span>`，横幅 class 加 `.upgraded`；主界面 `.log-line` 与战斗页 `.mini-log-line` 对含「强于当前」的行加 `.k-upgrade`；CSS 新增 `.loot-fx.upgraded` / `.loot-up` / `.k-upgrade` | `src/ui.js`（`renderLootFx` / `showLootFx` / 两处日志渲染）、`src/style.css` |
| V74 | 存档与版本 | `hydrate` 的 `lootFeed` 清洗保留 `upgrade`（非负整数）与 `source`（仅 `craft`/`combine` 合法，否则 `drop`）；`VERSION='v2.7'`（ui.js）、`shell.html` 页脚、`package.py` 版本号 | `src/core.js:hydrate`、`src/ui.js`、`src/shell.html`、`package.py` |
| V75 | 测试 | `test/sanity.js` 第 19 节（锻造 / 合成产出 `upgrade>0` 且来源正确、日志标记、存档往返保留、弱于当前 `upgrade=0`、掉落来源 `drop`）；`test/smoke.js` 锻造 / 三合一两条路径的横幅 DOM 断言（来源标签 + `.loot-up` 徽章）；`node test/run_all.js` 5 文件全过 **142 条 `ok -`**（`art/preview/test_run_all_v27.txt`）；截图 `art/preview/smoke_v27/`（`05aa-craft-upgrade.png` / `05ab-combine-upgrade.png` 已目检） | `test/sanity.js`、`test/smoke.js`、`art/preview/` |

---

## 4q. v2.6 改动清单（v2.5 → v2.6：角色配图重做 + 军衔系统）

| # | 需求 | 实现 | 位置 |
|---|---|---|---|
| V61 | 角色配图重做（详细描述） | `CLASS_EN` 6 段重写为 150–200 字细节描述（铁卫：35 岁方脸短须、钛白深空灰动力甲、面甲上掀、肩甲橙色警示斜纹、胸口青蓝聚变核心、六边形能量塔盾 + 等离子战锤；术士：30 岁瘦削、深灰橙红轻甲、散热鳍片余烬、琥珀等离子电容核心、比人高的能量炮杖 + 燃烧等离子球；游骑：28 岁清瘦、深绿炭灰轻甲、绿色发光护目镜、数据光纹围巾、破损斗篷、长管轨道步枪抵肩/半蹲射击）；新增 `NEG_CHAR`（多人/怪物/野兽/坐骑/残影/剪影/背景人物/背景生物/场景/建筑/火焰背景/烟雾背景/武器残骸/logo 等）与 `CHAR_TAIL_P`（单人半身胸像只画到胸部）/ `CHAR_TAIL_B`（单人全身从头顶到脚底完整入画、双脚踩地）；`CHAR_SEED` 换新 seed（1366558597 / 840903546 / 1948972769 / 1375239222 / 1626138851 / 1232445343） | `art/build_manifest.js`、`art/manifest.json` |
| V62 | 重新出图 + 成品 | ComfyUI（MOSS-PaxSinica V3，12 步，1024²）→ `art/raw/char_*.png`（6 张）→ `art/postprocess.py --id ... --force`（rembg 抠底 + 平滑缩放）→ `assets/characters/char_*.png`（384²，6 张全部替换，`assets/index.json` 318 条不变） | `art/raw/`、`assets/characters/` |
| V63 | OLLAMA 质检 | 新增 `art/ollama_check.py`（标准库，调 `http://127.0.0.1:11434/api/generate`，默认 `huihui_ai/qwen3-vl-abliterated:4b`）：逐张输出 画面主体 / 人数 / 主体完整 / 缺陷 / 背景杂物与抠图残留 / 职业设定相符度 / 1–10 分；`--final` 查成品、`--raw` 查原图；输出 `art/preview/ollama_check_v26_final.txt`、`art/preview/ollama_check_v26_raw.txt` | `art/ollama_check.py` |
| V64 | 军衔系统（core） | 常量 `RANKS`（20 阶：列兵 0 / 上等兵 1 / 下士 3 / 中士 6 / 上士 10 / 军士长 15 / 少尉 21 / 中尉 28 / 上尉 36 / 少校 45 / 中校 55 / 上校 66 / 准将 78 / 少将 91 / 中将 105 / 上将 120 / 大将 136 / 元帅 153 / 大元帅 171 / 全球上将 190）、`RANK_GOLD_PER = 0.02`、`RANK_XP_PER = 0.015`、`RANK_DROP_PER = 0.005`；`rankIndex(state)` 按 `hero.prestiges` 取当前下标；`rankInfo(state)` 返回 `{idx,name,rank,next,prestiges,max,need,remain,progress,gold,xp,drop,bonusText}`；`stats()` 在誓约印记后叠加 `s.gold += 0.02*rk; s.xp += 0.015*rk; s.drop += 0.005*rk`（不加 atk/hp/def）；`prestige()` 记录 `rankBefore/rankAfter`，跨门槛写「⬆ 军衔晋升：X → Y（累计转生 N 次 · 军衔津贴 …）」日志 | `src/core.js`（常量 / `stats` / 转生区 / 导出） |
| V65 | 军衔 UI | 顶栏 chips 新增 `<div class="chip chip-rank"><b>军衔</b><span>军衔</span></div>`；英雄面板 `.hero-sub` 末尾加 `<span class="rank-pill">军衔</span>`；`tabOath` 在誓约盒后新增「军衔」`sec-title` + `.rank-box`（`.rank-badge` 当前军衔 / `.rank-next` 下一军衔与还需次数 / `.rank-bar` 进度 / `.rank-bonus` 当前津贴与「第 N / 20 阶」/ `.rank-list` 20 个 `.rank-chip`，当前 `cur` 高亮、已达成 `got` 次亮）；`prestige-open` 弹窗用 `G.rankInfo({hero:{prestiges:+1}})` 预告「转生后军衔晋升：X → Y（津贴 …）」 | `src/ui.js`（`renderTop` / `renderHero` / `tabOath` / `handle`）、`src/style.css`（`.rank-box / .rank-badge / .rank-next / .rank-bar / .rank-bonus / .rank-list / .rank-chip / .rank-pill`） |
| V66 | 版本与测试 | `VERSION = 'v2.6'`（ui.js）、`shell.html` 页脚、`package.py`（`version = "v2.6"`）；`test/sanity.js` 第 18 节 v2.6 断言（20 阶 / 门槛严格递增 / 列兵→全球上将 / rankInfo 各门槛 / 6 阶津贴 金币 +10% 经验 +7.5% 掉率 +2.5% / 不加主属性 / 转生晋升日志 / 未跨门槛不写日志 / 存档往返保留军衔）；`test/smoke.js` 誓约页断言 `.rank-box` + 20 个 `.rank-chip` + 1 个 `.cur` + 顶栏 `.chip-rank` 与英雄面板 `.rank-pill` 一致；`node test/run_all.js` 5 文件全过 **140 条 `ok -`**（`art/preview/test_run_all_v26.txt`） | `src/ui.js`、`src/shell.html`、`package.py`、`test/sanity.js`、`test/smoke.js` |

---

## 4p. v2.5 改动清单（v2.4 → v2.5：平衡补丁，按 `DESIGN.md` 第 3 节）

| # | 设计条目 | 实现 | 位置 |
|---|---|---|---|
| V51 | 3.1 难度关卡墙 | 新增 `state.prestigeByDiff = { normal, hard, hell, nightmare }`（`newGame` 初始化、`prestige()` 只给当前难度 +1、`hydrate` 旧档把 `hero.prestiges` 归入当前难度并补齐）；`DIFF_WALL = [{lv:0,pr:0,pw:1},{lv:10,pr:1,pw:1.8},{lv:25,pr:2,pw:3.2},{lv:40,pr:3,pw:5.5}]`；`diffWallAdd(state)` / `diffPrestigeCount(state, diff)` / `wallNeed(state, b)`（`power = round(needPower × WALL_POWER_MUL × add.pw)`）；`wallMet` / `wallStatus` 改用 `wallNeed` 与当前难度计数，文案「关卡墙：Lv X / 本难度转生 N 次 / 战力 P」；`DIFFICULTIES[*].desc` 追加关卡墙说明；UI `tabFight` 关卡墙框动态渲染 `ws.levelNow/levelNeed` 等字段 | `src/core.js:DIFF_WALL/WALL_POWER_MUL/diffWallAdd/diffPrestigeCount/wallNeed/wallMet/wallStatus/newGame/hydrate/prestige/exports`、`src/ui.js:tabFight` |
| V52 | 3.2 科技预算 + 溢出出口 | `TECH[*].cost` 改为按层 3（`th_pen/th_gather/th_abyss`）/ 6（`th_crit/th_bag/th_salvage/th_drop`）/ 10（`th_overload/th_offline/th_bless`）/ 16（`th_fury/th_industry/th_ascend`），总 **317**；`killMonster` 首领分支：`state.bossFirst[cdiff][zi]` 首杀 +2、区域首通 +2、重复首领 `BOSS_REPEAT_TECH_CHANCE = 0.08` +1；精英 `ELITE_TECH_CHANCE = 0.15` +1；新增 `techMaxed(state)` / `techToCores(state)`（`TECH_CORE_RATE = 2`，1 研究点 → 2 星核，清空 `techPts`）；深渊页 `exchangeHtml` 两张 `.bless-card`（`data-act="gold-to-cores"` / `"tech-to-cores"`，放在新增 `.bless-grid` 内）；`tabTech` 来源说明改写 | `src/core.js:TECH/TECH_CORE_RATE/ELITE_TECH_CHANCE/BOSS_REPEAT_TECH_CHANCE/bossFirst/techMaxed/techToCores/killMonster/hydrate/exports`、`src/ui.js:tabAbyss/exchangeHtml/tabTech/handle`、`src/style.css:.bless-grid` |
| V53 | 3.3 首领按波次 | `BOSS_EVERY = 16 杀` → `BOSS_WAVES = 10` 波；`combat.waveDone`（`newGame` / `prestige` / `hydrate` / `spawnWave` / `spawnAbyssWave` / `killMonster`）保证清波只计 1 次（群攻同 tick 多杀不再多计 `killCount`）；`spawnWave` 判定 `c.killCount >= BOSS_WAVES && state.hero.level >= zd.lvl + 1`；UI `bossProgTxt` 显示「首领进度 n / 10」或「首领现身！」，战斗页提示「每 10 波 → 首领现身」 | `src/core.js:BOSS_WAVES/spawnWave/spawnAbyssWave/killMonster/newGame/prestige/hydrate`、`src/ui.js:bossProgTxt/tabFight` |
| V54 | 3.4 金币经济 + 熔铸出口 | `GOLD_RATE` 2.8 → 1.6；`ZONES[*].boss.goldMul` 改为 3~8；`upgradeCost.gold = round(80×1.9^up×(1+0.25×ilvl))`；`chestCost = round(60 + ilvl^1.8×14)`；`reforgeCost` / `fxRerollCost` 金币 ×2.5；`runeCraftCost(state)`（`{ore:8,herb:5,gold:300+12×等级}`）与 `runeCombineCost(state)`（`150+6×等级`）；新增 `GOLD_CORE_BASE=3000` / `GOLD_CORE_STEP=1.18` / `GOLD_CORE_LIMIT=20` / `goldCoreCost` / `buyGoldCore`（需 `abyssUnlocked`，每次转生 ≤20 次，`abyss.cores+1`，`prestige()` 重置 `goldCores`），UI 深渊页新增「金币熔铸星核」卡（`handle 'gold-to-cores'`） | `src/core.js:GOLD_RATE/ZONES/upgradeCost/chestCost/reforgeCost/fxRerollCost/runeCraftCost/runeCombineCost/goldCoreCost/buyGoldCore/newGame/prestige/hydrate/exports`、`src/ui.js:tabAbyss/tabFight/tabGear/handle` |
| V55 | 3.5 职业平衡 + 防御价值 | 铁卫 `atk 0.90→1.12`、`as 0.95→1.00`、`proc.mult 1.55→1.75`、`stun 1.2→1.4`，新增 `passive:{name:'重装壁垒',dr:0.10,thorn:0.08}`，`stats()` 中 `warrior` 追加 `s.dr += 0.10; s.thorn += 0.08`；术士 `atk 1.34→1.20`、`hp 0.82→0.86`、`burn 0.34→0.30`；游骑 `as 1.28→1.16`、`crit 0.14→0.10`；`makeMonster.atk = 8.4·L^1.22` | `src/core.js:CLASSES/stats/makeMonster` |
| V56 | 3.6 自动推进修复 | `autoAdvanceZone`：优先「当前难度未通关、`wallMet`、等级最高」的区域，否则回落到「已达标最高级区域」；`killMonster` 首次通关（`firstClearNow`）后调用一次；`gainXp` 升级时仍调用 | `src/core.js:autoAdvanceZone/killMonster/gainXp` |
| V57 | 3.7 其他小修 | `WALL_POWER_MUL = 1.35`；`t_barrier` max 5→3、`t_pot` / `t_sweep` max 5→4（总 142→138）；`state.pity.legendary` + `LEGENDARY_PITY = 25`（每 25 个首领必掉 1 件传说，`killMonster` 掉落分支）；`state.lastPrestigeGain` + 誓约页转生时机提示 + 转生弹窗「当前难度转生计数 +1」说明 | `src/core.js:TALENTS/WALL_POWER_MUL/LEGENDARY_PITY/killMonster/prestige/newGame/hydrate`、`src/ui.js:tabOath` |
| V58 | 工程 | 移除导出 `BOSS_EVERY` / `RUNE_COMBINE_COST`，`RUNE_CRAFT_COST` 只剩 `{ore:8, herb:5}`；新增导出见 V51–V57；`VERSION = 'v2.5'`（`ui.js`）、`shell.html` 页脚、`package.py` 版本号；`test/sanity.js` 第 17 节新增约 40 条 v2.5 断言、`test/smoke.js` 同步并新增金币熔铸用例、`test/balance_audit.js` 同步 v2.5 公式与 `shouldPrestige`（只在卡转生墙时转生）并在 `runSim` 加入转生；`node test/run_all.js` 全过 **138 条断言**（`art/preview/test_run_all_v25.txt`） | `src/core.js`、`src/ui.js`、`src/shell.html`、`package.py`、`test/sanity.js`、`test/smoke.js`、`test/balance_audit.js` |

---

## 4o. v2.4 改动清单（v2.3 → v2.4：符文背包整理 / 自动合成）

| # | 用户要求 | 实现 | 位置 |
|---|---|---|---|
| V48 | 「符文背包也有问题」 | 符文背包重做：按品质分组（普通 / 精良 / 稀有 / 史诗 / 传说）卡片网格，每张卡显示符文名、词条、**熔解金币 `+X 金`** 与「去镶嵌 →」；顶部 `.rune-bar` 容量条（已用 / 60）+ `.rune-tools`（自动合成开关 + 一键合成按钮 + 提示）；满 60 枚显示 `.bag-warn` 满包警告；`runeMeltValue(rn) = round((10 + ilvl×3) × RARITIES[r].mult)` 统一熔解价值；`data-act="rune-to-gear"` 自动选中第一个有空孔的部位并跳到装备页。 | `src/core.js:runeMeltValue/addRune`、`src/ui.js:tabBag/tabGear/tabCombine/handle`、`src/style.css:.rune-bar/.rune-tools/.rune-group/.rune-group-h/.bag-runes` |
| V49 | 「可以自动合成」 | 新增 `state.autoRuneCombine`（默认 `true`；`hydrate` 用 `obj.autoRuneCombine !== false`，旧档默认开）；`combineAllRunes(state)` 循环对每个品质组调用 `combineRunes`（`state._runeBusy` 防重入，单次最多 40 轮，金币不足自动停）；`autoRuneCombineTick(state)` 挂 `tick()` 末尾，开关开启时每 tick 自动级联合成；`addRune` 满包且开启自动合成时先 `autoRuneCombineTick` 腾位，仍满才熔解金币；开关入口：战斗页 `#fightSwitches`（8 个控件：7 开关 + 熔解阈值）、背包页符文区、合成页符文合成区、装备页符文背包区（打开开关立即执行一次合成）；一键合成按钮 `data-act="rune-combine-all"` 显示当前可合次数。 | `src/core.js:newGame/hydrate/addRune/combineAllRunes/autoRuneCombineTick/tick/exports`、`src/ui.js:tabBag/tabCombine/tabGear/buildFightView/handle/toggle` |
| V50 | 工程 | `test/sanity.js` 新增第 16 节 v2.4 断言（默认开启 / 固定 `Math.random=()=>0.99` 时 9 枚精良级联 4 次 → 1 枚史诗并扣 4×300 金 / 关闭后 tick 不消耗但手动可用 / 金币不足不合成 / 满包开启自动合成腾位 / 关闭时满包熔解金币 / 存档往返与旧档默认开 / `runeMeltValue`）；`test/smoke.js` 断言 8 个开关控件（`autoPot,autoEquip,autoMelt,autoAdvance,autoCombine,autoRuneCombine,autoBuyPot` + 熔解阈值）、背包符文分组 `.rune-group` 2 组 / 4 枚、`.rune-tools/.rune-bar/[data-act=rune-combine-all]/[data-act=rune-to-gear]`、点一键合成后 4→2 枚且金币 1700、开关 on/off、点「去镶嵌 →」跳装备页、战斗页打开 `autoRuneCombine` 立即把 3 枚精良合成 1 枚稀有以上（金币 1000→700）；`node test/run_all.js` 5 文件全过 **136 条断言**（`art/preview/test_run_all_v24.txt`）；截图 `art/preview/smoke_v24/`（含 `03f-bag-overview`、`03g-rune-bag`）；版本号 v2.4（`ui.js`/`shell.html`/`package.py`）。 | `test/sanity.js`、`test/smoke.js`、`src/ui.js`、`src/shell.html`、`package.py` |

---

## 4n. v2.3 改动清单（v2.2 → v2.3：天赋树扩展 / 科技树 / 深渊不封顶里程碑 / Steam 上架评估）

| # | 用户要求 | 实现 | 位置 |
|---|---|---|---|
| V43 | 「改成天赋树多加天赋」 | `TALENTS` 22 → **32 节点**：① 每条路线新增第 4 层（`max:3`）——战 A「裂变」（暴击时点燃目标 3 秒，灼烧 12%/级，`playerHit`）、战 B「压制」（对生命 >60% 目标伤害 +8%/级，`playerHit`）、守 A「相位护盾」（每 12 秒获得 6%/级 最大生命护盾，`stats.barrier` + `combatTick.barT`）、守 A「能量回流」（受到伤害 -3%/级，`stats.dr` + `combatTick`）、守 B「以牙还牙」（反伤 +12%/级，`stats.thorn`）、运 A「宝藏猎人」（金币 +12%/级、掉率 +2%/级）、运 B「命运预兆」（暗金概率 +15%/级，`killMonster`）。② 每系新增 5 层**终极节点**（`path:'C'`、`tier:5`、`max:3`）——「战神降临」（攻 +5%、暴伤 +10%/级）、「不动堡垒」（生命 +8%、减伤 +2%/级）、「星陨」（经验 +8%、掉率 +4%、星核 +10%/级），需 A/B 路线各 2 级（`talentUnlocked` 支持 `also` 多前置）。③ UI：`tabTalent` 在 `.tree-paths` 下渲染 `.tree-cap`，`talentNode` 支持多前置需求文案与「终极」层标签；新节点 `noArt:true`（无专属美术，文字回退），`test/assets.js` 跳过。 | `src/core.js:TALENTS/talentUnlocked/stats/playerHit/combatTick/killMonster/abyssCoresGain`、`src/ui.js:talentNode/tabTalent`、`src/style.css:.tree-cap*` |
| V44 | 「再加上什么科技树」 | 新增 `TECH`（**13 节点**，三学科各 4 层链式解锁）：**战 · 武装协议**（穿甲弹头：无视护甲 +3%/级；聚变准星：暴击 +1.5%/级；过载超频：过载伤害 +10%、冷却 -2s、增益 +1s/级；战争机器：攻 +6%、攻速 +2%/级）；**工 · 后勤工程**（采集协议：采集 +10%/级；空间扩容：背包 +8 格/级；纳米回收：熔解金币与分解产出 +12%/级；跃迁续航：离线上限 +15%/级；工业母机：经验金币 +5%/级、采集 +8%/级）；**渊 · 深空探索**（裂隙测绘：星核 +15%/级；战利品雷达：掉率 +4%/级；祝福共鸣：深渊祝福上限 +5/级；星海远航：攻/血/防 +4%/级、经验 +6%/级）。新增 `state.tech` / `state.techPts`；`techUnlocked/techCost/buyTech`；研究点来源：首领 +1、首次通关区域 +2、精英 20% +1、深渊每层 +1；科技与 `techPts` **转生保留**；`hydrate` 清洗并补齐旧档；`stats/useOverload/melt/salvageYield/gatherRate/offlineCap/bagCap/abyssBlessMax/abyssCoresGain` 接入科技效果；新页签「**科技**」（`TABS` 11 项，emoji `⚙` 回退，`#tabs img.tab-ico` 仍 9 个），`tabTech/techNode` + `handle 'tech'`。 | `src/core.js:TECH/TECH_MAP/techUnlocked/techCost/buyTech/stats/useOverload/melt/salvageYield/gatherRate/offlineCap/bagCap/abyssBlessMax/abyssCoresGain/newGame/hydrate/killMonster/abyssFloorClear`、`src/ui.js:TABS/tabTech/techNode/renderBody/handle/applyOffline/tabGather/tabBag/tabAbyss`、`src/style.css:.tech-*` |
| V45 | 「深渊那种类似爬塔机制，不封顶」 | 明确并强化无上限：`hydrate` 层数上限 1e6 → 1e9（`abyssFloorInfo` 本身无上限，9999 → 10000 正常推进）；新增 `abyssCoresGain(state, floor)` 统一计算星核（基础 + 每 3 层 + 首领层，受科技「裂隙测绘」/ 天赋「星陨」加成，**每 10 层里程碑额外 `5 + ⌊层数/10⌋`**）；`abyssMilestoneNext` 给出下一里程碑；深渊页标题加 `.abyss-inf`「∞ 层数无上限」徽章，层数面板新增「里程碑」行，祝福上限显示 `abyssBlessMax`（含科技加成）；每层突破 +1 研究点；提示文案说明层数无限与每 10 层里程碑。 | `src/core.js:abyssFloorInfo/abyssFloorClear/abyssCoresGain/abyssMilestoneNext/abyssBlessMax/buyAbyssBless/hydrate`、`src/ui.js:tabAbyss`、`src/style.css:.abyss-inf` |
| V46 | 「卖多少钱合适，能不能放 Steam 卖」 | 新增 `STEAM.md`：Steam Direct $100（营收满 $1,000 可退）、70/30 分成、W-8BEN 与中美税收协定、4~6 周上线流程、需 Windows 可执行包装（Electron/Tauri/WebView2）、胶囊图/截图/预告片/IARC、AI 生成内容披露政策；定价参考 Melvor Idle（¥42，折后 ¥16.8~21），给出首发建议 **¥28~36**（或 ¥18~25 抢量）与免费 Demo/Next Fest 愿望单策略；列出上架前改造清单（英文、音效、成就、云存档、Steam Deck、单文件打包、反作弊/存档校验）。 | `STEAM.md` |
| V47 | 工程 | `test/sanity.js` 新增第 15 节 v2.3 断言（32 天赋 / 终极前置 / 新天赋属性与压制实测 / 科技 13 节点与前置扣点 / 各科技效果 / 过载超频 / 熔解分解加成 / 研究点来源 / 深渊里程碑与 9999→10000 / 转生保留 / 旧档补齐）；`test/smoke.js` 天赋树断言更新为 32 节点 + 3 终极节点（并新增 `03-talent-cap` 截图）、新增科技页断言（3 学科 13 节点、研究点 5、点击研究扣点、空间扩容 48→56）与深渊无上限/里程碑断言、`#tabs button` 11 个；`test/assets.js` 跳过 `noArt` 新天赋并校验 `TECH` 数据；修复 `test/sanity.js` 符文合成 12% 跳级导致的偶发断言失败；版本号 v2.3（`ui.js`/`shell.html`/`package.py`）。 | `test/sanity.js`、`test/smoke.js`、`test/assets.js`、`src/ui.js`、`src/shell.html`、`package.py` |

---

## 4m. v2.2 改动清单（v2.1 → v2.2：难度层次 / 娱乐性 / 长线流程 / 装备与镶嵌完善 / 背包扩容）

| # | 用户要求 | 实现 | 位置 |
|---|---|---|---|
| V38 | 「怎么再添加点娱乐性和难度设置」 | ① 第 4 档难度 **梦魇**（`DIFFICULTIES`：hp5 / atk3 / xp3.2 / gold3，bossHp2.2 / bossAtk2.0，通关炼狱 3 图解锁；`DIFFICULTY_IDS` 4 项，`clears` 4 档）。② **威胁等级 0~10**（`threatInfo/setThreat`：每级怪 +18% 血 / +16% 攻，收益 +10%、掉率 +5%；战斗页难度行右侧 ± 控件，`state.threat` 持久化）。③ **精英怪**（`ELITE_CHANCE=0.14`，`makeElite`：名字「精英·」前缀、hp×2.4、atk×1.25、xp/gold×3、必掉稀有以上装备、25% 掉符文；舞台金色光晕与 `.tag.elite`）。④ 主动技能 **过载**（`useOverload`：25s 冷却、全体 3.5× 攻击伤害、随后 8s 攻击 +20%；战斗视图 `#fvOverload` 按钮显示冷却/就绪/增益剩余）。⑤ **异常信号事件**（`spawnEvent/eventInfo/resolveEvent`，每 55s 出现、35s 限时；补给舱三选一 / 流浪商人买史诗 / 不稳定裂隙→裂隙首领战 / 数据残片→符文或纳米尘；战斗视图 `.event-card`）。 | `src/core.js:DIFFICULTIES/THREAT_*/makeElite/useOverload/OVERLOAD_*/EVENT_*/spawnEvent/eventInfo/resolveEvent/spawnWave/combatTick/tick/hydrate`、`src/ui.js:updateFightView/buildFightView/updateStage/handle overload·event-choice·threat`、`src/style.css:.threat-row/.event-card/.od-*/.elite` |
| V39 | 「装备和镶嵌系统不完善，没有爆出装备新鲜感」 | ① **10 件暗金独特装备**（`UNIQUES/UNIQUE_MAP/makeUnique/grantUnique`：固定名 + 2~3 条固定特效 + `bonus` 百分比加成 + `artBase` 复用 `eq_<slot>_<base>_r4` 图标；`sanitizeItem` 白名单保留；`stats()` 应用加成；`effScore` +400；不可洗练）。② **5 条新传奇特效**（`chain 连锁闪电` 25% 对至多 2 个额外目标 120% 伤害 / `nova 冰霜新星` 击杀 20% 冻结 1.5s / `overload 超载核心` 职业技能伤害 +40% / `echo 回响` 普攻 12% 1.8× / `aegis 能量护盾` 每 10s 获得 15% 最大生命护盾）。③ **必掉与保底**：首领/精英 dropChance=1.0 且品质加成（首领 +3 / 精英 +4）；精英必掉 `makeItemGuaranteed(minR=2)`；首领 4%×(1+0.5×威胁) / 精英 1.5% 掉暗金，`pity.unique` 20 杀保底；首领 5 杀 `pity.leg` 保底史诗以上。④ **战利品横幅**（`pushLoot` → `state.lootFeed/lootSeq` → UI `renderLootFx`：史诗以上 / 暗金 / 新图鉴从底部滑入 2.4s，队列上限 4，`#lootFx`；暗金金色呼吸光效）。⑤ 图鉴 `codex.itemNames` 记录「发现装备」与**暗金图鉴**；修复 `equipOrMelt` 自动装备掉落 `uid=0`。 | `src/core.js:UNIQUES/ITEM_FX/pushLoot/grantUnique/makeItemGuaranteed/killMonster/playerHit/combatTick/equipOrMelt/sanitizeItem/stats/hydrate`、`src/ui.js:itemArt/fxTagsHtml/renderLootFx/showLootFx/tabCodex/handle`、`src/style.css:.loot-fx/.uniq-badge/.rw-*` |
| V40 | 「镶嵌系统不完善」 | ① **8 条符文之语**（`RUNE_WORDS`：3 孔传说装备镶满对应符文组合、顺序不限激活；`runewordOf` 判定；`stats()` 中 `s.rw[id]` 计数 + `applyBonus` + 附带 `fx`；`effScore` 加分；`socketRune/unsocketRune` 日志提示激活/失效）。② **符文合成**（`runeGroups/combineRunes`：3 枚同品质 → 1 枚高一档，`RUNE_COMBINE_COST=300` 金，12% 跳级，取 v 最低 3 枚）。③ UI：装备详情卡显示 `.rw-badge` 与 `.rw-hint`（已激活/提示）；「合成」页新增符文合成与 8 条符文之语列表；「背包」页新增符文背包（熔解 / 跳转镶嵌）。 | `src/core.js:RUNE_WORDS/runewordOf/runeGroups/combineRunes/RUNE_COMBINE_COST/socketRune/unsocketRune/stats/effScore`、`src/ui.js:fxTagsHtml/gearPickedCard/tabCombine/tabBag`、`src/style.css:.rw-*` |
| V41 | 「游戏流程可能有点短」 | 新页签「**深渊**」（`TABS` 增至 10 个，`✧` 为 emoji 回退、无专属 `ui_tab_abyss` 美术）：通关任意难度最终地图解锁（`abyssUnlocked`）。`state.abyss={floor,best,cores,blessing:{atk,hp,drop}}`；`abyssFloorInfo(f)`：每层 3 波（`ABYSS_WAVES`）、每 3 层首领层（`floor%3===0`，首领名带「· 深渊N层」+2 随从）、怪物等级 `98+3f`、hp `1+0.20(f-1)`、atk `1+0.13(f-1)`、收益 `1+0.15(f-1)`；`spawnAbyssWave` 接入 `spawnWave`；`abyssFloorClear` 层数 +1、星核 `2+⌊f/3⌋+(f%3===0?3:0)`、每 5 层 `grantUnique` 暗金馈赠；`onDeath` 死亡退回上一层；`buyAbyssBless` 用星核升级永久祝福（攻/血 +2%/级、掉率 +1%/级，各 20 级，花费 `2+2×lv`）；`prestige` 保留层数/星核/祝福；`hydrate` 清洗；UI `tabAbyss()`（层数面板、星核、进入/撤离、本层奖励、3 张祝福卡）。 | `src/core.js:ABYSS_*/abyssUnlocked/abyssZoneIndex/abyssFloorInfo/currentZone/enterAbyss/exitAbyss/abyssFloorClear/abyssBlessCost/buyAbyssBless/spawnAbyssWave/killMonster/onDeath/prestige/hydrate`、`src/ui.js:TABS/tabAbyss/updateStage/updateFightView/renderHero`、`src/style.css:.abyss-*/.bless-*/.af-row` |
| V42 | 「背包系统好像有问题，最好是能看见背包里面有具体多少东西，然后背包太小了」 | ① `BAG_CAP` 24 → **48**（`hydrate`/`addToBag`/`unequipSlot` 自动跟随；`test/migrate.js` 脏存档按 `BAG_CAP+16` 生成）。② 「背包」页重做：顶部**背包总览** `.inv-box`（容量条、`装备 X / 48 格 · 符文 Y / 60 枚`、装备按品质计数、符文按品质计数、5 种材料数量与件数），下方依次是**装备背包**（卡片新增评分、显示全部词条）、**符文背包**（`.bag-runes`，可熔解或「去镶嵌 →」跳转装备页）、材料；满包 / ≥80% 时显示 `.bag-warn` 警告。③ 战斗页满包警告（`#fightWarn` 同时显示缺药与满包提示）。④ 「全部熔解」改为二次确认弹窗（只剩锁定装备时不弹）；`test/smoke.js` 相应更新。⑤ 新增 `window.__oath.clearLootFx()` 测试钩子。 | `src/core.js:BAG_CAP`、`src/ui.js:tabBag/updateFightView/handle melt-all·modal-ok/clearLootFx`、`src/style.css:.inv-*/.bag-warn/.bag-runes`、`test/migrate.js`、`test/smoke.js` |

---

## 4l. v2.1 改动清单（v2.0 → v2.1：文案科幻化收尾）

| # | 用户要求 | 实现 | 位置 |
|---|---|---|---|
| V37 | 「请继续完成未完成的任务」——把遗留的中世纪文案同步科幻化 + 修 fx | `art/rename_v21.py` 单次正则（长串优先）重命名：星区 3、区域 8 个（异星丛林/塌陷采矿坑/毒雾沼泽/黑曜哨塔/冰封研究站/巨兽骸骨荒原/轨道天梯/浮空轨道神殿/天穹母舰/巨树遗迹）、72 小怪、18 首领、3 职业（铁卫/等离子术士/轨道游骑）与技能名、23 装备基型、品质前缀（龙鳞→星骸）、5 技能线、5 材料、22 天赋、神龛供奉→核心神殿充能、佣兵→机师，以及 `ui.js` 职业/星区/誓约页/开局指引/品牌副标题文案。`fx_hit`/`fx_crit` 重 roll（加无人形负向，仍残留少量人形，接受为 0.5s 闪光）。`build_manifest.js` 键名同步、`manifest.json` 重建、`assets/index.json` 251 条名称同步。版本 v2.1。 | `art/rename_v21.py`、`src/core.js`、`src/ui.js`、`src/shell.html`、`art/build_manifest.js`、`assets/index.json` |

---

## 4k. v2.0 改动清单（v1.2 → v2.0，按用户要求：美术全量重做，PaxSinica V3）

| # | 用户要求 | 实现 | 位置 |
|---|---|---|---|
| V34 | 「换个 moss 模型试试，背景不要那么红，要现代科技点」 | v2/v3 风格测试：5 个 MOSS 模型同提示词对比（`art/style_v3/`，联系表 `art/preview/style_v3_sheet.png`）。深蓝灰科技渐变 + 六边形网格背景取代品红底；`1111_hina_R4` 粗黑描边最接近 GTA 封面，`Moss-PaxSinica_V3` 细节最扎实。 | `art/style_test2.py`、`art/style_v3/`、`art/preview/style_v3_sheet.png` |
| V35 | 「用 paxsinicaV3 那个，细节拉满了，全部重新来」 | 选定 `moss\Moss-PaxSinica_V3_bf16.safetensors`（12 步，euler/simple，cfg 1.0）。`build_manifest.js` 全部 318 条视觉描述重写为近未来科幻机甲 × 外星人（72 怪 / 18 首领 / 6 角色 / 115 装备 / 6 道具 / 5 技能 / 22 天赋 / 19 地图 / 18 舞台 / 14 特效 / 23 UI）；装备·道具·技能·天赋·UI 用 `STYLE_OBJ + NEG_OBJ` 产品特写配方，避免模型画出人物（初版长剑出图是人物+怪物，已修）。`manifest.version=2`、`post.key='rembg'`、无 `grid/palette/outline`；`gen.py` 默认模型/步数同步。旧素材归档 `art/raw_anime_v1/`、`backup/v1.2/assets/`。 | `art/build_manifest.js`、`art/manifest.json`、`art/gen.py`、`art/README.md` |
| V36 | 全量衔接：取消像素化 + 主题统一 | `postprocess.py` 保留 rembg 抠底、去掉像素网格改 LANCZOS 平滑；CSS 18 处 `image-rendering: pixelated` → `auto`，色板由暗金皮革改为深空蓝青（扫描线 + 青色辉光）；`ui.js` 版本 v2.0、`shell.html` 页脚「v2.0 · 机甲远征」；`package.py` 打包 `dist/oathlands-v2.0.zip`（实际文件名 oathlands-v2.0.zip）。修复三合一 15% 跳级导致的 `sanity.js`/`smoke.js` 随机断言失败（与 v1.2 `bag.js` 修复同类）。游戏玩法与数值不变。 | `src/style.css`、`src/ui.js`、`src/shell.html`、`test/sanity.js`、`test/smoke.js`、`test/bag.js` |

---

## 4j. v1.2 改动清单（v1.1 → v1.2，按用户要求：继续借鉴《塔斯克巴英雄》——炼金工坊 / 神龛供奉 / 自动化策略）

| # | 用户要求 | 实现 | 位置 |
|---|---|---|---|
| V30 | 继续借鉴《塔斯克巴英雄》：炼金（装备分解 / 重铸） | 新资源 **炼金尘**（`MATERIALS.dust`，背包材料行显示 ⚗）。合成页新增「**炼金工坊**」区块（三合一之后、符文打造之前），列出背包内非锁定装备，每行三个按钮：**分解**（`salvageFromBag`：锁定返回 null；产出 `salvageYield` = 炼金尘 `(3+ilvl×0.7)×品质倍率` + 矿石 `(1+ilvl×0.2)×倍率` + 草药 `(1+ilvl×0.15)×倍率`，记 `records.salvaged`，加炼金技能经验，日志 `⚗ 分解 …`）、**重铸**（`reforgeItem`：花 `reforgeCost` 尘+金币，保留部位/装等/品质/强化/孔位/符文/特效，仅用 `rollItemStats` 重掷基础属性与词条，重算 `score`，记 `records.reforged`）、**洗特效**（`rerollFx`：仅史诗/传说，花 `fxRerollCost` 尘+金币，`rollItemFx` 重掷 ⚡传奇特效，若重掷为空则保底随机 1 条）。锁定装备三按钮禁用。 | `src/core.js:salvageYield/reforgeCost/fxRerollCost/rollItemStats/salvageFromBag/reforgeItem/rerollFx`、`src/ui.js:tabCombine/handle salvage·reforge·reroll-fx`、`src/style.css:.alch-*` |
| V31 | 神龛供奉系统（永久加成，转生保留） | `state.shrine = { lv, xp, offers }`，`SHRINE_MAX=20`，`SHRINE_PER={atk:.015,hp:.015,gold:.04,xp:.04,drop:.015}`，升级需求 `shrineNeed(lv)=floor(45×(lv+1)^1.32)`（满级累计约 21413，≈90 次大供奉）。三档供奉 `SHRINE_TIERS`：小（木15/矿10 + 150 金 + 12 供奉值）、中（木45/矿35/药25 + 600 金 + 55）、大（木140/矿110/药80 + 2000 金 + 240）。`offerShrine` 扣金币与材料、`offers++`、加供奉值并循环升级：每升 1 级奖炼金尘 `12+lv×8` 与符文 1 枚（`makeRune(hero.level, 1+floor(lv/4))`），满级清零经验并拒绝继续供奉。`stats()` 末尾按 `shrineBonus(lv)` 叠加：攻击/生命 ×(1+加成)、经验/金币/掉率 加算。誓约页新增神龛区块（等级 Lv N/20、当前加成、进度条、下一级提示、三档供奉按钮）。`prestige` 保留神龛，`hydrate` 清洗（`lv` 0..20、`xp` 上限 `shrineNeed(lv)-1`、满级清零）。 | `src/core.js:SHRINE_MAX/SHRINE_PER/SHRINE_TIERS/shrineNeed/shrineBonus/offerShrine/stats/hydrate/prestige`、`src/ui.js:tabOath`、`src/style.css:.shrine-*` |
| V32 | 自动化策略：自动熔解阈值 / 自动三合一 / 自动补药 | 战斗页开关区由 4 个扩为 **7 个按钮**：原 4 开关（自动饮药/自动装备/自动熔解/自动前往）+ `熔解阈值` 循环按钮（`state.autoMeltR` 0..3 对应「仅普通 / 普通+精良 / 普通+精良+稀有 / 普通+精良+稀有+史诗」，`AUTO_MELT_LABELS`；`equipOrMelt` 自动熔解条件改为 `item.r <= autoMeltR && effScore(item) <= effScore(cur)`）+ `自动三合一`（`autoCombine`，`autoCombineTick` 每次 tick 最多 20 次把背包里 3 件同部位同品质合成高一档，跳过锁定装备）+ `自动补药`（`autoBuyPot`，`autoBuyPotTick` 在药水 < `AUTO_POT_KEEP=8` 且金币 ≥ 25 时循环买到 8 瓶，日志 `⚗ 自动补药：购入 N 瓶药水`）。`tick()` 开头跑补药、战斗采集后跑三合一。`hydrate` 清洗 `autoMeltR`（`intIn(...,0,3,1)`）与 `autoCombine/autoBuyPot`。 | `src/core.js:AUTO_MELT_LABELS/AUTO_POT_KEEP/autoBuyPotTick/autoCombineTick/equipOrMelt/tick/hydrate`、`src/ui.js:updateFightView(swSig)/handle cycle-melt·toggle` |
| V33 | 图鉴 / 文案 / 测试与样式 | 图鉴纪录新增「分解装备 / 重铸次数 / 供奉次数」；誓约页保留说明与原型说明同步更新（保留神龛、18 区域 / 22 节点）。`sanity.js` 新增 v1.2 断言（分解与锁定拒绝、重铸保留强化/品质/孔位并扣尘金、洗特效保底 1 条且精良不可洗、神龛扣料/升级奖励/攻击加成/满级拒绝、自动补药补到 8 瓶与金币不足不生效、自动三合一 3 精良→1 稀有、自动熔解阈值、存档往返、旧存档补齐、转生保留神龛且炼金尘归零）；`smoke.js` 开关断言改为 7 元素并新增炼金工坊 / 神龛 / 熔解阈值 / 自动三合一 / 自动补药 UI 断言（截图 `04-alchemy`、`03b-shrine`、`03c-shrine-up`）；`bag.js` 三合一断言兼容 15% 跳级（`r===1||r===2`）。 | `src/ui.js:tabCodex/tabOath/tabBag`、`test/sanity.js`、`test/smoke.js`、`test/bag.js`、`src/style.css:.switch/.alch-*/.shrine-*/.mat-glyph` |

---

## 4i. v1.1 改动清单（v1.0 → v1.1，按用户要求：借鉴《塔斯克巴英雄》的装备系统）

| # | 用户要求 | 实现 | 位置 |
|---|---|---|---|
| V27 | 借鉴《塔斯克巴英雄》的装备系统（一）：孔位 + 符文镶嵌 | 参考其「魔方系统」的合成 / 镶嵌 / 移除思路，按现有 5 档品质分配孔位 `SOCKETS_BY_R = [0,0,1,2,3]`（普通/精良无孔，稀有 1、史诗 2、传说 3）。新增 10 种符文词条 `RUNE_STATS`（攻击 +7% / 生命 +5% / 护甲 +8% / 暴击 +1.8% / 暴伤 +10% / 攻速 +4% / 吸血 +1% / 掉率 +3.5% / 经验 +3.5% / 金币 +7%，基数按装等缩放、品质倍率 `1+0.4×r`）。`state.runes` 符文背包（上限 `RUNE_CAP=60`，满则自动熔解为金币）、`state.nextRune` 自增 id；`makeRune / runeName / sanitizeRune`；`craftRune`（8 矿 + 5 药 + 600 金，品质随锻造等级 /5 提升）；`socketRune(state, uid, runeId, sockIdx)` 默认找第一个空孔，写入 `item.runes[si]` 并重算 `effScore`；`unsocketRune(state, uid, sockIdx)` 花 200 金移除并销毁符文；`meltRune` 熔解回收金币。`effStats` 在强化倍率之上叠加全部符文属性（因此 `stats` / `score` / 战力自动生效）。符文掉落：BOSS 必掉（`2 + 福星×5` 品质加成）、小怪 3%。 | `src/core.js:SOCKETS_BY_R/RUNE_STATS/RUNE_CAP/RUNE_CRAFT_COST/UNSOCKET_COST/makeRune/runeName/craftRune/socketRune/unsocketRune/meltRune/effStats/addRune/hydrate/newGame` |
| V28 | 借鉴《塔斯克巴英雄》的装备系统（二）：装备词条分级与传奇特效 | 参考其「史诗 / 不朽 / 奥术」品质附带特效的设计，新增 `ITEM_FX` 9 种 ⚡传奇特效：**连击**（普攻 10% 追加 50% 伤害）、**灼烧**（50% 概率点燃 3 秒）、**震慑**（6% 概率眩晕 1 秒）、**斩杀**（目标 <30% 血时伤害 +25%）、**嗜魂**（击杀回 2% 生命）、**专注**（技能触发率 +25%）、**荆棘甲**（反伤 +8%）、**贪婪**（金币 +15%）、**博学**（经验 +15%）。`rollItemFx(r)`：史诗 60% 出 1 条、传说必出 1 条且 40% 再出 1 条（不重复）。`sanitizeItem` 白名单清洗 `fx`（≤2 条、去重）；`stats` 汇总为 `s.fx = {id: count}`；`playerHit / killMonster / combatTick` 分别接入对应效果（连击/斩杀/专注在 `playerHit`，灼烧/震慑在 `playerHit` 附加、`combatTick` 结算，嗜魂/贪婪/博学在 `killMonster`，荆棘甲在 `combatTick`）。 | `src/core.js:ITEM_FX/ITEM_FX_MAP/rollItemFx/makeItem/sanitizeItem/stats/playerHit/killMonster/combatTick` |
| V29 | 借鉴《塔斯克巴英雄》的装备系统（三）：锁定 / 跳级 / UI 与存档兼容 | ① 装备锁定 `it.lock`：`toggleLock(state, uid)`，`meltFromBag` 对锁定装备返回 0，`meltBagBy` 跳过锁定，自动熔解同样不碰；② 三合一 15% 概率跳级（品质 +2、装等额外 +2）；③ UI：`fxTagsHtml`（⚡ 标签带颜色与悬停说明）、`sockDotsHtml`（◇/◈ 孔位点）、`runeStatText`；装备页新增「符文背包」网格（`data-act=rune-in` 镶嵌 / `rune-melt` 熔解，无空孔时禁用并提示），当前部位详情卡显示已镶嵌符文芯片（× 移除）与空孔；背包卡片显示孔位点、⚡标签与 🔒 锁定/解锁按钮；合成页新增「符文打造」配方与 15% 跳级说明；④ 存档兼容：`hydrate` 清洗 `runes`（上限 60、id 去重）、`sanitizeItem` 为旧装备重建 `sockets / runes[] / fx / lock` 并重算 `score`，旧存档打开后自动补齐空孔。 | `src/core.js:toggleLock/meltFromBag/meltBagBy/combine/sanitizeItem/hydrate`、`src/ui.js:fxTagsHtml/sockDotsHtml/runeStatText/gearPickedCard/gearLibCard/tabGear/tabBag/tabCombine/handle`、`src/style.css:.fx-tags/.sock*/.gpick-socks/.rune-*/.bag-card.locked`、`test/sanity.js`、`test/smoke.js` |

---

## 4h. v1.0 改动清单（v0.9 → v1.0，按用户两点要求）

| # | 用户要求 | 实现 | 位置 |
|---|---|---|---|
| V25 | 截图里的 4 个开关（自动饮药/自动装备/自动熔解/自动前往新关卡）移动到主页面 | 装备页 `tabGear` 删除 `.switches` 开关区；主页面战斗页 `buildFightView` 在「当前战斗」卡片下方加 `<div class="switches" id="fightSwitches">`，`updateFightView` 按 `swSig` 重建 4 个开关（点击仍走 `data-act=toggle` 委托，自动推进开启时立即 `autoAdvanceZone`）。 | `src/ui.js:buildFightView/updateFightView/tabGear` |
| V26 | 普通/困难/炼狱按阶段解锁：3 个大陆打完后解锁困难，困难的 3 个大陆打完后解锁炼狱 | 新增 `state.clears = { normal:{}, hard:{}, hell:{} }`（区域 index → true，`hydrate` 清洗，旧存档回退普通并补齐）。`killMonster` 击败 BOSS 时写入 `state.clears[state.difficulty][zone]`，并提示「通关：<地图>」与「阶段解锁：<难度> 已开放」。`difficultyUnlocked` 改为：普通默认；困难 = 普通难度下 3 张地图的 6 个区域 BOSS 全击败；炼狱 = 困难难度下 3 张地图全通。`realmCleared()` / `clearedRealmCount()` 导出；战斗页难度行加 `.diff-hint` 显示下一档进度（🔒 困难：普通难度通关 0 / 3 张地图）。`prestige` 转生保留 clears。 | `src/core.js:DIFFICULTIES/difficultyUnlocked/realmCleared/clearedRealmCount/killMonster/hydrate/prestige`、`src/ui.js:updateFightView`、`src/style.css:.diff-hint` |

---

## 4g. v0.9 改动清单（v0.8 → v0.9，按用户要求：群攻大改 + 借鉴《塔斯克巴英雄》）

| # | 用户要求 | 实现 | 位置 |
|---|---|---|---|
| V20 | 群攻，需要大改，天赋、图片、等等全都要改 | **战斗从单怪 1v1 改为波次多怪同屏**：`combat.monsters[]` 承载当前波（3~6 只，`waveSize()` = 3 + 等级/25 + `stats.aoeSize`，上限 6）；`spawnWave()` 每只怪属性/经验/金币按 `WAVE_SCALE=0.62` 缩放，保持总收益与原单怪接近；`playerHit()` 一次普攻命中波次内**全部**存活怪（主目标全额、其余按 `splash = 0.55 + 天赋` 溅射，最低 1 点），技能触发（眩晕/灼烧）同样作用于全体；`killMonster(state,s,m)` 处理单只死亡并从数组移除，**清空整波才 `killCount++`**；`combatTick()` 让每只存活怪按各自频率攻击英雄，灼烧/荆棘逐只结算；BOSS 波 = BOSS + 2 随从（随从同样 0.62 缩放）；`combat.monster` 保留为波次首只的兼容引用（旧存档 `hydrate` 自动把 `monster` 迁移进 `monsters[]`）；`records.waves` 统计波次。 | `src/core.js:spawnWave/playerHit/killMonster/combatTick/waveSize/hydrate/records` |
| V21 | 天赋要改 | 守系路线 B 新增「**横扫**」（`t_sweep`，tier2，parent `t_tough` need2）：群攻溅射 +6%/级，3 级起 `aoeSize +1`（多打 1 只）；运系「天命」改为「**群猎**」（`t_fate`）：溅射 +4%/级 + 首领额外掉落 +10%/级；`stats` 新增 `splash` / `aoeSize` 字段；天赋树 21 → **22 节点**（smoke 断言同步 22）。 | `src/core.js:TALENTS/stats`、`test/sanity.js`、`test/smoke.js` |
| V22 | 图片要改 | 三职业 `proc` 全部群攻化并指向新特效：铁卫「**横扫**」`fx_aoe_cleave`（群晕 1.2s）、焰术士「**陨石**」`fx_aoe_meteor`（群伤 + 灼烧）、寻影者「**箭雨**」`fx_aoe_rain`；`art/build_manifest.js` 的 `FX_EN` 新增 3 条群攻特效描述、`TALENT_EN` 新增 `t_sweep` 图标描述；MOSS-FET V10 生成 4 张新素材（3 特效 GIF + 1 天赋图标），索引 314 → **318** 条。 | `art/build_manifest.js`、`src/core.js:CLASSES`、`assets/` |
| V23 | 借鉴《塔斯克巴英雄》的大概逻辑 | ① **群怪 AOE 定位**：参考其「骑奶法」组合里法师火球+陨石大范围清群怪的思路，把三职业的爆发技能全部改为群体生效，并让战士群晕承伤 / 法师群伤爆发 / 游侠高频多目标各有侧重；② **自动选目标优先级**：`playerHit` 每次出手先对目标排序——**首领优先，其次残血收割**（hp/maxHp 最低者作为主目标吃全额，其余吃溅射），对应其「自动按优先级释放技能、切换目标」；③ 保留其「低血自动喝药 / 自动拾取掉落」的挂机体验（v0.2 已有）。 | `src/core.js:playerHit` |
| V24 | UI 多怪同屏 | 战斗舞台 `.bs-mon` 改为 `.bs-foes` 容器 + 最多 3 个 `.bs-foe` 槽位（主怪居中放大 148px、副怪 108px，紧凑模式 96/74px），每槽位独立立绘/受击抖动/暴击闪/飘字；主怪飘字带「×N」群攻标记；波次 >3 只时 `.bs-idle` 显示「+N 只」；战斗页底部改为波次汇总（「灰鬃狼 等 3 只 · Lv1 · 群攻波次」+ 总血条）；迷你窗/左侧英雄栏同步显示波次数量；`__oath.pause()` 测试钩子让装备库断言稳定。 | `src/ui.js:makeFoeSlot/createStage/updateStage/updateFightView/updateMiniView/renderHero`、`src/style.css:.bs-foes/.bs-foe/.bs-idle` |

---

## 4f. v0.8 改动清单（v0.7 → v0.8，按用户两点要求）

| # | 用户要求 | 实现 | 位置 |
|---|---|---|---|
| V18 | UI 的左边有点细 | 纯 CSS：`.layout` 左栏 322→372px、`.hero-panel` padding 14→17px、头像 62→76px、`hero-name` 16→18px、`.stat-grid` 字号 12→13px、`.log` 高度 158→245px（填充下方空白）；副作用「誓约」页签换行 → `.tabs button` padding 14→9px 使其回到单行。 | `src/style.css` |
| V19 | 加上自动升级去新关卡和新地图的开关 | 新增 `autoAdvance` 状态（默认 **false**，`hydrate` 兼容旧存档）；`autoAdvanceZone(state)` 在每次升级（`gainXp` 的 up 分支）后自动跳到「已 `req` 解锁 + `wallMet` 关卡墙达标 + lvl 最高」的区域，可跨大地图；墙未达标的区域被跳过以免卡死。装备页开关区加第 4 个开关，点击开启时立即推进一次。 | `src/core.js:autoAdvanceZone/gainXp/hydrate`、`src/ui.js:tabGear/handle toggle`、`src/style.css` |

---

## 4e. v0.7 改动清单（v0.6 → v0.7，按用户两点要求）

| # | 用户要求 | 实现 | 位置 |
|---|---|---|---|
| V16 | 每个大陆上的小关太少了 | 每张大地图从 3 区扩到 **6 区**（共 18 区）。新增 9 关：大陆「黑棘荒原 / 锈铁要塞 / 古树遗迹」、海上「珊瑚暗礁 / 深海渊庭 / 风暴海眼」、天空「星辉回廊 / 永恒圣殿 / 万象王庭」；`REALMS.zones` 每图 6 个 index，关卡墙覆盖到后期 12 个 BOSS（最终阿卡夏 Lv98/转8/战力30000）。美术 MOSS-FET V10 再出 72 张（36 怪 + 9 首领 + 9 天赋 + 9 地图 + 9 舞台），清单 242→314。 | `src/core.js:ZONES/REALMS`、`art/build_manifest.js`、`src/ui.js:updateFightView` |
| V17 | 天赋改成那种带分支的 | 天赋从 3 系 × 4 线性节点（12）改为 **3 系 × (1 根 + 2 路线各 3 层) = 21 节点**：每系根（tier0）需先点 2 级，之后两条分支独立递进（tier1 需根2级、tier2 需同分支上层2级、tier3 需上层3级）。战系 A 暴击攻速 / B 破甲重击；守系 A 护甲回复 / B 生命韧性；运系 A 财富掉落 / B 机缘。新增 `talentUnlocked`，`buyTalent` 改用 `parent/need`；旧 12 个 id 与效果保留（存档兼容）。9 个新天赋接入 `stats`（破甲/重劈/战意/坚韧/荆棘/不屈/洞察/福星/天命）与战斗：破甲改 `playerHit` 有效护甲、战意低血加成、荆棘反伤、不屈致死减免、福星提品质权重、天命首领额外掉落。UI `tabTalent` 改为树状：根节点在上、`.tree-split` 分叉、两条 `.tree-path` 各 3 层 + `.tree-link` 连线，锁定节点显示所需前置等级。 | `src/core.js:TALENTS/buyTalent/talentUnlocked/stats/playerHit/combatTick/killMonster`、`src/ui.js:tabTalent/talentNode`、`src/style.css .talent-tree` |

---

## 5. 验证记录（2026-12-19 实跑，v2.7）

- `python build.py`（371,257 chars / 6,481 行 / 318 assets）→ `node test/run_all.js` 5 文件全过 **142 条 `ok -`**（`art/preview/test_run_all_v27.txt`，含 sanity 第 19 节 v2.7 断言 9 条 + smoke 横幅断言 2 条）。
- `node test/smoke.js --shots art/preview/smoke_v27/`（`art/preview/smoke_v27_shots_run.txt`）通过；`05aa-craft-upgrade.png`：底部战利品横幅绿色描边、kicker「✦ 锻造 ✦新图鉴」、绿色徽章「▲ 强于当前 +38」，左侧日志行绿色高亮；`05ab-combine-upgrade.png`：kicker「✦ 合成 ✦」、徽章「▲ 强于当前 +247」，布局无溢出。
- 数据层自检：锻造产出当前 i1 普通武器 → i14 稀有，`upgrade>0` 且 `source='craft'`；三合一 3×i5 精良 → i7 稀有，`upgrade>0` 且 `source='combine'`；弱于当前装备（i60 传说）合成产出 `upgrade=0`；`hydrate` 往返保留 `upgrade / source`；掉落来源仍是 `drop`。
- 回滚点 `backup/v2.7/`；打包 `dist/oathlands-v2.7.zip`。

## 5. 验证记录（2026-12-19 实跑，v2.6）

- 出图：`PYTHONNOUSERSITE=1 F:/ComfyUI/python/python.exe art/gen.py --id char_warrior_portrait char_warrior_battle char_mage_portrait char_mage_battle char_ranger_portrait char_ranger_battle --force`（ComfyUI 0.49.1，`moss\Moss-PaxSinica_V3_bf16.safetensors`，12 步，1024²；启动需 `PYTHONNOUSERSITE=1`，否则会 import 到 user-site 的 CPU 版 torch 报 `Torch not compiled with CUDA enabled`）；6 张 24–45s/张完成；`art/postprocess.py --id ... --force` rembg 抠底 + 平滑缩放 → `assets/characters/char_*.png`（384²）；`node art/build_manifest.js` 重跑后 6 条 character 的 prompt/negative/seed 保持一致。
- 目检（新成品）：6 张均单人、主体完整、抠图无残留（旧版 mage_battle 背后的怪物群、ranger_battle 的杂物残影已消失）；`art/preview/smoke_v26/01-class.png` 职业选择页三张立绘、`02-fight.png` 机师槽位、`03-oath.png` 军衔卡片布局正常。
- OLLAMA 质检：`ollama serve` 后台启动（`ollama list` 退出会连带关掉服务，需单独起服务）；`python art/ollama_check.py --final --out art/preview/ollama_check_v26_final.txt`（模型 `huihui_ai/qwen3-vl-abliterated:4b`，6 张成品，首张加载 ~106s、后续 13–18s/张）：6 张全部「单人 / 主体完整 / 缺陷无 / 背景杂物或抠图残留无 / 评分 10」；注：mage_portrait 一行模型把「职业设定」误读成铁卫（实际主体为深灰橙红轻甲 + 橙色电容核心 + 散热鳍片余烬的术士，人工目检确认）；原图检查输出 `art/preview/ollama_check_v26_raw.txt`。
- 回归：`python build.py`（369,377 chars / 6,463 行 / 318 assets）→ `node test/run_all.js` 5 文件全过 **140 条 `ok -`**（`art/preview/test_run_all_v26.txt`，含 sanity 第 18 节 v2.6 军衔断言 20 条 + smoke 军衔 UI 断言 2 条）；`node test/smoke.js --shots art/preview/smoke_v26/` 通过（`art/preview/smoke_v26_run.txt`），`03-oath.png` 目检军衔卡片（列兵徽章 / 下一军衔 上等兵 还需 1 次 / 进度条 / 20 阶列表列兵高亮）、`02-fight.png` 顶栏「列兵 军衔」chip 与英雄面板「列兵」徽章正常。
- 军衔数值自检：`G.rankInfo` 列兵→全球上将 20 阶；`hero.prestiges = 15`（军士长，第 6 阶）→ `gold +0.10 / xp +0.075 / drop +0.025`，`atk/hp` 不变；`prestiges 2 → 3` 转生写「军衔晋升：上等兵 → 下士」；`prestiges 4 → 5` 不写晋升日志；存档往返 `prestiges 45` → 少校。
- 临时文件：`art/gen_v26_chars.log`、`art/comfy_start.log`、`art/ollama_serve.log` 为本次运行日志；`art/ollama_check.py` 为新增工具脚本（保留）。

## 5. 验证记录（2026-12-19 实跑，v2.5）

- `python build.py && node test/run_all.js`：5 个测试文件全过，**138 条 `ok -` 断言**（全文 `art/preview/test_run_all_v25.txt`）；`sanity` 第 17 节 v2.5 断言（首领 10 波且只在第 11/21 波出现 / `prestigeByDiff` / 四难度关卡墙 `[30,1,1] [40,2,1.8] [55,3,3.2] [70,4,5.5]` / 存档往返与旧档补齐 / 科技 317 与分层成本 / `techToCores` / `bossFirst` / 精英 0.17 不中 0.10 命中 / `GOLD_RATE 1.6` 与金币公式 / 金币熔铸（未解锁拒绝、3000、×1.18、20 次上限、转生重置）/ 职业面板与铁卫被动 / `autoAdvanceZone` 回落与首通触发 / 天赋 138 / 25 首领必出传说 / 旧档补齐 v2.5 字段）；`bag/migrate/assets/smoke` 全 PASS，控制台零报错。
- `test/smoke.js --shots art/preview/smoke_v25/`：战斗页「每 10 波 → 首领现身」与「首领进度 n / 10」、未达标 BOSS 关卡墙提示；科技页点击研究扣 3 点（`techPts 2`）；背包一键合成扣 270 金（Lv20）；深渊页 5 张 `.bless-card` / 2 组 `.bless-grid`（新增金币熔铸星核 + 研究点兑换星核），点「金币熔铸星核」扣 3,000 金换 1 星核（本次转生 1 / 20）；截图 `02-fight.png`、`03-abyss.png`、`03-oath.png` 已目检，布局正常。
- `node test/balance_audit.js --sim 8 > art/preview/balance_audit_v25.txt`（240 行）：职业 Lv100 裸装 DPS 铁卫 2,507 / 术士 2,744 / 游骑 2,861（差 ≤ 15%）；同级小怪 TTD 28–30 s；天赋 138、科技 317；24h 预期路线（铁卫，多次运行区间）：普通 351–371 min → 困难 796–815 min → 炼狱 1,132–1,134 min → 梦魇 1,426–1,435 min（约 23.8–23.9h；另一次 24h 时 17/18），转生 38 次、印记约 900、死亡 0；8h 自动游玩（普通，含转生，多次运行区间）：约 6h 通关 18/18；8h 等级 139–166、首领 2,282–3,164、累计金币 铁卫 55–71M / 术士 51–67M / 游骑 61–101M，三职业 0 死亡。
- 修复的问题：⓪ 铁卫被动反伤（`s.thorn`）会绕过「未破盾首领免伤」让 Boss 掉血（`test/sanity.js`「关卡墙未达标 BOSS 满血免伤」偶发失败）→ `combatTick` 反伤分支加 `!(m.boss && m.wall === false)` 判断，连跑 6 次 sanity 与 2 次 run_all 稳定通过；① `spawnWave` 首领按 10 波计数时，群攻同 tick 多杀使 `killCount` 一次 +N（首领第 3/6/9 波就出）→ 引入 `combat.waveDone` 每波只计 1 次，断言 bossWaves 变为 `[11,21]`；② `sanity` 关卡墙断言因 `makeItem` 品质随机 → 固定普通品质 `makeItem(slot,30,0,0)` 并区分 `marks=0 / marks=10`；③ 8.4 怪物攻击导致关卡墙免伤测试角色被打死 → 给该用例补 `inv.potion = 99`；④ smoke 深渊页 `.bless-card` 3→5、金币熔铸用例需先 `__oath.pause(true)` 再断言金币。
- 验收偏差（如实记录，详见 `DESIGN.md`「v2.5 实施状态」）：`DESIGN.md` §5.2 的「普通 3h / 解锁深渊 12–15h」未达——实测 24h 预期路线普通 351–371 min、四档全通约 23.8–24h；8h 模拟的金币结余（18.6–67.7M）与首领击杀（2,282–3,164）高于验收线，主因是普通全通后 bot 仍留在普通难度刷 2h + 首领降频后装备获取变慢使每轮转生腿变长（A/B 实验：单独放宽强化成本或关卡墙对战局时长影响 < 5%）。
- 遗留：无新增美术需求；`package.py` docstring 已同步 v2.5；临时补丁脚本已删除。
- 打包 `dist/oathlands-v2.5.zip`；回滚点 `backup/v2.5/`。

## 5. 验证记录（2026-12-19 实跑，v2.4）

- `python build.py && node test/run_all.js`：5 个测试文件全过，**136 条 `ok -` 断言**（全文 `art/preview/test_run_all_v24.txt`）；`sanity` 第 16 节 v2.4 断言（自动符文合成默认开启 / 9 枚精良级联 4 次 → 1 枚史诗、扣 4×300 金 / 关闭自动后 tick 不消耗、`combineAllRunes` 手动可用 / 金币不足不合成 / 满包开启自动合成腾位入包 / 关闭时满包熔解金币 / `autoRuneCombine` 存档往返与旧档默认开 / `runeMeltValue`）；`bag/migrate/assets/smoke` 全 PASS，控制台零报错。
- `test/smoke.js --shots art/preview/smoke_v24/`：战斗页 8 个开关控件（含 `autoRuneCombine`，打开即把 3 枚精良合成 1 枚稀有以上，金币 1000→700）；背包符文区 `.rune-group` 2 组 / 4 枚、`.rune-tools`（开关 + 一键合成）、`.rune-bar` 容量条、每卡 `+X 金` 熔解与「去镶嵌 →」；点一键合成后 4→2 枚、金币 2000→1700；开关 on/off；点「去镶嵌 →」自动选中空孔部位并跳到装备页。截图 `03f-bag-overview.png`、`03g-rune-bag.png` 已目检，布局正常。
- 修复的测试问题：`combineAllRunes` 内部 `addRune` 触发 `autoRuneCombineTick` 重入 → 增加 `state._runeBusy` 防重入；`test/sanity.js` 补导出 `G.addRune`；级联次数断言固定 `Math.random` 避免 12% 跳级导致偶发 3 次。
- 遗留：无新增美术需求（符文沿用既有 `rune_*` 图标）。
- 打包 `dist/oathlands-v2.4.zip`；回滚点 `backup/v2.4/`。

## 5. 验证记录（2026-12-19 实跑，v2.3）

- `python build.py && node test/run_all.js`：5 个测试文件全过，**130 条 `ok -` 断言**（全文 `art/preview/test_run_all_v23.txt`）；`sanity` 新增第 15 节 v2.3 断言（天赋 32 节点 / 终极节点多前置 / 新天赋属性 / 压制实测 +24% / 科技 13 节点与前置扣点 / 科技各效果 / 过载超频 19s 冷却 11s 增益 / 熔解分解 +24% / 研究点来源 / 深渊里程碑与 9999→10000 / 转生保留 / 旧档补齐）；`bag/migrate/assets/smoke` 全 PASS，控制台零报错。
- `test/smoke.js --shots art/preview/smoke_v23/` 新增/更新界面断言：天赋页 3 系 32 节点 + 3 个终极节点（`.tree-cap`）；科技页 3 学科 13 节点、研究点徽章、锁定节点、点击「研究 · 1 点」后 `tech.th_pen=1 / techPts=4`、空间扩容 48 → 56；深渊页「∞ 层数无上限」与里程碑行；共 11 个页签且 `#tabs img.tab-ico` 仍为 9 个。截图 `03-talent.png`、`03-talent-cap.png`、`03-tech.png`、`03-tech-after.png`、`03-abyss.png` 已目检，布局正常。
- 修复的测试问题：`test/sanity.js` 中「符文合成扣金币并产出一枚高一档符文」因 `combineRunes` 12% 跳级到史诗偶发失败，改为接受 r=2 或 r=3。
- 遗留：科技页签无专属 `ui_tab_tech` 图标（emoji `⚙` 回退）；新增 10 个天赋节点 `noArt:true` 无专属 `talent_*` 美术（文字回退），如需补齐走美术流水线后去掉 `noArt` 并恢复 `test/assets.js` 校验。
- 打包 `dist/oathlands-v2.3.zip`；回滚点 `backup/v2.3/`。

## 5. 验证记录（2026-12-19 实跑，v2.2）

- `python build.py && node test/run_all.js`：5 个测试文件全过，**123 条 `ok -` 断言**（全文 `art/preview/test_run_all_v22_final.txt`）；`sanity` 新增第 14 节 v2.2 断言（威胁等级 / 梦魇解锁 / 符文之语 / 符文合成 / 暗金 / 首领保底 / 过载 / 异常信号事件 / 深渊 / 旧存档补齐）；`bag/migrate/assets/smoke` 全 PASS，控制台零报错；`test/early.js`、`test/deaths.js` 无报错。
- `test/smoke.js` 新增 v2.2 界面断言：威胁等级控件 ±、过载按钮、深渊页与进入/撤离深渊、符文之语徽记（狂战之魂）、暗金战利品横幅、符文之语列表（8 条）、背包总览 / 48 格 / 符文背包 / 全部熔解二次确认。连续 6 次运行通过。
- 修复的测试问题：① 2b 装备测试开始时清空 8 个部位（此前角色在前期挂机中随机装备了带 `atk` 百分比加成的暗金，导致「镶嵌后攻击 +40」随机断言失败）；② `migrate.js` 脏存档条数改为 `BAG_CAP + 16`；③ 「全部熔解」确认弹窗同步到锁定装备测试（只剩锁定装备时不弹确认）。
- 截图 `art/preview/smoke_v22/`：`03-abyss`（深渊页：层数 / 历史最高 / 星核 / 本层奖励 / 三张深渊祝福卡）、`03-abyss-fight`（深渊第 1 层 3 只 Lv101 怪 + 本层进度 0/3）、`02g-threat`（4 档难度 + 威胁等级控件）、`03d-runeword`（符文之语「狂战之魂」徽记与 3 孔）、`03e-loot-fx`（暗金「星陨」战利品横幅）、`04b-runewords`（8 条符文之语 + 符文合成）、`03f-bag-overview`（背包总览：装备 3/48 格 · 符文 3/60 枚 + 分项计数 + 符文背包）。
- 遗留：深渊页签无专属 `ui_tab_abyss` 美术图标，使用 emoji `✧` 回退（`#tabs img.tab-ico` 仍为 9 个）；`fx_hit / fx_crit` 仍带少量人形（沿用 v2.1 结论）。
- 打包 `dist/oathlands-v2.2.zip`；回滚点 `backup/v2.2/`。

<details>
<summary>v2.1 验证记录（历史）</summary>

## 5. 验证记录（2026-12-19 实跑，v2.1 文案科幻化）

- `node test/run_all.js`：5 个测试文件全过，**106 条 `ok -` 断言**（`art/preview/test_run_all_v21_final.txt`）；`sanity/bag/migrate/assets/smoke` 全 PASS，控制台零报错。
- 修复：改名后 `assets/index.json` 的 `name` 仍是旧名导致 `test/assets.js` 报 193 项缺失 → 用脚本把 manifest 新名同步进索引（251 条变更）后通过。
- 截图 `art/preview/smoke_v21_final/`：`01-class`（铁卫/等离子术士/轨道游骑 + 新描述）、`02-fight`（异星丛林·废土掠夺者、修复液 5、纤维木与合金矿引导）、`03b-shrine`（核心神殿 Lv 0/20、充能值、小/中/大充能、纳米尘+符文×1）、`03-gear` 等。
- 打包 `dist/oathlands-v2.1.zip`；回滚点 `backup/v2.1/`。

</details>

<details>
<summary>v2.0 验证记录（历史）</summary>

## 5. 验证记录（2026-12-18 实跑，v2.0 美术全量重出）

**出图**：`node art/build_manifest.js` 重建 318 条清单（科幻描述表全部替换）；`art/gen.py --all` 后台跑 2 小时 26 分，本轮生成 **311 张 + 7 张试点 = 318 张，0 失败 / 0 超时**（日志 `art/gen_v2.log`）。样张 `art/preview/v2_mid_z1-z4.png`；13 类素材联系表 `art/preview/contact_*.png` 与浏览器浏览页 `art/preview/gallery.html` 全部重建。
**后处理**：`art/postprocess.py --id-file … --force` 分 3 批共处理 318 张（BRIA-RMBG ONNX 抠底 + LANCZOS 平滑缩放，取消像素化），`art/make_gifs.py` 重建 **14 个透明 GIF**（11 战斗特效 + 3 职业普攻）；核验 `stale = 0`（无旧版素材残留）。
**目检与返工**：初版装备/道具图标被 `STYLE` 里的「机甲与外星生物」带偏成人物+怪物 → 新增 `STYLE_OBJ/NEG_OBJ` 产品特写配方后重出 4 张样张通过；初版 10 个通用 fx 全是机甲/怪物而非法术光效 → 新增 `STYLE_FX/NEG_FX` 后重出 10 张（`fx_loot` 纯金币光效、`fx_aoe_cleave` 机甲群攻弧光、`fx_levelup` 纯光柱通过；`fx_hit/fx_crit` 仍混有少量持光剑人形，仅作 0.5s 闪光覆盖，影响很小）；`ui_slot_cloak` 初版画出女性面孔 → 加强「空斗篷/无人」负向后重出通过。
**测试**：`python build.py && node test/run_all.js`（全文 `art/preview/test_run_all_v20_final.txt`）：5 个测试文件全过，**106 条 `ok -` 断言**，SMOKE PASS。截图 `art/preview/smoke_v20_final/`（`02-fight` 机甲与外星怪同屏 + 深空蓝青主题、`03-gear` 机甲立绘 + 科幻装备图标）。
**打包**：`dist/oathlands-v2.0.zip`（HTML + 318 项素材 + 文档）；`backup/v2.0/` 回滚点，`backup/v1.2/` 保留 v1.2 源码与旧二次元素材。

</details>

<details>
<summary>v1.2 验证记录（历史）</summary>

## 5. 验证记录（2026-12-18 实跑，v1.2）

`node test/run_all.js` **v1.2 最终版**：5 个测试文件全过（断言全文见 `art/preview/test_run_all_v12.txt`）：
- `sanity.js`：新增 v1.2 断言（分解产出炼金尘/矿石/草药且锁定装备拒绝分解与重铸、重铸保留 `up/r/ilvl/sockets/fx` 并扣尘与金币、洗特效保底 1 条且精良不可洗、神龛小供奉扣料与供奉值、非法档位拒绝、大供奉升级奖励符文与炼金尘、攻击加成 `atk0×(1+shrineBonus)`、满级不可供奉、自动补药补到 8 瓶且金币不足不生效、自动三合一 3 精良→1 稀有、自动熔解阈值 r>阈值保留 / ≤阈值劣于当前熔解 / 阈值 2 时稀有也熔、存档往返、旧存档补齐、转生保留神龛且炼金尘归零）；
- `smoke.js`：战斗页开关区断言改为 7 元素（4 开关 + 熔解阈值循环按钮 + 自动三合一 + 自动补药），新增炼金工坊 / 神龛 / 熔解阈值循环 / 自动三合一 / 自动补药 UI 交互断言（截图 `04-alchemy` 炼金工坊、`03b-shrine` 神龛、`03c-shrine-up` 神龛升至 Lv 2）；
- `bag.js`：三合一断言兼容 15% 跳级（`r===1||r===2`），修复偶发随机失败；
- 截图 `art/preview/smoke_v12b/`（`02-fight` 7 开关两行排列、`04-alchemy` 炼金工坊三列按钮、`03c-shrine-up` 神龛 Lv 2/20 加成与三档供奉）；打包 `dist/oathlands-v1.2.zip`；`backup/v1.2/` 回滚点。
- 注：`sanity.js`/`smoke.js` 的三合一断言也在 v2.0 同步兼容 15% 跳级（此前仅 `bag.js` 修复），连跑 8 次稳定。

</details>

<details>
<summary>v1.1 验证记录（历史）</summary>

## 5. 验证记录（2026-12-18 实跑，v1.1）

`node test/run_all.js` **v1.1 最终版**：5 个测试文件全过（95 条 `ok -` 断言，全文见 `art/preview/test_run_all_v11.txt`）：
- `sanity.js`：新增 v1.1 断言（按品质孔位数 0/0/1/2/3、`craftRune` 扣材料并产符文、`socketRune` 攻击 +40 且评分上升、已占孔位拒绝镶嵌、`unsocketRune` 扣 200 金并销毁符文、传说装备必带特效且可双特效、`stats.fx` 计数正确、锁定装备熔解返回 0 且 `meltBagBy` 跳过、`combine` 15% 跳级（stub `Math.random=0.01`）、`hydrate` 往返保留符文/特效/锁定、旧存档装备自动补齐 `sockets/runes[]`）；
- `smoke.js`：新增 v1.1 断言（符文背包 `.rune-grid` 渲染、传说武器 3 个 `.sock-chip` 与 ⚡标签、点击 `rune-in` 后攻击 +40 且芯片显示、点击 `rune-out` 扣 200 金、背包锁定后按钮变「解锁」且熔解禁用、「全部熔解」跳过锁定装备；截图 `03b4-rune-before / 03b4-rune-socket / 03b5-bag-lock`）；
- 截图 `art/preview/smoke_v11c/`（`03-gear` 装备页符文背包与孔位、`03-bag` 背包锁定、`03b4-rune-socket` 已镶嵌符文芯片、`03b5-bag-lock` 锁定装备）；打包 `dist/oathlands-v1.1.zip`；`backup/v1.1/` 回滚点。

</details>

<details>
<summary>v1.0 验证记录（历史）</summary>

## 5g. 验证记录（v1.0 历史）

`node test/run_all.js` **v1.0 最终版**：5 个测试文件全过（86 条 `ok -` 断言，全文见 `art/preview/test_run_all_v10.txt`）：
- `sanity.js`：难度断言改为阶段解锁（普通默认 / 未通关困难·炼狱锁定 / 转生不再直接解锁 / 通关 1 图不解锁 / 普通 3 图通关解锁困难 / 困难 3 图通关解锁炼狱 / clears 写入存档 / 旧存档无 clears 回退普通并补齐）；
- `smoke.js`：新增「4 个挂机开关位于主页面战斗页」「难度行显示下一档解锁进度」「装备页不再有开关」断言，难度切换改为模拟通关普通 3 图后切困难（截图 `02e-diff-hard`）；
- 截图 `art/preview/smoke_v10b/`（`02-fight` 主页面 4 开关 + 难度进度提示、`03-gear` 装备页无开关）；打包 `dist/oathlands-v1.0.zip`；`backup/v1.0/` 回滚点。

</details>

<details>
<summary>v0.9 验证记录（历史）</summary>

## 5f. 验证记录（v0.9 历史）

`node test/run_all.js` **v0.9 最终版**：5 个测试文件全过（82 条 `ok -` 断言，全文见 `art/preview/test_run_all_v09.txt`）：
- `sanity.js`：新增 v0.9 群攻断言（首波 3~6 只 / `monster` 兼容引用 / 横扫 3 级溅射 +18% 且 `aoeSize+1` / 群猎溅射叠加 / 一次普攻同时伤害多只 / 清波才推进 `killCount` / `records.waves` / 旧存档 `monsters[]` 补齐）；
- `smoke.js`：天赋树断言 21 → **22 节点**；群攻技能 GIF 断言改为 `fx_aoe_meteor`（焰术士·陨石）；装备库测试段加 `__oath.pause(true/false)` 稳定实时掉落计数；
- 截图 `art/preview/smoke_v09b/`（`02-fight` 三怪同屏 + 波次总血条 99/126、`02c-proc-slot` 陨石群攻特效、`03-talent` 横扫图标）；平衡 `art/preview/sim_v09.txt`（三职业不转生仍卡大陆最终关古树遗迹墙，群攻未破坏数值）；打包 `dist/oathlands-v0.9.zip`；`backup/v0.9/` 回滚点。

</details>

<details>
<summary>v0.8 验证记录（历史）</summary>

## 5e. 验证记录（v0.8 历史）

`node test/run_all.js` **v0.8 最终版**：5 个测试文件全过（82 条 `ok -` 断言，全文见 `art/preview/test_run_all_v08.txt`）：
- `sanity.js`：新增 v0.8 自动推进断言（默认关 / 存档兼容 / 墙达标跳过 / 升级触发）；
- `smoke.js`：新增自动推进开关 UI 与点击后立即推进断言；
- 截图 `art/preview/smoke_v08a/`（`03c-auto-advance` 装备页 4 开关 + 自动推进日志、`02-fight` 加宽左栏 + 单行页签）；打包 `dist/oathlands-v0.8.zip`（34.6MB，350 文件）。

<details>
<summary>v0.7 验证记录（历史）</summary>

## 5d. 验证记录（v0.7 历史）

`node test/run_all.js` **v0.7 最终版**：5 个测试文件全过（80 条 `ok -` 断言，全文见 `art/preview/test_run_all_v07.txt`）：
- `sanity.js`：新增 18 区 / 每图 6 关、21 节点天赋树、分支互不为前置断言；
- `smoke.js`：新增天赋树 UI 断言（3 系 / 21 节点 / 3 根 / 6 分支 / ≥12 连线）；
- `assets.js`：`assets ok: 314 indexed; 115 equipment; 18 zones + stages; 3 classes + proc fx; 9 tab icons + slots + mark`；
- 截图 `art/preview/smoke_v07/`（`03-talent` 天赋树带图标、`05d-stage-z8` 天空区 6 大地图 tab）；平衡 `art/preview/sim_v07.txt`（三职业不转生均卡在大陆最终关「古树遗迹」关卡墙，符合设计）；打包 `dist/oathlands-v0.7.zip`（34.6MB，350 文件）。

</details>
</details>

<details>
<summary>v0.6 验证记录（历史）</summary>

## 5c. 验证记录（v0.6 历史）

`node test/run_all.js` **v0.6 最终版**：5 个测试文件全过（79 条 `ok -` 断言，全文见 `art/preview/test_run_all_v06.txt`）：
- `sanity.js`：新增 v0.6 断言（3 地图 / 9 区域 / 3 难度 / BOSS 16 杀 / 难度解锁与存档回退 / 关卡墙拦截与放行 / 战力计算 / 未达标 BOSS 满血免伤），输出 `v0.6 realms/difficulty/wall ok`；
- `assets.js`：`assets ok: 242 indexed; 115 equipment; 9 zones + stages; 3 classes + proc fx; 9 tab icons + slots + mark`；
- `smoke.js`：新增战斗页三大地图 tab、难度锁定与切换、BOSS 关卡墙提示、黑市开箱互动横幅断言；切区测试改为临时提级适配新区等级要求；
- 截图 `art/preview/smoke_v06/`（`02-fight` 三地图+难度、`02f-wall` 关卡墙、`05b-chest-fx` 开箱横幅、`05d-stage-z8` 天空神殿背景）；平衡 `art/preview/sim_v06.txt`（不转生铁卫卡在 Lv26 黑石哨塔、法师/游侠卡在 Lv49 龙骨荒原，dps=0、0 死亡 —— 关卡墙生效，符合「不转生过不了关」设计）；打包 `dist/oathlands-v0.6.zip`（21.4MB，278 文件）。

</details>

<details>
<summary>v0.5 验证记录（历史）</summary>

## 5b. 验证记录（v0.5 历史）

`node test/run_all.js` 输出摘要（v0.5 最终版，71 条 smoke 断言全过，全文见 `art/preview/test_run_all_v05.txt`）：

```
===== sanity.js =====   ALL SANITY PASS
===== bag.js =====      BAG TESTS PASS
===== migrate.js =====  MIGRATE TESTS PASS
===== assets.js =====   assets ok: 221 indexed; 115 equipment; 6 zones + stages; 3 classes + proc fx; 9 tab icons + slots + mark
===== smoke.js =====
ok - 3 个职业卡片 / 职业卡显示三职业立绘 / 选择焰术士成功
ok - 战斗舞台已渲染（左佣兵 / 右怪物） / 水平不重叠 / 怪物槽位只放怪物图
ok - 普攻 GIF 在佣兵槽位播放（is-atk） / 节点跨多次重绘复用 / 职业特效 GIF（炎爆）
ok - 战斗舞台使用区域场景背景（灰狼林 stage_z1）
ok - 暴击时怪物槽位播放 fx_crit 星爆 / 升级时佣兵槽位播放 fx_levelup 光柱
ok - 4× 加速 1.25s 推进 5.0 游戏秒
ok - 九页签 fight/gather/craft/combine/gear/bag/talent/codex/oath 有内容
ok - 誓约页使用 ui_mark 印记图标与水印 / 9 个页签全部使用 ui_tab_* 图标
ok - 装备界面左侧显示佣兵全身立绘 / 全身立绘上 8 个独立可点部位方格（武器/护甲/饰品/项链/披风/手套/腰带/鞋子） / 八格分散在立绘不同位置且在舞台内（不挤在一个框里、不压脸）
ok - 装备库 10 件 + 9 筛选 / ▲更强标记 / 右侧当前部位详情卡
ok - 点击立绘上的护甲方格选中该部位（右侧显示护甲详情） / 装备库自动只显示护甲 / 筛选「全部」不影响选中部位
ok - 点击立绘上的腰带方格选中新部位（右侧显示腰带详情） / 筛选同步到腰带
ok - 新部位腰带出现在装备库筛选结果里 / 筛选「全部」列出所有备用装备（10 件）
ok - 左侧英雄卡改为干净的全身立绘缩略图（不再叠纸娃娃装备图标）
ok - 装备库「装备」换上武器 / 旧装备回库 / 选中部位跟随并刷新详情卡 / 「卸下」回库 / 空位显示部位徽记（ui_slot_*） / 详情卡显示「未装备」
ok - 切换区域后舞台背景换成 stage_z3 / stage_z5
ok - 采集木材增长 / 锻造并自动装备武器 / 转生确认弹窗
ok - 导出存档文本非空 / 导入恢复等级与金币 / 导入后弹窗关闭
ok - 离线结算弹窗出现 / 离线 120 秒推进模拟时间 / localStorage v2
ok - 迷你模式：主界面收起，右下角迷你面板显示（右边距 16px / 下边距 16px）
ok - 迷你面板内嵌紧凑战斗舞台 / 装备页 8 槽位 / 倍速生效 / 模拟继续推进 / 「展开」回主界面
ok - 「桌面小窗」打开置顶小窗（无头环境回退弹窗） / 小窗挂载面板与舞台 / 美术按 <base> 加载 / 模拟继续推进 / 关闭清理
ok - 导入切换职业 warrior/ranger 后普攻 GIF 在佣兵槽位播放
ok - 控制台零报错
SMOKE PASS
ALL TEST FILES PASS (5)
```

平衡基线（`node test/sim.js all 1.5`，v0.5 复跑见 `art/preview/sim_v05.txt`）：三职业 40 分钟 Lv45–46，之后 Lv46–50 撞顶；全程 0 死亡（`deaths.js`：warrior Lv41 / mage Lv45 / ranger Lv46，0 死亡）。

界面截图（无头 Chromium 实拍，v0.5 最终版）：`art/preview/smoke_v05d/`（含新装备页 `03-gear`、`03b-gear-lib`、`03b2-gear-slot-armor`、`03b3-gear-slot-belt`、`03c-gear-after-unequip`，以及 `09b-mini-gear` 8 槽位迷你窗、`10-warrior-atk` 男骑士普攻）；上一轮 `art/preview/smoke_v05c/`、`smoke_v05b/`、`smoke_v05a/` 保留。新部位素材联系表 `art/preview/newslots_sheet.png`（10 行 × 5 品质 + ui_slot 徽记行）。美术联系表 `art/preview/contact_*.png` 与 `art/preview/gallery.html` 已重新生成（含 `contact_stage.png`）。

</details>

---

## 6. 已知问题与风险（本轮未处理）

| 优先级 | 问题 | 说明 / 建议 |
|---|---|---|
| P0 | 非战斗页签仍 170ms 整块 `innerHTML` 重绘 | 战斗页与迷你面板已原地更新；采集/制造/装备/背包/天赋/图鉴/誓约仍整块重绘，挂机时 CPU 偏高，且装备库卡片多时每次重绘都会重建节点。建议按页签拆成骨架 + 局部更新 |
| P0 | 后期收益趋平（v2.2/v2.3/v2.5 已缓解，仍待观察） | 梦魇难度 / 威胁等级 / 深渊无上限 / 星核祝福 / 科技树（跨转生永久成长）提供长期目标；v2.5 新增研究点 1:2 兑星核、金币熔铸星核、25 首领传说保底；但角色等级无上限设计下中后期升级曲线仍偏平，离线 8h 仍只产出金币与材料（不推深渊） |
| P1 | v2.5 验收线与实测偏差 | `DESIGN.md` §5.2 期望普通 3h、解锁深渊 12–15h；实测（bot 卡转生墙才转生）普通 351–371 min、四档全通约 23.8–24h；8h 模拟普通全通后 bot 仍留在普通难度刷到 8h，使首领击杀（2,282–3,164）与金币结余（18.6–67.7M）高于验收线。可选微调：`BOSS_WAVES` 10→8、`DIFF_WALL` 等级/战力增量下调、或 8h bot 全通后切难度再统计 |
| P1 | 离线只结算当前单一活动 | 采集与战斗二选一，没有多线经营 / 佣兵 / 队伍 |
| P1 | 无音效、无成就、无赛季 / 排行榜 / 云存档 | Steam 版才需要；单机阶段可接受 |
| P1 | 分享需带 `assets/` | HTML 只内联索引不内联图片（assets 14MB）。`python package.py` 已提供 zip；若要真正单文件需内联 base64（HTML 约 19MB），未做 |
| P1 | 桌面小窗依赖浏览器能力 | Document PiP 需 Chrome/Edge 116+ 且前台用户手势触发；回退弹窗可能被弹窗拦截器挡住 → 再回退为页面内迷你模式。小窗内不能换装（只有查看 + 倍速 + 页签），换装需点「回主界面/展开」 |
| P2 | 美术遗留 | `atk_*.gif` 帧边缘带 1–3px 白线（已用 CSS `clip-path` 遮盖）；`atk_*/fx_*.gif` 是含完整人物的整幅图，现只放在佣兵槽位。v0.4 已接入 `fx_crit`（暴击星爆）与 `fx_levelup`（升级光柱）、全部 9 个页签图标、空装备位徽记、誓约印记、区域舞台背景；仍未接入：`fx_hit / fx_death / fx_loot / ui_icon_gold|hp|xp / item_chest / item_gold / map_world / skill_forge / skill_alch / ui_tab_char`（`ui_tab_char` 为旧角色页签遗留，现用 `ui_tab_gear`）。v2.2 新增的「深渊」页签无专属 `ui_tab_abyss` 图标，走 emoji `✧` 回退；`item_dust` 无图标，走 `⚗` 字形回退；v2.3 新增的「科技」页签无 `ui_tab_tech` 图标（emoji `⚙` 回退），新增 10 个天赋节点 `noArt:true` 走纯文字卡片（无 `talent_*` 图标） |
| P2 | 单机作弊无防护 | `__oath` 暴露在 window；存档可手改；排行榜上线前才需要签名/校验 |
| P2 | `art/raw` 161MB、`art/preview` 12MB | 中间产物，不影响运行；打包只带 `assets/`；`backup/v0.2`、`backup/v0.3` 约 220KB/约 200KB 可留作回滚 |

---

## 7. 路线图建议

**P0 · 产品化地基**
1. 渲染重构：局部更新 + 事件/输入不丢焦点；补一个 60fps 下的 CPU/长任务基线。
2. 自动化策略：自动熔解阈值、自动三合一、自动补药/补货、离线活动队列（先采集后战斗等）。
3. 内容纵深：转生后新增区域或「誓约天赋」消耗印记，解决 Lv50 撞顶。

**P1 · 内容扩展**
4. 佣兵/队伍/双线经营；装备重铸与套装；世界地图（`map_world` 已出图）与剧情文本。
5. 新区域/新怪：改 `ZONES`/`ITEM_NAMES` → `node art/build_manifest.js` → 出图 → `node test/assets.js` 校验。

**P2 · 发布准备**
6. 音效/BGM；多语言；Steam 云存档、成就、排行榜；手柄 / Steam Deck 布局；存档 v2→v3 迁移演练。

---

## 8. 数据与资产速查

| 项 | 数值 |
|---|---|
| 构建产物 | `oathlands.html` 约 411KB / 6,481 行（含内联 CSS/JS/资产索引） |
| 美术成品 | `assets/` 约 28MB，314 项索引：怪物 72、首领 18、角色 6、装备 115（8 部位 × 23 基型 × 5 品质）、物品 6、技能 5、天赋 21、地图 19、战斗舞台背景 18、特效 11（含 11 个 GIF）、UI 23 |
| 源码规模 | core.js 约 2943 行、ui.js 约 2319 行、style.css 约 1190 行、shell.html 29 行 |
| 测试 | sanity 约 818 行、bag 110 行、migrate 108 行、assets 88 行、smoke 约 797 行（142 条 `ok -` 断言含其他测试文件）、run_all 16 行、balance_audit 约 342 行（只读审计，不在 run_all 内） |
| 备份 | `backup/v0.2/`、`backup/v0.3/{core.js,ui.js,style.css,shell.html}` + `oathlands.v0.3.bak.html`、`backup/v2.1/`、`backup/v2.2/`、`backup/v2.3/`、`backup/v2.4/`、`backup/v2.5/`、`backup/v2.6/`、`backup/v2.7/` |
| 截图 / 基线 | `art/preview/smoke_v27/`（含 `05aa-craft-upgrade.png` / `05ab-combine-upgrade.png`）、`art/preview/test_run_all_v27.txt`、`art/preview/smoke_v26/`、`art/preview/test_run_all_v26.txt`、`art/preview/ollama_check_v26_final.txt`、`art/preview/ollama_check_v26_raw.txt`、`art/preview/smoke_v25/`、`art/preview/test_run_all_v25.txt`、`art/preview/balance_audit_v25.txt`、`art/preview/smoke_v24/`（含 `03g-rune-bag.png`）、`art/preview/test_run_all_v24.txt`、`art/preview/smoke_v23/`、`art/preview/test_run_all_v23.txt`、`art/preview/smoke_v22/`、`art/preview/test_run_all_v22_final.txt`、`art/preview/contact_stage.png` |

---

## 9. 交接备注

- **数值表是产品本体**：任何平衡调整只改 `src/core.js` 顶部常量，然后跑 `node test/sim.js all 1.5` 与 `node test/run_all.js`。
- **改动 UI 后务必跑 `test/smoke.js`**：它会真实点击十一个页签（含 v2.3 科技页）、装备库换装/卸下/筛选、迷你模式、桌面小窗、制造、转生确认、导出/导入、离线结算、4× 加速、三职业 GIF，并断言控制台零报错。
- **新增怪物/装备/技能/图标**后跑 `node test/assets.js`，缺图会直接列出缺失项，避免线上出现破图。出图流程：启动 ComfyUI（`cd F:/ComfyUI/ComfyUI && F:/ComfyUI/python/python.exe main.py --enable-cors-header --port 8188`）→ 改 `art/build_manifest.js` 的描述表 → `node art/build_manifest.js`（会保留旧 seed/status）→ `F:/ComfyUI/python/python.exe art/gen.py --id ...`（默认 MOSS-FET V10，8 步）→ `F:/ComfyUI/python/python.exe art/postprocess.py --id ...` → `F:/ComfyUI/python/python.exe art/contact_sheet.py` → `node test/assets.js`。
- **战斗舞台**：佣兵槽位 `.bs-hero`、怪物槽位 `.bs-mon` 各自独立；新增动画（受击/暴击/施法/生成/飘字）在 `style.css` 的 `@keyframes bs*` 与 `ui.js retrigger()` 里；`updateStage` 通过 `combat.lastHitAt / procAt / hitSeq / procSeq / lastHitDmg / lastCrit / lastProc` 驱动，改 core 时别丢这些字段（`newGame`、`hydrate`、`prestige` 三处都要有）。
- **迷你窗**：页面内迷你模式、Document PiP、回退弹窗共用 `buildMiniView/updateMiniView`；新增面板按钮只需在 `buildMiniView` 里加 `data-act`，并在 `handle()` 里处理即可（小窗文档已通过 `bindDoc` 绑定同一委托）。
- 回滚方式：v2.7 → 把 `backup/v2.6/src/*` 覆盖回 `src/` 并 `python build.py`（或直接用 `backup/v2.6/oathlands.v2.6.bak.html`）；v2.6 → 把 `backup/v2.5/src/*` 覆盖回 `src/` 并 `python build.py`（或直接用 `backup/v2.5/oathlands.v2.5.bak.html`；角色旧图可回滚 `backup/v2.6/assets_characters_v25/` 或重跑旧 seed）；v2.5 → 把 `backup/v2.4/src/*` 覆盖回 `src/` 并 `python build.py`（或直接用 `backup/v2.4/oathlands.v2.4.bak.html`）；v2.4 → 把 `backup/v2.3/src/*` 覆盖回 `src/` 并 `python build.py`（或直接用 `backup/v2.3/oathlands.v2.3.bak.html`）；v2.3 → 把 `backup/v2.2/src/*` 覆盖回 `src/` 并 `python build.py`（或直接用 `backup/v2.2/oathlands.v2.2.bak.html`）；v2.2 → 把 `backup/v2.1/src/*` 覆盖回 `src/` 并 `python build.py`（或直接用 `backup/v2.1/oathlands.v2.1.bak.html`）；v2.1 → 把 `backup/v2.0/src/*` 覆盖回 `src/` 并 `python build.py`；v2.0 → 把 `backup/v1.2/src/*` 覆盖回 `src/` 并 `python build.py`；v1.1 → 把 `backup/v1.0/*` 覆盖回 `src/` 并 `python build.py`；v1.0 → 把 `backup/v0.9/*` 覆盖回 `src/` 并 `python build.py`；v0.9 → 把 `backup/v0.7/*` 覆盖回 `src/` 并 `python build.py`（v0.8 未单独留源码快照，其构建产物见 `dist/oathlands-v0.8.zip`，v0.9 快照见 `backup/v0.9/`）；v0.8 → 把 `backup/v0.7/*` 覆盖回 `src/` 并 `python build.py`；v0.7 → 把 `backup/v0.6/*` 覆盖回 `src/` 并 `python build.py`；v0.6 → 把 `backup/v0.5/*` 覆盖回 `src/` 并 `python build.py`；v0.5 → 把 `backup/v0.4/*` 覆盖回 `src/` 并 `python build.py`；v0.4 → 把 `backup/v0.3/*` 覆盖回 `src/` 并 `python build.py`；v0.3 → `backup/v0.2/*.bak_v02`；或直接用备份目录里的 `oathlands.v0.x.bak.html`（需同目录 `assets/`）。
