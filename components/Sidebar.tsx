
import React, { useState, useMemo } from 'react';
import type { Tab, AppSettings } from '../types';
import { PlusIcon } from './icons/PlusIcon';
import { SettingsIcon } from './icons/SettingsIcon';
import { SearchIcon } from './icons/SearchIcon';
import { ProjectIcon } from './icons/ProjectIcon';
import HistoryListItem from './HistoryListItem';
import { isApiKeySet } from '../services/geminiService';
import { useAuth } from '../context/AuthContext';
import { AuroraLogo } from './icons/AuroraLogo';
import { CloseIcon } from './icons/CloseIcon';
import { DownloadIcon } from './icons/DownloadIcon';
import { LogOutIcon } from './icons/LogOutIcon';

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
  activeTab: Tab;
  history: any[];
  projects: any[];
  activeProjectId: string | null;
  activeSessionId: string | null;
  onSetActiveProjectId: (id: string | null) => void;
  onNewSession: () => void;
  onSelectSession: (id: string) => void;
  onDeleteSession: (id: string) => void;
  onUpdateSession: (id: string, data: any) => void;
  onSettingsClick: () => void;
  onProjectsClick: () => void;
  isNewSessionDisabled?: boolean;
  settings?: AppSettings;
}

const Sidebar: React.FC<SidebarProps> = ({ 
    isOpen, onClose, activeTab, history, projects, activeProjectId, activeSessionId, onSetActiveProjectId, 
    onNewSession, onSelectSession, onDeleteSession, onUpdateSession, onSettingsClick, onProjectsClick,
    isNewSessionDisabled, settings
}) => {
  const { user, logout } = useAuth();
  const [searchTerm, setSearchTerm] = useState('');

  const filteredHistory = useMemo(() => {
    if (!searchTerm) return history;
    return history.filter(item => item.title.toLowerCase().includes(searchTerm.toLowerCase()));
  }, [history, searchTerm]);
  
  const getButtonLabel = (tab: Tab) => {
      return tab === 'all-in-one' ? 'Session' : tab.charAt(0).toUpperCase() + tab.slice(1);
  };

  const handleExportSession = () => {
      const sessionToExport = history.find(h => h.id === activeSessionId) || history[0];
      if (!sessionToExport) return;
      
      let content = `Title: ${sessionToExport.title}\nDate: ${new Date(sessionToExport.timestamp).toLocaleString()}\nType: ${activeTab}\n\n`;
      content += JSON.stringify(sessionToExport, null, 2);
      
      const blob = new Blob([content], { type: 'text/plain' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${sessionToExport.title.replace(/[^a-z0-9]/gi, '_').substring(0, 50)}.txt`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
  };

  return (
    <>
        <div 
            className={`fixed inset-0 bg-black/50 z-30 transition-opacity duration-300 ${isOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
            onClick={onClose}
        ></div>
        <aside
            className={`fixed inset-y-0 left-0 z-40 flex flex-col w-full sm:w-80 
            bg-white dark:bg-black border-r border-gray-200 dark:border-gray-800
            h-full transform transition-transform duration-300 cubic-bezier(0.4, 0, 0.2, 1) shadow-2xl
            ${isOpen ? 'translate-x-0' : '-translate-x-full'}`}
        >
            {/* Header Area */}
            <div className="flex items-center justify-between p-6 flex-shrink-0 bg-white dark:bg-black border-b border-gray-100 dark:border-gray-900">
                <AuroraLogo 
                    appName={settings?.appName}
                    logoStyle={settings?.logoStyle}
                    logoDesign={settings?.logoDesign}
                    customTheme={settings?.customLogoTheme}
                    customSVG={settings?.customLogoSVG}
                />
                <button onClick={onClose} className="p-2 rounded-full hover:bg-gray-100 dark:hover:bg-gray-900 transition-colors text-theme-primary hover:text-black dark:hover:text-white">
                    <CloseIcon />
                </button>
            </div>

            {/* Actions Area */}
            <div className="px-5 pt-6 pb-2 flex-shrink-0 space-y-3 bg-white dark:bg-black">
                <button
                    onClick={onNewSession}
                    disabled={isNewSessionDisabled}
                    className="group flex items-center justify-center gap-2 w-full p-3.5 font-bold rounded-xl shadow-md hover:shadow-lg transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed bg-theme-primary text-white"
                    style={settings?.customTheme ? { background: `linear-gradient(135deg, ${settings.customTheme.from}, ${settings.customTheme.to})` } : {}}
                >
                    <PlusIcon className="w-5 h-5" />
                    <span>New {getButtonLabel(activeTab)}</span>
                </button>
                
                <div className="relative group">
                    <SearchIcon className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 group-focus-within:text-black dark:group-focus-within:text-white transition-colors" />
                    <input
                        type="text"
                        placeholder="Search history..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="w-full bg-gray-100 dark:bg-gray-900 text-sm text-black dark:text-white py-2.5 pl-10 pr-4 rounded-xl focus:outline-none focus:ring-2 focus:ring-black dark:focus:ring-white transition-all border border-transparent"
                    />
                </div>
            </div>
            
            {/* Projects & Filters */}
            <div className="px-5 py-4 flex-shrink-0 border-b border-gray-100 dark:border-gray-900 space-y-3 bg-white dark:bg-black">
                 <button 
                    onClick={onProjectsClick} 
                    className="flex items-center justify-between w-full px-3 py-2.5 text-theme-primary font-medium rounded-xl hover:bg-gray-100 dark:hover:bg-gray-900 transition-all duration-200 group"
                >
                    <div className="flex items-center gap-3">
                        <div className="p-1.5 bg-gray-200 dark:bg-gray-800 rounded-lg text-theme-primary group-hover:text-black dark:group-hover:text-white transition-colors">
                            <ProjectIcon className="w-4 h-4" />
                        </div>
                        <span>Projects</span>
                    </div>
                    <span className="text-xs bg-gray-200 dark:bg-gray-800 px-2 py-0.5 rounded-full text-gray-600 dark:text-gray-400 font-bold">{projects.length}</span>
                </button>

                {projects.length > 0 && (
                    <div className="space-y-2 mt-2">
                         <label htmlFor="project-filter" className="text-[10px] font-bold uppercase tracking-wider text-gray-400 dark:text-gray-500 px-1">Filter View</label>
                         <div className="relative">
                             <select 
                                id="project-filter"
                                value={activeProjectId || 'all'}
                                onChange={(e) => onSetActiveProjectId(e.target.value === 'all' ? null : e.target.value)}
                                className="w-full p-2.5 bg-white dark:bg-black text-sm text-gray-800 dark:text-gray-200 rounded-xl border border-gray-200 dark:border-gray-800 focus:outline-none focus:border-black dark:focus:border-white cursor-pointer appearance-none"
                            >
                                <option value="all">All History</option>
                                {projects.map(p => (
                                    <option key={p.id} value={p.id}>{p.name}</option>
                                ))}
                            </select>
                        </div>
                    </div>
                )}
            </div>

            {/* History List */}
            <div className="flex-1 overflow-y-auto min-h-0 custom-scrollbar py-2 bg-white dark:bg-black">
                <div className="px-3 space-y-1">
                    <h4 className="px-3 py-2 text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider">Recent</h4>
                    {filteredHistory.length > 0 ? (
                        filteredHistory.map(item => (
                            <HistoryListItem 
                                key={item.id}
                                item={item as any} 
                                projects={projects}
                                onSelect={onSelectSession}
                                onDelete={onDeleteSession}
                                onUpdate={onUpdateSession}
                            />
                        ))
                    ) : (
                        <div className="text-center py-12 px-4">
                            <div className="w-12 h-12 bg-gray-100 dark:bg-gray-900 rounded-full flex items-center justify-center mx-auto mb-3">
                                <span className="text-2xl opacity-50">📜</span>
                            </div>
                            <p className="text-sm text-gray-500 dark:text-gray-400">No history found.</p>
                        </div>
                    )}
                </div>
            </div>
            
            {/* Bottom Actions */}
             <div className="p-4 border-t border-gray-200 dark:border-gray-900 bg-white dark:bg-black space-y-3">
                <div className="flex items-center gap-3 px-2 py-1 mb-2">
                    {user?.photoURL ? (
                        <img src={user.photoURL} alt={user.displayName || 'User'} className="w-10 h-10 rounded-full border border-gray-200 dark:border-gray-800" referrerPolicy="no-referrer" />
                    ) : (
                        <div className="w-10 h-10 rounded-full bg-theme-primary flex items-center justify-center text-white font-bold">
                            {user?.displayName?.charAt(0) || 'U'}
                        </div>
                    )}
                    <div className="flex flex-col min-w-0">
                        <span className="text-sm font-bold text-gray-900 dark:text-white truncate">{user?.displayName || 'User'}</span>
                        <span className="text-[10px] text-gray-500 truncate">{user?.email}</span>
                    </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                    <button 
                        onClick={handleExportSession} 
                        className="flex items-center justify-center gap-2 p-3 text-theme-primary font-bold rounded-xl hover:bg-gray-100 dark:hover:bg-gray-900 transition-all duration-200"
                        title="Export Current Session"
                    >
                        <DownloadIcon className="w-4 h-4" />
                        <span className="text-sm">Export</span>
                    </button>
                    <button 
                        onClick={onSettingsClick} 
                        className="flex items-center justify-center gap-2 p-3 text-theme-primary font-bold rounded-xl hover:bg-gray-100 dark:hover:bg-gray-900 transition-all duration-200"
                        title="Settings"
                    >
                        <SettingsIcon className="w-4 h-4" />
                        <span className="text-sm">Settings</span>
                    </button>
                </div>
                <button 
                    onClick={() => logout()}
                    className="flex items-center justify-center gap-2 w-full p-3 text-red-500 font-bold rounded-xl hover:bg-red-50 dark:hover:bg-red-900/20 transition-all duration-200"
                >
                    <LogOutIcon className="w-4 h-4" />
                    <span className="text-sm">Sign Out</span>
                </button>
            </div>
        </aside>
    </>
  );
};

export default Sidebar;
