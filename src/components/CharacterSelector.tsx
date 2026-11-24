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
      {/* Header Trigger Button */}
      <button
        type="button"
        onClick={handleOpen}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        className="group relative flex items-center gap-2 h-8 pl-1 pr-2.5 rounded-lg bg-white hover:bg-petrol-50/60 dark:bg-stone-900 dark:hover:bg-stone-800 border border-stone-200 dark:border-stone-700 hover:border-petrol-300 dark:hover:border-petrol-500/70 transition-colors cursor-pointer shrink-0"
        title={t.charClickToSwitch}
      >
        <div className="relative w-6 h-6 rounded-md overflow-hidden bg-stone-100 dark:bg-stone-800 border border-stone-200/80 dark:border-stone-700/80 shrink-0">
          <img
            src={`${import.meta.env.BASE_URL}portraits/${currentCharacter.id}.png`}
            alt={getCharDisplayName(currentCharacter, lang)}
            className="w-full h-full object-cover object-top scale-110"
          />
        </div>
        <span className="text-xs font-semibold text-stone-900 dark:text-stone-100 truncate max-w-[92px] sm:max-w-[116px]">
          {getCharDisplayName(currentCharacter, lang)}
        </span>
        <ChevronDown className="w-3.5 h-3.5 text-stone-400 group-hover:text-petrol-600 dark:group-hover:text-petrol-400 transition-colors shrink-0" />
      </button>

      {/* Character Select Modal */}
      {isOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-4 bg-stone-950/65 backdrop-blur-sm"
            onClick={() => setIsOpen(false)}
            role="dialog"
            aria-modal="true"
            aria-label={t.charSelectTitle}
          >
            <div
              className="relative w-full max-w-[860px] rounded-xl overflow-hidden bg-white dark:bg-[#15181d] border border-stone-200 dark:border-stone-800 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="p-4 space-y-3.5">
                {/* Modal Toolbar */}
                <div className="flex flex-wrap items-center justify-between gap-2.5 pb-3 border-b border-stone-200 dark:border-stone-800">
                  <div className="flex items-center gap-2">
                    <h2 className="text-sm font-bold tracking-tight text-stone-900 dark:text-stone-100">
                      {t.charSelectTitle}
                    </h2>
                    <span className="px-1.5 py-0.5 rounded-md bg-petrol-50 dark:bg-petrol-500/15 text-[11px] font-mono tabular-nums font-semibold text-petrol-700 dark:text-petrol-300">
                      {filteredCharacters.length}/{ALL_CHARACTERS.length}
                    </span>
                  </div>

                  {/* Season Filter Segmented Control */}
                  <div className="flex items-center gap-0.5 bg-stone-100 dark:bg-stone-900 p-0.5 rounded-lg border border-stone-200/80 dark:border-stone-800">
                    {rosterFilters.map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setRosterFilter(f.id)}
                        className={`px-2 py-1 rounded-md text-[11px] font-semibold transition-all cursor-pointer ${
                          rosterFilter === f.id
                            ? 'bg-petrol-600 dark:bg-petrol-500 text-white shadow-sm'
                            : 'text-stone-500 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>

                  {/* Search + Close */}
                  <div className="flex items-center gap-1.5">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        ref={searchInputRef}
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        onKeyDown={handleSearchKeyDown}
                        placeholder={t.charSearchPlaceholder}
                        className="w-36 sm:w-44 h-7 pl-7 pr-6 rounded-lg bg-stone-50 dark:bg-stone-900 border border-stone-200 dark:border-stone-700 text-xs text-stone-900 dark:text-stone-100 placeholder:text-stone-400 dark:placeholder:text-stone-500 focus:outline-none focus:border-petrol-500"
                      />
                      {searchQuery && (
                        <button
                          type="button"
                          onClick={() => setSearchQuery('')}
                          className="absolute right-1.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 cursor-pointer"
                          aria-label={t.charClearSearch}
                        >
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsOpen(false)}
                      className="w-7 h-7 rounded-lg flex items-center justify-center bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700 text-stone-500 dark:text-stone-400 hover:text-stone-900 dark:hover:text-white border border-stone-200 dark:border-stone-700 transition-colors cursor-pointer"
                      aria-label={t.charClose}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* 4-Column Character Grid */}
                {filteredCharacters.length === 0 ? (
                  <div className="py-12 text-center text-xs text-stone-500 dark:text-stone-400">
                    {t.charEmptySearch(searchQuery)}
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 max-h-[68vh] overflow-y-auto pr-1 sf6-roster-scroll">
                    {filteredCharacters.map((char) => {
                      const isSelected = char.id === selectedCharacterId;
                      return (
                        <button
                          key={char.id}
                          type="button"
                          onClick={() => handleSelect(char.id)}
                          className={`group relative h-[56px] rounded-lg overflow-hidden text-left transition-all duration-150 cursor-pointer focus:outline-none ${
                            isSelected
                              ? 'bg-petrol-50 dark:bg-petrol-900/60 border border-petrol-600 dark:border-petrol-400 shadow-sm'
                              : 'bg-stone-50/90 hover:bg-white dark:bg-stone-900/75 dark:hover:bg-stone-800/90 border border-stone-200/90 hover:border-petrol-300 dark:border-stone-800 dark:hover:border-petrol-600/60'
                          }`}
                        >
                          <span
                            className={`absolute left-0 top-0 bottom-0 w-[3px] z-20 transition-opacity ${
                              isSelected
                                ? 'bg-petrol-600 dark:bg-petrol-400 opacity-100'
                                : 'bg-petrol-400 opacity-0 group-hover:opacity-100'
                            }`}
                            aria-hidden="true"
                          />

                          <div className="relative z-10 h-full flex flex-col justify-center pl-3 pr-[66px]">
                            <span
                              className={`text-[13px] font-bold leading-tight truncate ${
                                isSelected
                                  ? 'text-petrol-900 dark:text-white'
                                  : 'text-stone-900 dark:text-stone-100'
                              }`}
                            >
                              {getCharDisplayName(char, lang)}
                            </span>
                            <div className="flex items-center gap-1 mt-0.5 min-w-0">
                              <span
                                className={`text-[10px] font-mono tabular-nums ${
                                  isSelected
                                    ? 'text-petrol-700 dark:text-petrol-300 font-semibold'
                                    : 'text-stone-500 dark:text-stone-400'
                                }`}
                              >
                                {t.dash} {char.dashFrames}f
                              </span>
                            </div>
                          </div>

                          <div className="pointer-events-none absolute right-0 top-0 bottom-0 w-[64px] flex items-end justify-end overflow-hidden">
                            <img
                              src={`${import.meta.env.BASE_URL}portraits/${char.id}.png`}
                              alt=""
                              loading="lazy"
                              className={`h-[60px] w-[64px] object-cover object-top transition-transform duration-200 ${
                                isSelected
                                  ? 'scale-105'
                                  : 'scale-100 group-hover:scale-105'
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
