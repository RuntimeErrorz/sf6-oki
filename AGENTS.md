# AI Agent 规范与数据权威性指南 (AGENTS.md)

## 核心准则：全量数据必须抓取自权威数据源，严禁人工虚构或角色硬编码特判

1. **零虚构与零特判原则（Zero-Hallucination & Zero-Hardcoding Policy）**
   - 严禁任何形式的推测、模拟或人工凭空生成帧数数据与击倒预设，严禁在计算引擎中编写针对特定角色或特定招式的硬编码特判（如 `if (charId === '...')` 或固定写死连打取消 `recovery - 1`）。
   - **数据源优先级与真实位移（Data Source Priority & Real Root Displacement）**：
     - **Priority 1 — `sf6-rl` 实机 RE Engine 内存抓取（`D:\Extra\sf6-rl\data\twins\`）**：
       - 全局通用动作常量（`sf6_common_actions_deep.json`：起跳 `4f`、空跳落地 `1f` / 攻击落地 `3f`、普通受身 `42f` / 后受身 `50f` / 后受身位移 `1.199m`、起身 `2f` 投无敌、通常投 `5f` 发生 / `3f` 持续 / `30f` 总帧、`Burnout +4f`）及 Tier 1 深度角色（Ryu / Luke / JP）的逐帧真实位移 `frames[].dx`（单位：米）。
     - **Priority 2 — RE Engine 解包招式数据（`PsychoDrive` / MMDK `moves.json` & `trigger_groups.json`）**：
       - 全 32 角色轻攻击连打取消（`TriggerKey._StartFrame + 1`、`ActionFrame`）以及全 32 角色地面普通技/特殊技/前冲/后撤的 `PlaceKey.PosList` / `SteerKey` 真实水平根位移（`forwardDistance` / `rapidCancelForwardDistance`，单位：米），保存于 `src/data/fat_raw/_rapid_cancel_data.json` 与 `src/data/fat_raw/_re_engine_motion_data.json`。
     - **Priority 3 — FAT (`D4RKONION/FAT` `SF6FrameData.json`)**：
       - 全 32 角色完整招式表、发生/多段持续/硬直/空挥惩罚/防守有利/命中有利/击倒优势（`KD`/`HKD`/`PC`）以及系统前冲/后撤/前跳位移交叉校验。
   - **前移优先排序（Real Forward Displacement Sorting）**：严禁使用拍脑袋权重（如前冲=1.0/前跳=1.5）；`okiEngine.ts` 必须累加消帧序列中每个动作的真实 RE Engine `forwardDistance`（米，连打取消按取消帧截断 `rapidCancelForwardDistance`），按真实净前移距离由远到近排序。

2. **数据抓取与同步流水线（Pipeline）**
   - **FAT 抓取脚本**：`scripts/scrape_all_fat.mjs`（`npm run data:scrape`）
     - 直接从 FAT 官方仓库拉取最新 `SF6FrameData.json`，抽取全部 32 名角色的完整 raw JSON，保存于 `src/data/fat_raw/{characterId}_sf6_fat.json`。
   - **RE 引擎轻攻击连打抓取脚本**：`scripts/scrape_rapid_cancel.mjs`（`npm run data:rapid`）
     - 从 RE Engine 招式与 `TriggerGroup` 数据中自动解析全部 32 名角色所有连打轻攻击的最速取消帧、取消窗口、合法派生目标集及派生变体帧数，并与 FAT 的 `xx: ['ch']` 及 `extraInfo` 进行 100% 一致性校验，保存于 `src/data/fat_raw/_rapid_cancel_data.json`。
   - **全量同步脚本**：`scripts/sync_from_fat.mjs`（`npm run data:sync`）
     - 完整解析 `fat_raw` 与 `_rapid_cancel_data.json`，自动生成 `src/data/characters/*.ts`。
     - 包含角色基本属性、系统消帧（前冲、后撤、空跳 `jumpTotalFrames - 2`、空挥投 `30f`）、多段持续帧（`activeFrames`）、空挥惩罚（`recoveryWhiff` / `total`）、连打取消精确参数及所有 `KD`/`HKD`/`PC` 击倒预设。

3. **击倒数据录入规范**
   - 所有击倒动作（`knockdowns`）的 `adv` 数值必须严格与 FAT 数据中的 `onHit` / `onPC`（包含 `KD +X` 或 `HKD +X`）保持完全一致。
   - 包含角色的普通技扫腿（2HK 及 2HK PC）、通常投（前投/后投）、必杀技轻/中/重/OD版、特殊技派生、目标连段（Target Combo）及超必杀（SA1/SA2/SA3/CA）。

4. **招式与击倒命名分离规范（Naming & Display Standard）**
   - **数据层严格分离**：`MoveData.name`、`MoveData.nameZh`、`KnockdownSituation.name`、`KnockdownSituation.nameZh`、`FrameKillAction.name`、`FrameKillAction.nameZh` 必须为**纯招式/动作名称**，**严禁在名称字段内拼接指令**（指令统一保存在 `input` 字段中），严禁出现嵌套括号（如 `(Lv.1 (SA1))`）或冗余 `SA1/SA2/SA3` 文本后缀（超必杀等级由 `saCost` 驱动徽章展示，仅 CA 变体保留 `(CA)`）。
   - **展示层统一拼接**：
     - 帧数速查表：左侧指令胶囊 `[input]` + 右侧纯招式名 + `TC / SA1 / SA2 / SA3 / CA` 徽章，指令不重复。
     - 击倒预设下拉框：`+{adv}f · {纯招式名} [{input}]`。
     - 消帧与压起身卡片：消帧动作 `{纯动作名} {input} ({dur}f)`；压起身目标技 `{纯招式名} [{input}]`。

5. **变更验证流程**
   - 任何涉及角色或算法引擎的代码修改，必须经过：
     1. `npm run data:sync` 数据源全量对齐；
     2. `npm run build` TypeScript 类型编译与生产构建校验；
     3. `npm run lint` 语法风格零警告检查。
