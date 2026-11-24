import React, { useMemo } from 'react';
import { Swords, Calculator, Database, Sun, Moon, RefreshCw, Languages } from 'lucide-react';
import { ALL_CHARACTERS } from '../data/characters';
import { CharacterId } from '../types';
import { useTheme } from '../context/themeCore';
import { useLanguage } from '../context/languageCore';
import { UI_TEXT, getKdOptionLabel } from '../i18n/translations';
import { CharacterSelector } from './CharacterSelector';

interface HeaderProps {
  activeTab: 'calculator' | 'framedata';
  setActiveTab: (tab: 'calculator' | 'framedata') => void;
  selectedCharacterId: CharacterId;
  onSelectCharacter: (id: CharacterId) => void;
  selectedKdId: string;
  currentKdAdv: number;
  onSelectKd: (kdId: string) => void;
  onChangeKdAdv: (adv: number) => void;
  onResetKills: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  setActiveTab,
  selectedCharacterId,
  onSelectCharacter,
  selectedKdId,
  currentKdAdv,
  onSelectKd,
  onChangeKdAdv,
  onResetKills,
}) => {
  const currentCharacter = ALL_CHARACTERS.find((c) => c.id === selectedCharacterId) || ALL_CHARACTERS[0];
  const { theme, toggleTheme } = useTheme();
  const { lang, toggleLang } = useLanguage();
  const t = UI_TEXT[lang];

  const maxKdSliderVal = useMemo(() => {
    const highestKd = currentCharacter.knockdowns.reduce((mx, k) => Math.max(mx, k.adv), 85);
    return Math.max(85, highestKd);
  }, [currentCharacter.knockdowns]);

  return (
    <header className="sticky top-0 z-50 bg-white/95 dark:bg-[#0c0e17]/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800/80 shadow-sm dark:shadow-xl transition-colors duration-200">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-2 flex flex-wrap items-center justify-between gap-2.5 sm:gap-4">
        {/* Left: Logo & Nav Tabs */}
        <div className="flex items-center gap-2.5 sm:gap-3.5">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-rose-500 via-amber-500 to-indigo-600 p-[2px] flex items-center justify-center shadow-md shadow-rose-500/20 shrink-0">
              <div className="w-full h-full bg-slate-900 dark:bg-[#0d0f19] rounded-[9px] flex items-center justify-center">
                <Swords className="w-4 h-4 text-rose-400" />
              </div>
            </div>
            <span className="font-extrabold tracking-wider text-sm sm:text-base font-display text-slate-900 dark:text-white hidden min-[540px]:inline">
              {t.brand}
            </span>
          </div>

          {/* Navigation Tabs (Unified h-9 height) */}
          <nav className="flex items-center h-9 bg-slate-100 dark:bg-slate-900 p-0.5 rounded-xl border border-slate-200 dark:border-slate-800 gap-0.5">
            <button
              onClick={() => setActiveTab('calculator')}
              className={`flex items-center gap-1.5 h-full px-2.5 sm:px-3 rounded-[9px] text-xs sm:text-sm font-bold transition-all whitespace-nowrap cursor-pointer ${
                activeTab === 'calculator'
                  ? 'bg-rose-600 text-white shadow-sm shadow-rose-900/30'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-800/60'
              }`}
            >
              <Calculator className="w-3.5 h-3.5" />
              <span>{t.navCalculator}</span>
            </button>

            <button
              onClick={() => setActiveTab('framedata')}
              className={`flex items-center gap-1.5 h-full px-2.5 sm:px-3 rounded-[9px] text-xs sm:text-sm font-bold transition-all whitespace-nowrap cursor-pointer ${
                activeTab === 'framedata'
                  ? 'bg-rose-600 text-white shadow-sm shadow-rose-900/30'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-800/60'
              }`}
            >
              <Database className="w-3.5 h-3.5" />
              <span>{t.navFramedData}</span>
            </button>
          </nav>
        </div>

        {/* Right: Character Picker, Dash Tag, Language Toggle & Theme Toggle (All unified h-9) */}
        <div className="flex items-center gap-2 sm:gap-2.5">
          <CharacterSelector
            selectedCharacterId={selectedCharacterId}
            onSelectCharacter={onSelectCharacter}
          />

          <div className="hidden xl:flex items-center gap-2 h-9 px-3 rounded-xl bg-slate-100 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300 shrink-0">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
            <span>{t.dash}: <strong className="text-slate-900 dark:text-white">{currentCharacter.dashFrames}f</strong></span>
            <span className="text-slate-300 dark:text-slate-600">|</span>
            <span>{t.backdash}: <strong className="text-slate-900 dark:text-white">{currentCharacter.backdashFrames}f</strong></span>
          </div>

          {/* Language Toggle Button (中 / EN) */}
          <button
            type="button"
            onClick={toggleLang}
            className="flex items-center gap-1 h-9 px-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-xs font-bold transition-all shadow-sm shrink-0 cursor-pointer"
            title={t.switchLangTitle}
          >
            <Languages className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
            <span className="font-mono">{lang === 'zh' ? '中' : 'EN'}</span>
          </button>

          {/* Theme Toggle Button */}
          <button
            type="button"
            onClick={toggleTheme}
            className="flex items-center gap-1.5 h-9 px-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-xs font-semibold transition-all shadow-sm shrink-0 cursor-pointer"
            title={theme === 'dark' ? t.switchToLight : t.switchToDark}
          >
            {theme === 'dark' ? (
              <>
                <Sun className="w-4 h-4 text-amber-400" />
                <span className="hidden sm:inline">{t.themeLight}</span>
              </>
            ) : (
              <>
                <Moon className="w-4 h-4 text-indigo-600" />
                <span className="hidden sm:inline">{t.themeDark}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Integrated Compact Knockdown Control Bar (Calculator Mode) */}
      {activeTab === 'calculator' && (
        <div className="border-t border-slate-200/80 dark:border-slate-800/80 bg-slate-50/90 dark:bg-[#090c14]/90">
          <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-2 flex flex-wrap items-center gap-2.5 sm:gap-3.5">
            {/* Knockdown Preset Selector */}
            <div className="flex items-center gap-2 min-w-0 flex-1 sm:flex-initial sm:w-72 md:w-80">
              <span className="text-xs sm:text-sm font-bold text-slate-600 dark:text-slate-300 whitespace-nowrap shrink-0">
                {t.kdStarter}
              </span>
              <select
                value={selectedKdId || ''}
                onChange={(e) => {
                  const newId = e.target.value;
                  if (newId) onSelectKd(newId);
                }}
                aria-label={t.kdStarter}
                className="w-full h-9 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-3 text-sm font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500 shadow-sm cursor-pointer truncate"
              >
                {!selectedKdId && (
                  <option value="" disabled className="text-slate-400 italic">
                    {t.kdCustomOption(currentKdAdv)}
                  </option>
                )}
                {currentCharacter.knockdowns.map((kd) => (
                  <option key={kd.id} value={kd.id} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">
                    {getKdOptionLabel(kd, lang)}
                  </option>
                ))}
              </select>
            </div>

            {/* Interactive Frame Advantage Slider */}
            <div className="flex items-center gap-2.5 flex-1 min-w-[180px]">
              <span className="text-xs sm:text-sm font-bold text-slate-600 dark:text-slate-300 whitespace-nowrap shrink-0 hidden md:inline">
                {t.kdAdvLabel}
              </span>
              <div className="flex-1 h-9 px-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 shadow-sm flex items-center">
                <input
                  type="range"
                  min="1"
                  max={maxKdSliderVal}
                  value={currentKdAdv}
                  aria-label={t.kdAdvLabel}
                  onChange={(e) => onChangeKdAdv(Number(e.target.value))}
                  className="w-full accent-rose-500 h-2 bg-slate-200 dark:bg-slate-800 rounded-lg cursor-pointer"
                />
              </div>
              <span className="h-9 flex items-center justify-center font-mono text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/80 border border-rose-200 dark:border-rose-500/40 px-3 rounded-lg font-black text-sm shadow-sm whitespace-nowrap shrink-0 min-w-[64px]">
                +{currentKdAdv}f
              </span>
            </div>

            {/* Reset Frame Kills Button */}
            <button
              type="button"
              onClick={onResetKills}
              className="flex items-center gap-1.5 h-9 px-3 rounded-lg bg-white hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 text-sm font-semibold border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 transition-all shadow-sm shrink-0 cursor-pointer"
              title={t.resetKillsTitle}
            >
              <RefreshCw className="w-4 h-4" />
              <span className="hidden sm:inline">{t.resetKills}</span>
            </button>
          </div>
        </div>
      )}
    </header>
  );
};
