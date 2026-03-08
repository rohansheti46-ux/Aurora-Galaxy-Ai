
import React from 'react';
import type { VoiceChangerSession, AppSettings } from '../types';
import { WaveIcon } from './icons/WaveIcon';

interface VoiceChangerViewProps {
  session: VoiceChangerSession;
  updateSession: (data: Partial<VoiceChangerSession>) => void;
  showToast: (message: string) => void;
}

const VoiceChangerView: React.FC<VoiceChangerViewProps> = () => {
    return (
        <div className="flex flex-col items-center justify-center h-full p-8 text-center animate-in fade-in zoom-in duration-500">
            <div className="relative">
                <div className="absolute inset-0 bg-violet-500 blur-2xl opacity-20 rounded-full"></div>
                <div className="relative w-24 h-24 bg-gradient-to-tr from-violet-500 to-fuchsia-600 rounded-3xl flex items-center justify-center mb-8 shadow-2xl transform rotate-3 border border-white/10">
                    <WaveIcon className="w-12 h-12 text-white" />
                </div>
            </div>
            
            <h2 className="text-4xl font-bold mb-3 text-transparent bg-clip-text bg-gradient-to-r from-violet-400 to-fuchsia-500">
                Voice Changer
            </h2>
            
            <div className="inline-block px-4 py-1.5 rounded-full bg-violet-100 dark:bg-violet-900/30 text-violet-700 dark:text-violet-300 text-sm font-bold tracking-wide uppercase mb-6 border border-violet-200 dark:border-violet-800">
                Coming Soon
            </div>

            <p className="text-lg text-gray-600 dark:text-gray-300 max-w-md leading-relaxed">
                We are upgrading our voice cloning engine to support higher fidelity audio mimicry and real-time processing.
            </p>
            
            <div className="mt-8 flex gap-2">
                <span className="w-2 h-2 rounded-full bg-gray-300 dark:bg-gray-700 animate-bounce"></span>
                <span className="w-2 h-2 rounded-full bg-gray-300 dark:bg-gray-700 animate-bounce [animation-delay:0.2s]"></span>
                <span className="w-2 h-2 rounded-full bg-gray-300 dark:bg-gray-700 animate-bounce [animation-delay:0.4s]"></span>
            </div>
        </div>
    );
};

export default VoiceChangerView;
