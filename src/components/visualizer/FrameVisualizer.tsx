import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { Play, Pause, RotateCcw, ChevronLeft, ChevronRight, Info, HelpCircle, Compass } from 'lucide-react';
import { FrameKillAction, MeatyCalculation, MoveData, CharacterProfile, KnockdownSituation } from '../../types';
import { calculateSequenceSpentFrames } from '../../utils/okiEngine';
import { useLanguage } from '../../context/languageCore';
import { UI_TEXT, getMoveDisplayName, getActionDisplayName } from '../../i18n/translations';

interface FrameVisualizerProps {
  kdAdvantage: number;
  frameKills: FrameKillAction[];
  targetMove: MoveData;
  calculation: MeatyCalculation;
  character?: CharacterProfile;
  knockdownSituation?: KnockdownSituation;
  isMixupMode?: boolean;
  isLoaded?: boolean;
}

export const FrameVisualizer: React.FC<FrameVisualizerProps> = ({
  kdAdvantage,
  frameKills,
  targetMove,
  calculation,
  character,
  knockdownSituation,
  isMixupMode = false,
  isLoaded = false,
}) => {
  const { lang } = useLanguage();
  const t = UI_TEXT[lang];
  const isZh = lang === 'zh';

  const [currentFrame, setCurrentFrame] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [playSpeed, setPlaySpeed] = useState<number>(1); // 1 = normal, 0.5 = slow mo
  const cellWidth = 18; // Compact view (18px/frame)
  const [hoveredFrame, setHoveredFrame] = useState<{ frame: number; text: string } | null>(null);
  const [showLegendModal, setShowLegendModal] = useState<boolean>(false);

  const showMeatyAttack = Boolean(isLoaded) && !isMixupMode;

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const isDraggingScrollRef = useRef<boolean>(false);
  const startXRef = useRef<number>(0);
  const scrollLeftRef = useRef<number>(0);

  // --- 1. Knockdown Move Resolution ---
  const hasKnockdownMove = Boolean(knockdownSituation);
  const kdMove = useMemo<MoveData | null>(() => {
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
  }, [character, knockdownSituation]);

  // --- 2. Frame Calculations for Merged Timeline ---
  const kdStartup = hasKnockdownMove && kdMove ? (kdMove.startup || 16) : 0;
  const kdStartupDuration = hasKnockdownMove ? Math.max(0, kdStartup - 1) : 0;
  const kdActive = hasKnockdownMove && kdMove ? (kdMove.active || 3) : 0;
  const kdRecovery = hasKnockdownMove && kdMove ? (kdMove.recovery || 31) : 0;
  const kdTotal = hasKnockdownMove ? (kdStartupDuration + kdActive + kdRecovery) : 0;

  // Sequence info for frame kills
  const seqInfo = useMemo(() => calculateSequenceSpentFrames(frameKills, character?.id), [frameKills, character?.id]);
  const totalSpentFrames = seqInfo.totalSpent;
  const remainingAdv = kdAdvantage - totalSpentFrames;

  const isJumpAttack = targetMove.id.includes('jump') || targetMove.input.toLowerCase().includes('j.');
  const jumpTotal = character?.jumpTotalFrames || 45;

  // Target move properties
  const targetStartup = targetMove.startup;
  const targetStartupDuration = targetStartup - 1;
  const targetActive = targetMove.active || 1;
  const targetRecovery = targetMove.recovery || 15;
  const targetTotal = isJumpAttack ? jumpTotal : (targetStartupDuration + targetActive + targetRecovery);

  // Key Milestone Timestamps (Absolute Frame Indices)
  const kdHitFrameIndex = hasKnockdownMove ? kdStartupDuration : -1;
  const p1RecoverAfterKdIndex = kdTotal; // 0 if custom, kdTotal if preset
  const p1RecoverAfterKillsIndex = kdTotal + totalSpentFrames;
  const p1MeatyStartIndex = kdTotal + totalSpentFrames;
  const p2WakeupIndex = kdTotal + kdAdvantage;
  const meatyHitMomentIndex = isJumpAttack 
    ? p2WakeupIndex 
    : (p1MeatyStartIndex + targetStartupDuration + (calculation.activeFrameHit - 1));
  
  // Accurate SF6 Blockstun duration: onBlock + (finalHitActiveLen - 1) + recovery
  const stunDuration = useMemo(() => {
    if (targetMove.category === 'throw') {
      return 12;
    }
    if (isJumpAttack) {
      return 12;
    }
    const baseOnBlock = targetMove.onBlock ?? 0;
    const finalHitActiveLen =
      targetMove.activeFrames && targetMove.activeFrames.length > 0 && targetMove.lastHitActiveStart !== undefined
        ? Math.max(1, targetMove.activeFrames[targetMove.activeFrames.length - 1] - targetMove.lastHitActiveStart + 1)
        : targetActive;
    const baseBlockstun = baseOnBlock + (finalHitActiveLen - 1) + targetRecovery;
    return Math.max(1, baseBlockstun);
  }, [targetMove, targetActive, targetRecovery, isJumpAttack]);

  // Total Yellow Duration for 2P on knockdown
  const opponentKnockdownYellowDuration = hasKnockdownMove
    ? (kdTotal - kdStartupDuration) + kdAdvantage
    : kdAdvantage;

  // Max Display Frames of the Merged Timeline (tightly bounded without excessive dead air padding)
  const maxDisplayFrames = useMemo(() => {
    if (!showMeatyAttack) {
      return Math.max(p1RecoverAfterKillsIndex, p2WakeupIndex) + 1;
    }
    const endP1 = p1MeatyStartIndex + targetTotal + (calculation.effectiveOnBlock > 0 ? calculation.effectiveOnBlock : 0);
    const endP2 = meatyHitMomentIndex + stunDuration;
    return Math.max(endP1, endP2) + 1;
  }, [
    showMeatyAttack,
    p1RecoverAfterKillsIndex,
    p2WakeupIndex,
    p1MeatyStartIndex,
    targetTotal,
    calculation.effectiveOnBlock,
    meatyHitMomentIndex,
    stunDuration
  ]);

  // High-Precision Playback Loop using requestAnimationFrame (Exact SF6 60fps clock)
  useEffect(() => {
    if (!isPlaying) return;

    let animationFrameId: number;
    let lastTime = performance.now();
    let accumulatedTime = 0;
    // SF6 60fps timing: 16.667ms per frame at 1.0x
    const frameIntervalMs = (1000 / 60) / playSpeed;

    const loop = (currentTime: number) => {
      const delta = currentTime - lastTime;
      lastTime = currentTime;
      accumulatedTime += Math.min(delta, 100);

      if (accumulatedTime >= frameIntervalMs) {
        const framesToAdvance = Math.floor(accumulatedTime / frameIntervalMs);
        accumulatedTime %= frameIntervalMs;

        setCurrentFrame((prev) => {
          const next = prev + framesToAdvance;
          if (next >= maxDisplayFrames) {
            setIsPlaying(false);
            return maxDisplayFrames;
          }
          // Smooth follow-scroll only when timeline overflows viewport
          if (scrollContainerRef.current) {
            const container = scrollContainerRef.current;
            if (container.scrollWidth > container.clientWidth) {
              const cursorX = next * cellWidth + cellWidth / 2;
              const viewWidth = container.clientWidth;
              const targetScroll = cursorX - viewWidth / 2;
              container.scrollLeft = Math.max(0, targetScroll);
            }
          }
          return next;
        });
      }

      animationFrameId = requestAnimationFrame(loop);
    };

    animationFrameId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animationFrameId);
  }, [isPlaying, maxDisplayFrames, playSpeed]);

  // Auto-scroll timeline to center the specified frame if overflowed
  const centerCurrentFrame = useCallback((frame: number) => {
    if (scrollContainerRef.current) {
      const container = scrollContainerRef.current;
      if (container.scrollWidth > container.clientWidth) {
        const targetScroll = frame * cellWidth - container.clientWidth / 2 + cellWidth / 2;
        container.scrollLeft = Math.max(0, targetScroll);
      }
    }
  }, []);

  // Mouse Drag to Scroll Timeline Handler
  const handleMouseDown = (e: React.MouseEvent) => {
    if (!scrollContainerRef.current) return;
    isDraggingScrollRef.current = true;
    startXRef.current = e.pageX - scrollContainerRef.current.offsetLeft;
    scrollLeftRef.current = scrollContainerRef.current.scrollLeft;
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDraggingScrollRef.current || !scrollContainerRef.current) return;
    e.preventDefault();
    const x = e.pageX - scrollContainerRef.current.offsetLeft;
    const walk = (x - startXRef.current) * 1.5;
    scrollContainerRef.current.scrollLeft = scrollLeftRef.current - walk;
  };

  const handleMouseUpOrLeave = () => {
    isDraggingScrollRef.current = false;
  };

  // =========================================================================
  // UNIFIED MERGED TIMELINE DATA BUILDER
  // (Phase 1: Knockdown -> Phase 2: Frame Kills -> Phase 3: Meaty / Mixup Window)
  // =========================================================================
  const mergedTimelineData = useMemo(() => {
    const attackerCells: Array<{
      index: number;
      phase: 'knockdown' | 'kills' | 'meaty' | 'idle';
      type: string;
      name: string;
      colorClass: string;
      badgeText?: string;
      badgeBorderClass?: string;
      label: string;
      isHitMoment?: boolean;
    }> = [];

    const defenderCells: Array<{
      index: number;
      type: string;
      name: string;
      colorClass: string;
      badgeText?: string;
      badgeBorderClass?: string;
      label: string;
    }> = [];

    // -------------------------------------------------------------
    // 1P ATTACKER TIMELINE
    // -------------------------------------------------------------
    let p1Cursor = 0;

    // --- Phase 1: 1P Knockdown Attack (0 to kdTotal, only when preset knockdown move selected) ---
    if (hasKnockdownMove && kdMove) {
      const kdLabel = getMoveDisplayName(kdMove, lang);
      // 1. Startup (Mint green `#00c878`)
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

      // 2. Active frames (Magenta red `#e11d48`)
      for (let a = 0; a < kdActive; a++) {
        const isHit = a === 0;
        attackerCells.push({
          index: p1Cursor + a,
          phase: 'knockdown',
          type: 'kd_active',
          name: kdLabel,
          colorClass: isHit
            ? 'bg-[#e11d48] ring-2 ring-yellow-300 shadow-[0_0_8px_#e11d48]'
            : 'bg-[#be123c]',
          label: isHit
            ? isZh
              ? `【击倒招式】${kdLabel} 判定命中，对手倒地 (有利 +${kdAdvantage}f)`
              : `[KD Move] ${kdLabel} hits — Knockdown (+${kdAdvantage}f)`
            : isZh
            ? `【击倒招式】${kdLabel} 攻击判定 (${a + 1}/${kdActive}f)`
            : `[KD Move] ${kdLabel} Active (${a + 1}/${kdActive}f)`,
          isHitMoment: isHit,
        });
      }
      p1Cursor += kdActive;

      // 3. Recovery frames (Royal Blue `#0077d6`)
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
      for (let a = 1; a <= targetActive; a++) {
        const isHit = a === calculation.activeFrameHit;
        attackerCells.push({
          index: p1Cursor,
          phase: 'meaty',
          type: isHit ? 'meaty_active_hit' : 'meaty_active',
          name: targetLabel,
          colorClass: isHit
            ? 'bg-[#e11d48] ring-2 ring-yellow-300 shadow-[0_0_10px_#e11d48]'
            : 'bg-[#be123c]',
          label: isHit
            ? isZh
              ? `【压起身命中】${targetLabel} 第 ${a} 判定帧命中对手苏醒 (偷帧 +${meatyBonus}f)`
              : `[Meaty Hit] ${targetLabel} connects on Active F${a} (+${meatyBonus}f meaty bonus)`
            : isZh
            ? `【压制起攻】${targetLabel} 攻击判定 (${a}/${targetActive}f)`
            : `[Meaty] ${targetLabel} Active (${a}/${targetActive}f)`,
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

    // Fill Idle frames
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

    // -------------------------------------------------------------
    // 2P DEFENDER TIMELINE
    // -------------------------------------------------------------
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

    // 3. Wakeup Frame 1 (Throw Invulnerability Pattern)
    defenderCells.push({
      index: p2WakeupIndex,
      type: 'wakeup_1f_throw_invul',
      name: isZh ? '起身第1帧投无敌' : 'Wakeup F1 Throw Invul',
      colorClass: 'sf6-throw-invul-stripe ring-1 ring-cyan-400 shadow-[0_0_8px_rgba(6,182,212,0.5)]',
      label: isZh
        ? '【纯摔投无敌】对手起身第 1 帧免疫普通投与指令投，但可被打击技命中'
        : '[Throw Invul] P2 Wakeup F1 is throw-invincible (strikes still hit)',
    });

    // 4. Wakeup Frame 2+ & Meaty Reaction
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
  }, [
    kdMove,
    kdStartupDuration,
    kdActive,
    kdRecovery,
    kdAdvantage,
    frameKills,
    seqInfo,
    showMeatyAttack,
    targetMove,
    targetStartupDuration,
    targetActive,
    targetRecovery,
    calculation,
    opponentKnockdownYellowDuration,
    p2WakeupIndex,
    meatyHitMomentIndex,
    stunDuration,
    maxDisplayFrames,
    remainingAdv,
    isMixupMode,
    isJumpAttack,
    jumpTotal,
    hasKnockdownMove,
    isLoaded,
    lang,
    isZh,
  ]);

  // Telemetry display values
  const telemetry = useMemo(() => {
    const effAdv = calculation.effectiveOnBlock;
    const unit = isZh ? '帧' : 'f';
    return {
      kdAdvFormatted: `+${kdAdvantage}${unit}`,
      finalAdvFormatted: `${effAdv >= 0 ? '+' : ''}${effAdv}${unit}`,
      finalAdvColor:
        effAdv > 0
          ? 'text-sage-600 dark:text-sage-400'
          : effAdv === 0
          ? 'text-stone-900 dark:text-stone-100'
          : 'text-carmine-600 dark:text-carmine-400',
      totalSpentFormatted: `${totalSpentFrames}${unit}`,
    };
  }, [kdAdvantage, calculation, totalSpentFrames, isZh]);

  const frameTicks = useMemo(
    () => Array.from({ length: maxDisplayFrames + 1 }, (_, i) => i),
    [maxDisplayFrames]
  );

  const milestoneBtnClass =
    'inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-medium bg-white hover:bg-petrol-50/70 dark:bg-stone-900 dark:hover:bg-stone-800 text-stone-700 hover:text-petrol-700 dark:text-stone-300 dark:hover:text-petrol-300 border border-stone-200 hover:border-petrol-200 dark:border-stone-700 dark:hover:border-petrol-600/70 transition-colors cursor-pointer tabular-nums';

  return (
    <section className="surface-card rounded-xl overflow-hidden transition-colors">
      {/* ========================================================== */}
      {/* 1. TOP HEADER CONTROLS: PLAYBACK & SPEED */}
      {/* ========================================================== */}
      <div className="px-4 py-3 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-2.5 border-b border-stone-200 dark:border-stone-800">
        <div className="flex items-center gap-2">
          <h3 className="text-[15px] font-bold tracking-tight text-stone-900 dark:text-stone-100">
            {t.vizTitle}
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 self-stretch lg:self-center justify-end">
          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              const prev = Math.max(0, currentFrame - 1);
              setCurrentFrame(prev);
              centerCurrentFrame(prev);
            }}
            className="h-7 w-7 flex items-center justify-center rounded-md bg-white dark:bg-stone-900 hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-700 dark:text-stone-300 border border-stone-200 dark:border-stone-700 transition-colors cursor-pointer"
            title={t.vizStepBack}
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => {
              if (!isPlaying) {
                if (currentFrame >= maxDisplayFrames) {
                  setCurrentFrame(0);
                  centerCurrentFrame(0);
                }
                setIsPlaying(true);
              } else {
                setIsPlaying(false);
              }
            }}
            className="flex items-center gap-1.5 h-7 px-3 rounded-md text-xs font-semibold bg-petrol-600 hover:bg-petrol-700 dark:bg-petrol-500 dark:hover:bg-petrol-400 text-white shadow-sm transition-colors cursor-pointer"
          >
            {isPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
            <span>{isPlaying ? t.vizPause : t.vizPlay}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              const next = Math.min(maxDisplayFrames, currentFrame + 1);
              setCurrentFrame(next);
              centerCurrentFrame(next);
            }}
            className="h-7 w-7 flex items-center justify-center rounded-md bg-white dark:bg-stone-900 hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-700 dark:text-stone-300 border border-stone-200 dark:border-stone-700 transition-colors cursor-pointer"
            title={t.vizStepForward}
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              setCurrentFrame(0);
              centerCurrentFrame(0);
            }}
            className="h-7 w-7 flex items-center justify-center rounded-md bg-white dark:bg-stone-900 hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-500 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100 border border-stone-200 dark:border-stone-700 transition-colors cursor-pointer"
            title={t.vizReset}
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>

          <div className="flex items-center h-7 bg-stone-100 dark:bg-stone-900 p-0.5 rounded-md border border-stone-200/80 dark:border-stone-800 text-[11px] font-mono tabular-nums">
            <button
              type="button"
              onClick={() => setPlaySpeed(1)}
              className={`h-full px-1.5 rounded font-semibold transition-all cursor-pointer ${
                playSpeed === 1
                  ? 'bg-petrol-600 dark:bg-petrol-500 text-white shadow-sm'
                  : 'text-stone-500 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200'
              }`}
              title={isZh ? '1.0x (60帧原速)' : '1.0x (60 FPS realtime)'}
            >
              1.0x
            </button>
            <button
              type="button"
              onClick={() => setPlaySpeed(0.5)}
              className={`h-full px-1.5 rounded font-semibold transition-all cursor-pointer ${
                playSpeed === 0.5
                  ? 'bg-petrol-600 dark:bg-petrol-500 text-white shadow-sm'
                  : 'text-stone-500 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200'
              }`}
              title={isZh ? '0.5x (半速慢放)' : '0.5x (Half speed)'}
            >
              0.5x
            </button>
            <button
              type="button"
              onClick={() => setPlaySpeed(0.25)}
              className={`h-full px-1.5 rounded font-semibold transition-all cursor-pointer ${
                playSpeed === 0.25
                  ? 'bg-petrol-600 dark:bg-petrol-500 text-white shadow-sm'
                  : 'text-stone-500 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200'
              }`}
              title={isZh ? '0.25x (四分之一速逐帧)' : '0.25x (Quarter speed)'}
            >
              0.25x
            </button>
          </div>

          <span className="h-7 flex items-center text-xs font-mono tabular-nums px-2.5 rounded-md bg-petrol-50 dark:bg-petrol-500/15 border border-petrol-200/80 dark:border-petrol-500/30 text-petrol-700 dark:text-petrol-300 font-semibold">
            {t.vizFrameCounter(currentFrame, maxDisplayFrames)}
          </span>
        </div>
      </div>

      {/* ========================================================== */}
      {/* 2. DEDICATED DRAG SCRUBBER BAR & MILESTONES */}
      {/* ========================================================== */}
      <div className="px-4 py-2.5 bg-[#f8f8f6] dark:bg-stone-900/50 border-b border-stone-200/80 dark:border-stone-800/80 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-stone-500 dark:text-stone-400 flex items-center gap-1.5">
            <Compass className="w-3.5 h-3.5 text-petrol-600 dark:text-petrol-400" />
            <span>{isZh ? '快速定位关键帧' : 'Jump to milestone'}</span>
          </span>
          <div className="flex items-center gap-1.5 flex-wrap">
            {hasKnockdownMove && kdMove ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setCurrentFrame(kdHitFrameIndex);
                    centerCurrentFrame(kdHitFrameIndex);
                  }}
                  className={milestoneBtnClass}
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-carmine-500 shrink-0" />
                  <span>{isZh ? `击倒命中 · F${kdHitFrameIndex}` : `KD Hit · F${kdHitFrameIndex}`}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCurrentFrame(p1RecoverAfterKdIndex);
                    centerCurrentFrame(p1RecoverAfterKdIndex);
                  }}
                  className={milestoneBtnClass}
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-petrol-500 shrink-0" />
                  <span>{isZh ? `我方可动 · F${p1RecoverAfterKdIndex}` : `P1 Recovers · F${p1RecoverAfterKdIndex}`}</span>
                </button>
                {totalSpentFrames > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setCurrentFrame(p1RecoverAfterKillsIndex);
                      centerCurrentFrame(p1RecoverAfterKillsIndex);
                    }}
                    className={milestoneBtnClass}
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-petrol-700 shrink-0" />
                    <span>{isZh ? `消帧完成 · F${p1RecoverAfterKillsIndex}` : `Kills End · F${p1RecoverAfterKillsIndex}`}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setCurrentFrame(p2WakeupIndex);
                    centerCurrentFrame(p2WakeupIndex);
                  }}
                  className={milestoneBtnClass}
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-ochre-400 shrink-0" />
                  <span>{isZh ? `对手起身 · F${p2WakeupIndex}` : `P2 Wakeup · F${p2WakeupIndex}`}</span>
                </button>
                {showMeatyAttack && (
                  <button
                    type="button"
                    onClick={() => {
                      setCurrentFrame(meatyHitMomentIndex);
                      centerCurrentFrame(meatyHitMomentIndex);
                    }}
                    className={milestoneBtnClass}
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-sage-500 shrink-0" />
                    <span>{isZh ? `压起身命中 · F${meatyHitMomentIndex}` : `Meaty Hit · F${meatyHitMomentIndex}`}</span>
                  </button>
                )}
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setCurrentFrame(0);
                    centerCurrentFrame(0);
                  }}
                  className={milestoneBtnClass}
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-petrol-500 shrink-0" />
                  <span>{isZh ? '我方起步 · F0' : 'Start · F0'}</span>
                </button>
                {totalSpentFrames > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setCurrentFrame(p1RecoverAfterKillsIndex);
                      centerCurrentFrame(p1RecoverAfterKillsIndex);
                    }}
                    className={milestoneBtnClass}
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-petrol-700 shrink-0" />
                    <span>{isZh ? `消帧完成 · F${p1RecoverAfterKillsIndex}` : `Kills End · F${p1RecoverAfterKillsIndex}`}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setCurrentFrame(p2WakeupIndex);
                    centerCurrentFrame(p2WakeupIndex);
                  }}
                  className={milestoneBtnClass}
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-ochre-400 shrink-0" />
                  <span>{isZh ? `对手起身 · F${p2WakeupIndex}` : `P2 Wakeup · F${p2WakeupIndex}`}</span>
                </button>
                {showMeatyAttack && (
                  <button
                    type="button"
                    onClick={() => {
                      setCurrentFrame(meatyHitMomentIndex);
                      centerCurrentFrame(meatyHitMomentIndex);
                    }}
                    className={milestoneBtnClass}
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-sage-500 shrink-0" />
                    <span>{isZh ? `压起身命中 · F${meatyHitMomentIndex}` : `Meaty Hit · F${meatyHitMomentIndex}`}</span>
                  </button>
                )}
              </>
            )}
          </div>
        </div>

        <div className="relative flex items-center py-0.5">
          <input
            type="range"
            min={0}
            max={maxDisplayFrames}
            value={currentFrame}
            onChange={(e) => {
              const val = parseInt(e.target.value, 10);
              setCurrentFrame(val);
              centerCurrentFrame(val);
            }}
            className="w-full sf-range sf-range-accent"
          />
        </div>
      </div>

      {/* ========================================================== */}
      {/* 3. AUTHENTIC SF6 FRAME METER CONTAINER */}
      {/* ========================================================== */}
      <div className="p-4 space-y-3">
        <div className="relative rounded-lg bg-[#f8f8f6] dark:bg-[#0d1014] p-3 sm:p-3.5 border border-stone-200 dark:border-stone-800 transition-colors">
          <div
            ref={scrollContainerRef}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUpOrLeave}
            onMouseLeave={handleMouseUpOrLeave}
            className="relative select-none overflow-x-auto cursor-grab active:cursor-grabbing pb-2"
          >
            <div
              className="relative select-none"
              style={{ width: `${(maxDisplayFrames + 1) * cellWidth}px`, minWidth: '100%' }}
            >
              {/* PHASE SEGMENT OVERVIEW BAR (Soft mineral tints) */}
              <div className="flex h-5 w-full bg-stone-100 dark:bg-stone-900 rounded-[4px] overflow-hidden text-[10px] font-mono tabular-nums border border-stone-200 dark:border-stone-800 mb-2">
                {hasKnockdownMove && kdMove && (
                  <div
                    style={{ width: `${kdTotal * cellWidth}px` }}
                    className="h-full bg-carmine-50 dark:bg-carmine-500/15 border-r border-carmine-200 dark:border-carmine-500/30 flex items-center justify-between px-2 text-carmine-800 dark:text-carmine-300 truncate"
                    title={t.vizPhase1(getMoveDisplayName(kdMove, lang), kdTotal)}
                  >
                    <span className="font-semibold truncate">
                      {isZh ? `击倒: ${kdMove.input}` : `KD: ${kdMove.input}`}
                    </span>
                    <span className="text-[9px] opacity-75 shrink-0 ml-1">{kdTotal}f</span>
                  </div>
                )}

                {totalSpentFrames > 0 && (
                  <div
                    style={{ width: `${totalSpentFrames * cellWidth}px` }}
                    className="h-full bg-petrol-50 dark:bg-petrol-500/15 border-r border-petrol-200 dark:border-petrol-500/30 flex items-center justify-between px-2 text-petrol-800 dark:text-petrol-300 truncate"
                    title={t.vizPhase2(totalSpentFrames)}
                  >
                    <span className="font-semibold truncate">
                      {isZh ? `消帧: ${frameKills.map((k) => k.input).join('>')}` : `Kills: ${frameKills.map((k) => k.input).join('>')}`}
                    </span>
                    <span className="text-[9px] opacity-75 shrink-0 ml-1">-{totalSpentFrames}f</span>
                  </div>
                )}

                {showMeatyAttack ? (
                  <div
                    style={{ width: `${targetTotal * cellWidth}px` }}
                    className="h-full bg-sage-50 dark:bg-sage-500/15 border-r border-sage-200 dark:border-sage-500/30 flex items-center justify-between px-2 text-sage-800 dark:text-sage-300 truncate"
                    title={t.vizPhase3Meaty(getMoveDisplayName(targetMove, lang))}
                  >
                    <span className="font-semibold truncate">
                      {isZh ? `起攻: ${targetMove.input} (${targetStartup}f)` : `Meaty: ${targetMove.input} (${targetStartup}f)`}
                    </span>
                    <span className="text-[9px] opacity-75 shrink-0 ml-1">{targetTotal}f</span>
                  </div>
                ) : !isLoaded ? (
                  <div
                    style={{ width: `${Math.max(1, kdAdvantage) * cellWidth}px` }}
                    className="h-full bg-sage-50 dark:bg-sage-500/15 border-r border-sage-200 dark:border-sage-500/30 flex items-center justify-between px-2 text-sage-800 dark:text-sage-300 truncate"
                    title={t.vizPhase3Raw(kdAdvantage)}
                  >
                    <span className="font-semibold truncate">
                      {isZh ? `击倒有利: +${kdAdvantage}f` : `Raw KD: +${kdAdvantage}f`}
                    </span>
                    <span className="text-[9px] opacity-75 shrink-0 ml-1">+{kdAdvantage}f</span>
                  </div>
                ) : (
                  <div
                    style={{ width: `${Math.max(1, remainingAdv) * cellWidth}px` }}
                    className="h-full bg-sage-50 dark:bg-sage-500/15 border-r border-sage-200 dark:border-sage-500/30 flex items-center justify-between px-2 text-sage-800 dark:text-sage-300 truncate"
                    title={t.vizPhase3Mixup(remainingAdv)}
                  >
                    <span className="font-semibold truncate">
                      {isZh ? `二择先手: +${remainingAdv}f` : `Mixup: +${remainingAdv}f`}
                    </span>
                    <span className="text-[9px] opacity-75 shrink-0 ml-1">+{remainingAdv}f</span>
                  </div>
                )}
              </div>

              {/* PLAYER 1 TELEMETRY LINE */}
              <div className="flex items-center justify-between text-xs text-stone-500 dark:text-stone-400 mb-1.5 px-0.5 tabular-nums">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <span>
                    {isZh ? '击倒有利' : 'KD Adv'}{' '}
                    <strong className="font-mono text-stone-900 dark:text-stone-100 font-bold">
                      {telemetry.kdAdvFormatted}
                    </strong>
                  </span>
                  <span className="text-stone-300 dark:text-stone-700">·</span>
                  <span>
                    {isZh ? '消帧消费' : 'Spent'}{' '}
                    <strong className="font-mono text-petrol-700 dark:text-petrol-300 font-bold">
                      {telemetry.totalSpentFormatted}
                    </strong>
                  </span>
                  <span className="text-stone-300 dark:text-stone-700">·</span>
                  {showMeatyAttack ? (
                    <>
                      <span>
                        {isZh ? '防守有利' : 'On Block'}{' '}
                        <strong className={`font-mono font-bold ${telemetry.finalAdvColor}`}>
                          {telemetry.finalAdvFormatted}
                        </strong>
                      </span>
                      <span className="text-[11px] text-stone-400 dark:text-stone-500 hidden md:inline">
                        ({getMoveDisplayName(targetMove, lang)}{' '}
                        {isZh
                          ? `发生${targetStartup}f/持续${targetMove.activeDisplay || targetActive}f`
                          : `${targetStartup}f / Act ${targetMove.activeDisplay || targetActive}f`}
                        )
                      </span>
                    </>
                  ) : !isLoaded ? (
                    <>
                      <span>
                        {isZh ? '原生先手' : 'Raw Adv'}{' '}
                        <strong className="font-mono text-sage-600 dark:text-sage-400 font-bold">
                          +{kdAdvantage}{isZh ? '帧' : 'f'}
                        </strong>
                      </span>
                      <span className="text-[11px] text-stone-400 dark:text-stone-500 hidden md:inline">
                        {isZh
                          ? `(尚未载入方案，我方提前 +${kdAdvantage} 帧自由可动)`
                          : `(No setup loaded — P1 acts +${kdAdvantage}f earlier)`}
                      </span>
                    </>
                  ) : (
                    <>
                      <span>
                        {isZh ? '剩余有利' : 'Remaining'}{' '}
                        <strong className="font-mono text-sage-600 dark:text-sage-400 font-bold">
                          +{remainingAdv}{isZh ? '帧' : 'f'}
                        </strong>
                      </span>
                      <span className="text-[11px] text-stone-400 dark:text-stone-500 hidden md:inline">
                        {isZh
                          ? `(纯消帧二择：提前 ${remainingAdv} 帧自由行动)`
                          : `(Pure mixup: P1 acts +${remainingAdv}f earlier)`}
                      </span>
                    </>
                  )}
                </div>
                <div className="text-stone-700 dark:text-stone-300 font-bold tracking-wider text-[11px] flex items-center gap-2 shrink-0">
                  {hasKnockdownMove && kdMove && (
                    <span className="text-stone-400 dark:text-stone-500 font-normal hidden sm:inline">
                      {isZh ? '击倒:' : 'KD:'}{' '}
                      <span className="text-carmine-600 dark:text-carmine-400 font-semibold">
                        {getMoveDisplayName(kdMove, lang)} ({kdMove.input})
                      </span>
                    </span>
                  )}
                  <span className="px-1.5 py-0.5 rounded bg-petrol-50 dark:bg-petrol-500/15 text-petrol-700 dark:text-petrol-300 border border-petrol-200/70 dark:border-petrol-500/30 font-mono">
                    {t.vizP1Label}
                  </span>
                </div>
              </div>

              {/* Ruler + Frame Meter Bars */}
              <div className="relative">
                {/* Scale Frame Number Ruler */}
                <div className="flex border-b border-stone-200 dark:border-stone-800 mb-1.5 pb-1 text-[9px] font-mono tabular-nums text-stone-400 dark:text-stone-500">
                  {frameTicks.map((f) => {
                    const isKdHit = f === kdHitFrameIndex;
                    const isP1Recover = f === p1RecoverAfterKdIndex;
                    const isP2Wakeup = f === p2WakeupIndex;
                    const isMeatyHit = showMeatyAttack && f === meatyHitMomentIndex;

                    return (
                      <div
                        key={`tick-${f}`}
                        style={{ width: `${cellWidth}px` }}
                        className="shrink-0 text-center cursor-pointer hover:text-petrol-600 dark:hover:text-petrol-400 relative"
                        onClick={() => {
                          setCurrentFrame(f);
                          centerCurrentFrame(f);
                        }}
                      >
                        {isP2Wakeup ? (
                          <span className="text-[8px] bg-petrol-600 text-white px-0.5 rounded font-bold">
                            F{f}
                          </span>
                        ) : isMeatyHit ? (
                          <span className="text-[8px] bg-carmine-600 text-white px-0.5 rounded font-bold">
                            {isZh ? '中' : 'H'}
                          </span>
                        ) : isKdHit ? (
                          <span className="font-bold text-carmine-600 dark:text-carmine-400">{f}</span>
                        ) : isP1Recover ? (
                          <span className="font-bold text-petrol-600 dark:text-petrol-400">{f}</span>
                        ) : f % 5 === 0 ? (
                          <span className="font-medium text-stone-500 dark:text-stone-400">{f}</span>
                        ) : (
                          <span className="text-stone-300 dark:text-stone-700">·</span>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Current Frame Playhead Vertical Cursor */}
                <div
                  className="absolute top-[18px] bottom-0 z-30 w-[2px] bg-carmine-500 pointer-events-none will-change-transform"
                  style={{
                    left: `${currentFrame * cellWidth + cellWidth / 2}px`,
                    transform: 'translateX(-50%)',
                  }}
                >
                  <div className="w-2.5 h-2.5 -ml-[4px] -mt-[5px] rounded-full bg-carmine-500 border-2 border-white dark:border-stone-950 shadow" />
                </div>

                {/* PLAYER 1 FRAME METER BAR */}
                <div className="relative mb-2">
                  <div className="flex h-7 sm:h-8 w-full bg-stone-300 dark:bg-black border border-stone-300 dark:border-stone-800 rounded-[3px] overflow-hidden divide-x divide-black/30 dark:divide-black/85">
                    {mergedTimelineData.attackerCells.map((cell) => (
                      <div
                        key={`att-${cell.index}`}
                        style={{ width: `${cellWidth}px` }}
                        onClick={() => {
                          setCurrentFrame(cell.index);
                          centerCurrentFrame(cell.index);
                        }}
                        onMouseEnter={() =>
                          setHoveredFrame({
                            frame: cell.index,
                            text: isZh
                              ? `【我方】第 ${cell.index} 帧: ${cell.label}`
                              : `[P1] F${cell.index}: ${cell.label}`,
                          })
                        }
                        onMouseLeave={() => setHoveredFrame(null)}
                        className={`shrink-0 h-full ${cell.colorClass} ${cell.badgeBorderClass || ''} cursor-pointer relative flex items-center justify-center select-none transition-transform hover:scale-105 hover:z-20`}
                        title={isZh ? `第 ${cell.index} 帧: ${cell.label}` : `F${cell.index}: ${cell.label}`}
                      >
                        {cell.badgeText && (
                          <span className="font-mono text-[8px] sm:text-[9px] font-black leading-none text-stone-950 bg-white/95 rounded-[1px] px-[1px] py-[0.5px] shadow-sm">
                            {cell.badgeText}
                          </span>
                        )}
                        {cell.isHitMoment && !cell.badgeText && (
                          <span className="font-mono text-[7px] sm:text-[8px] font-black text-white drop-shadow">H</span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* PLAYER 2 FRAME METER BAR */}
                <div className="relative mb-1.5">
                  <div className="flex h-7 sm:h-8 w-full bg-stone-300 dark:bg-black border border-stone-300 dark:border-stone-800 rounded-[3px] overflow-hidden divide-x divide-black/30 dark:divide-black/85">
                    {mergedTimelineData.defenderCells.map((cell) => (
                      <div
                        key={`def-${cell.index}`}
                        style={{ width: `${cellWidth}px` }}
                        onClick={() => {
                          setCurrentFrame(cell.index);
                          centerCurrentFrame(cell.index);
                        }}
                        onMouseEnter={() =>
                          setHoveredFrame({
                            frame: cell.index,
                            text: isZh
                              ? `【对手】第 ${cell.index} 帧: ${cell.label}`
                              : `[P2] F${cell.index}: ${cell.label}`,
                          })
                        }
                        onMouseLeave={() => setHoveredFrame(null)}
                        className={`shrink-0 h-full ${cell.colorClass} ${cell.badgeBorderClass || ''} cursor-pointer relative flex items-center justify-center select-none transition-transform hover:scale-105 hover:z-20`}
                        title={isZh ? `第 ${cell.index} 帧: ${cell.label}` : `F${cell.index}: ${cell.label}`}
                      >
                        {cell.badgeText && (
                          <span className="font-mono text-[8px] sm:text-[9px] font-black leading-none text-stone-950 bg-white/95 rounded-[1px] px-[1px] py-[0.5px] shadow-sm">
                            {cell.badgeText}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* PLAYER 2 FOOTER LINE */}
              <div className="flex items-center justify-between text-xs text-stone-500 dark:text-stone-400 pt-1 px-0.5 tabular-nums">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <span>
                    {isZh ? '倒地总计' : 'KD Total'}{' '}
                    <strong className="font-mono text-ochre-700 dark:text-ochre-300 font-semibold">
                      {opponentKnockdownYellowDuration}{isZh ? '帧' : 'f'}
                    </strong>
                  </span>
                  <span className="text-stone-300 dark:text-stone-700">·</span>
                  <span>
                    {isZh ? '起身时刻' : 'Wakeup'}{' '}
                    <strong className="font-mono text-stone-900 dark:text-stone-100 font-semibold">
                      {isZh ? `第 ${p2WakeupIndex} 帧` : `F${p2WakeupIndex}`}
                    </strong>
                  </span>
                  <span className="text-stone-300 dark:text-stone-700">·</span>
                  <span>
                    {isZh ? '防守状态' : 'Status'}{' '}
                    <strong className="text-stone-900 dark:text-stone-100 font-semibold">
                      {showMeatyAttack
                        ? calculation.activeFrameHit > targetActive
                          ? t.vizStatusWhiffEarly
                          : calculation.effectiveOnBlock > 0
                          ? t.vizStatusPlusBlock(calculation.effectiveOnBlock)
                          : calculation.effectiveOnBlock === 0
                          ? t.vizStatusEvenBlock
                          : t.vizStatusMinusBlock(calculation.effectiveOnBlock)
                        : !isLoaded
                        ? isZh
                          ? `倒地落后 ${kdAdvantage} 帧`
                          : `Down -${kdAdvantage}f`
                        : isZh
                        ? `被先手压制 (-${remainingAdv}f)`
                        : `Facing Mixup (-${remainingAdv}f)`}
                    </strong>
                  </span>
                </div>
                <span className="px-1.5 py-0.5 rounded bg-carmine-50 dark:bg-carmine-500/15 text-carmine-700 dark:text-carmine-300 border border-carmine-200/70 dark:border-carmine-500/30 font-mono font-bold tracking-wider text-[11px] shrink-0">
                  {t.vizP2Label}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* ========================================================== */}
        {/* 4. HOVER INFO TOOLTIP & LEGEND TOGGLE */}
        {/* ========================================================== */}
        <div className="min-h-[34px] px-3 py-1.5 rounded-lg bg-[#f8f8f6] dark:bg-stone-900/60 border border-stone-200/80 dark:border-stone-800 text-xs text-stone-600 dark:text-stone-400 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Info className="w-3.5 h-3.5 text-petrol-600 dark:text-petrol-400 shrink-0" />
            <span className="truncate">
              {hoveredFrame
                ? hoveredFrame.text
                : isZh
                ? `当前位置: 第 ${currentFrame} 帧（${t.vizDragHint}）`
                : `Cursor: Frame ${currentFrame} (${t.vizDragHint})`}
            </span>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <span className="text-[11px] text-stone-400 dark:text-stone-500 hidden sm:inline">
              {isZh ? '1格 = 1帧 (1/60秒)' : '1 cell = 1 frame (1/60s)'}
            </span>
            <button
              type="button"
              onClick={() => setShowLegendModal(!showLegendModal)}
              className="flex items-center gap-1 text-[11px] text-petrol-700 dark:text-petrol-400 hover:text-petrol-800 dark:hover:text-petrol-300 font-semibold cursor-pointer transition-colors"
            >
              <HelpCircle className="w-3.5 h-3.5" />
              <span>
                {showLegendModal
                  ? isZh
                    ? '收起图例'
                    : 'Hide Legend'
                  : isZh
                  ? '图例说明'
                  : 'Legend'}
              </span>
            </button>
          </div>
        </div>

        {/* Color Legend Panel */}
        {showLegendModal && (
          <div className="p-3.5 bg-[#f8f8f6] dark:bg-stone-900/50 rounded-lg border border-stone-200 dark:border-stone-800 space-y-3">
            <div className="flex items-center justify-between border-b border-stone-200 dark:border-stone-800 pb-2">
              <h4 className="font-semibold text-xs text-stone-900 dark:text-stone-100">
                {t.vizLegendTitle}
              </h4>
              <span className="text-[11px] text-stone-400 dark:text-stone-500 font-mono">
                {isZh ? '1帧 = 1/60 秒' : '1 Frame = 1/60s'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 text-xs">
              {t.vizLegendItems.map((item, idx) => (
                <div
                  key={idx}
                  className="flex items-start gap-2.5 p-2.5 rounded-lg bg-white dark:bg-stone-900/90 border border-stone-200/80 dark:border-stone-800"
                >
                  <span className={`w-3.5 h-3.5 rounded-[2px] ${item.color} shrink-0 border border-black/20 mt-0.5`} />
                  <div>
                    <strong className="text-stone-900 dark:text-stone-100 block leading-snug font-semibold">
                      {item.title}
                    </strong>
                    <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5 leading-relaxed">
                      {item.desc}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
