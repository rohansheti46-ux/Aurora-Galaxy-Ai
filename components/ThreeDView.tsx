
import React from 'react';
import type { ThreeDSession, AppSettings } from '../types';
import { ThreeDIcon } from './icons/ThreeDIcon';

interface ThreeDViewProps {
  session: ThreeDSession;
  updateSession: (data: Partial<ThreeDSession>) => void;
  showToast: (message: string) => void;
  settings: AppSettings;
}

const ThreeDView: React.FC<ThreeDViewProps> = () => {
    return (
        <div className="flex flex-col items-center justify-center h-full p-8 text-center animate-in fade-in zoom-in duration-500">
            <div className="relative">
                <div className="absolute inset-0 bg-cyan-500 blur-2xl opacity-20 rounded-full"></div>
                <div className="relative w-24 h-24 bg-gradient-to-tr from-cyan-500 to-blue-600 rounded-3xl flex items-center justify-center mb-8 shadow-2xl transform rotate-6 border border-white/10">
                    <ThreeDIcon className="w-12 h-12 text-white" />
                </div>
            </div>
            
            <h2 className="text-4xl font-bold mb-3 text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-blue-500">
                3D Studio
            </h2>
            
            <div className="inline-block px-4 py-1.5 rounded-full bg-cyan-100 dark:bg-cyan-900/30 text-cyan-700 dark:text-cyan-300 text-sm font-bold tracking-wide uppercase mb-6 border border-cyan-200 dark:border-cyan-800">
                Coming Soon
            </div>

            <p className="text-lg text-gray-600 dark:text-gray-300 max-w-md leading-relaxed">
                We are currently upgrading our 3D generation pipeline to support high-fidelity mesh generation and interactive scene building.
            </p>
            
            <div className="mt-8 flex gap-2">
                <span className="w-2 h-2 rounded-full bg-gray-300 dark:bg-gray-700 animate-bounce"></span>
                <span className="w-2 h-2 rounded-full bg-gray-300 dark:bg-gray-700 animate-bounce [animation-delay:0.2s]"></span>
                <span className="w-2 h-2 rounded-full bg-gray-300 dark:bg-gray-700 animate-bounce [animation-delay:0.4s]"></span>
            </div>
        </div>
    );
};

export default ThreeDView;
