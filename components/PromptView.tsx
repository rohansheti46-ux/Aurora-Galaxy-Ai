
import React, { useState } from 'react';
import type { PromptSession } from '../types';
import { optimizePrompt, generateTitleForChat } from '../services/geminiService';
import { SparklesIcon } from './icons/SparklesIcon';
import { CopyIcon } from './icons/CopyIcon';
import { copyToClipboard } from '../utils/clipboard';

interface PromptViewProps {
    session: PromptSession;
    updateSession: (data: Partial<PromptSession>) => void;
    showToast: (message: string) => void;
}

const PromptView: React.FC<PromptViewProps> = ({ session, updateSession, showToast }) => {
    const [original, setOriginal] = useState(session.originalPrompt || '');
    const [strategy, setStrategy] = useState<any>(session.strategy || 'detailed');
    const [isLoading, setIsLoading] = useState(false);

    const handleOptimize = async () => {
        if (!original.trim() || isLoading) return;
        setIsLoading(true);
        updateSession({ status: 'GENERATING', originalPrompt: original, strategy, optimizedPrompt: '' });

        try {
            const result = await optimizePrompt(original, strategy);
            updateSession({ optimizedPrompt: result, status: 'IDLE' });
            
            if (session.title === 'New Optimization') {
                generateTitleForChat(`Optimize: ${original}`).then(title => updateSession({ title }));
            }
        } catch (e: any) {
            showToast(e.message);
            updateSession({ status: 'IDLE' });
        } finally {
            setIsLoading(false);
        }
    };

    const handleCopy = (text: string) => {
        copyToClipboard(text).then(() => showToast("Copied to clipboard!"));
    };

    return (
        <div className="flex flex-col h-full p-2 md:p-4 overflow-y-auto">
            <div className="w-full max-w-5xl mx-auto h-full flex flex-col gap-3">
                <div className="text-center mb-1 flex-shrink-0">
                    <h2 className="text-xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-pink-500">
                        Prompt Architect
                    </h2>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 flex-1 min-h-0">
                    {/* Input Side */}
                    <div className="flex flex-col gap-2 bg-white dark:bg-gray-800 p-3 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 h-full justify-start">
                        <div className="flex justify-between items-center flex-shrink-0">
                            <h3 className="font-bold text-gray-700 dark:text-gray-200 text-xs uppercase">Input</h3>
                            <select 
                                value={strategy} 
                                onChange={(e) => setStrategy(e.target.value)}
                                className="text-xs p-1 bg-gray-100 dark:bg-gray-900 rounded-lg border border-transparent focus:border-indigo-500 focus:outline-none"
                            >
                                <option value="detailed">Detailed</option>
                                <option value="creative">Creative</option>
                                <option value="concise">Concise</option>
                                <option value="persona">Persona</option>
                            </select>
                        </div>
                        <textarea
                            value={original}
                            onChange={(e) => setOriginal(e.target.value)}
                            placeholder="e.g., 'Write a blog post about coffee'..."
                            className="w-full p-3 bg-gray-50 dark:bg-gray-900/50 border border-gray-200 dark:border-gray-700 rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-indigo-500 font-mono text-sm flex-1 min-h-[150px]"
                        />
                        <button 
                            onClick={handleOptimize} 
                            disabled={isLoading || !original.trim()} 
                            className="w-full py-2 bg-gradient-to-r from-indigo-600 to-purple-600 text-white font-bold rounded-lg hover:shadow-md transition-all disabled:opacity-50 flex items-center justify-center gap-2 text-sm flex-shrink-0"
                        >
                            {isLoading ? <span className="animate-spin">✨</span> : <SparklesIcon className="w-4 h-4" />}
                            Optimize
                        </button>
                    </div>

                    {/* Output Side */}
                    <div className="flex flex-col gap-2 bg-indigo-50 dark:bg-gray-900 p-3 rounded-xl shadow-inner border border-indigo-100 dark:border-gray-800 h-full min-h-[200px]">
                        <div className="flex justify-between items-center flex-shrink-0">
                            <h3 className="font-bold text-indigo-900 dark:text-indigo-400 flex items-center gap-2 text-xs uppercase">
                                Result
                            </h3>
                            {session.optimizedPrompt && (
                                <button onClick={() => handleCopy(session.optimizedPrompt)} className="text-indigo-600 dark:text-indigo-400 hover:bg-indigo-100 dark:hover:bg-gray-800 p-1 rounded-lg transition-colors">
                                    <CopyIcon className="w-4 h-4" />
                                </button>
                            )}
                        </div>
                        <div className="flex-1 w-full p-3 bg-white dark:bg-gray-800 rounded-lg border border-indigo-100 dark:border-gray-700 overflow-y-auto custom-scrollbar relative">
                            {session.optimizedPrompt ? (
                                <p className="whitespace-pre-wrap font-mono text-sm text-gray-800 dark:text-gray-300 leading-relaxed">
                                    {session.optimizedPrompt}
                                </p>
                            ) : (
                                <div className="absolute inset-0 flex items-center justify-center text-gray-400 text-sm italic">
                                    Result will appear here...
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default PromptView;
