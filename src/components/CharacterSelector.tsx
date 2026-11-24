import React, { useState, useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Search, X } from 'lucide-react';
import { ALL_CHARACTERS } from '../data/characters';
import { CharacterId, CharacterProfile } from '../types';
import { useLanguage } from '../context/languageCore';
import { UI_TEXT, getCharDisplayName } from '../i18n/translations';

interface CharacterSelectorProps {
  selectedCharacterId: CharacterId;
  onSelectCharacter: (id: CharacterId) => void;
}

type RosterFilter = 'all' | 'base' | 'y1' | 'y2' | 'y3' | 'y4';

function getCharacterPool(filter: RosterFilter): CharacterProfile[] {
  switch (filter) {
    case 'base':
      return ALL_CHARACTERS.slice(0, 18);
    case 'y1':
      return ALL_CHARACTERS.slice(18, 22);
    case 'y2':
      return ALL_CHARACTERS.slice(22, 26);
    case 'y3':
      return ALL_CHARACTERS.slice(26, 30);
    case 'y4':
      return ALL_CHARACTERS.slice(30);
    default:
      return ALL_CHARACTERS;
  }
}

export const CharacterSelector: React.FC<CharacterSelectorProps> = ({
  selectedCharacterId,
  onSelectCharacter,
}) => {
  const { lang } = useLanguage();
  const t = UI_TEXT[lang];
  const [isOpen, setIsOpen] = useState(false);
  const [rosterFilter, setRosterFilter] = useState<RosterFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const searchInputRef = useRef<HTMLInputElement>(null);

  const rosterFilters: Array<{ id: RosterFilter; label: string }> = [
    { id: 'all', label: t.rosterAll },
    { id: 'base', label: t.rosterBase },
    { id: 'y1', label: 'Y1' },
    { id: 'y2', label: 'Y2' },
    { id: 'y3', label: 'Y3' },
    { id: 'y4', label: 'Y4' },
  ];

  const currentCharacter =
    ALL_CHARACTERS.find((c) => c.id === selectedCharacterId) || ALL_CHARACTERS[0];

  const filteredCharacters = useMemo(() => {
    const pool = getCharacterPool(rosterFilter);
    const q = searchQuery.trim().toLowerCase();
    if (!q) return pool;
    return pool.filter(
      (c) =>
        c.nameZh.toLowerCase().includes(q) ||
        c.name.toLowerCase().includes(q) ||
        c.id.toLowerCase().includes(q)
    );
  }, [rosterFilter, searchQuery]);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen]);

  const handleOpen = () => {
    setSearchQuery('');
    setRosterFilter('all');
    setIsOpen(true);
  };

  const handleSelect = (id: CharacterId) => {
    onSelectCharacter(id);
    setIsOpen(false);
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && filteredCharacters.length > 0) {
      e.preventDefault();
      handleSelect(filteredCharacters[0].id);
    }
  };

  return (
    <>
      {/* Compact Header Trigger Button */}
      <button
        type="button"
        onClick={handleOpen}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        className="group relative flex items-center gap-2 h-9 pl-1.5 pr-2.5 rounded-xl bg-slate-100 hover:bg-slate-200/80 dark:bg-[#111c2e] dark:hover:bg-[#17263f] border border-slate-300 dark:border-[#2a4060] hover:border-blue-500/70 dark:hover:border-blue-400/70 transition-all shadow-sm cursor-pointer shrink-0"
        title={t.charClickToSwitch}
      >
        <div className="relative w-7 h-7 rounded-lg overflow-hidden bg-slate-200 dark:bg-[#0b1423] border border-slate-300/80 dark:border-slate-700/80 shrink-0">
          <img
            src={`${import.meta.env.BASE_URL}portraits/${currentCharacter.id}.png`}
            alt={getCharDisplayName(currentCharacter, lang)}
            className="w-full h-full object-cover object-top scale-110 group-hover:scale-115 transition-transform"
          />
        </div>
        <span className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white truncate max-w-[96px] sm:max-w-[120px]">
          {getCharDisplayName(currentCharacter, lang)}
        </span>
        <ChevronDown className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 group-hover:text-blue-500 dark:group-hover:text-blue-400 transition-colors shrink-0" />
      </button>

      {/* SF6-Inspired Compact Character Select Modal */}
      {isOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center p-2.5 sm:p-4 bg-slate-950/75 backdrop-blur-sm animate-in fade-in duration-150"
            onClick={() => setIsOpen(false)}
            role="dialog"
            aria-modal="true"
            aria-label={t.charSelectTitle}
          >
            <div
              className="relative w-full max-w-[880px] rounded-xl overflow-hidden bg-white dark:bg-[#0b1930] border border-slate-300 dark:border-[#2a4a75]/80 shadow-2xl dark:shadow-[0_24px_70px_rgba(0,0,0,0.8)]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="p-3 sm:p-4 space-y-2.5">
                {/* Compact Header Toolbar */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <h2 className="text-sm sm:text-base font-black tracking-wide text-slate-900 dark:text-white">
                      {t.charSelectTitle}
                    </h2>
                    <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-[#132948] border border-slate-200 dark:border-[#2b4d7a] text-[10px] font-mono font-bold text-slate-600 dark:text-sky-300">
                      {filteredCharacters.length}/{ALL_CHARACTERS.length}
                    </span>
                  </div>

                  {/* Compact Season Filter Pills */}
                  <div className="flex items-center gap-1 bg-slate-100 dark:bg-[#081224] p-0.5 rounded-lg border border-slate-200 dark:border-[#1e3759]">
                    {rosterFilters.map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setRosterFilter(f.id)}
                        className={`px-2 py-1 rounded-md text-[11px] font-bold transition-all cursor-pointer ${
                          rosterFilter === f.id
                            ? 'bg-blue-600 text-white shadow-sm'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>

                  {/* Compact Search + Close */}
                  <div className="flex items-center gap-1.5">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        ref={searchInputRef}
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        onKeyDown={handleSearchKeyDown}
                        placeholder={t.charSearchPlaceholder}
                        className="w-32 sm:w-40 h-7 pl-7 pr-6 rounded-lg bg-slate-100 dark:bg-[#081224] border border-slate-300 dark:border-[#244168] text-xs text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                      />
                      {searchQuery && (
                        <button
                          type="button"
                          onClick={() => setSearchQuery('')}
                          className="absolute right-1.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-white"
                          aria-label={t.charClearSearch}
                        >
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsOpen(false)}
                      className="w-7 h-7 rounded-lg flex items-center justify-center bg-slate-100 hover:bg-slate-200 dark:bg-[#132948] dark:hover:bg-[#1c3963] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-[#2a4a75] transition-colors cursor-pointer"
                      aria-label={t.charClose}
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Signature SF6 Thin Horizontal Divider with Square End-Caps */}
                <div className="flex items-center gap-1.5">
                  <span className="w-1 h-1 bg-slate-400 dark:bg-sky-300/70 shrink-0" />
                  <div className="h-[1px] flex-1 bg-slate-300/90 dark:bg-sky-300/25" />
                  <span className="w-1 h-1 bg-slate-400 dark:bg-sky-300/70 shrink-0" />
                </div>

                {/* Compact 4-Column SF6 Character Card Grid */}
                {filteredCharacters.length === 0 ? (
                  <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                    {t.charEmptySearch(searchQuery)}
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 max-h-[70vh] overflow-y-auto pr-1.5 sf6-roster-scroll">
                    {filteredCharacters.map((char) => {
                      const isSelected = char.id === selectedCharacterId;
                      return (
                        <button
                          key={char.id}
                          type="button"
                          onClick={() => handleSelect(char.id)}
                          className={`group relative h-[54px] sm:h-[58px] rounded-[6px] overflow-hidden text-left transition-all duration-150 cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                            isSelected
                              ? 'bg-gradient-to-r from-white via-[#f3f7ff] to-[#e4eeff] sf6-char-selected-sheen border border-blue-500 dark:border-white/90 shadow-md shadow-blue-500/20'
                              : 'bg-slate-100/90 hover:bg-white dark:bg-[#152438]/90 dark:hover:bg-[#1d324f] border border-slate-200/90 hover:border-blue-400 dark:border-[#2c4362]/85 dark:hover:border-sky-400/80'
                          }`}
                        >
                          <span
                            className={`absolute left-0 top-0 bottom-0 w-[4px] transition-opacity duration-150 ${
                              isSelected
                                ? 'bg-[#2563eb] opacity-100'
                                : 'bg-[#3b82f6] opacity-0 group-hover:opacity-100'
                            }`}
                          />

                          {isSelected && (
                            <span
                              className="absolute left-0 top-0 w-0 h-0 border-t-[13px] border-t-[#facc15] border-r-[13px] border-r-transparent z-20"
                              aria-hidden="true"
                            />
                          )}

                          <div className="relative z-10 h-full flex flex-col justify-center pl-3 pr-[66px] sm:pr-[70px]">
                            <span
                              className={`text-[13px] sm:text-sm font-black leading-tight truncate ${
                                isSelected
                                  ? 'text-slate-950'
                                  : 'text-slate-800 dark:text-slate-100 group-hover:text-slate-950 dark:group-hover:text-white'
                              }`}
                            >
                              {getCharDisplayName(char, lang)}
                            </span>
                            <div className="flex items-center gap-1.5 mt-0.5 min-w-0">
                              <span
                                className={`text-[10px] font-mono px-1 rounded shrink-0 ${
                                  isSelected
                                    ? 'bg-blue-600/15 text-blue-800 font-bold'
                                    : 'bg-slate-200/80 dark:bg-slate-900/70 text-slate-600 dark:text-slate-400'
                                }`}
                              >
                                {t.dash} {char.dashFrames}f
                              </span>
                            </div>
                          </div>

                          <div className="pointer-events-none absolute right-0 top-0 bottom-0 w-[64px] sm:w-[68px] flex items-end justify-end overflow-hidden">
                            <img
                              src={`${import.meta.env.BASE_URL}portraits/${char.id}.png`}
                              alt=""
                              loading="lazy"
                              className={`h-[58px] sm:h-[62px] w-[64px] sm:w-[68px] object-cover object-top transition-transform duration-200 ${
                                isSelected
                                  ? 'scale-105'
                                  : 'scale-100 group-hover:scale-110'
                              }`}
                            />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
};
