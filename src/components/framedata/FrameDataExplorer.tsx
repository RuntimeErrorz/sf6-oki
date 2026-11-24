import React, { useState, useMemo } from 'react';
import { Search, Bookmark } from 'lucide-react';
import { CharacterProfile } from '../../types';
import { getSpecialRulesForCharacter } from '../../data/specialRules';
import { useLanguage } from '../../context/languageCore';
import {
  UI_TEXT,
  getMoveDisplayName,
  buildLocalizedMoveNotes,
} from '../../i18n/translations';

interface FrameDataExplorerProps {
  character: CharacterProfile;
}

export const FrameDataExplorer: React.FC<FrameDataExplorerProps> = ({ character }) => {
  const { lang } = useLanguage();
  const t = UI_TEXT[lang];
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');

  const specialRules = useMemo(() => {
    return getSpecialRulesForCharacter(character.id, character.moves);
  }, [character.id, character.moves]);

  const filteredMoves = character.moves.filter((m) => {
    const q = searchTerm.toLowerCase().trim();
    const localizedNotes = buildLocalizedMoveNotes(m, lang).toLowerCase();
    const matchesSearch =
      !q ||
      m.nameZh.toLowerCase().includes(q) ||
      m.name.toLowerCase().includes(q) ||
      m.input.toLowerCase().includes(q) ||
      localizedNotes.includes(q) ||
      (m.notes && m.notes.toLowerCase().includes(q)) ||
      (m.isRapidCancel && (q.includes('连打') || q.includes('rapid') || q.includes('chain')));

    if (!matchesSearch) return false;
    if (selectedCategory === 'all') return true;
    if (selectedCategory === 'rapid') return Boolean(m.isRapidCancel);
    if (selectedCategory === 'kd') return m.isKnockdown || m.isCrumple || (m.kdAdvantage && m.kdAdvantage > 0);
    return m.category === selectedCategory;
  });

  const countNormals = character.moves.filter((m) => m.category === 'normal').length;
  const countCommandNormals = character.moves.filter((m) => m.category === 'command_normal').length;
  const countTargetCombos = character.moves.filter((m) => m.category === 'target_combo').length;
  const countSpecials = character.moves.filter((m) => m.category === 'special').length;
  const countSupers = character.moves.filter((m) => m.category === 'super').length;
  const countKDs = character.moves.filter((m) => m.isKnockdown || m.isCrumple || (m.kdAdvantage && m.kdAdvantage > 0)).length;
  const countThrows = character.moves.filter((m) => m.category === 'throw').length;
  const countRapid = character.moves.filter((m) => m.isRapidCancel).length;

  return (
    <div className="space-y-6">
      {/* Custom Special Rules Section */}
      {specialRules.length > 0 && (
        <div className="space-y-3">
          {specialRules.map((rule) => (
            <div
              key={rule.id}
              className="glass-panel rounded-2xl p-4 border border-amber-300/80 dark:border-amber-500/40 bg-amber-50/70 dark:bg-amber-950/20 shadow-md"
            >
              <div className="flex items-start gap-2.5">
                <Bookmark className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <div className="space-y-1 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-xs sm:text-sm text-amber-900 dark:text-amber-200">
                      {rule.ruleTitleZh}
                    </span>
                    {rule.frameBreakdownZh && (
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-bold bg-amber-200/80 dark:bg-amber-500/20 text-amber-900 dark:text-amber-300 border border-amber-300 dark:border-amber-500/40">
                        {rule.frameBreakdownZh}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-amber-800/90 dark:text-amber-200/80 leading-relaxed">
                    {rule.descriptionZh}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Search and Filter Controls */}
      <div className="flex flex-col lg:flex-row gap-2.5 items-stretch lg:items-center justify-between">
        <div className="relative w-full lg:w-64 xl:w-72 shrink-0">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder={t.fdSearchPlaceholder}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full h-9 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl pl-9 pr-3 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-rose-500 transition-all shadow-sm"
          />
        </div>

        <div className="flex flex-nowrap items-center gap-1 bg-slate-100 dark:bg-slate-900 p-1 rounded-xl border border-slate-200 dark:border-slate-800 text-xs overflow-x-auto max-w-full">
          <button
            onClick={() => setSelectedCategory('all')}
            className={`px-2.5 py-1.5 rounded-lg font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${selectedCategory === 'all' ? 'bg-slate-800 text-white shadow' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'}`}
          >
            {t.catAll} ({character.moves.length})
          </button>
          {countRapid > 0 && (
            <button
              onClick={() => setSelectedCategory('rapid')}
              className={`px-2.5 py-1.5 rounded-lg font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${selectedCategory === 'rapid' ? 'bg-amber-600 text-white shadow' : 'text-amber-700 dark:text-amber-400 hover:text-amber-900 dark:hover:text-amber-200'}`}
            >
              {t.catRapid} ({countRapid})
            </button>
          )}
          <button
            onClick={() => setSelectedCategory('normal')}
            className={`px-2.5 py-1.5 rounded-lg font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${selectedCategory === 'normal' ? 'bg-slate-800 text-white shadow' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'}`}
          >
            {t.catNormal} ({countNormals})
          </button>
          {countCommandNormals > 0 && (
            <button
              onClick={() => setSelectedCategory('command_normal')}
              className={`px-2.5 py-1.5 rounded-lg font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${selectedCategory === 'command_normal' ? 'bg-slate-800 text-white shadow' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'}`}
            >
              {t.catCommand} ({countCommandNormals})
            </button>
          )}
          {countTargetCombos > 0 && (
            <button
              onClick={() => setSelectedCategory('target_combo')}
              className={`px-2.5 py-1.5 rounded-lg font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${selectedCategory === 'target_combo' ? 'bg-slate-800 text-white shadow' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'}`}
            >
              {t.catTc} ({countTargetCombos})
            </button>
          )}
          <button
            onClick={() => setSelectedCategory('special')}
            className={`px-2.5 py-1.5 rounded-lg font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${selectedCategory === 'special' ? 'bg-slate-800 text-white shadow' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'}`}
          >
            {t.catSpecial} ({countSpecials})
          </button>
          {countSupers > 0 && (
            <button
              onClick={() => setSelectedCategory('super')}
              className={`px-2.5 py-1.5 rounded-lg font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${selectedCategory === 'super' ? 'bg-gradient-to-r from-rose-600 to-rose-700 text-white shadow-md' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'}`}
            >
              {t.catSuper} ({countSupers})
            </button>
          )}
          <button
            onClick={() => setSelectedCategory('kd')}
            className={`px-2.5 py-1.5 rounded-lg font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${selectedCategory === 'kd' ? 'bg-gradient-to-r from-rose-600 to-rose-700 text-white shadow-md' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'}`}
          >
            {t.catKd} ({countKDs})
          </button>
          <button
            onClick={() => setSelectedCategory('throw')}
            className={`px-2.5 py-1.5 rounded-lg font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${selectedCategory === 'throw' ? 'bg-gradient-to-r from-rose-600 to-rose-700 text-white shadow-md' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'}`}
          >
            {t.catThrow} ({countThrows})
          </button>
        </div>
      </div>

      {/* Frame Data Table */}
      <div className="glass-panel rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-2xl">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-xs">
            <thead className="bg-slate-100/90 dark:bg-slate-900/90 text-slate-700 dark:text-slate-400 tracking-wider font-mono border-b border-slate-200 dark:border-slate-800 text-[11px]">
              <tr>
                <th className="py-3 px-4 font-bold min-w-[180px] whitespace-nowrap">{t.colMove}</th>
                <th className="py-3 px-2 font-bold text-center min-w-[75px] whitespace-nowrap">{t.colStartup}</th>
                <th className="py-3 px-2 font-bold text-center min-w-[75px] whitespace-nowrap">{t.colActive}</th>
                <th className="py-3 px-2 font-bold text-center min-w-[85px] whitespace-nowrap">{t.colRecovery}</th>
                <th className="py-3 px-2 font-bold text-center min-w-[90px] whitespace-nowrap">{t.colWhiffTotal}</th>
                <th className="py-3 px-2 font-bold text-center min-w-[75px] whitespace-nowrap">{t.colOnBlock}</th>
                <th className="py-3 px-2 font-bold text-center min-w-[80px] whitespace-nowrap">{t.colOnHit}</th>
                <th className="py-3 px-2 font-bold text-center min-w-[90px] whitespace-nowrap text-rose-600 dark:text-rose-400">{t.colKdAdv}</th>
                <th className="py-3 px-4 font-bold min-w-[200px]">{t.colNotes}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80 font-mono">
              {filteredMoves.map((move) => {
                return (
                  <tr key={move.id} className="hover:bg-slate-100/70 dark:hover:bg-slate-800/50 transition-colors">
                    {/* Name & Input */}
                    <td className="py-2.5 px-4 min-w-[180px] whitespace-nowrap">
                      <div className="flex items-center gap-2 whitespace-nowrap">
                        <span className="px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-900 dark:text-white font-bold text-xs border border-slate-300 dark:border-slate-700 whitespace-nowrap shrink-0">
                          {move.input}
                        </span>
                        <span className="font-sans font-semibold text-slate-800 dark:text-slate-200 whitespace-nowrap">
                          {getMoveDisplayName(move, lang)}
                        </span>
                        {move.category === 'target_combo' && (
                          <span className="px-1.5 py-0.5 rounded text-[10px] bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-300 dark:border-slate-700 font-bold font-mono shrink-0">
                            TC
                          </span>
                        )}
                        {move.category === 'super' && (
                          <span className="px-1.5 py-0.5 rounded text-[10px] bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-700/60 font-bold font-mono shrink-0">
                            {/Critical Art|\(CA\)/i.test(move.name) ? 'CA' : `SA${move.saCost || 1}`}
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Startup */}
                    <td className="py-2.5 px-2 text-center text-sky-600 dark:text-sky-400 font-bold whitespace-nowrap">
                      {move.startup}f
                    </td>

                    {/* Active */}
                    <td className="py-2.5 px-2 text-center text-rose-600 dark:text-rose-400 font-bold whitespace-nowrap">
                      {move.activeDisplay ? `${move.activeDisplay}f` : move.isNonHitting ? '-' : `${move.active}f`}
                    </td>

                    {/* Recovery */}
                    <td className="py-2.5 px-2 text-center text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {move.recoveryWhiff ? (
                        <div>
                          <span className="text-slate-700 dark:text-slate-300 font-medium">{move.recovery}f</span>
                          <div className="text-[10px] text-amber-600 dark:text-amber-400 font-medium">
                            {t.whiffRecPrefix} {move.recoveryWhiff}f
                          </div>
                        </div>
                      ) : (
                        <span>{move.recovery}f</span>
                      )}
                    </td>

                    {/* Whiff Total */}
                    <td className="py-2.5 px-2 text-center font-bold text-slate-800 dark:text-slate-200 whitespace-nowrap">
                      {move.totalHit ? (
                        <div>
                          <span>{move.total}f</span>
                          <div className="text-[10px] text-slate-500 dark:text-slate-400 font-normal">
                            {t.hitTotalPrefix} {move.totalHit}f
                          </div>
                        </div>
                      ) : (
                        <span>{move.total}f</span>
                      )}
                    </td>

                    {/* On Block */}
                    <td
                      className={`py-2.5 px-2 text-center font-bold whitespace-nowrap ${
                        move.category === 'throw' || move.isNonHitting || move.isNonBlockable
                          ? 'text-slate-400 dark:text-slate-600'
                          : move.onBlock > 0
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : move.onBlock === 0
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {move.category === 'throw' || move.isNonHitting || move.isNonBlockable
                        ? '-'
                        : `${move.onBlock >= 0 ? `+${move.onBlock}` : move.onBlock}f`}
                    </td>

                    {/* On Hit */}
                    <td
                      className={`py-2.5 px-2 text-center font-bold whitespace-nowrap ${
                        move.isNonHitting
                          ? 'text-slate-400 dark:text-slate-600'
                          : move.isKnockdown || move.isCrumple
                          ? 'text-amber-600 dark:text-amber-400'
                          : move.onHit < 0
                          ? 'text-slate-600 dark:text-slate-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {move.isNonHitting
                        ? '-'
                        : move.isCrumple
                        ? `${t.crumplePrefix} +${move.onHit}f`
                        : move.isKnockdown && move.kdAdvantage
                        ? `${t.kdPrefix} +${move.kdAdvantage}f`
                        : `${move.onHit >= 0 ? `+${move.onHit}` : move.onHit}f`}
                    </td>

                    {/* KD Adv */}
                    <td className="py-2.5 px-2 text-center font-bold text-amber-600 dark:text-amber-400 whitespace-nowrap">
                      {move.kdAdvantage
                        ? `+${move.kdAdvantage}f`
                        : move.kdAdvantagePC
                        ? `+${move.kdAdvantagePC}f (PC)`
                        : '-'}
                    </td>

                    {/* Properties & Notes */}
                    <td className="py-2.5 px-4 font-sans text-[11px] text-slate-600 dark:text-slate-400">
                      <div className="flex flex-wrap items-center gap-2">
                        {move.isRapidCancel && move.rapidCancelFrames && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-600/60 text-[10px] font-mono font-bold">
                            <span>
                              {t.rapidBadgePrefix}{' '}
                              {move.rapidCancelFramesByTarget
                                ? Object.entries(move.rapidCancelFramesByTarget)
                                    .map(([k, v]) => `${k}:${v}f`)
                                    .join('/')
                                : `${move.rapidCancelFrames}f`}
                              {move.rapidCancelTargets ? ` → ${move.rapidCancelTargets.join('/')}` : ''}
                              {move.chainedTotal && move.chainedStartup
                                ? ` ${t.rapidChainDetail(move.chainedStartup, move.chainedTotal)}`
                                : ''}
                            </span>
                          </span>
                        )}
                        {move.recoveryWhiff && move.recoveryWhiff > move.recovery && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-700/60 text-[10px] font-mono font-bold">
                            <span>{t.whiffPenaltyBadge(move.recoveryWhiff - move.recovery)}</span>
                          </span>
                        )}
                        <span>{buildLocalizedMoveNotes(move, lang)}</span>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
