import { useState, useRef } from 'react';
import { CharacterId, CharacterProfile, FrameKillAction } from './types';
import { DEFAULT_CHARACTER, getCachedCharacterProfile, loadCharacterProfile } from './data/characters';
import { Header } from './components/Header';
import { OkiCalculator } from './components/calculator/OkiCalculator';
import { FrameDataExplorer } from './components/framedata/FrameDataExplorer';
import { ThemeProvider } from './context/ThemeContext';
import { LanguageProvider } from './context/LanguageContext';

export function AppContent() {
  const [activeTab, setActiveTab] = useState<'calculator' | 'framedata'>('calculator');
  const [currentCharacter, setCurrentCharacter] = useState<CharacterProfile>(DEFAULT_CHARACTER);
  const [selectedKdId, setSelectedKdId] = useState<string>(
    DEFAULT_CHARACTER.knockdowns[0]?.id || ''
  );
  const [currentKdAdv, setCurrentKdAdv] = useState<number>(
    DEFAULT_CHARACTER.knockdowns[0]?.adv || 28
  );
  const [customFrameKills, setCustomFrameKills] = useState<FrameKillAction[]>([]);
  const [loadedSolutionId, setLoadedSolutionId] = useState<string | null>(null);
  const loadSeqRef = useRef(0);

  const applyCharacter = (nextChar: CharacterProfile) => {
    setCurrentCharacter(nextChar);
    setSelectedKdId(nextChar.knockdowns[0]?.id || '');
    setCurrentKdAdv(nextChar.knockdowns[0]?.adv || 28);
    setCustomFrameKills([]);
    setLoadedSolutionId(null);
  };

  const handleSelectCharacter = (id: CharacterId) => {
    const cached = getCachedCharacterProfile(id);
    if (cached) {
      loadSeqRef.current += 1;
      applyCharacter(cached);
      return;
    }
    const seq = ++loadSeqRef.current;
    loadCharacterProfile(id).then((loaded) => {
      if (seq === loadSeqRef.current) {
        applyCharacter(loaded);
      }
    });
  };

  const handleSelectKd = (kdId: string) => {
    setSelectedKdId(kdId);
    const found = currentCharacter.knockdowns.find((k) => k.id === kdId);
    if (found) setCurrentKdAdv(found.adv);
    setCustomFrameKills([]);
    setLoadedSolutionId(null);
  };

  const handleChangeKdAdv = (adv: number) => {
    setCurrentKdAdv(adv);
    setSelectedKdId('');
    setCustomFrameKills([]);
    setLoadedSolutionId(null);
  };

  const handleResetKills = () => {
    setCustomFrameKills([]);
    setLoadedSolutionId(null);
  };

  return (
    <div className="min-h-screen bg-[#f5f5f3] dark:bg-[#0e1013] text-stone-900 dark:text-stone-100 flex flex-col transition-colors duration-200">
      <Header
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        currentCharacter={currentCharacter}
        onSelectCharacter={handleSelectCharacter}
        selectedKdId={selectedKdId}
        currentKdAdv={currentKdAdv}
        onSelectKd={handleSelectKd}
        onChangeKdAdv={handleChangeKdAdv}
        onResetKills={handleResetKills}
      />

      <main className="flex-1 max-w-6xl w-full mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-5">
        {activeTab === 'calculator' && (
          <OkiCalculator
            key={currentCharacter.id}
            character={currentCharacter}
            selectedKdId={selectedKdId}
            currentKdAdv={currentKdAdv}
            customFrameKills={customFrameKills}
            setCustomFrameKills={setCustomFrameKills}
            loadedSolutionId={loadedSolutionId}
            setLoadedSolutionId={setLoadedSolutionId}
          />
        )}

        {activeTab === 'framedata' && (
          <FrameDataExplorer key={currentCharacter.id} character={currentCharacter} />
        )}
      </main>
    </div>
  );
}

export function App() {
  return (
    <ThemeProvider>
      <LanguageProvider>
        <AppContent />
      </LanguageProvider>
    </ThemeProvider>
  );
}

export default App;
