import React, { useState } from 'react';
import type { Project } from '../types';
import { CloseIcon } from './icons/CloseIcon';
import { PlusIcon } from './icons/PlusIcon';
import { PencilIcon } from './icons/PencilIcon';
import { TrashIcon } from './icons/TrashIcon';
import IconPicker from './IconPicker';

interface ProjectManagerProps {
  isOpen: boolean;
  onClose: () => void;
  projects: Project[];
  setProjects: React.Dispatch<React.SetStateAction<Project[]>>;
  onDeleteProject: (projectId: string) => void;
}

const ProjectManager: React.FC<ProjectManagerProps> = ({ isOpen, onClose, projects, setProjects, onDeleteProject }) => {
  const [newProjectName, setNewProjectName] = useState('');
  const [renamingProjectId, setRenamingProjectId] = useState<string | null>(null);
  const [renamingProjectText, setRenamingProjectText] = useState('');
  const [editingIconProjectId, setEditingIconProjectId] = useState<string | null>(null);
  const [confirmingDeleteId, setConfirmingDeleteId] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleAddProject = () => {
    if (newProjectName.trim()) {
      const newProject: Project = {
        id: `${Date.now()}`,
        name: newProjectName.trim(),
        icon: '📁',
      };
      setProjects(prev => [newProject, ...prev]);
      setNewProjectName('');
    }
  };
  
  const handleStartRename = (e: React.MouseEvent, project: Project) => {
      e.preventDefault();
      e.stopPropagation();
      setRenamingProjectId(project.id);
      setRenamingProjectText(project.name);
  }

  const handleRenameProject = () => {
    if (renamingProjectId && renamingProjectText.trim()) {
      setProjects(prev => prev.map(p => p.id === renamingProjectId ? { ...p, name: renamingProjectText.trim() } : p));
    }
    setRenamingProjectId(null);
    setRenamingProjectText('');
  }

  const handleIconSelect = (icon: string) => {
    if(editingIconProjectId) {
        setProjects(prev => prev.map(p => p.id === editingIconProjectId ? { ...p, icon } : p));
    }
    setEditingIconProjectId(null);
  };
  
  const handleEditIconClick = (e: React.MouseEvent, projectId: string) => {
      e.preventDefault();
      e.stopPropagation();
      setEditingIconProjectId(projectId);
  }

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 backdrop-blur-sm" onClick={onClose}>
      <div className="bg-gray-800 rounded-2xl shadow-2xl w-full max-w-lg border border-gray-700/50 transform transition-all flex flex-col max-h-[90vh]" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between p-6 border-b border-gray-700/50 flex-shrink-0">
          <h2 className="text-2xl font-bold text-white">Manage Projects</h2>
          <button onClick={onClose} className="p-2 rounded-full hover:bg-gray-700/50 transition-colors text-gray-400 hover:text-white">
            <CloseIcon />
          </button>
        </div>
        <div className="p-6 space-y-6 overflow-y-auto custom-scrollbar">
            <div className="flex gap-2">
                <input
                    type="text"
                    placeholder="New project name..."
                    value={newProjectName}
                    onChange={(e) => setNewProjectName(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleAddProject()}
                    className="flex-grow p-3 bg-gray-700/50 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 text-white placeholder-gray-400 border border-gray-600/50"
                />
                <button onClick={handleAddProject} className="p-3 bg-indigo-600 rounded-xl hover:bg-indigo-500 text-white transition-colors shadow-lg flex-shrink-0"><PlusIcon /></button>
            </div>
            <div className="space-y-3">
                {projects.length === 0 && (
                    <p className="text-center text-gray-500 py-4">No projects yet. Create one to get started!</p>
                )}
                {projects.map(project => (
                    <div key={project.id} className="flex items-center justify-between p-3 rounded-xl bg-gray-700/30 border border-gray-700/50 hover:border-gray-600 transition-colors group">
                        <div className="flex items-center gap-3 flex-grow min-w-0">
                            <button 
                                onClick={(e) => handleEditIconClick(e, project.id)} 
                                className="text-2xl w-10 h-10 flex-shrink-0 flex items-center justify-center rounded-lg hover:bg-gray-700/50 transition-colors"
                                title="Change Icon"
                            >
                                {project.icon}
                            </button>
                            
                            <div className="flex-grow min-w-0">
                                {renamingProjectId === project.id ? (
                                    <input
                                        type="text"
                                        value={renamingProjectText}
                                        onChange={(e) => setRenamingProjectText(e.target.value)}
                                        onBlur={handleRenameProject}
                                        onKeyDown={(e) => e.key === 'Enter' && handleRenameProject()}
                                        className="w-full bg-gray-600 text-white p-2 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                                        autoFocus
                                        onClick={e => e.stopPropagation()}
                                    />
                                ) : (
                                    <span className="text-gray-200 font-medium truncate block cursor-default" title={project.name}>{project.name}</span>
                                )}
                            </div>
                        </div>

                        {/* Actions */}
                        <div className="flex items-center gap-2 ml-2 flex-shrink-0">
                            {confirmingDeleteId === project.id ? (
                                <>
                                    <button 
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            onDeleteProject(project.id);
                                            setConfirmingDeleteId(null);
                                        }} 
                                        className="px-3 py-1.5 rounded-lg text-xs font-bold bg-red-600 hover:bg-red-500 text-white transition-colors"
                                    >
                                        Confirm
                                    </button>
                                    <button 
                                        onClick={(e) => { e.stopPropagation(); setConfirmingDeleteId(null); }} 
                                        className="px-3 py-1.5 rounded-lg text-xs font-medium bg-gray-600 hover:bg-gray-500 text-white transition-colors"
                                    >
                                        Cancel
                                    </button>
                                </>
                            ) : (
                                <>
                                    <button 
                                        onClick={(e) => handleStartRename(e, project)} 
                                        className="p-2 rounded-lg text-gray-400 hover:text-indigo-400 hover:bg-gray-700/50 transition-colors relative z-10"
                                        title="Rename"
                                    >
                                        <PencilIcon className="w-4 h-4" />
                                    </button>
                                    <button 
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            setConfirmingDeleteId(project.id);
                                        }} 
                                        className="p-2 rounded-lg text-gray-400 hover:text-red-400 hover:bg-red-900/20 transition-colors relative z-10"
                                        title="Delete Project"
                                    >
                                        <TrashIcon className="w-4 h-4" />
                                    </button>
                                </>
                            )}
                        </div>
                    </div>
                ))}
            </div>
        </div>
      </div>
      <IconPicker 
        isOpen={!!editingIconProjectId}
        onClose={() => setEditingIconProjectId(null)}
        onSelect={handleIconSelect}
      />
    </div>
  );
};

export default ProjectManager;
