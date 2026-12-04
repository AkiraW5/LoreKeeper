import React, { useEffect, useState } from 'react';
import TitleBar from './components/TitleBar';
import Sidebar from './components/Sidebar';
import UpdateToast from './components/UpdateToast';
import AchievementToast from './components/AchievementToast';
import Splash from './components/Splash';
import Dock from './components/Dock';
import AeroSprite from './components/aero/Sprite';
import { checkAchievements } from './lib/achievements';
import Dashboard from './pages/Dashboard';
import InProgressPage from './pages/InProgress';
import StatisticsPage from './pages/Statistics';
import RadarPage from './pages/Radar';
import ChallengePage from './pages/Challenge';
import CompletedGamesPage from './pages/CompletedGames';
import GameBacklogPage from './pages/GameBacklog';
import GameSeriesPage from './pages/GameSeries';
import MoviesPage from './pages/Movies';
import TvShowsPage from './pages/TvShows';
import AnimePage from './pages/Anime';
import MangaPage from './pages/MangaPage';
import BooksPage from './pages/BooksPage';
import MissionsPage from './pages/Missions';
import AchievementsPage from './pages/Achievements';
import SettingsPage from './pages/Settings';
import { MediaSection } from './types';

export default function App() {
  const [activeSection, setActiveSection] = useState<MediaSection>('dashboard');

  // Checa conquistas ao abrir e logo depois de qualquer mudança nos dados (agrupa salvamentos em sequência)
  useEffect(() => {
    const check = () => checkAchievements().catch(err => console.error('Erro ao verificar conquistas:', err));
    check();
    let timer: ReturnType<typeof setTimeout>;
    const off = window.api.db.onChange(() => {
      clearTimeout(timer);
      timer = setTimeout(check, 600);
    });
    return () => { off(); clearTimeout(timer); };
  }, []);

  function renderContent() {
    switch (activeSection) {
      case 'dashboard': return <Dashboard />;
      case 'in-progress': return <InProgressPage />;
      case 'games-completed': return <CompletedGamesPage />;
      case 'games-backlog': return <GameBacklogPage />;
      case 'games-series': return <GameSeriesPage />;
      case 'movies': return <MoviesPage />;
      case 'tv-shows': return <TvShowsPage />;
      case 'anime': return <AnimePage />;
      case 'manga': return <MangaPage />;
      case 'books': return <BooksPage />;
      case 'missions': return <MissionsPage />;
      case 'challenge': return <ChallengePage />;
      case 'radar': return <RadarPage />;
      case 'statistics': return <StatisticsPage />;
      case 'achievements': return <AchievementsPage />;
      case 'settings': return <SettingsPage />;
      default: return <Dashboard />;
    }
  }

  return (
    <div className="aero h-screen flex flex-col font-sans">
      <AeroSprite />
      <TitleBar />
      <div className="flex flex-1 overflow-hidden">
        <Sidebar activeSection={activeSection} onSectionChange={setActiveSection} />
        <main className="aero-main flex-1 overflow-hidden">
          <div className="floor" aria-hidden="true"><i /></div>
          {/* A chave remonta a tela ao navegar: as janelas abrem em cascata (movimento só por ação) */}
          <div key={activeSection} className="page-enter h-full">
            {renderContent()}
          </div>
        </main>
      </div>
      <Dock />
      <UpdateToast />
      <AchievementToast onOpen={() => setActiveSection('achievements')} />
      <Splash />
    </div>
  );
}
