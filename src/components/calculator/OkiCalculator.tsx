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
    setHasLoadedSolution(true);
  };

  return (
    <div className="space-y-3">
      {/* Main Core Section: Auto Frame Kill */}
      <div className="glass-panel-glow rounded-2xl p-3.5 sm:p-4 border border-slate-200 dark:border-slate-700 shadow-xl space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h3 className="font-bold text-lg text-slate-900 dark:text-white flex items-center gap-2">
              <span>{t.smartOkiTitle}</span>
            </h3>
          </div>

          {/* 3 Core Pillars Filter Tabs */}
          <div className="flex flex-wrap gap-1.5 bg-slate-100 dark:bg-slate-900 p-1 rounded-xl border border-slate-200 dark:border-slate-800 text-xs">
            <button
              onClick={() => setSolverFilter('meaty_stealth')}
              className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
                solverFilter === 'meaty_stealth'
                  ? 'bg-emerald-600 text-white shadow'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {t.tabStealth}
            </button>
            <button
              onClick={() => setSolverFilter('golden_plus')}
              className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
                solverFilter === 'golden_plus'
                  ? 'bg-rose-600 text-white shadow'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {t.tabPlusMixup}
            </button>
            <button
              onClick={() => setSolverFilter('safe_jump')}
              className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
                solverFilter === 'safe_jump'
                  ? 'bg-purple-600 text-white shadow'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {t.tabCustom(safeJumpAdv)}
            </button>
          </div>
        </div>

        {/* Single-Row Unified Filter & Mode-Specific Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2 p-2.5 bg-slate-100/90 dark:bg-slate-900/90 rounded-xl border border-slate-200 dark:border-slate-800 text-xs shadow-inner">
          {/* Left: 3 Toggle Switches */}
          <div className="flex flex-wrap items-center gap-4 sm:gap-6">
            {/* Switch 1: Specials */}
            <div
              onClick={() => setIncludeSpecials(!includeSpecials)}
              className="flex items-center gap-1.5 cursor-pointer select-none group"
              title={t.toggleSpecialsTitle}
            >
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 group-hover:text-slate-900 dark:group-hover:text-white transition-colors">
                {t.toggleSpecials}
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={includeSpecials}
                className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                  includeSpecials ? 'bg-purple-600' : 'bg-slate-300 dark:bg-slate-700'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                    includeSpecials ? 'translate-x-4' : 'translate-x-0'
                  }`}
                />
              </button>
              <span className={`text-[11px] font-mono font-bold ${includeSpecials ? 'text-purple-600 dark:text-purple-300' : 'text-slate-400 dark:text-slate-500'}`}>
                {includeSpecials ? t.toggleSpecialsOn : t.toggleSpecialsOff}
              </span>
            </div>

            {/* Switch 2: Meter / Resources */}
            <div
              onClick={() => setIncludeResources(!includeResources)}
              className="flex items-center gap-1.5 cursor-pointer select-none group"
              title={t.toggleResourcesTitle}
            >
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 group-hover:text-slate-900 dark:group-hover:text-white transition-colors">
                {t.toggleResources}
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={includeResources}
                className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                  includeResources ? 'bg-amber-600' : 'bg-slate-300 dark:bg-slate-700'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                    includeResources ? 'translate-x-4' : 'translate-x-0'
                  }`}
                />
              </button>
              <span className={`text-[11px] font-mono font-bold ${includeResources ? 'text-amber-600 dark:text-amber-300' : 'text-emerald-600 dark:text-emerald-400'}`}>
                {includeResources ? t.toggleResourcesOn : t.toggleResourcesOff}
              </span>
            </div>

            {/* Switch 3: Forward Movement Tie-breaker */}
            <div
              onClick={() => setPrioritizeForwardMovement(!prioritizeForwardMovement)}
              className="flex items-center gap-1.5 cursor-pointer select-none group"
              title={t.toggleForwardTitle}
            >
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 group-hover:text-slate-900 dark:group-hover:text-white transition-colors">
                {t.toggleForward}
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={prioritizeForwardMovement}
                className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                  prioritizeForwardMovement ? 'bg-sky-600' : 'bg-slate-300 dark:bg-slate-700'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                    prioritizeForwardMovement ? 'translate-x-4' : 'translate-x-0'
                  }`}
                />
              </button>
              <span className={`text-[11px] font-mono font-bold ${prioritizeForwardMovement ? 'text-sky-600 dark:text-sky-400' : 'text-slate-400 dark:text-slate-500'}`}>
                {prioritizeForwardMovement ? t.toggleForwardOn : t.toggleForwardOff}
              </span>
            </div>
          </div>

          {/* Right: Mode-Specific Sort / Target Controls */}
          <div className="flex items-center gap-2 pl-0 sm:pl-3 border-t sm:border-t-0 sm:border-l border-slate-200 dark:border-slate-800 pt-1.5 sm:pt-0">
            {solverFilter === 'meaty_stealth' && (
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] text-emerald-800 dark:text-emerald-300 font-semibold mr-0.5">
                  {t.stealthSortLabel}
                </span>
                <button
                  onClick={() => setStealthSortBy('block_desc')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all cursor-pointer ${
                    stealthSortBy === 'block_desc'
                      ? 'bg-emerald-600 text-white shadow'
                      : 'bg-white hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {t.sortBlockDesc}
                </button>
                <button
                  onClick={() => setStealthSortBy('hit_desc')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all cursor-pointer ${
                    stealthSortBy === 'hit_desc'
                      ? 'bg-emerald-600 text-white shadow'
                      : 'bg-white hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {t.sortHitDesc}
                </button>
              </div>
            )}

            {solverFilter === 'golden_plus' && (
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] text-rose-800 dark:text-rose-300 font-semibold mr-0.5">
                  {t.mixupSortLabel}
                </span>
                <button
                  type="button"
                  onClick={() => setGoldenSortOrder((prev) => (prev === 'desc' ? 'asc' : 'desc'))}
                  className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 border border-rose-200 dark:border-slate-700 text-[11px] font-semibold transition-all shadow-sm cursor-pointer"
                  title={t.mixupSortTitle}
                >
                  <span className="text-slate-500 dark:text-slate-400">{t.mixupSortPrefix}</span>
                  <span className="font-mono text-rose-600 dark:text-rose-400 font-bold">
                    {goldenSortOrder === 'desc' ? t.mixupSortDesc : t.mixupSortAsc}
                  </span>
                </button>
              </div>
            )}

            {solverFilter === 'safe_jump' && (
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-purple-800 dark:text-purple-300 font-semibold whitespace-nowrap">
                  {t.customTargetLabel}
                </span>
                <span className="font-mono text-purple-700 dark:text-purple-300 font-bold bg-white dark:bg-slate-950 px-2 py-0.5 rounded-lg border border-purple-200 dark:border-purple-800 shadow-sm text-xs">
                  +{safeJumpAdv}f
                </span>
                <div className="w-24 sm:w-32 flex items-center">
                  <input
                    type="range"
                    min="10"
                    max={Math.max(75, character.jumpTotalFrames || 75)}
                    value={safeJumpAdv}
                    onChange={(e) => setSafeJumpAdv(Number(e.target.value))}
                    className="w-full accent-purple-600 h-1.5 bg-purple-200/80 dark:bg-slate-800 rounded-lg cursor-pointer transition-all"
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Solution List */}
        <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
          {sortedSolutions.length === 0 ? (
            <div className="text-center py-6 text-xs text-slate-500 dark:text-slate-400 p-4 rounded-xl border border-slate-200 dark:border-slate-800/80 bg-slate-50/70 dark:bg-slate-900/60">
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

              return (
                <div
                  key={sol.id}
                  className="p-2.5 sm:p-3 rounded-xl transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 group border bg-white hover:bg-slate-50 dark:bg-slate-900/90 dark:hover:bg-slate-800/90 border-slate-200 hover:border-slate-300 dark:border-slate-800 dark:hover:border-slate-700 shadow-sm"
                >
                  <div className="flex items-start sm:items-center gap-2.5 sm:gap-3 flex-1">
                    {isPlusMode && (
                      <div className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 dark:bg-rose-950/90 border border-rose-200 dark:border-rose-500/50 text-rose-600 dark:text-rose-300 font-mono shadow-inner shrink-0">
                        <span className="text-[10px] text-slate-500 dark:text-slate-400 font-sans font-medium">
                          {t.badgeAdv}
                        </span>
                        <span className="text-sm sm:text-base font-extrabold text-rose-600 dark:text-rose-400">
                          +{calc.remainingAdvantage}f
                        </span>
                      </div>
                    )}

                    {isSafeJumpMode && (
                      <div className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-purple-50 dark:bg-purple-950/90 border border-purple-200 dark:border-purple-500/50 text-purple-600 dark:text-purple-300 font-mono shadow-inner shrink-0">
                        <span className="text-[10px] text-slate-500 dark:text-slate-400 font-sans font-medium">
                          {t.badgeTarget}
                        </span>
                        <span className="text-sm sm:text-base font-extrabold text-purple-600 dark:text-purple-300">
                          +{calc.remainingAdvantage}f
                        </span>
                      </div>
                    )}

                    <div className="space-y-1.5 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {!isPureKillSequenceMode && calc.targetMove && calc.targetMove.category === 'special' && (
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-purple-100 dark:bg-purple-500/20 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-500/40">
                            {t.badgeSpecialMeaty}
                          </span>
                        )}

                        {calc.usesAnyResource && (
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-500/40">
                            {formatResourceBadge(
                              calc.driveCost,
                              calc.saCost,
                              calc.requiresSpecialResource,
                              calc.specialResourceNameZh,
                              lang
                            )}
                          </span>
                        )}

                        {(() => {
                          const solSeq = calculateSequenceSpentFrames(sol.actions, character.id);
                          if (isPureKillSequenceMode) {
                            if (sol.actions.length === 0) {
                              return (
                                <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[11px] text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 font-mono">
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
                                        className={`px-2 py-0.5 rounded border text-[11px] font-mono font-semibold ${
                                          isRapid
                                            ? 'bg-amber-100 dark:bg-amber-950/70 border-amber-300 dark:border-amber-600/60 text-amber-800 dark:text-amber-300'
                                            : isSafeJumpMode
                                            ? 'bg-purple-100 dark:bg-purple-950/70 border-purple-300 dark:border-purple-800/60 text-purple-800 dark:text-purple-300'
                                            : 'bg-slate-100 dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-300'
                                        }`}
                                      >
                                        {getActionDisplayName(act, lang)} ({duration}f{isRapid ? ` ${t.rapidTag}` : ''})
                                      </span>
                                      {aIdx < sol.actions.length - 1 && (
                                        <ArrowRight className="w-3 h-3 text-slate-400 dark:text-slate-600 inline" />
                                      )}
                                    </React.Fragment>
                                  );
                                })}
                                <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 ml-1">
                                  {t.totalSpent(sol.totalFrames)}
                                </span>
                              </>
                            );
                          }

                          return (
                            <>
                              {sol.actions.length === 0 ? (
                                <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[11px] text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 font-mono">
                                  {t.directAttack}
                                </span>
                              ) : (
                                sol.actions.map((act, aIdx) => {
                                  const duration = solSeq.durations[aIdx] || act.totalFrames;
                                  const isRapid = solSeq.isRapidCancelled[aIdx];
                                  return (
                                    <React.Fragment key={`act-${aIdx}`}>
                                      <span
                                        className={`px-2 py-0.5 rounded border text-[11px] font-mono font-semibold ${
                                          isRapid
                                            ? 'bg-amber-100 dark:bg-amber-950/70 border-amber-300 dark:border-amber-600/60 text-amber-800 dark:text-amber-300'
                                            : 'bg-purple-100 dark:bg-purple-950/70 border-purple-300 dark:border-purple-800/60 text-purple-800 dark:text-purple-300'
                                        }`}
                                      >
                                        {getActionDisplayName(act, lang)} ({duration}f{isRapid ? ` ${t.rapidTag}` : ''})
                                      </span>
                                      <ArrowRight className="w-3 h-3 text-slate-400 dark:text-slate-600 inline" />
                                    </React.Fragment>
                                  );
                                })
                              )}
                              {(() => {
                                const targetName = getMoveFullLabel(calc.targetMove, lang);
                                const startup = calc.targetMove.startup;
                                const active = calc.targetMove.active || 1;
                                const activeLabel = calc.targetMove.activeDisplay || `${active}`;
                                const frameStr = t.startupLabel(startup, activeLabel, active > 1);
                                return (
                                  <span className="px-2 py-0.5 rounded bg-rose-100 dark:bg-rose-950/70 border border-rose-300 dark:border-rose-800/60 text-[11px] text-rose-800 dark:text-rose-300 font-mono font-bold">
                                    {targetName} ({frameStr})
                                  </span>
                                );
                              })()}
                            </>
                          );
                        })()}
                      </div>

                      {/* Details line for attacks */}
                      {!isPureKillSequenceMode && (
                        <div className="text-xs text-slate-700 dark:text-slate-300 flex flex-wrap items-center gap-2">
                          {calc.targetMove.category === 'throw' ? (
                            <>
                              <span className="text-rose-600 dark:text-rose-400 font-bold flex items-center gap-1">
                                {t.unblockableThrow}
                              </span>
                              <span className="text-slate-300 dark:text-slate-600">•</span>
                              <span className="text-amber-600 dark:text-amber-300 font-medium">
                                {t.damageLabel} {calc.targetMove.damage || 1200}
                              </span>
                              <span className="text-slate-300 dark:text-slate-600">•</span>
                              <span className="text-purple-600 dark:text-purple-300 font-mono">
                                {t.grabInfo(calc.targetMove.startup, calc.activeFrameHit)}
                              </span>
                            </>
                          ) : (
                            <>
                              <span className="text-amber-600 dark:text-amber-400 font-medium">
                                {calc.targetMove.lastHitActiveStart !== undefined &&
                                calc.effectiveOnBlock > (calc.targetMove.onBlock ?? 0)
                                  ? t.finalHitSteal(
                                      calc.effectiveOnBlock - (calc.targetMove.onBlock ?? 0) + 1,
                                      calc.effectiveOnBlock - (calc.targetMove.onBlock ?? 0)
                                    )
                                  : t.activeFrameHit(calc.activeFrameHit)}
                              </span>
                              <span className="text-slate-300 dark:text-slate-600">•</span>
                              <span>
                                {t.onBlockLabel}{' '}
                                <strong
                                  className={
                                    calc.effectiveOnBlock > 0
                                      ? 'text-emerald-600 dark:text-emerald-400 font-bold text-sm'
                                      : calc.effectiveOnBlock === 0
                                      ? 'text-amber-600 dark:text-amber-400'
                                      : 'text-slate-700 dark:text-slate-300'
                                  }
                                >
                                  {calc.effectiveOnBlock >= 0 ? `+${calc.effectiveOnBlock}` : calc.effectiveOnBlock}f
                                </strong>
                              </span>
                              <span className="text-slate-300 dark:text-slate-600">•</span>
                              <span>
                                {t.onHitLabel}{' '}
                                <strong className="text-rose-600 dark:text-rose-400 font-bold">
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

                  <div className="flex items-center gap-1.5 self-end sm:self-center shrink-0">
                    <button
                      onClick={() => handleLoadSolution(sol)}
                      className={`px-3 py-1.5 rounded-xl border text-white text-xs font-bold transition-all whitespace-nowrap shadow-md hover:scale-105 cursor-pointer ${
                        isSafeJumpMode
                          ? 'border-purple-500/40 bg-gradient-to-r from-purple-600 to-indigo-700 hover:from-purple-500 hover:to-indigo-600 shadow-purple-950/40'
                          : isPlusMode
                          ? 'border-emerald-500/40 bg-gradient-to-r from-emerald-600 to-teal-700 hover:from-emerald-500 hover:to-teal-600 shadow-emerald-900/30'
                          : 'border-rose-500/40 bg-gradient-to-r from-rose-600 to-rose-700 hover:from-rose-500 hover:to-rose-600 shadow-rose-900/30'
                      }`}
                    >
                      {isPureKillSequenceMode ? t.loadKillSeq : t.loadPlan}
                    </button>
                    <button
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
                      className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 border border-slate-300 dark:border-slate-700 transition-all shadow-sm cursor-pointer"
                      title={copiedIndex === index ? t.copied : t.copyPlanTitle}
                    >
                      {copiedIndex === index ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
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
      </div>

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
