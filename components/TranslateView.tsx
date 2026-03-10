
import React, { useState, useEffect } from 'react';
import type { TranslateSession, AppSettings } from '../types';
import { generateChatResponseStream, generateTitleForChat, ApiKeyError } from '../services/geminiService';
import { TranslateIcon } from './icons/TranslateIcon';
import { CopyIcon } from './icons/CopyIcon';
import { TrashIcon } from './icons/TrashIcon';
import { copyToClipboard } from '../utils/clipboard';

interface TranslateViewProps {
    session: TranslateSession;
    updateSession: (data: Partial<TranslateSession>) => void;
    showToast: (message: string) => void;
    settings: AppSettings;
}

const LANGUAGES = [
    "Detect Language", "English", "Spanish", "French", "German", "Italian", "Portuguese", 
    "Chinese (Simplified)", "Japanese", "Korean", "Russian", "Hindi", "Arabic", 
    "Turkish", "Indonesian", "Vietnamese", "Thai", "Dutch", "Polish", "Ukrainian", "Greek", "Swedish"
];

const TranslateView: React.FC<TranslateViewProps> = ({ session, updateSession, showToast, settings }) => {
    const [sourceText, setSourceText] = useState(session.sourceText || '');
    const [sourceLang, setSourceLang] = useState(session.sourceLang || 'Detect Language');
    const [targetLang, setTargetLang] = useState(session.targetLang || 'English');
    const [isLoading, setIsLoading] = useState(false);

    useEffect(() => {
        setSourceText(session.sourceText);
        setSourceLang(session.sourceLang);
        setTargetLang(session.targetLang);
    }, [session.id]);

    const handleTranslate = async () => {
        if (!sourceText.trim() || isLoading) return;
        setIsLoading(true);
        updateSession({ status: 'TRANSLATING', sourceText, sourceLang, targetLang, translatedText: '' });

        try {
            const systemInstruction = `You are a professional translator. 
            Translate the following text from ${sourceLang === 'Detect Language' ? 'the detected language' : sourceLang} to ${targetLang}.
            Maintain the original tone, style, and formatting.
            Output ONLY the translated text. Do not add explanations or quotes.`;

            const stream = generateChatResponseStream(
                [{ role: 'user', content: sourceText, id: '1' }], 
                false, false, null, 
                systemInstruction, 
                0.3, // Lower temperature for accuracy
                undefined,
                'gemini-2.5-flash'
            );

            for await (const chunk of stream) {
                updateSession({ translatedText: chunk.text });
            }

            updateSession({ status: 'SUCCESS' });
            
            if (session.title === 'New Translation') {
                const shortText = sourceText.substring(0, 30) + (sourceText.length > 30 ? '...' : '');
                const title = await generateTitleForChat(`Translate: ${shortText}`);
                updateSession({ title });
            }

        } catch (error: any) {
            console.error("Translation Error", error);
            showToast(error.message || "Translation failed");
            updateSession({ status: 'ERROR' });
        } finally {
            setIsLoading(false);
        }
    };

    const handleSwapLanguages = () => {
        if (sourceLang === 'Detect Language') {
            showToast("Cannot swap with 'Detect Language'. Select a specific source language.");
            return;
        }
        setSourceLang(targetLang);
        setTargetLang(sourceLang);
        setSourceText(session.translatedText);
        updateSession({ 
            sourceLang: targetLang, 
            targetLang: sourceLang, 
            sourceText: session.translatedText, 
            translatedText: sourceText // Swap text content too? Usually yes for conversation flow
        });
    };

    const handleCopy = (text: string) => {
        if (text) {
            copyToClipboard(text).then(() => showToast("Copied to clipboard!"));
        }
    };

    const handleClear = () => {
        setSourceText('');
        updateSession({ sourceText: '', translatedText: '', status: 'IDLE' });
    };

    return (
        <div className="flex flex-col h-full bg-gray-50 dark:bg-gray-900 p-4 md:p-8 overflow-y-auto">
            <div className="w-full max-w-6xl mx-auto flex flex-col h-full">
                
                {/* Header Section */}
                <div className="flex flex-col items-center mb-6 flex-shrink-0">
                    <div className="p-3 bg-blue-100 dark:bg-blue-900/30 rounded-full text-blue-600 dark:text-blue-400 mb-3">
                        <TranslateIcon className="w-8 h-8" />
                    </div>
                    <h2 className="text-3xl font-bold text-gray-800 dark:text-white">Translator</h2>
                    <p className="text-gray-500 dark:text-gray-400 text-sm">Powered by Gemini 2.5 Flash</p>
                </div>

                {/* Toolbar */}
                <div className="bg-white dark:bg-gray-800 p-2 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-700 flex flex-col md:flex-row items-center gap-2 mb-4 flex-shrink-0">
                    <select 
                        value={sourceLang} 
                        onChange={(e) => { setSourceLang(e.target.value); updateSession({ sourceLang: e.target.value }); }}
                        className="flex-1 w-full md:w-auto p-3 bg-gray-50 dark:bg-gray-900 border-transparent rounded-xl text-sm font-semibold text-gray-700 dark:text-gray-200 focus:ring-2 focus:ring-blue-500 outline-none"
                    >
                        {LANGUAGES.map(l => <option key={l} value={l}>{l}</option>)}
                    </select>

                    <button 
                        onClick={handleSwapLanguages}
                        className="p-3 rounded-full hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-500 transition-colors"
                        title="Swap Languages"
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M7.5 21L3 16.5m0 0L7.5 12M3 16.5h13.5m0-13.5L21 7.5m0 0L16.5 12M21 7.5H7.5" />
                        </svg>
                    </button>

                    <select 
                        value={targetLang} 
                        onChange={(e) => { setTargetLang(e.target.value); updateSession({ targetLang: e.target.value }); }}
                        className="flex-1 w-full md:w-auto p-3 bg-gray-50 dark:bg-gray-900 border-transparent rounded-xl text-sm font-semibold text-gray-700 dark:text-gray-200 focus:ring-2 focus:ring-blue-500 outline-none"
                    >
                        {LANGUAGES.filter(l => l !== 'Detect Language').map(l => <option key={l} value={l}>{l}</option>)}
                    </select>

                    <button 
                        onClick={handleTranslate}
                        disabled={isLoading || !sourceText.trim()}
                        className="w-full md:w-auto px-8 py-3 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-xl shadow-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                    >
                        {isLoading ? <span className="animate-spin">⏳</span> : <span>Translate</span>}
                    </button>
                </div>

                {/* Main Content Area - Split View */}
                <div className="flex-1 flex flex-col md:flex-row gap-4 min-h-0">
                    
                    {/* Source Panel */}
                    <div className="flex-1 bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-700 flex flex-col relative group focus-within:ring-2 focus-within:ring-blue-500/20 transition-all">
                        <div className="flex justify-between items-center p-3 border-b border-gray-100 dark:border-gray-700/50">
                            <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">{sourceLang}</span>
                            <div className="flex gap-1">
                                {sourceText && (
                                    <button onClick={handleClear} className="p-1.5 text-gray-400 hover:text-red-500 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors" title="Clear">
                                        <TrashIcon className="w-4 h-4" />
                                    </button>
                                )}
                                <button onClick={() => handleCopy(sourceText)} className="p-1.5 text-gray-400 hover:text-blue-500 rounded-lg hover:bg-blue-50 dark:hover:bg-blue-900/20 transition-colors" title="Copy">
                                    <CopyIcon className="w-4 h-4" />
                                </button>
                            </div>
                        </div>
                        <textarea
                            value={sourceText}
                            onChange={(e) => setSourceText(e.target.value)}
                            placeholder="Enter text to translate..."
                            className="flex-1 w-full p-4 bg-transparent resize-none outline-none text-lg text-gray-800 dark:text-gray-100 placeholder-gray-400"
                            spellCheck={false}
                        />
                        <div className="p-2 text-right text-xs text-gray-400">
                            {sourceText.length} chars
                        </div>
                    </div>

                    {/* Target Panel */}
                    <div className="flex-1 bg-blue-50 dark:bg-gray-800/50 rounded-2xl shadow-sm border border-blue-100 dark:border-gray-700 flex flex-col relative">
                        <div className="flex justify-between items-center p-3 border-b border-blue-100 dark:border-gray-700/50">
                            <span className="text-xs font-bold text-blue-500 dark:text-blue-400 uppercase tracking-wider">{targetLang}</span>
                            <div className="flex gap-1">
                                <button onClick={() => handleCopy(session.translatedText)} className="p-1.5 text-blue-400 hover:text-blue-600 dark:text-gray-400 dark:hover:text-blue-400 rounded-lg hover:bg-blue-100 dark:hover:bg-gray-700 transition-colors" title="Copy">
                                    <CopyIcon className="w-4 h-4" />
                                </button>
                            </div>
                        </div>
                        <div className="flex-1 w-full p-4 overflow-y-auto custom-scrollbar text-lg text-gray-800 dark:text-gray-100 leading-relaxed whitespace-pre-wrap">
                            {isLoading ? (
                                <div className="animate-pulse space-y-3">
                                    <div className="h-4 bg-blue-200 dark:bg-gray-700 rounded w-3/4"></div>
                                    <div className="h-4 bg-blue-200 dark:bg-gray-700 rounded w-1/2"></div>
                                    <div className="h-4 bg-blue-200 dark:bg-gray-700 rounded w-5/6"></div>
                                </div>
                            ) : (
                                session.translatedText || <span className="text-gray-400 italic">Translation will appear here...</span>
                            )}
                        </div>
                    </div>
                </div>

            </div>
        </div>
    );
};

export default TranslateView;
