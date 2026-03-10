
import React, { useState, useRef, useEffect } from 'react';
import type { Tab, AppSettings } from '../types';
import { useAuth } from '../context/AuthContext';
import { AuroraLogo } from './icons/AuroraLogo';
import { ChatIcon } from './icons/ChatIcon';
import { ImageIcon } from './icons/ImageIcon';
import { VideoIcon } from './icons/VideoIcon';
import { MenuIcon } from './icons/MenuIcon';
import { LiveIcon } from '../LiveIcon';
import { TtsIcon } from './icons/TtsIcon';
import { GeneralIcon } from './icons/GeneralIcon';
import { TranscribeIcon } from './icons/TranscribeIcon';
import { ChevronDownIcon } from './icons/ChevronDownIcon';
import { ThreeDIcon } from './icons/ThreeDIcon';
import { AllInOneIcon } from './icons/AllInOneIcon';
import { AnalyzeIcon } from './icons/AnalyzeIcon';
import { StudyIcon } from './icons/StudyIcon';
import { ThinkingIcon } from './icons/ThinkingIcon';
import { QuickResponseIcon } from './icons/QuickResponseIcon';
import { CodeIcon } from './icons/CodeIcon';
import { BuildIcon } from './icons/BuildIcon';
import { ControllerIcon } from './icons/ControllerIcon';
import { WaveIcon } from './icons/WaveIcon';
import { FileAudioIcon } from './icons/FileAudioIcon';
import { AdventureIcon } from './icons/AdventureIcon';
import { SocialIcon } from './icons/SocialIcon';
import { SparklesIcon } from './icons/SparklesIcon';
import { PodcastIcon } from './icons/PodcastIcon';
import { CanvasIcon } from './icons/CanvasIcon';
import { ComparatorIcon } from './icons/ComparatorIcon';
import { QuizIcon } from './icons/QuizIcon';
import { FilmIcon } from './icons/FilmIcon';
import { TranslateIcon } from './icons/TranslateIcon';
import { NewsIcon } from './icons/NewsIcon';
import { RecipeIcon } from './icons/RecipeIcon';
import { DreamIcon } from './icons/DreamIcon';
import { LogOutIcon } from './icons/LogOutIcon';


interface HeaderProps {
  activeTab: Tab;
  setActiveTab: (tab: Tab) => void;
  onMenuClick: () => void;
  settings?: AppSettings;
}

const Header: React.FC<HeaderProps> = ({ activeTab, setActiveTab, onMenuClick, settings }) => {
  const { user, logout } = useAuth();
  const [isMoreMenuOpen, setMoreMenuOpen] = useState(false);
  const [isUserMenuOpen, setUserMenuOpen] = useState(false);
  const moreMenuRef = useRef<HTMLDivElement>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const [visibleCount, setVisibleCount] = useState(2);
  
  const tabs: { id: Tab; icon: React.ReactElement<{ className?: string }>; label: string }[] = [
    { id: 'all-in-one', icon: <AllInOneIcon />, label: 'All-in-One' },
    { id: 'chat', icon: <ChatIcon />, label: 'Chat' },
    { id: 'image', icon: <ImageIcon />, label: 'Images' },
    { id: 'news', icon: <NewsIcon />, label: 'News' },
    { id: 'recipe', icon: <RecipeIcon />, label: 'Chef' },
    { id: 'dream', icon: <DreamIcon />, label: 'Dream' },
    { id: 'translate', icon: <TranslateIcon />, label: 'Translate' },
    { id: 'animate', icon: <FilmIcon />, label: 'Animate' },
    { id: 'quiz', icon: <QuizIcon />, label: 'Quiz' },
    { id: 'comparator', icon: <ComparatorIcon />, label: 'Arena' },
    { id: 'canvas', icon: <CanvasIcon />, label: 'Canvas' },
    { id: 'podcast', icon: <PodcastIcon />, label: 'Podcast' },
    { id: 'adventure', icon: <AdventureIcon />, label: 'Adventure' },
    { id: 'social', icon: <SocialIcon />, label: 'Social' },
    { id: 'prompt', icon: <SparklesIcon />, label: 'Prompt' },
    { id: 'build', icon: <BuildIcon />, label: 'Build' },
    { id: 'device', icon: <ControllerIcon />, label: 'Controller' },
    { id: 'voice-changer', icon: <WaveIcon />, label: 'Voice Changer' },
    { id: 'speech-text', icon: <FileAudioIcon />, label: 'Speech to Text' },
    { id: 'code', icon: <CodeIcon />, label: 'Code' },
    { id: 'thinking', icon: <ThinkingIcon />, label: 'Thinking' },
    { id: 'quick-response', icon: <QuickResponseIcon />, label: 'Quick' },
    { id: 'analyze', icon: <AnalyzeIcon />, label: 'Analyze' },
    { id: 'study', icon: <StudyIcon />, label: 'Study' },
    { id: 'transcribe', icon: <TranscribeIcon />, label: 'Transcribe' },
    { id: 'video', icon: <VideoIcon />, label: 'Videos' },
    { id: '3d', icon: <ThreeDIcon />, label: '3D' },
    { id: 'live', icon: <LiveIcon />, label: 'Live' },
    { id: 'tts', icon: <TtsIcon />, label: 'Text to Speech' },
    { id: 'general', icon: <GeneralIcon />, label: 'General' },
  ];

  useEffect(() => {
    const updateVisibleCount = () => {
        const width = window.innerWidth;
        if (width < 450) {
            setVisibleCount(1);
        } else if (width < 640) {
            setVisibleCount(1); 
        } else if (width < 1024) {
            setVisibleCount(2); 
        } else {
            setVisibleCount(6); 
        }
    };
    updateVisibleCount();
    window.addEventListener('resize', updateVisibleCount);
    return () => window.removeEventListener('resize', updateVisibleCount);
  }, []);

  const visibleTabs = tabs.slice(0, visibleCount);
  const moreTabs = tabs.slice(visibleCount);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(event.target as Node)) {
        setMoreMenuOpen(false);
      }
      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
        setUserMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const handleTabClick = (tabId: Tab) => {
    setActiveTab(tabId);
    setMoreMenuOpen(false);
  };
  
  const getNavButtonStyle = (tabId: Tab) => {
      if (activeTab === tabId && settings?.customTheme) {
          if (settings.customTheme.mode === 'rgb') {
              return {
                  background: 'linear-gradient(45deg, #ff0000, #ff7300, #fffb00, #48ff00, #00ffd5, #002bff, #7a00ff, #ff00c8, #ff0000)',
                  backgroundSize: '400% 400%',
                  animation: 'rgb-flow-bg 10s ease infinite',
                  color: 'white',
                  border: 'none'
              };
          }
          return {
              background: `linear-gradient(135deg, ${settings.customTheme.from}, ${settings.customTheme.to})`,
              color: '#ffffff',
              border: 'none'
          };
      }
      return {};
  };

  const navButtonClass = (tabId: Tab) => `relative flex items-center gap-1.5 sm:gap-3 px-3 py-2 sm:px-5 sm:py-3 text-[10px] sm:text-base font-bold rounded-full transition-all duration-200 whitespace-nowrap ${
    activeTab === tabId
      ? 'bg-theme-primary shadow-lg scale-100 sm:scale-105'
      : 'bg-transparent text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-900'
  }`;
  
  const moreDropdownButtonClass = (tabId: Tab) => `w-full flex items-center gap-3 p-4 text-left text-sm transition-colors rounded-xl font-semibold ${
    activeTab === tabId 
      ? 'bg-theme-primary' 
      : 'text-gray-800 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-900'
  }`;

  const isMoreActive = moreTabs.some(t => t.id === activeTab);
  const getMoreButtonStyle = () => {
      if (isMoreActive && settings?.customTheme) {
          if (settings.customTheme.mode === 'rgb') {
              return {
                  background: 'linear-gradient(45deg, #ff0000, #ff7300, #fffb00, #48ff00, #00ffd5, #002bff, #7a00ff, #ff00c8, #ff0000)',
                  backgroundSize: '400% 400%',
                  animation: 'rgb-flow-bg 10s ease infinite',
                  color: 'white',
                  border: 'none'
              };
          }
          return {
              background: `linear-gradient(135deg, ${settings.customTheme.from}, ${settings.customTheme.to})`,
              color: '#ffffff'
          };
      }
      return {};
  };

  const getCondensedLabel = (label: string) => {
      if (label === 'All-in-One') return 'AIO';
      if (label === 'Quick Response') return 'Quick';
      if (label === 'Voice Changer') return 'Voice';
      if (label === 'Speech to Text') return 'STT';
      return label.length > 6 ? label.substring(0, 5) + '..' : label;
  };

  return (
    <header className="flex items-center justify-between px-3 sm:px-4 py-2 bg-white dark:bg-black border-b border-gray-200 dark:border-gray-800 h-16 sm:h-20 sticky top-0 z-50 gap-2 shadow-sm">
      <div className="flex items-center gap-1 sm:gap-3 flex-shrink-0">
        <button onClick={onMenuClick} className="p-2 sm:p-3 rounded-2xl text-theme-primary hover:bg-gray-100 dark:hover:bg-gray-900 transition-all active:scale-95">
            <MenuIcon className="w-5 h-5 sm:w-7 sm:h-7" />
        </button>
        <div className="transform scale-90 sm:scale-100 origin-left">
            <AuroraLogo 
                showText={true} 
                className="h-8 sm:h-10" 
                appName={window.innerWidth < 400 ? 'Aurora' : settings?.appName} 
                logoStyle={settings?.logoStyle}
                logoDesign={settings?.logoDesign}
                customTheme={settings?.customLogoTheme}
                customSVG={settings?.customLogoSVG}
            />
        </div>
      </div>

      <div ref={moreMenuRef} className="flex items-center justify-end sm:justify-center flex-1 min-w-0">
         <nav className="flex items-center gap-1.5 sm:gap-2 p-1 rounded-full transition-colors duration-200">
           {visibleTabs.map(tab => (
             <button 
                key={tab.id} 
                onClick={() => handleTabClick(tab.id)} 
                className={navButtonClass(tab.id)}
                style={getNavButtonStyle(tab.id)}
             >
                {React.cloneElement(tab.icon, { className: 'w-4 h-4 sm:w-5 sm:h-5' })}
                <span className="hidden sm:inline">{tab.label}</span>
                <span className="sm:hidden text-[10px] font-bold uppercase tracking-tighter">
                    {getCondensedLabel(tab.label)}
                </span>
             </button>
           ))}
           
           <div className="relative flex-shrink-0">
                <button
                    onClick={() => setMoreMenuOpen(!isMoreMenuOpen)}
                    className={`flex items-center gap-1.5 sm:gap-2 px-3 sm:px-5 py-2 sm:py-3 text-[10px] sm:text-base font-bold rounded-full transition-colors ${
                    isMoreActive
                    ? 'bg-theme-primary shadow-lg' 
                    : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-900'
                    }`}
                    style={getMoreButtonStyle()}
                >
                    <span className="sm:inline">More</span>
                    <ChevronDownIcon className="w-3 h-3 sm:w-4 h-4" />
                </button>

                {isMoreMenuOpen && (
                    <div className="absolute top-full right-0 mt-4 w-64 sm:w-72 bg-white dark:bg-black border border-gray-200 dark:border-gray-800 rounded-3xl shadow-2xl z-[70] p-3 overflow-hidden ring-1 ring-black/5">
                        <div className="max-h-[70vh] overflow-y-auto custom-scrollbar space-y-1">
                            {moreTabs.map(tab => (
                                <button
                                    key={tab.id}
                                    onClick={() => handleTabClick(tab.id)}
                                    className={moreDropdownButtonClass(tab.id)}
                                    style={getNavButtonStyle(tab.id)}
                                >
                                {React.cloneElement(tab.icon, { className: 'w-5 h-5 sm:w-6 sm:h-6' })}
                                <span>{tab.label}</span>
                                </button>
                            ))}
                        </div>
                    </div>
                )}
           </div>
         </nav>
      </div>
      <div className="flex items-center gap-2 flex-shrink-0 relative" ref={userMenuRef}>
          <button 
            onClick={() => setUserMenuOpen(!isUserMenuOpen)}
            className="flex items-center gap-2 p-1 pr-3 rounded-full hover:bg-gray-100 dark:hover:bg-gray-900 transition-all active:scale-95 border border-gray-200 dark:border-gray-800"
          >
              {user?.photoURL ? (
                  <img src={user.photoURL} alt={user.displayName || 'User'} className="w-8 h-8 sm:w-10 sm:h-10 rounded-full border-2 border-theme-primary" referrerPolicy="no-referrer" />
              ) : (
                  <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-theme-primary flex items-center justify-center text-white font-bold text-sm sm:text-base">
                      {user?.displayName?.charAt(0) || 'U'}
                  </div>
              )}
              <div className="hidden sm:flex flex-col items-start">
                  <span className="text-xs font-bold text-gray-900 dark:text-white truncate max-w-[100px]">
                      {user?.displayName || 'User'}
                  </span>
                  <span className="text-[10px] text-gray-500 font-medium">Pro Account</span>
              </div>
              <ChevronDownIcon className={`w-3 h-3 text-gray-400 transition-transform ${isUserMenuOpen ? 'rotate-180' : ''}`} />
          </button>

          {isUserMenuOpen && (
              <div className="absolute top-full right-0 mt-2 w-56 bg-white dark:bg-black border border-gray-200 dark:border-gray-800 rounded-2xl shadow-2xl z-[70] p-2 overflow-hidden ring-1 ring-black/5 animate-in fade-in slide-in-from-top-2 duration-200">
                  <div className="p-3 border-b border-gray-100 dark:border-gray-900 mb-1">
                      <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-1">Signed in as</p>
                      <p className="text-sm font-bold text-gray-900 dark:text-white truncate">{user?.email}</p>
                  </div>
                  <button 
                    onClick={() => logout()}
                    className="w-full flex items-center gap-3 p-3 text-left text-sm text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors rounded-xl font-bold"
                  >
                      <LogOutIcon className="w-4 h-4" />
                      <span>Sign Out</span>
                  </button>
              </div>
          )}
      </div>
    </header>
  );
};

export default Header;
