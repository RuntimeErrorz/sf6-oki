import React, { useState, useMemo } from 'react';
import { Search, Bookmark, X } from 'lucide-react';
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

  const categoryTabs: Array<{ id: string; label: string; count: number; show: boolean }> = [
    { id: 'all', label: t.catAll, count: character.moves.length, show: true },
    { id: 'rapid', label: t.catRapid, count: countRapid, show: countRapid > 0 },
    { id: 'normal', label: t.catNormal, count: countNormals, show: true },
    { id: 'command_normal', label: t.catCommand, count: countCommandNormals, show: countCommandNormals > 0 },
    { id: 'target_combo', label: t.catTc, count: countTargetCombos, show: countTargetCombos > 0 },
    { id: 'special', label: t.catSpecial, count: countSpecials, show: true },
    { id: 'super', label: t.catSuper, count: countSupers, show: countSupers > 0 },
    { id: 'kd', label: t.catKd, count: countKDs, show: true },
    { id: 'throw', label: t.catThrow, count: countThrows, show: true },
  ];

  return (
    <div className="space-y-4">
      {/* Custom Special Rules Section */}
      {specialRules.length > 0 && (
        <div className="space-y-2.5">
          {specialRules.map((rule) => (
            <div
              key={rule.id}
              className="surface-card rounded-xl px-4 py-3 border-l-2 border-l-petrol-600 dark:border-l-petrol-400"
            >
              <div className="flex items-start gap-2.5">
                <Bookmark className="w-4 h-4 text-petrol-600 dark:text-petrol-400 shrink-0 mt-0.5" />
                <div className="space-y-1 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-xs sm:text-sm text-stone-900 dark:text-stone-100">
                      {rule.ruleTitleZh}
                    </span>
                    {rule.frameBreakdownZh && (
                      <span className="px-2 py-0.5 rounded-md text-[11px] font-mono tabular-nums font-medium bg-petrol-50 dark:bg-petrol-500/15 text-petrol-700 dark:text-petrol-300 border border-petrol-200/80 dark:border-petrol-500/30">
                        {rule.frameBreakdownZh}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-stone-600 dark:text-stone-400 leading-relaxed">
                    {rule.descriptionZh}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Main Frame Data Card */}
      <section className="surface-card rounded-xl overflow-hidden">
        {/* Search and Unified Petrol Filter Bar */}
        <div className="px-4 py-3 border-b border-stone-200 dark:border-stone-800 flex flex-col lg:flex-row gap-2.5 items-stretch lg:items-center justify-between">
          <div className="relative w-full lg:w-64 xl:w-72 shrink-0">
            <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder={t.fdSearchPlaceholder}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full h-8 bg-stone-50 dark:bg-stone-900 border border-stone-200 dark:border-stone-700 hover:border-petrol-300 dark:hover:border-petrol-600 rounded-lg pl-8 pr-7 text-xs text-stone-900 dark:text-stone-100 placeholder:text-stone-400 dark:placeholder:text-stone-500 focus:outline-none focus:border-petrol-500 transition-colors"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 cursor-pointer"
                aria-label="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-nowrap items-center gap-0.5 bg-stone-100 dark:bg-stone-900 p-0.5 rounded-lg border border-stone-200/80 dark:border-stone-800 text-xs overflow-x-auto max-w-full">
            {categoryTabs
              .filter((tab) => tab.show)
              .map((tab) => {
                const isActive = selectedCategory === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setSelectedCategory(tab.id)}
                    className={`px-2.5 py-1 rounded-md font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
                      isActive
                        ? 'bg-petrol-600 dark:bg-petrol-500 text-white shadow-sm'
                        : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200'
                    }`}
                  >
                    {tab.label}{' '}
                    <span className={`font-mono text-[10px] ${isActive ? 'text-petrol-100' : 'text-stone-400 dark:text-stone-500'}`}>
                      {tab.count}
                    </span>
                  </button>
                );
              })}
          </div>
        </div>

        {/* Clean High-Contrast Frame Data Table */}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[880px] text-left text-xs">
            <thead className="bg-[#f8f8f6] dark:bg-stone-900/75 text-stone-500 dark:text-stone-400 border-b border-stone-200 dark:border-stone-800 text-[11px]">
              <tr>
                <th className="py-2.5 px-4 font-semibold min-w-[200px] whitespace-nowrap">{t.colMove}</th>
                <th className="py-2.5 px-2 font-semibold text-center min-w-[68px] whitespace-nowrap">{t.colStartup}</th>
                <th className="py-2.5 px-2 font-semibold text-center min-w-[68px] whitespace-nowrap">{t.colActive}</th>
                <th className="py-2.5 px-2 font-semibold text-center min-w-[80px] whitespace-nowrap">{t.colRecovery}</th>
                <th className="py-2.5 px-2 font-semibold text-center min-w-[84px] whitespace-nowrap">{t.colWhiffTotal}</th>
                <th className="py-2.5 px-2 font-semibold text-center min-w-[72px] whitespace-nowrap">{t.colOnBlock}</th>
                <th className="py-2.5 px-2 font-semibold text-center min-w-[80px] whitespace-nowrap">{t.colOnHit}</th>
                <th className="py-2.5 px-2 font-semibold text-center min-w-[86px] whitespace-nowrap">{t.colKdAdv}</th>
                <th className="py-2.5 px-4 font-semibold min-w-[200px]">{t.colNotes}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 dark:divide-stone-800/70 font-mono tabular-nums">
              {filteredMoves.map((move) => {
                return (
                  <tr
                    key={move.id}
                    className="hover:bg-petrol-50/35 dark:hover:bg-stone-800/45 transition-colors"
                  >
                    {/* Input Capsule + Pure Move Name + Badges */}
                    <td className="py-2.5 px-4 min-w-[200px] whitespace-nowrap">
                      <div className="flex items-center gap-2 whitespace-nowrap">
                        <span className="px-1.5 py-0.5 rounded bg-stone-100 dark:bg-stone-800 text-stone-900 dark:text-stone-100 font-semibold text-[11px] border border-stone-200/90 dark:border-stone-700 whitespace-nowrap shrink-0">
                          {move.input}
                        </span>
                        <span className="font-sans font-medium text-stone-800 dark:text-stone-200 whitespace-nowrap">
                          {getMoveDisplayName(move, lang)}
                        </span>
                        {move.category === 'target_combo' && (
                          <span className="px-1.5 py-0.5 rounded text-[10px] bg-petrol-50 dark:bg-petrol-500/15 text-petrol-700 dark:text-petrol-300 border border-petrol-200/80 dark:border-petrol-500/30 font-semibold font-mono shrink-0">
                            TC
                          </span>
                        )}
                        {move.category === 'super' && (
                          <span className="px-1.5 py-0.5 rounded text-[10px] bg-carmine-50 dark:bg-carmine-500/15 text-carmine-700 dark:text-carmine-300 border border-carmine-200/80 dark:border-carmine-500/30 font-semibold font-mono shrink-0">
                            {/Critical Art|\(CA\)/i.test(move.name) ? 'CA' : `SA${move.saCost || 1}`}
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Startup */}
                    <td className="py-2.5 px-2 text-center text-petrol-700 dark:text-petrol-300 font-semibold whitespace-nowrap">
                      {move.startup}f
                    </td>

                    {/* Active */}
                    <td className="py-2.5 px-2 text-center text-carmine-600 dark:text-carmine-400 font-medium whitespace-nowrap">
                      {move.activeDisplay ? `${move.activeDisplay}f` : move.isNonHitting ? '-' : `${move.active}f`}
                    </td>

                    {/* Recovery */}
                    <td className="py-2.5 px-2 text-center text-stone-600 dark:text-stone-400 whitespace-nowrap">
                      {move.recoveryWhiff ? (
                        <div>
                          <span className="text-stone-700 dark:text-stone-300">{move.recovery}f</span>
                          <div className="text-[10px] text-ochre-600 dark:text-ochre-400">
                            {t.whiffRecPrefix} {move.recoveryWhiff}f
                          </div>
                        </div>
                      ) : (
                        <span>{move.recovery}f</span>
                      )}
                    </td>

                    {/* Whiff Total */}
                    <td className="py-2.5 px-2 text-center font-semibold text-stone-900 dark:text-stone-100 whitespace-nowrap">
                      {move.totalHit ? (
                        <div>
                          <span>{move.total}f</span>
                          <div className="text-[10px] text-stone-400 dark:text-stone-500 font-normal">
                            {t.hitTotalPrefix} {move.totalHit}f
                          </div>
                        </div>
                      ) : (
                        <span>{move.total}f</span>
                      )}
                    </td>

                    {/* On Block */}
                    <td
                      className={`py-2.5 px-2 text-center whitespace-nowrap ${
                        move.category === 'throw' || move.isNonHitting || move.isNonBlockable
                          ? 'text-stone-300 dark:text-stone-700'
                          : move.onBlock > 0
                          ? 'text-sage-600 dark:text-sage-400 font-bold'
                          : move.onBlock === 0
                          ? 'text-stone-900 dark:text-stone-100 font-semibold'
                          : 'text-stone-500 dark:text-stone-400'
                      }`}
                    >
                      {move.category === 'throw' || move.isNonHitting || move.isNonBlockable
                        ? '-'
                        : `${move.onBlock >= 0 ? `+${move.onBlock}` : move.onBlock}f`}
                    </td>

                    {/* On Hit */}
                    <td
                      className={`py-2.5 px-2 text-center whitespace-nowrap ${
                        move.isNonHitting
                          ? 'text-stone-300 dark:text-stone-700'
                          : move.isKnockdown || move.isCrumple
                          ? 'text-carmine-600 dark:text-carmine-400 font-semibold'
                          : move.onHit < 0
                          ? 'text-stone-500 dark:text-stone-400'
                          : 'text-petrol-700 dark:text-petrol-300 font-medium'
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
                    <td
                      className={`py-2.5 px-2 text-center whitespace-nowrap ${
                        move.kdAdvantage || move.kdAdvantagePC
                          ? 'text-ochre-700 dark:text-ochre-300 font-semibold'
                          : 'text-stone-300 dark:text-stone-700'
                      }`}
                    >
                      {move.kdAdvantage
                        ? `+${move.kdAdvantage}f`
                        : move.kdAdvantagePC
                        ? `+${move.kdAdvantagePC}f (PC)`
                        : '-'}
                    </td>

                    {/* Properties & Notes */}
                    <td className="py-2.5 px-4 font-sans text-[11px] text-stone-500 dark:text-stone-400">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {move.isRapidCancel && move.rapidCancelFrames && (
                          <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-ochre-50 dark:bg-ochre-900/35 text-ochre-800 dark:text-ochre-200 border border-dashed border-ochre-300 dark:border-ochre-600/60 text-[10px] font-mono font-medium">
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
                        )}
                        {move.recoveryWhiff && move.recoveryWhiff > move.recovery && (
                          <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 border border-stone-200 dark:border-stone-700 text-[10px] font-mono font-medium">
                            {t.whiffPenaltyBadge(move.recoveryWhiff - move.recovery)}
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
      </section>
    </div>
  );
};
