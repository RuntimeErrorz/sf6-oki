import React, { useMemo } from 'react';
import { Swords, Calculator, Database, Sun, Moon, RotateCcw, Languages } from 'lucide-react';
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
    <header className="sticky top-0 z-50 bg-white/92 dark:bg-[#111419]/92 backdrop-blur-md border-b border-stone-200 dark:border-stone-800/90 transition-colors duration-200">
      <div className="max-w-6xl mx-auto px-3 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-3">
        {/* Left: Brand & Primary Navigation */}
        <div className="flex items-center gap-3 sm:gap-4 min-w-0">
          <div className="flex items-center gap-2 shrink-0">
            <div className="w-8 h-8 rounded-lg bg-petrol-600 dark:bg-petrol-500 text-white flex items-center justify-center shadow-sm shrink-0">
              <Swords className="w-4 h-4" />
            </div>
            <span className="font-bold tracking-tight text-sm text-stone-900 dark:text-stone-100 hidden min-[540px]:inline">
              {t.brand}
            </span>
          </div>

          <div className="h-4 w-px bg-stone-200 dark:bg-stone-800 hidden min-[540px]:block" />

          {/* Segmented Navigation */}
          <nav className="flex items-center h-8 bg-stone-100 dark:bg-stone-900 p-0.5 rounded-lg border border-stone-200/80 dark:border-stone-800 gap-0.5">
            <button
              type="button"
              onClick={() => setActiveTab('calculator')}
              className={`flex items-center gap-1.5 h-full px-2.5 sm:px-3 rounded-md text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
                activeTab === 'calculator'
                  ? 'bg-petrol-600 dark:bg-petrol-500 text-white shadow-sm'
                  : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200'
              }`}
            >
              <Calculator className="w-3.5 h-3.5" />
              <span>{t.navCalculator}</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('framedata')}
              className={`flex items-center gap-1.5 h-full px-2.5 sm:px-3 rounded-md text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
                activeTab === 'framedata'
                  ? 'bg-petrol-600 dark:bg-petrol-500 text-white shadow-sm'
                  : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200'
              }`}
            >
              <Database className="w-3.5 h-3.5" />
              <span>{t.navFramedData}</span>
            </button>
          </nav>
        </div>

        {/* Right: Character Selector, Mobility Telemetry, Locale & Theme */}
        <div className="flex items-center gap-2">
          <CharacterSelector
            selectedCharacterId={selectedCharacterId}
            onSelectCharacter={onSelectCharacter}
          />

          <div className="hidden lg:flex items-center gap-2 h-8 px-2.5 rounded-lg bg-stone-50 dark:bg-stone-900/90 border border-stone-200/80 dark:border-stone-800 text-[11px] text-stone-500 dark:text-stone-400 shrink-0 tabular-nums">
            <span className="w-1.5 h-1.5 rounded-full bg-petrol-500" />
            <span>
              {t.dash}{' '}
              <strong className="font-mono font-semibold text-stone-900 dark:text-stone-100">
                {currentCharacter.dashFrames}f
              </strong>
            </span>
            <span className="text-stone-300 dark:text-stone-700">·</span>
            <span>
              {t.backdash}{' '}
              <strong className="font-mono font-semibold text-stone-900 dark:text-stone-100">
                {currentCharacter.backdashFrames}f
              </strong>
            </span>
          </div>

          <button
            type="button"
            onClick={toggleLang}
            className="flex items-center gap-1 h-8 px-2.5 rounded-lg bg-white hover:bg-stone-50 dark:bg-stone-900 dark:hover:bg-stone-800 text-stone-700 dark:text-stone-300 border border-stone-200 dark:border-stone-800 text-xs font-medium transition-colors shrink-0 cursor-pointer"
            title={t.switchLangTitle}
          >
            <Languages className="w-3.5 h-3.5 text-petrol-600 dark:text-petrol-400" />
            <span className="font-mono font-semibold">{lang === 'zh' ? '中' : 'EN'}</span>
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            className="flex items-center justify-center gap-1.5 h-8 px-2.5 rounded-lg bg-white hover:bg-stone-50 dark:bg-stone-900 dark:hover:bg-stone-800 text-stone-700 dark:text-stone-300 border border-stone-200 dark:border-stone-800 text-xs font-medium transition-colors shrink-0 cursor-pointer"
            title={theme === 'dark' ? t.switchToLight : t.switchToDark}
          >
            {theme === 'dark' ? (
              <>
                <Sun className="w-3.5 h-3.5 text-ochre-300" />
                <span className="hidden sm:inline">{t.themeLight}</span>
              </>
            ) : (
              <>
                <Moon className="w-3.5 h-3.5 text-petrol-600" />
                <span className="hidden sm:inline">{t.themeDark}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Knockdown Context Bar (Calculator Mode) */}
      {activeTab === 'calculator' && (
        <div className="border-t border-stone-200/80 dark:border-stone-800/80 bg-[#f8f8f6]/95 dark:bg-[#13161b]/95">
          <div className="max-w-6xl mx-auto px-3 sm:px-6 lg:px-8 py-2 flex flex-wrap items-center gap-2.5 sm:gap-3.5">
            {/* Knockdown Preset Selector */}
            <div className="flex items-center gap-2 min-w-0 flex-1 sm:flex-initial sm:w-72 md:w-80">
              <span className="text-xs font-semibold text-stone-600 dark:text-stone-400 whitespace-nowrap shrink-0">
                {t.kdStarter}
              </span>
              <select
                value={selectedKdId || ''}
                onChange={(e) => {
                  const newId = e.target.value;
                  if (newId) onSelectKd(newId);
                }}
                aria-label={t.kdStarter}
                className="w-full h-8 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 hover:border-petrol-300 dark:hover:border-petrol-600 rounded-lg px-2.5 text-xs sm:text-[13px] font-medium text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-petrol-500/20 focus:border-petrol-500 cursor-pointer truncate transition-colors"
              >
                {!selectedKdId && (
                  <option value="" disabled className="text-stone-400 italic">
                    {t.kdCustomOption(currentKdAdv)}
                  </option>
                )}
                {currentCharacter.knockdowns.map((kd) => (
                  <option key={kd.id} value={kd.id} className="bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100">
                    {getKdOptionLabel(kd, lang)}
                  </option>
                ))}
              </select>
            </div>

            {/* Frame Advantage Slider */}
            <div className="flex items-center gap-2.5 flex-1 min-w-[180px]">
              <span className="text-xs font-semibold text-stone-600 dark:text-stone-400 whitespace-nowrap shrink-0 hidden md:inline">
                {t.kdAdvLabel}
              </span>
              <div className="flex-1 h-8 px-3 rounded-lg bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 flex items-center">
                <input
                  type="range"
                  min="1"
                  max={maxKdSliderVal}
                  value={currentKdAdv}
                  aria-label={t.kdAdvLabel}
                  onChange={(e) => onChangeKdAdv(Number(e.target.value))}
                  className="w-full sf-range sf-range-accent"
                />
              </div>
              <span className="h-8 flex items-center justify-center font-mono tabular-nums text-carmine-700 dark:text-carmine-300 bg-carmine-50 dark:bg-carmine-500/15 border border-carmine-200 dark:border-carmine-500/30 px-2.5 rounded-lg font-bold text-xs sm:text-sm whitespace-nowrap shrink-0 min-w-[58px]">
                +{currentKdAdv}f
              </span>
            </div>

            {/* Reset Button */}
            <button
              type="button"
              onClick={onResetKills}
              className="flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-white hover:bg-stone-100 dark:bg-stone-900 dark:hover:bg-stone-800 text-xs font-medium border border-stone-200 dark:border-stone-700 text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-white transition-colors shrink-0 cursor-pointer"
              title={t.resetKillsTitle}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t.resetKills}</span>
            </button>
          </div>
        </div>
      )}
    </header>
  );
};
