# AI Agent 规范与数据权威性指南 (AGENTS.md)

## 核心准则：全量数据必须抓取自权威数据源，严禁人工虚构或角色硬编码特判

1. **零虚构与零特判原则（Zero-Hallucination & Zero-Hardcoding Policy）**
   - 严禁任何形式的推测、模拟或人工凭空生成帧数数据与击倒预设，严禁在计算引擎中编写针对特定角色或特定招式的硬编码特判（如 `if (charId === '...')` 或固定写死连打取消 `recovery - 1`）。
   - **基础帧数与属性**：所有角色的属性（前冲/后撤帧数、跳跃总帧数、步行速度）、普通技/特殊技/必杀技/超必杀帧数（发生、多段持续、命中硬直、空挥硬直、挥空总帧、防守有利、命中硬直、资源消耗）以及击倒后帧数优势（Knockdown Advantage），**必须 100% 从 FAT (Frame Assistant Tool - `D4RKONION/FAT` `SF6FrameData.json`) 权威数据库抓取**。
   - **轻攻击连打取消（Rapid Cancel / Chain Cancel）**：由于 FAT 仅标记招式是否支持连打取消（`xx: ['ch']`）而未收录具体取消触发帧，所有角色的轻攻击连打取消帧数（`rapidCancelFrames`、各目标派生帧表 `rapidCancelFramesByTarget`、可连打目标列表 `rapidCancelTargets` 以及 `_B`/`_C` 连打派生变体的发生帧 `chainedStartup` 与总帧数 `chainedTotal`）**必须 100% 从《街霸6》RE Engine 解包招式数据（`PsychoDrive` / MMDK `moves.json` 与 `trigger_groups.json` 中的 `TriggerKey._StartFrame + 1` 及 `ActionFrame`）自动抽取并与 FAT 交叉校验**。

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
