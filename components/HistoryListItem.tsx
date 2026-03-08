
import React, { useState } from 'react';
import type { Project } from '../types';
import { PencilIcon } from './icons/PencilIcon';
import { TrashIcon } from './icons/TrashIcon';
import { FolderPlusIcon } from './icons/FolderPlusIcon';
import { LockIcon } from './icons/LockIcon';
import IconPicker from './IconPicker';

interface HistoryListItemProps {
    item: any;
    projects: Project[];
    onSelect: (id: string) => void;
    onDelete: (id: string) => void;
    onUpdate: (id: string, data: any) => void;
}

const HistoryListItem: React.FC<HistoryListItemProps> = ({ item, projects, onSelect, onDelete, onUpdate }) => {
    const [isRenaming, setIsRenaming] = useState(false);
    const [title, setTitle] = useState(item.title);
    const [isIconPickerOpen, setIconPickerOpen] = useState(false);
    const [isMoveMenuOpen, setMoveMenuOpen] = useState(false);
    const [isLocking, setIsLocking] = useState(false);
    const [isUnlocking, setIsUnlocking] = useState(false);
    const [password, setPassword] = useState('');
    const [unlockError, setUnlockError] = useState(false);

    const handleRename = () => {
        if (title.trim() && title.trim() !== item.title) {
            onUpdate(item.id, { title: title.trim() });
        }
        setIsRenaming(false);
    };

    const handleIconSelect = (icon: string) => {
        onUpdate(item.id, { icon });
    };

    const handleMoveToProject = (projectId: string | undefined) => {
        onUpdate(item.id, { projectId });
        setMoveMenuOpen(false);
    }

    const handleLock = () => {
        if (password.trim()) {
            onUpdate(item.id, { isLocked: true, password: password.trim() });
            setIsLocking(false);
            setPassword('');
        }
    };

    const handleUnlockAttempt = () => {
        if (password === item.password) {
            onUpdate(item.id, { isLocked: false, password: '' });
            setIsUnlocking(false);
            setPassword('');
            setUnlockError(false);
        } else {
            setUnlockError(true);
            setTimeout(() => setUnlockError(false), 500);
        }
    };

    const handleLockIconClick = (e: React.MouseEvent) => {
        e.stopPropagation();
        if (item.isLocked) {
            setIsUnlocking(true);
        } else {
            setIsLocking(true);
        }
    };

    return (
        <div className="group relative flex items-center p-2.5 rounded-xl hover:bg-white dark:hover:bg-gray-800 hover:shadow-sm border border-transparent hover:border-gray-100 dark:hover:border-gray-700/50 cursor-pointer transition-all duration-200" onClick={() => onSelect(item.id)}>
            <button 
                onClick={(e) => { e.stopPropagation(); setIconPickerOpen(true); }}
                className="text-lg w-8 h-8 flex items-center justify-center rounded-lg bg-gray-50 dark:bg-gray-800/50 group-hover:bg-indigo-50 dark:group-hover:bg-indigo-900/20 transition-colors text-gray-700 dark:text-gray-300 flex-shrink-0"
            >
                {item.isLocked ? <LockIcon className="w-4 h-4 text-red-500" /> : (item.icon || '💬')}
            </button>
            
            <div className="flex-grow ml-3 min-w-0">
                {isRenaming ? (
                    <input
                        type="text"
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        onBlur={handleRename}
                        onKeyDown={(e) => e.key === 'Enter' && handleRename()}
                        className="w-full bg-white dark:bg-gray-700 text-gray-900 dark:text-white p-1 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm"
                        autoFocus
                        onClick={(e) => e.stopPropagation()}
                    />
                ) : isLocking ? (
                    <div className="flex gap-1" onClick={e => e.stopPropagation()}>
                        <input 
                            type="password" 
                            value={password} 
                            onChange={e => setPassword(e.target.value)} 
                            className="w-full p-1 text-xs border rounded bg-white dark:bg-gray-700 focus:outline-none focus:ring-1 focus:ring-red-500" 
                            placeholder="Set Password"
                            autoFocus
                            onKeyDown={e => e.key === 'Enter' && handleLock()}
                        />
                        <button onClick={handleLock} className="text-green-500 text-xs font-bold px-1">✓</button>
                    </div>
                ) : isUnlocking ? (
                    <div className="flex gap-1" onClick={e => e.stopPropagation()}>
                        <input 
                            type="password" 
                            value={password} 
                            onChange={e => setPassword(e.target.value)} 
                            className={`w-full p-1 text-xs border rounded bg-white dark:bg-gray-700 focus:outline-none ${unlockError ? 'border-red-500 ring-1 ring-red-500 animate-shake' : 'border-gray-300 dark:border-gray-600 focus:ring-1 focus:ring-green-500'}`}
                            placeholder="Enter Password"
                            autoFocus
                            onKeyDown={e => e.key === 'Enter' && handleUnlockAttempt()}
                        />
                        <button onClick={handleUnlockAttempt} className="text-green-500 text-xs font-bold px-1">✓</button>
                    </div>
                ) : (
                    <span className="text-sm text-gray-600 dark:text-gray-400 group-hover:text-gray-900 dark:group-hover:text-white transition-colors font-medium block truncate">{item.title}</span>
                )}
            </div>
            
            <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity duration-200 ml-2 flex-shrink-0" onClick={(e) => e.stopPropagation()}>
                <div className="relative">
                     <button 
                        onClick={() => setMoveMenuOpen(prev => !prev)} 
                        className="p-1.5 rounded-md text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 transition-colors"
                        title="Add to Project"
                     >
                        <FolderPlusIcon className="w-4 h-4" />
                     </button>
                     {isMoveMenuOpen && (
                        <div className="absolute top-full right-0 mt-1 w-48 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg shadow-xl z-50 py-1 max-h-64 overflow-y-auto custom-scrollbar">
                            <button onClick={() => handleMoveToProject(undefined)} className="w-full text-left px-3 py-2 text-xs text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700">Remove from Project</button>
                            {projects.length > 0 && <div className="h-px bg-gray-100 dark:bg-gray-700 my-1" />}
                            {projects.map(p => (
                                <button key={p.id} onClick={() => handleMoveToProject(p.id)} className="w-full text-left px-3 py-2 text-xs text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 flex items-center gap-2 truncate">
                                    <span>{p.icon}</span>
                                    <span className="truncate">{p.name}</span>
                                </button>
                            ))}
                        </div>
                     )}
                </div>
                {!isRenaming && !isLocking && !isUnlocking && (
                    <>
                        <button onClick={handleLockIconClick} className={`p-1.5 rounded-md transition-colors ${item.isLocked ? 'text-red-500 hover:bg-red-50' : 'text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-900/20'}`} title={item.isLocked ? "Unlock" : "Lock Chat"}>
                            <LockIcon className="w-3.5 h-3.5" />
                        </button>
                        <button onClick={() => setIsRenaming(true)} className="p-1.5 rounded-md text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 transition-colors" title="Rename">
                            <PencilIcon className="w-3.5 h-3.5" />
                        </button>
                    </>
                )}
                <button onClick={() => onDelete(item.id)} className="p-1.5 rounded-md text-gray-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors" title="Delete">
                    <TrashIcon className="w-3.5 h-3.5" />
                </button>
            </div>
            <IconPicker isOpen={isIconPickerOpen} onClose={() => setIconPickerOpen(false)} onSelect={handleIconSelect} />
        </div>
    );
};

export default HistoryListItem;
