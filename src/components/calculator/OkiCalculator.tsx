import React, { useState, useMemo } from 'react';
import { ArrowRight, Copy, Check } from 'lucide-react';
import { CharacterProfile, MoveData, FrameKillAction, FrameKillSolution } from '../../types';
import { calculateMeaty, solveOkiFrameKills, calculateSequenceSpentFrames } from '../../utils/okiEngine';
import { FrameVisualizer } from '../visualizer/FrameVisualizer';
import { useLanguage } from '../../context/languageCore';
import {
  UI_TEXT,
  getCharDisplayName,
  getActionDisplayName,
  getMoveFullLabel,
  getKdOptionLabel,
  formatResourceBadge,
} from '../../i18n/translations';

interface OkiCalculatorProps {
  character: CharacterProfile;
  selectedKdId: string;
  currentKdAdv: number;
  customFrameKills: FrameKillAction[];
  setCustomFrameKills: React.Dispatch<React.SetStateAction<FrameKillAction[]>>;
  hasLoadedSolution: boolean;
  setHasLoadedSolution: React.Dispatch<React.SetStateAction<boolean>>;
}

export const OkiCalculator: React.FC<OkiCalculatorProps> = ({
  character,
  selectedKdId = '',
  currentKdAdv = character.knockdowns[0]?.adv || 28,
  customFrameKills = [],
  setCustomFrameKills,
  hasLoadedSolution = false,
  setHasLoadedSolution,
}) => {
  const { lang } = useLanguage();
  const t = UI_TEXT[lang];

  const [selectedMoveId, setSelectedMoveId] = useState<string>(
    character.moves.find((m) => m.input === '2MP')?.id || character.moves[0]?.id || '5lp'
  );
  const [loadedSolutionId, setLoadedSolutionId] = useState<string | null>(null);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);

  const [solverFilter, setSolverFilter] = useState<'meaty_stealth' | 'golden_plus' | 'safe_jump'>('meaty_stealth');
  const [stealthSortBy, setStealthSortBy] = useState<'block_desc' | 'hit_desc'>('block_desc');
  const [goldenSortOrder, setGoldenSortOrder] = useState<'desc' | 'asc'>('desc');
  const defaultSafeJumpAdv = Math.max(10, (character.jumpTotalFrames || 45) - 3);
  const [safeJumpAdv, setSafeJumpAdv] = useState<number>(defaultSafeJumpAdv);

  const [includeSpecials, setIncludeSpecials] = useState<boolean>(true);
  const [includeResources, setIncludeResources] = useState<boolean>(true);
  const [prioritizeForwardMovement, setPrioritizeForwardMovement] = useState<boolean>(true);

  const currentKdSituation = useMemo(() => {
    return character.knockdowns.find((k) => k.id === selectedKdId);
  }, [selectedKdId, character]);

  const currentTargetMove = useMemo(() => {
    return character.moves.find((m) => m.id === selectedMoveId) || character.moves[0];
  }, [selectedMoveId, character]);

  const customSeqInfo = useMemo(() => {
    return calculateSequenceSpentFrames(customFrameKills, character.id);
  }, [customFrameKills, character.id]);

  const totalSpentFrames = customSeqInfo.totalSpent;

  const calculation = useMemo(() => {
    return calculateMeaty(
      currentKdAdv,
      totalSpentFrames,
      currentTargetMove,
      customFrameKills,
      currentKdSituation?.distance || 'close',
      'midscreen',
      character.jumpTotalFrames
    );
  }, [currentKdAdv, totalSpentFrames, currentTargetMove, customFrameKills, currentKdSituation, character.jumpTotalFrames]);

  const sortedSolutions = useMemo(() => {
    return solveOkiFrameKills(character, currentKdAdv, undefined, {
      requireMeatyActiveBonus: solverFilter === 'meaty_stealth',
      requirePlusAdvantage: solverFilter === 'golden_plus',
      requireSafeJump: solverFilter === 'safe_jump',
      safeJumpAdv,
      requireMeterless: !includeResources,
      resourceFilter: includeResources ? 'all' : 'meterless_only',
      moveCategoryFilter: includeSpecials ? 'all' : 'normals_only',
      kdDistance: currentKdSituation?.distance || 'close',
      screenPosition: 'midscreen',
      prioritizeForwardMovement,
      sortBy: solverFilter === 'meaty_stealth' ? stealthSortBy : undefined,
      sortOrder: solverFilter === 'golden_plus' ? goldenSortOrder : undefined,
    });
  }, [character, currentKdAdv, solverFilter, safeJumpAdv, includeResources, includeSpecials, currentKdSituation, prioritizeForwardMovement, stealthSortBy, goldenSortOrder]);

  const handleLoadSolution = (solution: FrameKillSolution, overrideTargetMove?: MoveData) => {
    setCustomFrameKills([...solution.actions]);
    const target = overrideTargetMove || solution.calculation.targetMove;
    if (target) {
      setSelectedMoveId(target.id);
    }
    setLoadedSolutionId(solution.id);
    setHasLoadedSolution(true);
  };

  const activeLoadedId = hasLoadedSolution ? loadedSolutionId : null;

  return (
    <div className="space-y-4">
      {/* Main Section: Auto Frame Kill Solver */}
      <section className="surface-card rounded-xl overflow-hidden">
        {/* Card Header: Title + Muted Petrol Segmented Mode Tabs */}
        <div className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border-b border-stone-200 dark:border-stone-800">
          <div className="flex items-center gap-2">
            <h2 className="font-bold text-[15px] tracking-tight text-stone-900 dark:text-stone-100">
              {t.smartOkiTitle}
            </h2>
            <span className="px-2 py-0.5 rounded-full bg-petrol-50 dark:bg-petrol-500/15 text-[11px] font-mono tabular-nums font-semibold text-petrol-700 dark:text-petrol-300">
              {sortedSolutions.length}
            </span>
          </div>

          {/* 3-Pillar Unified Mineral Segmented Control */}
          <div className="flex flex-wrap gap-0.5 bg-stone-100 dark:bg-stone-900 p-0.5 rounded-lg border border-stone-200/80 dark:border-stone-800 text-xs">
            <button
              type="button"
              onClick={() => setSolverFilter('meaty_stealth')}
              className={`px-3 py-1.5 rounded-md font-semibold transition-all cursor-pointer ${
                solverFilter === 'meaty_stealth'
                  ? 'bg-petrol-600 dark:bg-petrol-500 text-white shadow-sm'
                  : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200'
              }`}
            >
              {t.tabStealth}
            </button>
            <button
              type="button"
              onClick={() => setSolverFilter('golden_plus')}
              className={`px-3 py-1.5 rounded-md font-semibold transition-all cursor-pointer ${
                solverFilter === 'golden_plus'
                  ? 'bg-petrol-600 dark:bg-petrol-500 text-white shadow-sm'
                  : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200'
              }`}
            >
              {t.tabPlusMixup}
            </button>
            <button
              type="button"
              onClick={() => setSolverFilter('safe_jump')}
              className={`px-3 py-1.5 rounded-md font-semibold transition-all cursor-pointer tabular-nums ${
                solverFilter === 'safe_jump'
                  ? 'bg-petrol-600 dark:bg-petrol-500 text-white shadow-sm'
                  : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200'
              }`}
            >
              {t.tabCustom(safeJumpAdv)}
            </button>
          </div>
        </div>

        {/* Filter & Sort Toolbar */}
        <div className="px-4 py-2.5 bg-[#f8f8f6] dark:bg-stone-900/50 border-b border-stone-200/80 dark:border-stone-800/80 flex flex-wrap items-center justify-between gap-x-5 gap-y-2 text-xs">
          {/* Left: 3 Unified Petrol Toggle Switches */}
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            {/* Switch 1: Specials */}
            <div
              onClick={() => setIncludeSpecials(!includeSpecials)}
              className="flex items-center gap-2 cursor-pointer select-none group"
              title={t.toggleSpecialsTitle}
            >
              <span className="text-xs font-medium text-stone-600 dark:text-stone-400 group-hover:text-stone-900 dark:group-hover:text-stone-200 transition-colors">
                {t.toggleSpecials}
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={includeSpecials}
                className={`relative inline-flex h-[18px] w-8 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-150 focus:outline-none ${
                  includeSpecials
                    ? 'bg-petrol-600 dark:bg-petrol-500'
                    : 'bg-stone-300 dark:bg-stone-700'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-sm transition duration-150 ${
                    includeSpecials ? 'translate-x-3.5' : 'translate-x-0'
                  }`}
                />
              </button>
              <span
                className={`text-[11px] font-medium ${
                  includeSpecials
                    ? 'text-petrol-700 dark:text-petrol-300'
                    : 'text-stone-400 dark:text-stone-500'
                }`}
              >
                {includeSpecials ? t.toggleSpecialsOn : t.toggleSpecialsOff}
              </span>
            </div>

            {/* Switch 2: Meter / Resources */}
            <div
              onClick={() => setIncludeResources(!includeResources)}
              className="flex items-center gap-2 cursor-pointer select-none group"
              title={t.toggleResourcesTitle}
            >
              <span className="text-xs font-medium text-stone-600 dark:text-stone-400 group-hover:text-stone-900 dark:group-hover:text-stone-200 transition-colors">
                {t.toggleResources}
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={includeResources}
                className={`relative inline-flex h-[18px] w-8 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-150 focus:outline-none ${
                  includeResources
                    ? 'bg-petrol-600 dark:bg-petrol-500'
                    : 'bg-stone-300 dark:bg-stone-700'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-sm transition duration-150 ${
                    includeResources ? 'translate-x-3.5' : 'translate-x-0'
                  }`}
                />
              </button>
              <span
                className={`text-[11px] font-medium ${
                  includeResources
                    ? 'text-petrol-700 dark:text-petrol-300'
                    : 'text-sage-600 dark:text-sage-400'
                }`}
              >
                {includeResources ? t.toggleResourcesOn : t.toggleResourcesOff}
              </span>
            </div>

            {/* Switch 3: Forward Movement Tie-breaker */}
            <div
              onClick={() => setPrioritizeForwardMovement(!prioritizeForwardMovement)}
              className="flex items-center gap-2 cursor-pointer select-none group"
              title={t.toggleForwardTitle}
            >
              <span className="text-xs font-medium text-stone-600 dark:text-stone-400 group-hover:text-stone-900 dark:group-hover:text-stone-200 transition-colors">
                {t.toggleForward}
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={prioritizeForwardMovement}
                className={`relative inline-flex h-[18px] w-8 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-150 focus:outline-none ${
                  prioritizeForwardMovement
                    ? 'bg-petrol-600 dark:bg-petrol-500'
                    : 'bg-stone-300 dark:bg-stone-700'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-sm transition duration-150 ${
                    prioritizeForwardMovement ? 'translate-x-3.5' : 'translate-x-0'
                  }`}
                />
              </button>
              <span
                className={`text-[11px] font-medium ${
                  prioritizeForwardMovement
                    ? 'text-petrol-700 dark:text-petrol-300'
                    : 'text-stone-400 dark:text-stone-500'
                }`}
              >
                {prioritizeForwardMovement ? t.toggleForwardOn : t.toggleForwardOff}
              </span>
            </div>
          </div>

          {/* Right: Mode-Specific Sort / Target Controls */}
          <div className="flex items-center gap-2 lg:pl-4 lg:border-l border-stone-200 dark:border-stone-800">
            {solverFilter === 'meaty_stealth' && (
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] text-stone-500 dark:text-stone-400 font-medium">
                  {t.stealthSortLabel}
                </span>
                <div className="flex items-center gap-0.5 bg-stone-200/70 dark:bg-stone-900 p-0.5 rounded-md border border-stone-200/80 dark:border-stone-800">
                  <button
                    type="button"
                    onClick={() => setStealthSortBy('block_desc')}
                    className={`px-2 py-0.5 rounded text-[11px] font-semibold transition-all cursor-pointer ${
                      stealthSortBy === 'block_desc'
                        ? 'bg-white dark:bg-stone-800 text-petrol-700 dark:text-petrol-300 shadow-sm'
                        : 'text-stone-500 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200'
                    }`}
                  >
                    {t.sortBlockDesc}
                  </button>
                  <button
                    type="button"
                    onClick={() => setStealthSortBy('hit_desc')}
                    className={`px-2 py-0.5 rounded text-[11px] font-semibold transition-all cursor-pointer ${
                      stealthSortBy === 'hit_desc'
                        ? 'bg-white dark:bg-stone-800 text-petrol-700 dark:text-petrol-300 shadow-sm'
                        : 'text-stone-500 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200'
                    }`}
                  >
                    {t.sortHitDesc}
                  </button>
                </div>
              </div>
            )}

            {solverFilter === 'golden_plus' && (
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] text-stone-500 dark:text-stone-400 font-medium">
                  {t.mixupSortLabel}
                </span>
                <button
                  type="button"
                  onClick={() => setGoldenSortOrder((prev) => (prev === 'desc' ? 'asc' : 'desc'))}
                  className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white hover:bg-petrol-50/60 dark:bg-stone-900 dark:hover:bg-stone-800 text-stone-700 dark:text-stone-200 border border-stone-200 dark:border-stone-700 text-[11px] font-medium transition-colors cursor-pointer"
                  title={t.mixupSortTitle}
                >
                  <span className="text-stone-400 dark:text-stone-500">{t.mixupSortPrefix}</span>
                  <span className="font-mono font-semibold text-petrol-700 dark:text-petrol-300">
                    {goldenSortOrder === 'desc' ? t.mixupSortDesc : t.mixupSortAsc}
                  </span>
                </button>
              </div>
            )}

            {solverFilter === 'safe_jump' && (
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-stone-500 dark:text-stone-400 font-medium whitespace-nowrap">
                  {t.customTargetLabel}
                </span>
                <span className="font-mono tabular-nums text-petrol-700 dark:text-petrol-300 font-bold bg-petrol-50 dark:bg-petrol-500/15 px-2 py-0.5 rounded-md border border-petrol-200 dark:border-petrol-500/30 text-xs">
                  +{safeJumpAdv}f
                </span>
                <div className="w-24 sm:w-32 flex items-center">
                  <input
                    type="range"
                    min="10"
                    max={Math.max(75, character.jumpTotalFrames || 75)}
                    value={safeJumpAdv}
                    onChange={(e) => setSafeJumpAdv(Number(e.target.value))}
                    className="w-full sf-range"
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Hairline-Divided Solution List */}
        <div className="max-h-[410px] overflow-y-auto divide-y divide-stone-100 dark:divide-stone-800/80">
          {sortedSolutions.length === 0 ? (
            <div className="text-center py-10 px-4 text-xs text-stone-500 dark:text-stone-400">
              {solverFilter === 'safe_jump' ? (
                <div>{t.emptySafeJump(currentKdAdv, safeJumpAdv)}</div>
              ) : solverFilter === 'meaty_stealth' ? (
                <div>{t.emptyStealth}</div>
              ) : (
                <div>{t.emptyGeneral}</div>
              )}
            </div>
          ) : (
            sortedSolutions.map((sol, index) => {
              const calc = sol.calculation;
              const isPlusMode = solverFilter === 'golden_plus';
              const isSafeJumpMode = solverFilter === 'safe_jump';
              const isPureKillSequenceMode = isPlusMode || isSafeJumpMode;
              const isCurrentlyLoaded = activeLoadedId === sol.id;

              return (
                <div
                  key={sol.id}
                  className={`px-4 py-3 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3 group ${
                    isCurrentlyLoaded
                      ? 'bg-petrol-50/55 dark:bg-petrol-900/25 shadow-[inset_3px_0_0_0_#2d5c62]'
                      : 'hover:bg-stone-50/85 dark:hover:bg-stone-800/40'
                  }`}
                >
                  <div className="flex items-start sm:items-center gap-3 flex-1 min-w-0">
                    {/* Pure-Kill Advantage / Target Badge */}
                    {isPlusMode && (
                      <div className="flex flex-col items-center justify-center min-w-[56px] px-2 py-1 rounded-lg bg-sage-50 dark:bg-sage-500/15 border border-sage-200/90 dark:border-sage-500/30 shrink-0 tabular-nums">
                        <span className="text-[10px] text-sage-700/80 dark:text-sage-300/80 leading-none mb-0.5">
                          {t.badgeAdv}
                        </span>
                        <span className="font-mono text-sm font-bold text-sage-700 dark:text-sage-400 leading-tight">
                          +{calc.remainingAdvantage}f
                        </span>
                      </div>
                    )}

                    {isSafeJumpMode && (
                      <div className="flex flex-col items-center justify-center min-w-[56px] px-2 py-1 rounded-lg bg-petrol-50 dark:bg-petrol-500/15 border border-petrol-200/90 dark:border-petrol-500/30 shrink-0 tabular-nums">
                        <span className="text-[10px] text-petrol-700/80 dark:text-petrol-300/80 leading-none mb-0.5">
                          {t.badgeTarget}
                        </span>
                        <span className="font-mono text-sm font-bold text-petrol-700 dark:text-petrol-300 leading-tight">
                          +{calc.remainingAdvantage}f
                        </span>
                      </div>
                    )}

                    <div className="space-y-1.5 flex-1 min-w-0">
                      {/* Sequence Flow Row */}
                      <div className="flex flex-wrap items-center gap-1.5">
                        {(() => {
                          const solSeq = calculateSequenceSpentFrames(sol.actions, character.id);
                          if (isPureKillSequenceMode) {
                            if (sol.actions.length === 0) {
                              return (
                                <span className="px-2 py-0.5 rounded-md bg-petrol-50/80 dark:bg-petrol-900/40 text-xs text-petrol-800 dark:text-petrol-200 border border-petrol-200/80 dark:border-petrol-700/50 font-medium">
                                  {isSafeJumpMode ? t.directSafeJump : t.directMixup}
                                </span>
                              );
                            }
                            return (
                              <>
                                {sol.actions.map((act, aIdx) => {
                                  const duration = solSeq.durations[aIdx] || act.totalFrames;
                                  const isRapid = solSeq.isRapidCancelled[aIdx];
                                  return (
                                    <React.Fragment key={`act-${aIdx}`}>
                                      <span
                                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium tabular-nums ${
                                          isRapid
                                            ? 'bg-ochre-50 dark:bg-ochre-900/30 border border-dashed border-ochre-300 dark:border-ochre-600/60 text-ochre-800 dark:text-ochre-200'
                                            : 'bg-petrol-50/80 dark:bg-petrol-900/35 border border-petrol-200/80 dark:border-petrol-700/50 text-petrol-900 dark:text-petrol-100'
                                        }`}
                                      >
                                        <span>{getActionDisplayName(act, lang)}</span>
                                        <span
                                          className={`font-mono text-[11px] ${
                                            isRapid
                                              ? 'text-ochre-700/85 dark:text-ochre-300/85'
                                              : 'text-petrol-700/75 dark:text-petrol-300/80'
                                          }`}
                                        >
                                          ({duration}f{isRapid ? ` · ${t.rapidTag}` : ''})
                                        </span>
                                      </span>
                                      {aIdx < sol.actions.length - 1 && (
                                        <ArrowRight className="w-3 h-3 text-stone-300 dark:text-stone-600 shrink-0" />
                                      )}
                                    </React.Fragment>
                                  );
                                })}
                                <span className="text-[11px] font-mono tabular-nums text-stone-400 dark:text-stone-500 ml-1">
                                  {t.totalSpent(sol.totalFrames)}
                                </span>
                              </>
                            );
                          }

                          return (
                            <>
                              {sol.actions.length === 0 ? (
                                <span className="px-2 py-0.5 rounded-md bg-stone-100 dark:bg-stone-800 text-xs text-stone-600 dark:text-stone-300 border border-stone-200/90 dark:border-stone-700 font-medium">
                                  {t.directAttack}
                                </span>
                              ) : (
                                sol.actions.map((act, aIdx) => {
                                  const duration = solSeq.durations[aIdx] || act.totalFrames;
                                  const isRapid = solSeq.isRapidCancelled[aIdx];
                                  return (
                                    <React.Fragment key={`act-${aIdx}`}>
                                      <span
                                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium tabular-nums ${
                                          isRapid
                                            ? 'bg-ochre-50 dark:bg-ochre-900/30 border border-dashed border-ochre-300 dark:border-ochre-600/60 text-ochre-800 dark:text-ochre-200'
                                            : 'bg-petrol-50/80 dark:bg-petrol-900/35 border border-petrol-200/80 dark:border-petrol-700/50 text-petrol-900 dark:text-petrol-100'
                                        }`}
                                      >
                                        <span>{getActionDisplayName(act, lang)}</span>
                                        <span
                                          className={`font-mono text-[11px] ${
                                            isRapid
                                              ? 'text-ochre-700/85 dark:text-ochre-300/85'
                                              : 'text-petrol-700/75 dark:text-petrol-300/80'
                                          }`}
                                        >
                                          ({duration}f{isRapid ? ` · ${t.rapidTag}` : ''})
                                        </span>
                                      </span>
                                      <ArrowRight className="w-3 h-3 text-stone-300 dark:text-stone-600 shrink-0" />
                                    </React.Fragment>
                                  );
                                })
                              )}

                              {/* Target Meaty Attack: Muted Dusty Carmine + Crisp Left Bar */}
                              {(() => {
                                const targetName = getMoveFullLabel(calc.targetMove, lang);
                                const startup = calc.targetMove.startup;
                                const active = calc.targetMove.active || 1;
                                const activeLabel = calc.targetMove.activeDisplay || `${active}`;
                                const frameStr = t.startupLabel(startup, activeLabel, active > 1);
                                return (
                                  <span className="relative overflow-hidden inline-flex items-center gap-1.5 pl-3 pr-2.5 py-0.5 rounded-md bg-carmine-50 dark:bg-carmine-900/35 border border-carmine-200 dark:border-carmine-700/50 text-xs text-carmine-900 dark:text-carmine-100 font-semibold tabular-nums">
                                    <span className="absolute left-0 top-0 bottom-0 w-[3px] bg-carmine-500" aria-hidden="true" />
                                    <span>{targetName}</span>
                                    <span className="font-mono text-[11px] font-normal text-carmine-700/80 dark:text-carmine-300/80">
                                      ({frameStr})
                                    </span>
                                  </span>
                                );
                              })()}

                              {/* Subtle Contextual Metadata Badges */}
                              {calc.targetMove && calc.targetMove.category === 'special' && (
                                <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 border border-stone-200/80 dark:border-stone-700">
                                  {t.badgeSpecialMeaty}
                                </span>
                              )}

                              {calc.usesAnyResource && (
                                <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-ochre-50 dark:bg-ochre-500/15 text-ochre-700 dark:text-ochre-300 border border-ochre-200/80 dark:border-ochre-500/30">
                                  {formatResourceBadge(
                                    calc.driveCost,
                                    calc.saCost,
                                    calc.requiresSpecialResource,
                                    calc.specialResourceNameZh,
                                    lang
                                  )}
                                </span>
                              )}
                            </>
                          );
                        })()}
                      </div>

                      {/* Frame Advantage Metrics Line */}
                      {!isPureKillSequenceMode && (
                        <div className="text-xs text-stone-500 dark:text-stone-400 flex flex-wrap items-center gap-x-2.5 gap-y-1 tabular-nums">
                          {calc.targetMove.category === 'throw' ? (
                            <>
                              <span className="text-carmine-600 dark:text-carmine-400 font-semibold">
                                {t.unblockableThrow}
                              </span>
                              <span className="text-stone-300 dark:text-stone-700">·</span>
                              <span>
                                {t.damageLabel}{' '}
                                <strong className="font-mono text-stone-900 dark:text-stone-100">
                                  {calc.targetMove.damage || 1200}
                                </strong>
                              </span>
                              <span className="text-stone-300 dark:text-stone-700">·</span>
                              <span className="font-mono text-stone-600 dark:text-stone-400">
                                {t.grabInfo(calc.targetMove.startup, calc.activeFrameHit)}
                              </span>
                            </>
                          ) : (
                            <>
                              <span className="text-stone-600 dark:text-stone-300 font-medium">
                                {calc.targetMove.lastHitActiveStart !== undefined &&
                                calc.effectiveOnBlock > (calc.targetMove.onBlock ?? 0)
                                  ? t.finalHitSteal(
                                      calc.effectiveOnBlock - (calc.targetMove.onBlock ?? 0) + 1,
                                      calc.effectiveOnBlock - (calc.targetMove.onBlock ?? 0)
                                    )
                                  : t.activeFrameHit(calc.activeFrameHit)}
                              </span>
                              <span className="text-stone-300 dark:text-stone-700">·</span>
                              <span>
                                {t.onBlockLabel}{' '}
                                <strong
                                  className={`font-mono ${
                                    calc.effectiveOnBlock > 0
                                      ? 'text-sage-600 dark:text-sage-400 font-bold'
                                      : calc.effectiveOnBlock === 0
                                      ? 'text-stone-800 dark:text-stone-200 font-semibold'
                                      : 'text-stone-500 dark:text-stone-400 font-medium'
                                  }`}
                                >
                                  {calc.effectiveOnBlock >= 0 ? `+${calc.effectiveOnBlock}` : calc.effectiveOnBlock}f
                                </strong>
                              </span>
                              <span className="text-stone-300 dark:text-stone-700">·</span>
                              <span>
                                {t.onHitLabel}{' '}
                                <strong
                                  className={`font-mono font-semibold ${
                                    calc.isKnockdownOnHit || calc.isCrumpleOnHit
                                      ? 'text-carmine-600 dark:text-carmine-400'
                                      : 'text-petrol-700 dark:text-petrol-300'
                                  }`}
                                >
                                  {calc.isCrumpleOnHit
                                    ? `${t.crumplePrefix} +${calc.effectiveOnHit}f`
                                    : calc.isKnockdownOnHit
                                    ? `${t.kdPrefix} +${calc.kdAdvantageOnHit || calc.targetMove.kdAdvantage || 0}f`
                                    : `${calc.effectiveOnHit >= 0 ? '+' : ''}${calc.effectiveOnHit}f`}
                                </strong>
                              </span>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Row Actions */}
                  <div className="flex items-center gap-1.5 self-end sm:self-center shrink-0">
                    <button
                      type="button"
                      onClick={() => handleLoadSolution(sol)}
                      className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
                        isCurrentlyLoaded
                          ? 'bg-petrol-600 dark:bg-petrol-500 text-white border-petrol-600 dark:border-petrol-500 shadow-sm'
                          : 'bg-petrol-50/80 hover:bg-petrol-600 text-petrol-700 hover:text-white border-petrol-200 hover:border-petrol-600 dark:bg-petrol-500/15 dark:hover:bg-petrol-500 dark:text-petrol-300 dark:hover:text-white dark:border-petrol-500/30 dark:hover:border-petrol-500'
                      }`}
                    >
                      {isPureKillSequenceMode ? t.loadKillSeq : t.loadPlan}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const copySeq = calculateSequenceSpentFrames(sol.actions, character.id);
                        const sequenceStr =
                          sol.actions.length > 0
                            ? sol.actions
                                .map((k, aIdx) => {
                                  const dur = copySeq.durations[aIdx] ?? k.totalFrames;
                                  const tag = copySeq.isRapidCancelled[aIdx] ? ` ${t.rapidTag}` : '';
                                  return `${getActionDisplayName(k, lang)} (${dur}f${tag})`;
                                })
                                .join(' + ')
                            : t.copyDirect;
                        const charLabel = getCharDisplayName(character, lang);
                        const kdLabel = currentKdSituation
                          ? getKdOptionLabel(currentKdSituation, lang)
                          : `+${currentKdAdv}f`;
                        let text = '';
                        if (isSafeJumpMode || isPlusMode) {
                          const titleLabel = isSafeJumpMode ? t.copyTargetLabel : t.copyMixupLabel;
                          text =
                            lang === 'zh'
                              ? `【${charLabel} ${titleLabel}】\n击倒起手: ${kdLabel}\n消帧动作: ${sequenceStr} (共耗 ${sol.totalFrames}f)\n剩余有利: +${calc.remainingAdvantage}f`
                              : `[${charLabel} ${titleLabel}]\nKD: ${kdLabel}\nFrame Kill: ${sequenceStr} (${sol.totalFrames}f total)\nRemaining Adv: +${calc.remainingAdvantage}f`;
                        } else {
                          const targetNameStr = getMoveFullLabel(calc.targetMove, lang);
                          const blkStr = `${calc.effectiveOnBlock >= 0 ? '+' : ''}${calc.effectiveOnBlock}f`;
                          const hitStr = calc.isCrumpleOnHit
                            ? `${t.crumplePrefix} +${calc.effectiveOnHit}f`
                            : calc.isKnockdownOnHit
                            ? `${t.kdPrefix} +${calc.kdAdvantageOnHit || calc.targetMove.kdAdvantage || 0}f`
                            : `${calc.effectiveOnHit >= 0 ? '+' : ''}${calc.effectiveOnHit}f`;
                          text =
                            lang === 'zh'
                              ? `【${charLabel} ${t.copyMeatyLabel}】\n击倒起手: ${kdLabel}\n消帧动作: ${sequenceStr}\n压制招式: ${targetNameStr}\n防守 ${blkStr} | 命中 ${hitStr}`
                              : `[${charLabel} ${t.copyMeatyLabel}]\nKD: ${kdLabel}\nFrame Kill: ${sequenceStr}\nMeaty Move: ${targetNameStr}\nOn Block ${blkStr} | On Hit ${hitStr}`;
                        }
                        navigator.clipboard.writeText(text);
                        setCopiedIndex(index);
                        setTimeout(() => setCopiedIndex(null), 1500);
                      }}
                      className="p-1.5 rounded-lg bg-white hover:bg-stone-100 dark:bg-stone-900 dark:hover:bg-stone-800 text-stone-500 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100 border border-stone-200 dark:border-stone-700 transition-colors cursor-pointer"
                      title={copiedIndex === index ? t.copied : t.copyPlanTitle}
                    >
                      {copiedIndex === index ? (
                        <Check className="w-3.5 h-3.5 text-sage-600 dark:text-sage-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* Frame Visualizer Component */}
      <FrameVisualizer
        key={`${character.id}-${currentKdAdv}-${selectedMoveId}-${customFrameKills.map((k) => k.id).join('+')}-${solverFilter}-${hasLoadedSolution}`}
        kdAdvantage={currentKdAdv}
        frameKills={customFrameKills}
        targetMove={currentTargetMove}
        calculation={calculation}
        character={character}
        knockdownSituation={currentKdSituation}
        isMixupMode={solverFilter === 'golden_plus' || solverFilter === 'safe_jump'}
        isLoaded={hasLoadedSolution}
      />
    </div>
  );
};
