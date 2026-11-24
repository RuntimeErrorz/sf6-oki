import React, { useState } from 'react';
import { CharacterId, FrameKillAction } from './types';
import { ALL_CHARACTERS, CHARACTER_MAP } from './data/characters';
import { Header } from './components/Header';
import { OkiCalculator } from './components/calculator/OkiCalculator';
import { FrameDataExplorer } from './components/framedata/FrameDataExplorer';
import { ThemeProvider } from './context/ThemeContext';
import { LanguageProvider } from './context/LanguageContext';

export function AppContent() {
  const [activeTab, setActiveTab] = useState<'calculator' | 'framedata'>('calculator');
  const [selectedCharacterId, setSelectedCharacterId] = useState<CharacterId>('luke');

  const currentCharacter = CHARACTER_MAP[selectedCharacterId] || ALL_CHARACTERS[0];

  const [selectedKdId, setSelectedKdId] = useState<string>(
    currentCharacter.knockdowns[0]?.id || ''
  );
  const [currentKdAdv, setCurrentKdAdv] = useState<number>(
    currentCharacter.knockdowns[0]?.adv || 28
  );
  const [customFrameKills, setCustomFrameKills] = useState<FrameKillAction[]>([]);
  const [hasLoadedSolution, setHasLoadedSolution] = useState<boolean>(false);

  const handleSelectCharacter = (id: CharacterId) => {
    const nextChar = CHARACTER_MAP[id] || ALL_CHARACTERS[0];
    setSelectedCharacterId(id);
    setSelectedKdId(nextChar.knockdowns[0]?.id || '');
    setCurrentKdAdv(nextChar.knockdowns[0]?.adv || 28);
    setCustomFrameKills([]);
    setHasLoadedSolution(false);
  };

  const handleSelectKd = (kdId: string) => {
    setSelectedKdId(kdId);
    const found = currentCharacter.knockdowns.find((k) => k.id === kdId);
    if (found) setCurrentKdAdv(found.adv);
    setCustomFrameKills([]);
    setHasLoadedSolution(false);
  };

  const handleChangeKdAdv = (adv: number) => {
    setCurrentKdAdv(adv);
    setSelectedKdId('');
    setCustomFrameKills([]);
    setHasLoadedSolution(false);
  };

  const handleResetKills = () => {
    setCustomFrameKills([]);
    setHasLoadedSolution(false);
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#08090d] text-slate-900 dark:text-slate-100 flex flex-col bg-grid-pattern selection:bg-rose-500 selection:text-white transition-colors duration-200">
      {/* Top Header & Navigation (with integrated Knockdown Bar in Calculator mode) */}
      <Header
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        selectedCharacterId={selectedCharacterId}
        onSelectCharacter={handleSelectCharacter}
        selectedKdId={selectedKdId}
        currentKdAdv={currentKdAdv}
        onSelectKd={handleSelectKd}
        onChangeKdAdv={handleChangeKdAdv}
        onResetKills={handleResetKills}
      />

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 lg:px-8 py-3">
        {activeTab === 'calculator' && (
          <OkiCalculator
            key={currentCharacter.id}
            character={currentCharacter}
            selectedKdId={selectedKdId}
            currentKdAdv={currentKdAdv}
            customFrameKills={customFrameKills}
            setCustomFrameKills={setCustomFrameKills}
            hasLoadedSolution={hasLoadedSolution}
            setHasLoadedSolution={setHasLoadedSolution}
          />
        )}

        {activeTab === 'framedata' && (
          <FrameDataExplorer
            character={currentCharacter}
          />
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
