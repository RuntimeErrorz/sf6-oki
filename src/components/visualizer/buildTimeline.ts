import {
  CharacterProfile,
  FrameKillAction,
  KnockdownSituation,
  MeatyCalculation,
  MoveData,
  SequenceSpentInfo,
} from '../../types';
import type { Language } from '../../context/languageCore';
import { getActionDisplayName, getMoveDisplayName } from '../../i18n/translations';

export interface AttackerCell {
  index: number;
  phase: 'knockdown' | 'kills' | 'meaty' | 'idle';
  type: string;
  name: string;
  colorClass: string;
  badgeText?: string;
  badgeBorderClass?: string;
  label: string;
  isHitMoment?: boolean;
}

export interface DefenderCell {
  index: number;
  type: string;
  name: string;
  colorClass: string;
  badgeText?: string;
  badgeBorderClass?: string;
  label: string;
}

export interface TimelineMetrics {
  hasKnockdownMove: boolean;
  kdMove: MoveData | null;
  kdStartupDuration: number;
  kdActiveSpan: number;
  kdRecovery: number;
  kdTotal: number;
  totalSpentFrames: number;
  remainingAdv: number;
  isJumpAttack: boolean;
  jumpTotal: number;
  targetStartup: number;
  targetStartupDuration: number;
  targetActiveCount: number;
  targetActiveSpan: number;
  targetRecovery: number;
  targetTotal: number;
  kdHitFrameIndex: number;
  p1RecoverAfterKdIndex: number;
  p1RecoverAfterKillsIndex: number;
  p1MeatyStartIndex: number;
  p2WakeupIndex: number;
  meatyHitMomentIndex: number;
  stunDuration: number;
  opponentKnockdownYellowDuration: number;
  maxDisplayFrames: number;
}

export function resolveKnockdownMove(
  character: CharacterProfile | undefined,
  knockdownSituation: KnockdownSituation | undefined
): MoveData | null {
  if (!character || !knockdownSituation) return null;
  const rawInput = knockdownSituation.input.replace(/\s*\(?PC\)?$/i, '').trim();
  const rawId = knockdownSituation.id.replace(/^kd_/, '').replace(/_pc$/, '');
  const rawNameZh = knockdownSituation.nameZh.replace(/\s*(?:\(确反破招\)|击倒)$/g, '').trim();
  return (
    character.moves.find((m) => !m.isAirMove && m.id === rawId) ||
    character.moves.find((m) => !m.isAirMove && m.input === rawInput) ||
    character.moves.find((m) => m.input === knockdownSituation.input) ||
    character.moves.find((m) => !m.isAirMove && m.nameZh === rawNameZh) ||
    null
  );
}

function getMoveActiveSpan(move: MoveData): number {
  if (move.activeFrames && move.activeFrames.length > 0) {
    return move.activeFrames[move.activeFrames.length - 1] - move.activeFrames[0] + 1;
  }
  return Math.max(1, move.active || 1);
}

export function computeTimelineMetrics(params: {
  kdAdvantage: number;
  seqInfo: SequenceSpentInfo;
  targetMove: MoveData;
  calculation: MeatyCalculation;
  character?: CharacterProfile;
  knockdownSituation?: KnockdownSituation;
  showMeatyAttack: boolean;
}): TimelineMetrics {
  const { kdAdvantage, seqInfo, targetMove, calculation, character, knockdownSituation, showMeatyAttack } = params;

  const hasKnockdownMove = Boolean(knockdownSituation);
  const kdMove = resolveKnockdownMove(character, knockdownSituation);
  const kdStartup = hasKnockdownMove && kdMove ? kdMove.startup || 16 : 0;
  const kdStartupDuration = hasKnockdownMove ? Math.max(0, kdStartup - 1) : 0;
  const kdActiveSpan = hasKnockdownMove && kdMove ? getMoveActiveSpan(kdMove) : 0;
  const kdRecovery = hasKnockdownMove && kdMove ? kdMove.recovery || 31 : 0;
  const kdTotal = hasKnockdownMove ? kdStartupDuration + kdActiveSpan + kdRecovery : 0;

  const totalSpentFrames = seqInfo.totalSpent;
  const remainingAdv = kdAdvantage - totalSpentFrames;

  const isJumpAttack = Boolean(
    targetMove.isAirMove ||
      targetMove.id.includes('jump') ||
      targetMove.input.toLowerCase().includes('j.')
  );
  const jumpTotal = character?.jumpTotalFrames || 45;

  const targetStartup = targetMove.startup;
  const targetStartupDuration = Math.max(0, targetStartup - 1);
  const targetActiveCount = targetMove.activeFrames?.length || Math.max(1, targetMove.active || 1);
  const targetActiveSpan = getMoveActiveSpan(targetMove);
  const targetRecovery = targetMove.recovery || 15;
  const targetTotal = isJumpAttack ? jumpTotal : targetStartupDuration + targetActiveSpan + targetRecovery;

  const kdHitFrameIndex = hasKnockdownMove ? kdStartupDuration : -1;
  const p1RecoverAfterKdIndex = kdTotal;
  const p1RecoverAfterKillsIndex = kdTotal + totalSpentFrames;
  const p1MeatyStartIndex = kdTotal + totalSpentFrames;
  const p2WakeupIndex = kdTotal + kdAdvantage;

  // Exact hit moment index supporting both contiguous and multi-hit moves with inter-hit gaps
  let meatyHitMomentIndex: number;
  if (isJumpAttack) {
    meatyHitMomentIndex = p2WakeupIndex;
  } else if (targetMove.activeFrames && targetMove.activeFrames.length > 0) {
    const hitIdx = Math.max(0, Math.min(targetMove.activeFrames.length - 1, calculation.activeFrameHit - 1));
    const hitMoveFrame = targetMove.activeFrames[hitIdx]; // 1-indexed frame within targetMove
    meatyHitMomentIndex = p1MeatyStartIndex + (hitMoveFrame - 1);
  } else {
    meatyHitMomentIndex = p1MeatyStartIndex + targetStartupDuration + (calculation.activeFrameHit - 1);
  }

  // Exact blockstun duration aligned to P1 recovery + effectiveOnBlock
  let stunDuration: number;
  if (targetMove.category === 'throw' || isJumpAttack) {
    stunDuration = 12;
  } else {
    const remainingP1FramesAfterHit = p1MeatyStartIndex + targetTotal - 1 - meatyHitMomentIndex;
    stunDuration = Math.max(1, remainingP1FramesAfterHit + calculation.effectiveOnBlock);
  }

  const opponentKnockdownYellowDuration = hasKnockdownMove
    ? kdTotal - kdStartupDuration + kdAdvantage
    : kdAdvantage;

  let maxDisplayFrames: number;
  if (!showMeatyAttack) {
    maxDisplayFrames = Math.max(p1RecoverAfterKillsIndex, p2WakeupIndex) + 1;
  } else {
    const endP1 =
      p1MeatyStartIndex + targetTotal + (calculation.effectiveOnBlock > 0 ? calculation.effectiveOnBlock : 0);
    const endP2 = meatyHitMomentIndex + stunDuration;
    maxDisplayFrames = Math.max(endP1, endP2) + 1;
  }

  return {
    hasKnockdownMove,
    kdMove,
    kdStartupDuration,
    kdActiveSpan,
    kdRecovery,
    kdTotal,
    totalSpentFrames,
    remainingAdv,
    isJumpAttack,
    jumpTotal,
    targetStartup,
    targetStartupDuration,
    targetActiveCount,
    targetActiveSpan,
    targetRecovery,
    targetTotal,
    kdHitFrameIndex,
    p1RecoverAfterKdIndex,
    p1RecoverAfterKillsIndex,
    p1MeatyStartIndex,
    p2WakeupIndex,
    meatyHitMomentIndex,
    stunDuration,
    opponentKnockdownYellowDuration,
    maxDisplayFrames,
  };
}

export function buildMergedTimeline(params: {
  metrics: TimelineMetrics;
  kdAdvantage: number;
  frameKills: FrameKillAction[];
  seqInfo: SequenceSpentInfo;
  targetMove: MoveData;
  calculation: MeatyCalculation;
  showMeatyAttack: boolean;
  isMixupMode: boolean;
  isLoaded: boolean;
  lang: Language;
}): { attackerCells: AttackerCell[]; defenderCells: DefenderCell[] } {
  const {
    metrics,
    kdAdvantage,
    frameKills,
    seqInfo,
    targetMove,
    calculation,
    showMeatyAttack,
    isMixupMode,
    isLoaded,
    lang,
  } = params;
  const isZh = lang === 'zh';

  const {
    hasKnockdownMove,
    kdMove,
    kdStartupDuration,
    kdActiveSpan,
    kdRecovery,
    remainingAdv,
    isJumpAttack,
    jumpTotal,
    targetStartupDuration,
    targetActiveSpan,
    targetRecovery,
    p2WakeupIndex,
    meatyHitMomentIndex,
    stunDuration,
    opponentKnockdownYellowDuration,
    maxDisplayFrames,
  } = metrics;

  const attackerCells: AttackerCell[] = [];
  const defenderCells: DefenderCell[] = [];
  let p1Cursor = 0;

  // --- Phase 1: 1P Knockdown Attack ---
  if (hasKnockdownMove && kdMove) {
    const kdLabel = getMoveDisplayName(kdMove, lang);
    for (let f = 0; f < kdStartupDuration; f++) {
      const isEnd = f === kdStartupDuration - 1;
      attackerCells.push({
        index: p1Cursor + f,
        phase: 'knockdown',
        type: 'kd_startup',
        name: kdLabel,
        colorClass: 'bg-[#00c878]',
        badgeText: isEnd && kdStartupDuration >= 2 ? `${kdStartupDuration}` : undefined,
        label: isZh
          ? `【击倒招式】${kdLabel} 发生前摇 (${f + 1}/${kdStartupDuration}f)`
          : `[KD Move] ${kdLabel} Startup (${f + 1}/${kdStartupDuration}f)`,
      });
    }
    p1Cursor += kdStartupDuration;

    const kdActiveSet = kdMove.activeFrames ? new Set(kdMove.activeFrames) : null;
    const kdFirstActiveFrame = kdMove.activeFrames ? kdMove.activeFrames[0] : kdMove.startup;
    for (let a = 0; a < kdActiveSpan; a++) {
      const moveFrame = kdFirstActiveFrame + a;
      const isActualActive = kdActiveSet ? kdActiveSet.has(moveFrame) : true;
      const isHit = a === 0;
      attackerCells.push({
        index: p1Cursor + a,
        phase: 'knockdown',
        type: isActualActive ? 'kd_active' : 'kd_active_gap',
        name: kdLabel,
        colorClass: !isActualActive
          ? 'bg-slate-400/70 dark:bg-slate-700/80'
          : isHit
          ? 'bg-[#e11d48] ring-2 ring-yellow-300 shadow-[0_0_8px_#e11d48]'
          : 'bg-[#be123c]',
        label: !isActualActive
          ? isZh
            ? `【击倒招式】${kdLabel} 多段间隔帧`
            : `[KD Move] ${kdLabel} Inter-hit Gap`
          : isHit
          ? isZh
            ? `【击倒招式】${kdLabel} 判定命中，对手倒地 (有利 +${kdAdvantage}f)`
            : `[KD Move] ${kdLabel} hits — Knockdown (+${kdAdvantage}f)`
          : isZh
          ? `【击倒招式】${kdLabel} 攻击判定 (${a + 1}/${kdActiveSpan}f)`
          : `[KD Move] ${kdLabel} Active (${a + 1}/${kdActiveSpan}f)`,
        isHitMoment: isHit,
      });
    }
    p1Cursor += kdActiveSpan;

    for (let r = 0; r < kdRecovery; r++) {
      const isEnd = r === kdRecovery - 1;
      attackerCells.push({
        index: p1Cursor + r,
        phase: 'knockdown',
        type: 'kd_recovery',
        name: kdLabel,
        colorClass: 'bg-[#0077d6]',
        badgeText: isEnd ? `${kdRecovery}` : undefined,
        badgeBorderClass: isEnd ? 'ring-2 ring-sky-300' : undefined,
        label: isZh
          ? `【击倒招式】${kdLabel} 收招硬直 (${r + 1}/${kdRecovery}f)`
          : `[KD Move] ${kdLabel} Recovery (${r + 1}/${kdRecovery}f)`,
      });
    }
    p1Cursor += kdRecovery;
  }

  // --- Phase 2: 1P Frame Kills ---
  frameKills.forEach((kill, kIdx) => {
    const duration = seqInfo.durations[kIdx] ?? kill.totalFrames;
    const isChainedFollowup = seqInfo.chainedFromPrev[kIdx];
    const isCancelledNext = seqInfo.cancelledIntoNext[kIdx];
    const killLabel = getActionDisplayName(kill, lang);

    if (kill.actionType === 'whiff_normal' || (kill.startup && kill.active)) {
      const effStartup = isChainedFollowup ? (kill.chainedStartup ?? kill.startup ?? 4) : (kill.startup ?? 4);
      const startup = Math.max(0, effStartup - 1);
      const active = Math.min(kill.active ?? 2, Math.max(0, duration - startup));
      const recovery = Math.max(0, duration - startup - active);

      for (let s = 0; s < startup; s++) {
        const isEnd = s === startup - 1;
        attackerCells.push({
          index: p1Cursor + s,
          phase: 'kills',
          type: isChainedFollowup ? 'kill_chained_startup' : 'kill_startup',
          name: killLabel,
          colorClass: isChainedFollowup ? 'bg-[#0284c7]' : 'bg-[#00c878]',
          badgeText: isEnd && startup >= 2 ? `${startup}` : undefined,
          label: isChainedFollowup
            ? isZh
              ? `【消帧 #${kIdx + 1} 连打派生】${kill.input} 发生前摇 (${s + 1}/${startup}f，连打派生前摇呈硬直态)`
              : `[Kill #${kIdx + 1} Chain] ${kill.input} Chained Startup (${s + 1}/${startup}f)`
            : isZh
            ? `【消帧 #${kIdx + 1}】${kill.input} 发生前摇 (${s + 1}/${startup}f)`
            : `[Kill #${kIdx + 1}] ${kill.input} Startup (${s + 1}/${startup}f)`,
        });
      }
      p1Cursor += startup;

      for (let a = 0; a < active; a++) {
        attackerCells.push({
          index: p1Cursor + a,
          phase: 'kills',
          type: 'kill_active',
          name: killLabel,
          colorClass: 'bg-[#e11d48]',
          label: isZh
            ? `【消帧 #${kIdx + 1}】${kill.input} 空挥攻击判定 (${a + 1}/${active}f)`
            : `[Kill #${kIdx + 1}] ${kill.input} Whiff Active (${a + 1}/${active}f)`,
        });
      }
      p1Cursor += active;

      for (let r = 0; r < recovery; r++) {
        const isEnd = r === recovery - 1;
        attackerCells.push({
          index: p1Cursor + r,
          phase: 'kills',
          type: 'kill_recovery',
          name: killLabel,
          colorClass: 'bg-[#0077d6]',
          badgeText: isEnd ? `${recovery}` : undefined,
          badgeBorderClass: isEnd ? (isCancelledNext ? 'ring-2 ring-amber-300' : 'ring-2 ring-sky-300') : undefined,
          label: isCancelledNext
            ? isZh
              ? `【消帧 #${kIdx + 1} 连打取消】${kill.input} 取消前收招 (${r + 1}/${recovery}f，共 ${duration}f 后衔接下段连打)`
              : `[Kill #${kIdx + 1} Rapid Cancel] ${kill.input} Pre-cancel Recovery (${r + 1}/${recovery}f, chains at ${duration}f)`
            : isZh
            ? `【消帧 #${kIdx + 1}】${kill.input} 收招硬直 (${r + 1}/${recovery}f)`
            : `[Kill #${kIdx + 1}] ${kill.input} Recovery (${r + 1}/${recovery}f)`,
        });
      }
      p1Cursor += recovery;
    } else {
      for (let f = 0; f < duration; f++) {
        const isEnd = f === duration - 1;
        attackerCells.push({
          index: p1Cursor + f,
          phase: 'kills',
          type: 'kill_system',
          name: killLabel,
          colorClass: 'bg-[#7c3aed]',
          badgeText: isEnd ? `${duration}` : undefined,
          badgeBorderClass: isEnd ? 'ring-1 ring-purple-300' : undefined,
          label: isZh
            ? `【消帧 #${kIdx + 1}】${killLabel} (${f + 1}/${duration}f)`
            : `[Kill #${kIdx + 1}] ${killLabel} (${f + 1}/${duration}f)`,
        });
      }
      p1Cursor += duration;
    }
  });

  const targetLabel = getMoveDisplayName(targetMove, lang);

  // --- Phase 3: 1P Target Meaty Move OR Pure Advantage Window ---
  if (!showMeatyAttack) {
    const advantageFrames = Math.max(0, p2WakeupIndex - p1Cursor);
    const isRawKnockdown = !isLoaded;
    const windowTitle = isRawKnockdown
      ? isZh
        ? `击倒有利 +${kdAdvantage}f`
        : `Raw KD +${kdAdvantage}f`
      : isZh
      ? `二择有利 +${remainingAdv}f`
      : `Mixup +${remainingAdv}f`;
    const badgeVal = isRawKnockdown ? `+${kdAdvantage}f` : `+${remainingAdv}f`;

    for (let adv = 0; adv < advantageFrames; adv++) {
      const isEnd = adv === advantageFrames - 1;
      attackerCells.push({
        index: p1Cursor + adv,
        phase: 'idle',
        type: 'mixup_window',
        name: windowTitle,
        colorClass: 'bg-emerald-600/35 border border-emerald-400/80 shadow-[inset_0_0_8px_rgba(16,185,129,0.4)]',
        badgeText: isEnd ? badgeVal : undefined,
        badgeBorderClass: isEnd ? 'ring-1 ring-emerald-300 text-emerald-200 font-bold' : undefined,
        label: isRawKnockdown
          ? isZh
            ? `【击倒原生有利】我方已恢复自由行动 (${adv + 1}/${advantageFrames}f)，提前 +${kdAdvantage}f 可消帧或起攻`
            : `[Raw KD Adv] P1 free to act (${adv + 1}/${advantageFrames}f), +${kdAdvantage}f ahead`
          : isZh
          ? `【二择先手窗口】我方已恢复自由行动 (${adv + 1}/${advantageFrames}f)，提前 +${remainingAdv}f 可打/投/走拆`
          : `[Mixup Window] P1 free to act (${adv + 1}/${advantageFrames}f), +${remainingAdv}f ahead`,
      });
    }
    p1Cursor += advantageFrames;
  } else if (isJumpAttack) {
    const jumpAirborneBeforeHit = Math.max(0, p2WakeupIndex - p1Cursor);
    const prejumpFrames = Math.min(4, jumpAirborneBeforeHit);
    const airborneDescentFrames = Math.max(0, jumpAirborneBeforeHit - prejumpFrames);

    for (let f = 0; f < prejumpFrames; f++) {
      const isEnd = f === prejumpFrames - 1;
      attackerCells.push({
        index: p1Cursor + f,
        phase: 'meaty',
        type: 'prejump',
        name: isZh ? '起跳前摇' : 'Pre-jump',
        colorClass: 'bg-[#00c878]',
        badgeText: isEnd ? '4' : undefined,
        label: isZh
          ? `【起跳前摇】我方起跳不可防御准备阶段 (${f + 1}/${prejumpFrames}f)`
          : `[Pre-jump] Unblockable jump startup (${f + 1}/${prejumpFrames}f)`,
      });
    }
    p1Cursor += prejumpFrames;

    for (let f = 0; f < airborneDescentFrames; f++) {
      const isEnd = f === airborneDescentFrames - 1;
      attackerCells.push({
        index: p1Cursor + f,
        phase: 'meaty',
        type: 'jump_airborne',
        name: isZh ? `${targetLabel} 空中下落` : `${targetLabel} Airborne`,
        colorClass: 'bg-[#7c3aed]',
        badgeText: isEnd ? `${airborneDescentFrames}` : undefined,
        label: isZh
          ? `【空中下落】我方前跳滞空阶段 (${f + 1}/${airborneDescentFrames}f)`
          : `[Airborne] Jump arc descent (${f + 1}/${airborneDescentFrames}f)`,
      });
    }
    p1Cursor += airborneDescentFrames;

    const jumpActiveFrames = 3;
    for (let a = 0; a < jumpActiveFrames; a++) {
      const isHit = a === 0;
      attackerCells.push({
        index: p1Cursor + a,
        phase: 'meaty',
        type: isHit ? 'meaty_active_hit' : 'meaty_active',
        name: targetLabel,
        colorClass: isHit
          ? 'bg-[#e11d48] ring-2 ring-yellow-300 shadow-[0_0_10px_#e11d48]'
          : 'bg-[#be123c]',
        label: isHit
          ? calculation.isSafeJump
            ? isZh
              ? `【安全跳】${targetLabel} 压对手苏醒第 1 帧 (防守 +${calculation.effectiveOnBlock}f)`
              : `[Safe Jump] ${targetLabel} meaty on wakeup F1 (+${calculation.effectiveOnBlock}f on block)`
            : isZh
            ? `【跳攻击命中】${targetLabel} 命中对手苏醒`
            : `[Jump Attack] ${targetLabel} hits wakeup`
          : isZh
          ? `【跳攻击判定】${targetLabel} 空中攻击判定 (${a + 1}/${jumpActiveFrames}f)`
          : `[Jump Attack] ${targetLabel} Active (${a + 1}/${jumpActiveFrames}f)`,
        isHitMoment: isHit,
      });
    }
    p1Cursor += jumpActiveFrames;

    const landingFrames = Math.max(1, jumpTotal - jumpAirborneBeforeHit - jumpActiveFrames);
    for (let r = 0; r < landingFrames; r++) {
      const isEnd = r === landingFrames - 1;
      attackerCells.push({
        index: p1Cursor + r,
        phase: 'meaty',
        type: 'landing_recovery',
        name: isZh ? '着地硬直 (可格挡)' : 'Landing Recovery (Blockable)',
        colorClass: 'bg-[#0077d6]',
        badgeText: isEnd ? `${landingFrames}` : undefined,
        badgeBorderClass: isEnd ? 'ring-2 ring-sky-300' : undefined,
        label: isZh
          ? `【着地硬直】落地恢复 (${r + 1}/${landingFrames}f，可拉后自动格挡无敌反击)`
          : `[Landing] Landing recovery (${r + 1}/${landingFrames}f, can block reversals)`,
      });
    }
    p1Cursor += landingFrames;

    if (calculation.effectiveOnBlock > 0) {
      const postHitAdvantageFrames = calculation.effectiveOnBlock;
      for (let adv = 0; adv < postHitAdvantageFrames; adv++) {
        const isEnd = adv === postHitAdvantageFrames - 1;
        attackerCells.push({
          index: p1Cursor + adv,
          phase: 'idle',
          type: 'post_hit_advantage',
          name: isZh ? `防守有利 +${calculation.effectiveOnBlock}f` : `+${calculation.effectiveOnBlock}f on Block`,
          colorClass: 'bg-emerald-600/35 border border-emerald-400/80 shadow-[inset_0_0_8px_rgba(16,185,129,0.4)]',
          badgeText: isEnd ? `+${calculation.effectiveOnBlock}f` : undefined,
          badgeBorderClass: isEnd ? 'ring-1 ring-emerald-300 text-emerald-200 font-bold' : undefined,
          label: isZh
            ? `【安全跳有利】已落地自由行动 (${adv + 1}/${postHitAdvantageFrames}f)，提前 +${calculation.effectiveOnBlock}f 抢先手`
            : `[Safe Jump Plus] Free to act (${adv + 1}/${postHitAdvantageFrames}f), +${calculation.effectiveOnBlock}f on block`,
        });
      }
      p1Cursor += postHitAdvantageFrames;
    }
  } else {
    for (let f = 0; f < targetStartupDuration; f++) {
      const isEnd = f === targetStartupDuration - 1;
      attackerCells.push({
        index: p1Cursor + f,
        phase: 'meaty',
        type: 'meaty_startup',
        name: targetLabel,
        colorClass: 'bg-[#00c878]',
        badgeText: isEnd && targetStartupDuration >= 2 ? `${targetStartupDuration}` : undefined,
        label: isZh
          ? `【压制起攻】${targetLabel} 发生前摇 (${f + 1}/${targetStartupDuration}f)`
          : `[Meaty] ${targetLabel} Startup (${f + 1}/${targetStartupDuration}f)`,
      });
    }
    p1Cursor += targetStartupDuration;

    const meatyBonus = Math.max(0, calculation.effectiveOnBlock - (targetMove.onBlock ?? 0));
    const activeFrameIndexMap = new Map<number, number>();
    if (targetMove.activeFrames && targetMove.activeFrames.length > 0) {
      targetMove.activeFrames.forEach((fNum, idx) => activeFrameIndexMap.set(fNum, idx + 1));
    }
    const firstActiveFrame = targetMove.activeFrames?.[0] ?? targetMove.startup;
    const totalActiveCount = targetMove.activeFrames?.length || Math.max(1, targetMove.active || 1);

    for (let offset = 0; offset < targetActiveSpan; offset++) {
      const moveFrame = firstActiveFrame + offset;
      const activeOrdinal = targetMove.activeFrames ? activeFrameIndexMap.get(moveFrame) : offset + 1;
      const isActualActive = activeOrdinal !== undefined;
      const isHit = isActualActive && activeOrdinal === calculation.activeFrameHit;

      attackerCells.push({
        index: p1Cursor,
        phase: 'meaty',
        type: !isActualActive ? 'meaty_active_gap' : isHit ? 'meaty_active_hit' : 'meaty_active',
        name: targetLabel,
        colorClass: !isActualActive
          ? 'bg-slate-400/70 dark:bg-slate-700/80'
          : isHit
          ? 'bg-[#e11d48] ring-2 ring-yellow-300 shadow-[0_0_10px_#e11d48]'
          : 'bg-[#be123c]',
        label: !isActualActive
          ? isZh
            ? `【压制起攻】${targetLabel} 多段间隔帧 (无判定)`
            : `[Meaty] ${targetLabel} Inter-hit Gap (inactive)`
          : isHit
          ? isZh
            ? `【压起身命中】${targetLabel} 第 ${activeOrdinal} 判定帧命中对手苏醒 (偷帧 +${meatyBonus}f)`
            : `[Meaty Hit] ${targetLabel} connects on Active F${activeOrdinal} (+${meatyBonus}f meaty bonus)`
          : isZh
          ? `【压制起攻】${targetLabel} 攻击判定 (${activeOrdinal}/${totalActiveCount}f)`
          : `[Meaty] ${targetLabel} Active (${activeOrdinal}/${totalActiveCount}f)`,
        isHitMoment: isHit,
      });
      p1Cursor += 1;
    }

    for (let r = 0; r < targetRecovery; r++) {
      const isEnd = r === targetRecovery - 1;
      attackerCells.push({
        index: p1Cursor + r,
        phase: 'meaty',
        type: 'meaty_recovery',
        name: targetLabel,
        colorClass: 'bg-[#0077d6]',
        badgeText: isEnd && targetRecovery >= 3 ? `${targetRecovery}` : undefined,
        badgeBorderClass: isEnd ? 'ring-2 ring-sky-300' : undefined,
        label: isZh
          ? `【压制起攻】${targetLabel} 收招硬直 (${r + 1}/${targetRecovery}f)`
          : `[Meaty] ${targetLabel} Recovery (${r + 1}/${targetRecovery}f)`,
      });
    }
    p1Cursor += targetRecovery;

    if (calculation.effectiveOnBlock > 0) {
      const postHitAdvantageFrames = calculation.effectiveOnBlock;
      for (let adv = 0; adv < postHitAdvantageFrames; adv++) {
        const isEnd = adv === postHitAdvantageFrames - 1;
        attackerCells.push({
          index: p1Cursor + adv,
          phase: 'idle',
          type: 'post_hit_advantage',
          name: isZh ? `防守有利 +${calculation.effectiveOnBlock}f` : `+${calculation.effectiveOnBlock}f on Block`,
          colorClass: 'bg-emerald-600/35 border border-emerald-400/80 shadow-[inset_0_0_8px_rgba(16,185,129,0.4)]',
          badgeText: isEnd ? `+${calculation.effectiveOnBlock}f` : undefined,
          badgeBorderClass: isEnd ? 'ring-1 ring-emerald-300 text-emerald-200 font-bold' : undefined,
          label: isZh
            ? `【防守有利】我方已恢复自由行动 (${adv + 1}/${postHitAdvantageFrames}f)，提前 +${calculation.effectiveOnBlock}f，对手处于第 ${p1Cursor + adv - meatyHitMomentIndex}/${stunDuration}f 防御硬直`
            : `[Plus on Block] P1 free (${adv + 1}/${postHitAdvantageFrames}f), +${calculation.effectiveOnBlock}f ahead while P2 is in blockstun (${p1Cursor + adv - meatyHitMomentIndex}/${stunDuration}f)`,
        });
      }
      p1Cursor += postHitAdvantageFrames;
    }
  }

  while (attackerCells.length <= maxDisplayFrames) {
    attackerCells.push({
      index: attackerCells.length,
      phase: 'idle',
      type: 'idle',
      name: isZh ? '自由行动' : 'Neutral',
      colorClass: 'bg-slate-200/80 dark:bg-[#161e2e]',
      label: isZh
        ? `我方自由行动窗口 (第 ${attackerCells.length} 帧)`
        : `P1 Neutral (Frame ${attackerCells.length})`,
    });
  }

  // --- 2P DEFENDER TIMELINE ---
  if (hasKnockdownMove) {
    for (let f = 0; f < kdStartupDuration; f++) {
      defenderCells.push({
        index: f,
        type: 'idle_prehit',
        name: isZh ? '正常站立' : 'Neutral',
        colorClass: 'bg-slate-200/80 dark:bg-[#161e2e]',
        label: isZh
          ? `对手受击前正常状态 (${f + 1}/${kdStartupDuration}f)`
          : `P2 Neutral before KD hit (${f + 1}/${kdStartupDuration}f)`,
      });
    }

    for (let y = 0; y < opponentKnockdownYellowDuration; y++) {
      const isEnd = y === opponentKnockdownYellowDuration - 1;
      defenderCells.push({
        index: kdStartupDuration + y,
        type: 'down_stun',
        name: isZh ? '倒地硬直' : 'Knockdown',
        colorClass: 'bg-[#facc15]',
        badgeText: isEnd ? `${opponentKnockdownYellowDuration}` : undefined,
        badgeBorderClass: isEnd ? 'ring-2 ring-white shadow-[0_0_8px_#ffffff]' : undefined,
        label: isZh
          ? `对手受击倒地硬直 (${y + 1}/${opponentKnockdownYellowDuration}f)`
          : `P2 Knocked down (${y + 1}/${opponentKnockdownYellowDuration}f)`,
      });
    }
  } else {
    for (let y = 0; y < kdAdvantage; y++) {
      const isEnd = y === kdAdvantage - 1;
      defenderCells.push({
        index: y,
        type: 'down_stun',
        name: isZh ? '倒地硬直' : 'Knockdown',
        colorClass: 'bg-[#facc15]',
        badgeText: isEnd ? `${kdAdvantage}` : undefined,
        badgeBorderClass: isEnd ? 'ring-2 ring-white shadow-[0_0_8px_#ffffff]' : undefined,
        label: isZh
          ? `对手倒地硬直 (${y + 1}/${kdAdvantage}f)`
          : `P2 Knocked down (${y + 1}/${kdAdvantage}f)`,
      });
    }
  }

  defenderCells.push({
    index: p2WakeupIndex,
    type: 'wakeup_1f_throw_invul',
    name: isZh ? '起身第1帧投无敌' : 'Wakeup F1 Throw Invul',
    colorClass: 'sf6-throw-invul-stripe ring-1 ring-cyan-400 shadow-[0_0_8px_rgba(6,182,212,0.5)]',
    label: isZh
      ? '【纯摔投无敌】对手起身第 1 帧免疫普通投与指令投，但可被打击技命中'
      : '[Throw Invul] P2 Wakeup F1 is throw-invincible (strikes still hit)',
  });

  let defCursor = p2WakeupIndex + 1;
  while (defCursor <= maxDisplayFrames) {
    if (showMeatyAttack && defCursor > meatyHitMomentIndex && defCursor <= meatyHitMomentIndex + stunDuration) {
      const isEnd = defCursor === meatyHitMomentIndex + stunDuration;
      const currentStunFrame = defCursor - meatyHitMomentIndex;
      defenderCells.push({
        index: defCursor,
        type: 'stun_meaty',
        name: isZh ? '防御硬直' : 'Blockstun',
        colorClass: 'bg-[#facc15]',
        badgeText: isEnd ? `${stunDuration}` : undefined,
        badgeBorderClass: isEnd ? 'ring-2 ring-white' : undefined,
        label: isZh
          ? `对手被压制防御硬直 (${currentStunFrame}/${stunDuration}f)`
          : `P2 Blockstun (${currentStunFrame}/${stunDuration}f)`,
      });
    } else {
      defenderCells.push({
        index: defCursor,
        type: 'idle_woken',
        name: isZh ? '苏醒自由行动' : 'Wakeup Neutral',
        colorClass: 'bg-slate-200/80 dark:bg-[#161e2e]',
        label:
          isMixupMode && !showMeatyAttack
            ? isZh
              ? `对手苏醒 (第 ${defCursor} 帧，处于我方先手二择压制中)`
              : `P2 Wakeup (Frame ${defCursor}, facing P1 mixup)`
            : isZh
            ? `对手自由行动窗口 (第 ${defCursor} 帧)`
            : `P2 Neutral (Frame ${defCursor})`,
      });
    }
    defCursor++;
  }

  return { attackerCells, defenderCells };
}
