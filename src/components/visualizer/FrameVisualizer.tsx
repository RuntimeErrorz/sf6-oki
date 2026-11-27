import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { Play, Pause, RotateCcw, ChevronLeft, ChevronRight, Info, HelpCircle, Compass } from 'lucide-react';
import { FrameKillAction, MeatyCalculation, MoveData, CharacterProfile, KnockdownSituation } from '../../types';
import { calculateSequenceSpentFrames } from '../../utils/okiEngine';
import { useLanguage } from '../../context/languageCore';
import { UI_TEXT, getMoveDisplayName } from '../../i18n/translations';
import { computeTimelineMetrics, buildMergedTimeline } from './buildTimeline';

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

const CELL_WIDTH = 18; // Compact view (18px/frame)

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
  const [playSpeed, setPlaySpeed] = useState<number>(1);
  const [hoveredFrame, setHoveredFrame] = useState<{ frame: number; text: string } | null>(null);
  const [showLegendModal, setShowLegendModal] = useState<boolean>(false);

  const showMeatyAttack = Boolean(isLoaded) && !isMixupMode;

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const isDraggingScrollRef = useRef<boolean>(false);
  const startXRef = useRef<number>(0);
  const scrollLeftRef = useRef<number>(0);
  const currentFrameRef = useRef<number>(0);

  const seqInfo = useMemo(() => calculateSequenceSpentFrames(frameKills), [frameKills]);

  const metrics = useMemo(
    () =>
      computeTimelineMetrics({
        kdAdvantage,
        seqInfo,
        targetMove,
        calculation,
        character,
        knockdownSituation,
        showMeatyAttack,
      }),
    [kdAdvantage, seqInfo, targetMove, calculation, character, knockdownSituation, showMeatyAttack]
  );

  const {
    hasKnockdownMove,
    kdMove,
    kdTotal,
    totalSpentFrames,
    remainingAdv,
    targetStartup,
    targetActiveCount,
    targetTotal,
    kdHitFrameIndex,
    p1RecoverAfterKdIndex,
    p1RecoverAfterKillsIndex,
    p2WakeupIndex,
    meatyHitMomentIndex,
    opponentKnockdownYellowDuration,
    maxDisplayFrames,
  } = metrics;

  // Reset playhead smoothly when timeline inputs change (without unmounting or losing playSpeed/legend)
  const timelineSignature = `${character?.id ?? ''}-${knockdownSituation?.id ?? ''}-${kdAdvantage}-${targetMove.id}-${frameKills.map((k) => k.id).join('+')}-${isMixupMode}-${isLoaded}`;
  const prevSignatureRef = useRef<string>(timelineSignature);
  useEffect(() => {
    if (prevSignatureRef.current !== timelineSignature) {
      prevSignatureRef.current = timelineSignature;
      currentFrameRef.current = 0;
      setCurrentFrame(0);
      setIsPlaying(false);
      setHoveredFrame(null);
      if (scrollContainerRef.current) {
        scrollContainerRef.current.scrollLeft = 0;
      }
    }
  }, [timelineSignature]);

  const centerCurrentFrame = useCallback((frame: number) => {
    const container = scrollContainerRef.current;
    if (container && container.scrollWidth > container.clientWidth) {
      const targetScroll = frame * CELL_WIDTH - container.clientWidth / 2 + CELL_WIDTH / 2;
      container.scrollLeft = Math.max(0, targetScroll);
    }
  }, []);

  const jumpToFrame = useCallback(
    (frame: number, stopPlayback: boolean = false) => {
      if (stopPlayback) setIsPlaying(false);
      const clamped = Math.max(0, Math.min(maxDisplayFrames, frame));
      currentFrameRef.current = clamped;
      setCurrentFrame(clamped);
      centerCurrentFrame(clamped);
    },
    [maxDisplayFrames, centerCurrentFrame]
  );

  // High-Precision 60fps Playback Loop (pure state updates — no nested setState or DOM writes inside updater)
  useEffect(() => {
    if (!isPlaying) return;

    let animationFrameId: number;
    let lastTime = performance.now();
    let accumulatedTime = 0;
    const frameIntervalMs = 1000 / 60 / playSpeed;

    const loop = (currentTime: number) => {
      const delta = currentTime - lastTime;
      lastTime = currentTime;
      accumulatedTime += Math.min(delta, 100);

      if (accumulatedTime >= frameIntervalMs) {
        const framesToAdvance = Math.floor(accumulatedTime / frameIntervalMs);
        accumulatedTime %= frameIntervalMs;

        const next = Math.min(maxDisplayFrames, currentFrameRef.current + framesToAdvance);
        currentFrameRef.current = next;
        setCurrentFrame(next);
        centerCurrentFrame(next);

        if (next >= maxDisplayFrames) {
          setIsPlaying(false);
          return;
        }
      }

      animationFrameId = requestAnimationFrame(loop);
    };

    animationFrameId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animationFrameId);
  }, [isPlaying, maxDisplayFrames, playSpeed, centerCurrentFrame]);

  // Mouse Drag to Scroll Timeline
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

  const mergedTimelineData = useMemo(
    () =>
      buildMergedTimeline({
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
      }),
    [metrics, kdAdvantage, frameKills, seqInfo, targetMove, calculation, showMeatyAttack, isMixupMode, isLoaded, lang]
  );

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
  }, [kdAdvantage, calculation.effectiveOnBlock, totalSpentFrames, isZh]);

  const frameTicks = useMemo(
    () => Array.from({ length: maxDisplayFrames + 1 }, (_, i) => i),
    [maxDisplayFrames]
  );

  const milestones = useMemo(() => {
    const items: Array<{ label: string; frame: number; dotClass: string }> = [];
    if (hasKnockdownMove && kdMove) {
      items.push({
        label: isZh ? `击倒命中 · F${kdHitFrameIndex}` : `KD Hit · F${kdHitFrameIndex}`,
        frame: kdHitFrameIndex,
        dotClass: 'bg-carmine-500',
      });
      items.push({
        label: isZh ? `我方可动 · F${p1RecoverAfterKdIndex}` : `P1 Recovers · F${p1RecoverAfterKdIndex}`,
        frame: p1RecoverAfterKdIndex,
        dotClass: 'bg-petrol-500',
      });
    } else {
      items.push({
        label: isZh ? '我方起步 · F0' : 'Start · F0',
        frame: 0,
        dotClass: 'bg-petrol-500',
      });
    }
    if (totalSpentFrames > 0) {
      items.push({
        label: isZh ? `消帧完成 · F${p1RecoverAfterKillsIndex}` : `Kills End · F${p1RecoverAfterKillsIndex}`,
        frame: p1RecoverAfterKillsIndex,
        dotClass: 'bg-petrol-700',
      });
    }
    items.push({
      label: isZh ? `对手起身 · F${p2WakeupIndex}` : `P2 Wakeup · F${p2WakeupIndex}`,
      frame: p2WakeupIndex,
      dotClass: 'bg-ochre-400',
    });
    if (showMeatyAttack) {
      items.push({
        label: isZh ? `压起身命中 · F${meatyHitMomentIndex}` : `Meaty Hit · F${meatyHitMomentIndex}`,
        frame: meatyHitMomentIndex,
        dotClass: 'bg-sage-500',
      });
    }
    return items;
  }, [
    hasKnockdownMove,
    kdMove,
    isZh,
    kdHitFrameIndex,
    p1RecoverAfterKdIndex,
    totalSpentFrames,
    p1RecoverAfterKillsIndex,
    p2WakeupIndex,
    showMeatyAttack,
    meatyHitMomentIndex,
  ]);

  const milestoneBtnClass =
    'inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-medium bg-white hover:bg-petrol-50/70 dark:bg-stone-900 dark:hover:bg-stone-800 text-stone-700 hover:text-petrol-700 dark:text-stone-300 dark:hover:text-petrol-300 border border-stone-200 hover:border-petrol-200 dark:border-stone-700 dark:hover:border-petrol-600/70 transition-colors cursor-pointer tabular-nums';

  const speedOptions: Array<{ value: number; label: string; title: string }> = [
    { value: 1, label: '1.0x', title: isZh ? '1.0x (60帧原速)' : '1.0x (60 FPS realtime)' },
    { value: 0.5, label: '0.5x', title: isZh ? '0.5x (半速慢放)' : '0.5x (Half speed)' },
    { value: 0.25, label: '0.25x', title: isZh ? '0.25x (四分之一速逐帧)' : '0.25x (Quarter speed)' },
  ];

  return (
    <section className="surface-card rounded-xl overflow-hidden transition-colors">
      {/* 1. TOP HEADER CONTROLS: PLAYBACK & SPEED */}
      <div className="px-4 py-3 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-2.5 border-b border-stone-200 dark:border-stone-800">
        <div className="flex items-center gap-2">
          <h3 className="text-[15px] font-bold tracking-tight text-stone-900 dark:text-stone-100">
            {t.vizTitle}
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 self-stretch lg:self-center justify-end">
          <button
            type="button"
            onClick={() => jumpToFrame(currentFrame - 1, true)}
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
                  jumpToFrame(0);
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
            onClick={() => jumpToFrame(currentFrame + 1, true)}
            className="h-7 w-7 flex items-center justify-center rounded-md bg-white dark:bg-stone-900 hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-700 dark:text-stone-300 border border-stone-200 dark:border-stone-700 transition-colors cursor-pointer"
            title={t.vizStepForward}
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => jumpToFrame(0, true)}
            className="h-7 w-7 flex items-center justify-center rounded-md bg-white dark:bg-stone-900 hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-500 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100 border border-stone-200 dark:border-stone-700 transition-colors cursor-pointer"
            title={t.vizReset}
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>

          <div className="flex items-center h-7 bg-stone-100 dark:bg-stone-900 p-0.5 rounded-md border border-stone-200/80 dark:border-stone-800 text-[11px] font-mono tabular-nums">
            {speedOptions.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setPlaySpeed(opt.value)}
                className={`h-full px-1.5 rounded font-semibold transition-all cursor-pointer ${
                  playSpeed === opt.value
                    ? 'bg-petrol-600 dark:bg-petrol-500 text-white shadow-sm'
                    : 'text-stone-500 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200'
                }`}
                title={opt.title}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <span className="h-7 flex items-center text-xs font-mono tabular-nums px-2.5 rounded-md bg-petrol-50 dark:bg-petrol-500/15 border border-petrol-200/80 dark:border-petrol-500/30 text-petrol-700 dark:text-petrol-300 font-semibold">
            {t.vizFrameCounter(currentFrame, maxDisplayFrames)}
          </span>
        </div>
      </div>

      {/* 2. DRAG SCRUBBER BAR & MILESTONES */}
      <div className="px-4 py-2.5 bg-[#f8f8f6] dark:bg-stone-900/50 border-b border-stone-200/80 dark:border-stone-800/80 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-stone-500 dark:text-stone-400 flex items-center gap-1.5">
            <Compass className="w-3.5 h-3.5 text-petrol-600 dark:text-petrol-400" />
            <span>{t.vizMilestoneTitle}</span>
          </span>
          <div className="flex items-center gap-1.5 flex-wrap">
            {milestones.map((m) => (
              <button
                key={m.label}
                type="button"
                onClick={() => jumpToFrame(m.frame)}
                className={milestoneBtnClass}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${m.dotClass} shrink-0`} />
                <span>{m.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="relative flex items-center py-0.5">
          <input
            type="range"
            min={0}
            max={maxDisplayFrames}
            value={currentFrame}
            onChange={(e) => jumpToFrame(parseInt(e.target.value, 10))}
            className="w-full sf-range sf-range-accent"
          />
        </div>
      </div>

      {/* 3. AUTHENTIC SF6 FRAME METER CONTAINER */}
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
              style={{ width: `${(maxDisplayFrames + 1) * CELL_WIDTH}px`, minWidth: '100%' }}
            >
              {/* PHASE SEGMENT OVERVIEW BAR */}
              <div className="flex h-5 w-full bg-stone-100 dark:bg-stone-900 rounded-[4px] overflow-hidden text-[10px] font-mono tabular-nums border border-stone-200 dark:border-stone-800 mb-2">
                {hasKnockdownMove && kdMove && (
                  <div
                    style={{ width: `${kdTotal * CELL_WIDTH}px` }}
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
                    style={{ width: `${totalSpentFrames * CELL_WIDTH}px` }}
                    className="h-full bg-petrol-50 dark:bg-petrol-500/15 border-r border-petrol-200 dark:border-petrol-500/30 flex items-center justify-between px-2 text-petrol-800 dark:text-petrol-300 truncate"
                    title={t.vizPhase2(totalSpentFrames)}
                  >
                    <span className="font-semibold truncate">
                      {isZh
                        ? `消帧: ${frameKills.map((k) => k.input).join('>')}`
                        : `Kills: ${frameKills.map((k) => k.input).join('>')}`}
                    </span>
                    <span className="text-[9px] opacity-75 shrink-0 ml-1">-{totalSpentFrames}f</span>
                  </div>
                )}

                {showMeatyAttack ? (
                  <div
                    style={{ width: `${targetTotal * CELL_WIDTH}px` }}
                    className="h-full bg-sage-50 dark:bg-sage-500/15 border-r border-sage-200 dark:border-sage-500/30 flex items-center justify-between px-2 text-sage-800 dark:text-sage-300 truncate"
                    title={t.vizPhase3Meaty(getMoveDisplayName(targetMove, lang))}
                  >
                    <span className="font-semibold truncate">
                      {isZh
                        ? `起攻: ${targetMove.input} (${targetStartup}f)`
                        : `Meaty: ${targetMove.input} (${targetStartup}f)`}
                    </span>
                    <span className="text-[9px] opacity-75 shrink-0 ml-1">{targetTotal}f</span>
                  </div>
                ) : !isLoaded ? (
                  <div
                    style={{ width: `${Math.max(1, kdAdvantage) * CELL_WIDTH}px` }}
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
                    style={{ width: `${Math.max(1, remainingAdv) * CELL_WIDTH}px` }}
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
                          ? `发生${targetStartup}f/持续${targetMove.activeDisplay || targetActiveCount}f`
                          : `${targetStartup}f / Act ${targetMove.activeDisplay || targetActiveCount}f`}
                        )
                      </span>
                    </>
                  ) : !isLoaded ? (
                    <>
                      <span>
                        {isZh ? '原生先手' : 'Raw Adv'}{' '}
                        <strong className="font-mono text-sage-600 dark:text-sage-400 font-bold">
                          +{kdAdvantage}
                          {isZh ? '帧' : 'f'}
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
                          +{remainingAdv}
                          {isZh ? '帧' : 'f'}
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
                        style={{ width: `${CELL_WIDTH}px` }}
                        className="shrink-0 text-center cursor-pointer hover:text-petrol-600 dark:hover:text-petrol-400 relative"
                        onClick={() => jumpToFrame(f)}
                      >
                        {isP2Wakeup ? (
                          <span className="text-[8px] bg-petrol-600 text-white px-0.5 rounded font-bold">F{f}</span>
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
                    left: `${currentFrame * CELL_WIDTH + CELL_WIDTH / 2}px`,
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
                        style={{ width: `${CELL_WIDTH}px` }}
                        onClick={() => jumpToFrame(cell.index)}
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
                        style={{ width: `${CELL_WIDTH}px` }}
                        onClick={() => jumpToFrame(cell.index)}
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
                      {opponentKnockdownYellowDuration}
                      {isZh ? '帧' : 'f'}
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
                        ? calculation.activeFrameHit > targetActiveCount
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

        {/* 4. HOVER INFO TOOLTIP & LEGEND TOGGLE */}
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
              onClick={() => setShowLegendModal((v) => !v)}
              className="flex items-center gap-1 text-[11px] text-petrol-700 dark:text-petrol-400 hover:text-petrol-800 dark:hover:text-petrol-300 font-semibold cursor-pointer transition-colors"
            >
              <HelpCircle className="w-3.5 h-3.5" />
              <span>{showLegendModal ? t.vizHideLegend : t.vizShowLegend}</span>
            </button>
          </div>
        </div>

        {/* Color Legend Panel */}
        {showLegendModal && (
          <div className="p-3.5 bg-[#f8f8f6] dark:bg-stone-900/50 rounded-lg border border-stone-200 dark:border-stone-800 space-y-3">
            <div className="flex items-center justify-between border-b border-stone-200 dark:border-stone-800 pb-2">
              <h4 className="font-semibold text-xs text-stone-900 dark:text-stone-100">{t.vizLegendTitle}</h4>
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
