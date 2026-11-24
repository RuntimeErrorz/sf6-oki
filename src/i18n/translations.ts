import type { Language } from '../context/languageCore';
import type { CharacterProfile, FrameKillAction, KnockdownSituation, MoveData } from '../types';

export const RESOURCE_NAME_EN: Record<string, string> = {
  '电刃练气': 'Denjin Charge',
  '风缠强化': 'Windclad',
  '强化存豆': 'Stock',
  '相扑力气': 'Sumo Spirit',
  '手里剑存弹': 'Shuriken Stock',
  '酒杯等级': 'Drink Level',
  '英雄强化': 'Bayani Mode',
};

export function getResourceName(nameZh: string | undefined, lang: Language): string {
  if (!nameZh) return lang === 'zh' ? '特殊强化' : 'Special Resource';
  if (lang === 'zh') return nameZh;
  return RESOURCE_NAME_EN[nameZh] || nameZh;
}

export function formatResourceBadge(
  driveCost: number,
  saCost: number,
  requiresResource: boolean,
  resourceNameZh: string | undefined,
  lang: Language
): string {
  const parts: string[] = [];
  if (lang === 'zh') {
    if (driveCost > 0) parts.push(`${driveCost}格斗气${driveCost >= 2 ? '(OD)' : ''}`);
    if (saCost > 0) parts.push(`Lv.${saCost} 超必杀`);
    if (requiresResource && resourceNameZh) parts.push(`需${resourceNameZh}`);
    return parts.length > 0 ? `⚡ 消耗: ${parts.join(' + ')}` : '0资源消耗';
  } else {
    if (driveCost > 0) parts.push(`${driveCost} Drive${driveCost >= 2 ? ' (OD)' : ''}`);
    if (saCost > 0) parts.push(`SA${saCost}`);
    if (requiresResource) parts.push(getResourceName(resourceNameZh, 'en'));
    return parts.length > 0 ? `⚡ Cost: ${parts.join(' + ')}` : 'Meterless';
  }
}

export function getMoveDisplayName(move: MoveData, lang: Language): string {
  return lang === 'en' ? move.name : move.nameZh;
}

export function getMoveFullLabel(move: MoveData, lang: Language): string {
  const name = getMoveDisplayName(move, lang);
  return `${name} [${move.input}]`;
}

export function getCharDisplayName(char: CharacterProfile, lang: Language): string {
  return lang === 'zh' ? char.nameZh : char.name;
}

export function getActionDisplayName(action: FrameKillAction, lang: Language): string {
  const base = lang === 'en' ? action.name : action.nameZh;
  return `${base} ${action.input}`;
}

export function getKdOptionLabel(kd: KnockdownSituation, lang: Language): string {
  const name = lang === 'en' ? kd.name : kd.nameZh;
  return `+${kd.adv}f · ${name} [${kd.input}]`;
}

export function buildLocalizedMoveNotes(move: MoveData, lang: Language): string {
  if (lang === 'en') {
    if (move.notes) return move.notes;
    return move.active > 1 ? `${move.active} active frames` : 'Single active frame';
  }

  // Pure Chinese structured combat traits (zero English prose leakage)
  const traits: string[] = [];
  if (move.category === 'throw') {
    traits.push('不可防御投技');
  } else if (move.isNonHitting) {
    traits.push('架势/防反/特殊状态');
  } else if (move.isTravelingProjectile) {
    traits.push('位移飞行道具');
  } else if (move.isAirMove) {
    traits.push('空中技');
  }
  if (move.isSpecialCancel) traits.push('可必杀取消');
  if (move.isDriveRushCancel) traits.push('可绿冲取消');
  if (move.isCrumple) traits.push('命中蹒跚软倒');
  else if (move.isKnockdown && move.kdAdvantage) traits.push(`命中击倒 +${move.kdAdvantage}f`);
  else if (move.kdAdvantagePC) traits.push(`确反击倒 +${move.kdAdvantagePC}f`);
  if (move.driveCost && move.driveCost > 0) traits.push(`耗${move.driveCost}格斗气`);
  if (move.saCost && move.saCost > 0) traits.push(`耗${move.saCost}格超必杀`);
  if (move.requiresResource && move.resourceNameZh) traits.push(`需${move.resourceNameZh}`);
  if (move.isFollowUp) traits.push('派生追击');
  if (traits.length === 0) {
    return move.active > 1 ? `持续判定 ${move.active} 帧` : '标准打击技';
  }
  return traits.join(' · ');
}

export const UI_TEXT = {
  zh: {
    brand: 'SF6 OKI MASTER',
    navCalculator: '压身计算',
    navFramedData: '帧数速查',
    dash: '前冲',
    backdash: '后撤',
    themeLight: '浅色',
    themeDark: '深色',
    switchToLight: '切换到浅色主题',
    switchToDark: '切换到深色主题',
    switchLangTitle: '切换为英文 (Switch to English)',
    kdStarter: '击倒起手',
    kdAdvLabel: '有利帧',
    kdCustomOption: (adv: number) => `-- 自定义帧数 (+${adv}f) --`,
    resetKills: '重置消帧',
    resetKillsTitle: '清空当前消帧序列',
    footerVersion: '数据与算法同步 2026 最新版本',
    footerSource: '数据源: FAT 权威帧数库 & RE 引擎解包数据',
    footerTagline: '专为街霸6竞技玩家打造',

    // Character Selector
    charSelectTitle: '角色选择',
    charClickToSwitch: '点击切换角色',
    charSearchPlaceholder: '搜索角色...',
    charEmptySearch: (q: string) => `未找到匹配「${q}」的角色`,
    charClose: '关闭角色选择',
    charClearSearch: '清空搜索',
    rosterAll: '全部',
    rosterBase: '本体',

    // Oki Calculator
    smartOkiTitle: '智能卡帧',
    tabStealth: '偷帧压制 (防守+1及以上)',
    tabPlusMixup: '有利帧二择 (+1f~+5f)',
    tabCustom: (adv: number) => `自定义 (${adv}f)`,
    toggleSpecials: '包含必杀技',
    toggleSpecialsOn: '含必杀',
    toggleSpecialsOff: '仅普通技',
    toggleSpecialsTitle: '开启后方案包含必杀技压制；关闭后仅显示普通技与特殊技方案',
    toggleResources: '允许消耗资源',
    toggleResourcesOn: '含资源',
    toggleResourcesOff: '纯0气',
    toggleResourcesTitle: '开启后允许消耗斗气/强化资源；关闭后仅显示0气纯无消耗方案',
    toggleForward: '前移优先',
    toggleForwardOn: '同帧前移优先',
    toggleForwardOff: '按步数精简',
    toggleForwardTitle: '在相同加帧结果中，优先把含前冲(66)/前跳(9)的贴身消帧排在前面（不打乱主排序）',
    stealthSortLabel: '偷帧排序:',
    sortBlockDesc: '防守加帧最高 ↓',
    sortHitDesc: '命中加帧最高 ↓',
    mixupSortLabel: '二择排序:',
    mixupSortPrefix: '按加帧排序:',
    mixupSortDesc: '从大到小 (+5f → +1f) ↓',
    mixupSortAsc: '从小到大 (+1f → +5f) ↑',
    mixupSortTitle: '点击切换顺序 / 逆序',
    customTargetLabel: '目标卡帧:',
    emptySafeJump: (kdAdv: number, target: number) => `当前击倒 (+${kdAdv}f) 暂无凑成 +${target}f 的消帧组合`,
    emptyStealth: '暂无防守 +1f 及以上的偷持续帧配方',
    emptyGeneral: '未找到符合条件的配方，可尝试调整帧数或筛选。',
    badgeAdv: '有利',
    badgeTarget: '卡帧',
    badgeSpecialMeaty: '必杀技压制',
    directSafeJump: '直接前跳 (耗0帧)',
    directMixup: '直接二择 (耗0帧)',
    directAttack: '直接出招',
    rapidTag: '连打',
    totalSpent: (f: number) => `(共耗 ${f}f)`,
    startupLabel: (s: number, a: string | number, isMulti: boolean) =>
      isMulti ? `发生${s}f/持续${a}f` : `发生${s}f`,
    unblockableThrow: '破防抓取 (无法防御)',
    damageLabel: '伤害:',
    grabInfo: (s: number, hit: number) => `抓取: 发生${s}f / 第${hit}判定帧`,
    finalHitSteal: (frame: number, bonus: number) => `末段第 ${frame} 帧命中 (偷+${bonus}f)`,
    activeFrameHit: (frame: number) => `第 ${frame} 判定帧命中`,
    onBlockLabel: '防守:',
    onHitLabel: '命中:',
    crumplePrefix: '蹒跚',
    kdPrefix: '击倒',
    loadKillSeq: '载入消帧',
    loadPlan: '载入方案',
    copied: '已复制!',
    copyPlanTitle: '复制方案到剪贴板',
    copyDirect: '直接出招',
    copyMeatyLabel: '压起身',
    copyMixupLabel: '有利帧二择',
    copyTargetLabel: '目标卡帧',

    // Frame Data Explorer
    fdSearchPlaceholder: '搜索招式、指令或特性 (如 2MP / 连打)...',
    catAll: '全部',
    catRapid: '⚡ 连打',
    catNormal: '普通技',
    catCommand: '特殊技',
    catTc: '目标连',
    catSpecial: '必杀技',
    catSuper: '超必杀',
    catKd: '击倒技',
    catThrow: '投技',
    colMove: '招式指令 / 名称',
    colStartup: '发生',
    colActive: '持续',
    colRecovery: '收招',
    colWhiffTotal: '挥空总帧',
    colOnBlock: '被防',
    colOnHit: '命中',
    colKdAdv: '击倒帧差',
    colNotes: '特性与备注',
    whiffRecPrefix: '空挥',
    hitTotalPrefix: '命中',
    rapidBadgePrefix: '⚡ 连打',
    rapidChainDetail: (s: number, t: number) => `(派生发生${s}f/总${t}f)`,
    whiffPenaltyBadge: (diff: number) => `空挥惩罚 (+${diff}f)`,

    // Frame Visualizer
    vizTitle: '帧数计测表',
    vizStepBack: '后退 1 帧',
    vizStepForward: '前进 1 帧',
    vizPlay: '播放',
    vizPause: '暂停',
    vizReset: '重置进度',
    vizSpeedNormal: '标准 1.0x',
    vizSpeedSlow: '慢放 0.5x',
    vizLegendBtn: '图例',
    vizLegendTitle: '街霸6 帧数计测表图例说明',
    vizClose: '关闭',
    vizGotIt: '我明白了',
    vizP1Label: '我方',
    vizP2Label: '对手',
    vizPhase1: (name: string, total: number) => `击倒: ${name} (${total}f)`,
    vizPhase2: (total: number) => `消帧动作 (${total}f)`,
    vizPhase3Meaty: (name: string) => `压起身: ${name}`,
    vizPhase3Raw: (adv: number) => `原生有利 (+${adv}f)`,
    vizPhase3Mixup: (adv: number) => `二择先手 (+${adv}f)`,
    vizFrameCounter: (cur: number, max: number) => `第 ${cur} / ${max} 帧`,
    vizDragHint: '按住鼠标左右拖动时间轴，点击任意帧格跳转',
    vizRawKdBanner: (adv: number) => `击倒原生有利 +${adv}f — 点击上方「载入方案 / 载入消帧」即可模拟完整压起身帧条`,
    vizMixupBanner: (adv: number) => `二择有利窗口 +${adv}f — 我方提前 +${adv}f 恢复自由行动，可压打击/投技/走拆`,
    vizStatusMeatyThrow: '压投成立',
    vizStatusThrowEarly: '抓投过早 (会打在投无敌上)',
    vizStatusThrowLate: '抓投偏晚 (易被4f抢招)',
    vizStatusSafeJump: '安全跳成立',
    vizStatusUnsafeJump: '非安全跳 (易被对空)',
    vizStatusWhiffEarly: '过早挥空',
    vizStatusPlusBlock: (f: number) => `被防有利 +${f}f`,
    vizStatusEvenBlock: '被防均势 0f',
    vizStatusMinusBlock: (f: number) => `被防不利 ${f}f`,
    vizLegendItems: [
      { color: 'bg-[#00c878]', title: '发生前摇 (绿)', desc: '招式出招准备阶段，尚未产生攻击判定。' },
      { color: 'bg-[#0284c7]', title: '连打派生前摇 (青蓝)', desc: '轻攻击连打取消后衔接的派生招式前摇，在街霸6中呈被破招硬直态。' },
      { color: 'bg-[#e11d48]', title: '攻击持续判定 (洋红)', desc: '招式实际产生攻击判定的持续帧窗口，靠后帧命中即可实现偷帧加有利。' },
      { color: 'bg-[#0077d6]', title: '收招硬直 (深蓝)', desc: '攻击判定结束后的恢复阶段，期间无法防御或行动（连打取消可提前打断）。' },
      { color: 'bg-[#7c3aed]', title: '系统移动 / 空跳 (紫)', desc: '前冲、后撤或起跳滞空等系统行动消耗的固定帧数。' },
      { color: 'bg-[#eab308]', title: '倒地 / 防御硬直 (黄)', desc: '对手处于倒地起身或防御硬直中无法行动的帧段。' },
      { color: 'sf6-throw-invul-stripe', title: '起身第 1 帧投无敌 (青白斜纹)', desc: '街霸6对手起身第 1 帧自带 1f 投技无敌，压投需避开此帧在第 2 帧抓取。' },
      { color: 'bg-emerald-600/40 border border-emerald-400', title: '先手有利窗口 (翠绿透明)', desc: '我方已恢复自由行动而对手尚未起身的净有利帧窗口。' },
    ],
  },
  en: {
    brand: 'SF6 OKI MASTER',
    navCalculator: 'Oki Calc',
    navFramedData: 'Frame Data',
    dash: 'Dash',
    backdash: 'Backdash',
    themeLight: 'Light',
    themeDark: 'Dark',
    switchToLight: 'Switch to Light Mode',
    switchToDark: 'Switch to Dark Mode',
    switchLangTitle: '切换为中文 (Switch to Chinese)',
    kdStarter: 'Knockdown',
    kdAdvLabel: 'Advantage',
    kdCustomOption: (adv: number) => `-- Custom Advantage (+${adv}f) --`,
    resetKills: 'Reset',
    resetKillsTitle: 'Clear current frame-kill sequence',
    footerVersion: 'Data & Engine synced to 2026 Patch',
    footerSource: 'Sources: FAT Frame Data & RE Engine Movesets',
    footerTagline: 'Built for Competitive Street Fighter 6 Players',

    // Character Selector
    charSelectTitle: 'Character Select',
    charClickToSwitch: 'Click to change character',
    charSearchPlaceholder: 'Search fighter...',
    charEmptySearch: (q: string) => `No fighter matches "${q}"`,
    charClose: 'Close character select',
    charClearSearch: 'Clear search',
    rosterAll: 'All',
    rosterBase: 'Base',

    // Oki Calculator
    smartOkiTitle: 'Auto Frame Kill',
    tabStealth: 'Meaty Stealth (+1 on Block)',
    tabPlusMixup: 'Plus Mixup (+1f~+5f)',
    tabCustom: (adv: number) => `Custom (${adv}f)`,
    toggleSpecials: 'Specials',
    toggleSpecialsOn: 'Included',
    toggleSpecialsOff: 'Normals',
    toggleSpecialsTitle: 'Include special moves as meaty options; turn off for normals & command normals only',
    toggleResources: 'Meter',
    toggleResourcesOn: 'All',
    toggleResourcesOff: 'Meterless',
    toggleResourcesTitle: 'Allow Drive/OD/resource-cost setups; turn off for meterless setups only',
    toggleForward: 'Forward Move',
    toggleForwardOn: 'Forward First',
    toggleForwardOff: 'Simplest',
    toggleForwardTitle: 'Within the same frame advantage, prioritize forward-moving setups (66 Dash / 9 Jump) without breaking primary sort',
    stealthSortLabel: 'Sort:',
    sortBlockDesc: 'Best On Block ↓',
    sortHitDesc: 'Best On Hit ↓',
    mixupSortLabel: 'Sort:',
    mixupSortPrefix: 'By Adv:',
    mixupSortDesc: 'High → Low (+5f → +1f) ↓',
    mixupSortAsc: 'Low → High (+1f → +5f) ↑',
    mixupSortTitle: 'Toggle ascending / descending order',
    customTargetLabel: 'Target Adv:',
    emptySafeJump: (kdAdv: number, target: number) => `No frame-kill sequence reaches +${target}f from +${kdAdv}f KD`,
    emptyStealth: 'No meaty stealth setups (+1 on Block or better) found',
    emptyGeneral: 'No matching setups found. Try adjusting advantage or filters.',
    badgeAdv: 'Adv',
    badgeTarget: 'Target',
    badgeSpecialMeaty: 'Special Meaty',
    directSafeJump: 'Direct Forward Jump (0f)',
    directMixup: 'Direct Mixup (0f)',
    directAttack: 'Direct Meaty',
    rapidTag: 'Chain',
    totalSpent: (f: number) => `(${f}f total)`,
    startupLabel: (s: number, a: string | number, isMulti: boolean) =>
      isMulti ? `${s}f / Act ${a}f` : `${s}f`,
    unblockableThrow: 'Unblockable Throw',
    damageLabel: 'Damage:',
    grabInfo: (s: number, hit: number) => `Grab: ${s}f startup / Active F${hit}`,
    finalHitSteal: (frame: number, bonus: number) => `Final Hit F${frame} (+${bonus}f meaty)`,
    activeFrameHit: (frame: number) => `Active Frame ${frame}`,
    onBlockLabel: 'Block:',
    onHitLabel: 'Hit:',
    crumplePrefix: 'Crumple',
    kdPrefix: 'KD',
    loadKillSeq: 'Load Seq',
    loadPlan: 'Load Setup',
    copied: 'Copied!',
    copyPlanTitle: 'Copy setup to clipboard',
    copyDirect: 'Direct',
    copyMeatyLabel: 'Meaty',
    copyMixupLabel: 'Plus Mixup',
    copyTargetLabel: 'Target Setup',

    // Frame Data Explorer
    fdSearchPlaceholder: 'Search move, input, notes (e.g. 2MP, Chain)...',
    catAll: 'All',
    catRapid: '⚡ Chain',
    catNormal: 'Normals',
    catCommand: 'Command',
    catTc: 'TC',
    catSpecial: 'Specials',
    catSuper: 'Supers',
    catKd: 'KD',
    catThrow: 'Throws',
    colMove: 'Input / Move',
    colStartup: 'Startup',
    colActive: 'Active',
    colRecovery: 'Recovery',
    colWhiffTotal: 'Total (Whiff)',
    colOnBlock: 'On Block',
    colOnHit: 'On Hit',
    colKdAdv: 'KD Adv',
    colNotes: 'Properties & Notes',
    whiffRecPrefix: 'Whiff',
    hitTotalPrefix: 'Hit',
    rapidBadgePrefix: '⚡ Chain',
    rapidChainDetail: (s: number, t: number) => `(Chained ${s}f/${t}f)`,
    whiffPenaltyBadge: (diff: number) => `Whiff +${diff}f`,

    // Frame Visualizer
    vizTitle: 'Frame Meter Visualizer',
    vizStepBack: 'Step Back 1f',
    vizStepForward: 'Step Forward 1f',
    vizPlay: 'Play',
    vizPause: 'Pause',
    vizReset: 'Reset',
    vizSpeedNormal: '1.0x',
    vizSpeedSlow: '0.5x',
    vizLegendBtn: 'Legend',
    vizLegendTitle: 'SF6 Frame Meter Legend',
    vizClose: 'Close',
    vizGotIt: 'Got It',
    vizP1Label: 'P1',
    vizP2Label: 'P2',
    vizPhase1: (name: string, total: number) => `KD: ${name} (${total}f)`,
    vizPhase2: (total: number) => `Frame Kills (${total}f)`,
    vizPhase3Meaty: (name: string) => `Meaty: ${name}`,
    vizPhase3Raw: (adv: number) => `Raw KD (+${adv}f)`,
    vizPhase3Mixup: (adv: number) => `Mixup Window (+${adv}f)`,
    vizFrameCounter: (cur: number, max: number) => `Frame ${cur} / ${max}`,
    vizDragHint: 'Drag timeline horizontally or click any frame to scrub',
    vizRawKdBanner: (adv: number) => `Raw KD +${adv}f — click "Load Setup / Load Seq" above to simulate the full okizeme timeline`,
    vizMixupBanner: (adv: number) => `Mixup Window +${adv}f — P1 recovers +${adv}f ahead for Strike / Throw / Shimmy`,
    vizStatusMeatyThrow: 'Meaty Throw',
    vizStatusThrowEarly: 'Too Early (Whiffs on Wakeup Throw Invul)',
    vizStatusThrowLate: 'Late Throw (Loses to 4f Mash)',
    vizStatusSafeJump: 'Safe Jump',
    vizStatusUnsafeJump: 'Unsafe Jump (Anti-airable)',
    vizStatusWhiffEarly: 'Whiffed Early',
    vizStatusPlusBlock: (f: number) => `Plus +${f}f on Block`,
    vizStatusEvenBlock: 'Even 0f on Block',
    vizStatusMinusBlock: (f: number) => `${f}f on Block`,
    vizLegendItems: [
      { color: 'bg-[#00c878]', title: 'Startup (Mint Green)', desc: 'Move windup frames before active hitboxes appear.' },
      { color: 'bg-[#0284c7]', title: 'Chained Startup (Cyan Blue)', desc: 'Startup of a rapid-cancelled light follow-up; treated as counter-hittable state in SF6.' },
      { color: 'bg-[#e11d48]', title: 'Active Frames (Magenta)', desc: 'Active hitbox frames; connecting on later active frames yields extra meaty frame advantage.' },
      { color: 'bg-[#0077d6]', title: 'Recovery (Royal Blue)', desc: 'Post-active cooldown before regaining control (can be cut short via rapid cancel).' },
      { color: 'bg-[#7c3aed]', title: 'System Movement (Purple)', desc: 'Fixed frame duration for dashes, backdashes, or empty jumps.' },
      { color: 'bg-[#eab308]', title: 'Knockdown / Blockstun (Yellow)', desc: 'Frames where the defender is knocked down or locked in blockstun.' },
      { color: 'sf6-throw-invul-stripe', title: 'Wakeup Throw Invul (Cyan/White Stripe)', desc: 'Defender has 1 frame of throw invulnerability on wakeup frame 1; meaty throws connect on frame 2.' },
      { color: 'bg-emerald-600/40 border border-emerald-400', title: 'Advantage Window (Emerald)', desc: 'Net frame advantage where P1 acts freely before P2 wakes up.' },
    ],
  },
} as const;
