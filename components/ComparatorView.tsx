
import React, { useState, useEffect, useRef } from 'react';
import type { ComparatorSession, AppSettings } from '../types';
import { generateChatResponse, generateTitleForChat } from '../services/geminiService';
import { ComparatorIcon } from './icons/ComparatorIcon';
import { CopyIcon } from './icons/CopyIcon';
import { copyToClipboard } from '../utils/clipboard';

interface ComparatorViewProps {
    session: ComparatorSession;
    updateSession: (data: Partial<ComparatorSession>) => void;
    settings: AppSettings;
    showToast: (message: string) => void;
}

const MODELS = [
    { id: 'gemini-2.5-flash', name: 'Gemini 2.5 Flash' },
    { id: 'gemini-2.5-flash-lite', name: 'Gemini 2.5 Flash Lite' },
    { id: 'gemini-3-flash-preview', name: 'Gemini 3.0 Flash' },
];

const ComparatorView: React.FC<ComparatorViewProps> = ({ session, updateSession, settings, showToast }) => {
    const [input, setInput] = useState('');
    const [modelLeft, setModelLeft] = useState(session.modelLeft || 'gemini-2.5-flash');
    const [modelRight, setModelRight] = useState(session.modelRight || 'gemini-3-flash-preview');
    const [isLoading, setIsLoading] = useState(false);
    const scrollLeftRef = useRef<HTMLDivElement>(null);
    const scrollRightRef = useRef<HTMLDivElement>(null);

    // Sync scrolling
    const handleScroll = (source: 'left' | 'right') => {
        const sourceRef = source === 'left' ? scrollLeftRef : scrollRightRef;
        const targetRef = source === 'left' ? scrollRightRef : scrollLeftRef;
        if (sourceRef.current && targetRef.current) {
            targetRef.current.scrollTop = sourceRef.current.scrollTop;
        }
    };

    // Auto scroll to bottom
    useEffect(() => {
        if (scrollLeftRef.current) scrollLeftRef.current.scrollTop = scrollLeftRef.current.scrollHeight;
        if (scrollRightRef.current) scrollRightRef.current.scrollTop = scrollRightRef.current.scrollHeight;
    }, [session.turns]);

    const handleSend = async () => {
        if (!input.trim() || isLoading) return;
        
        setIsLoading(true);
        const userMessage = input;
        setInput('');

        // Create optimistic turn
        const newTurnId = Date.now().toString();
        const newTurn = {
            id: newTurnId,
            userMessage,
            modelLeftResponse: '',
            modelRightResponse: '',
        };
        
        const newTurns = [...(session.turns || []), newTurn];
        updateSession({ turns: newTurns, status: 'GENERATING', modelLeft, modelRight });

        try {
            if (newTurns.length === 1) {
                generateTitleForChat(userMessage).then(title => updateSession({ title }));
            }

            // Construct history for context - simplified for comparator (just previous turns text)
            // Note: This simple history reconstruction might lose some nuance but works for simple comparison
            const historyLeft = newTurns.slice(0, -1).flatMap(t => [
                { role: 'user' as const, content: t.userMessage, id: t.id + 'u' },
                { role: 'assistant' as const, content: t.modelLeftResponse, id: t.id + 'l' }
            ]);
            const historyRight = newTurns.slice(0, -1).flatMap(t => [
                { role: 'user' as const, content: t.userMessage, id: t.id + 'u' },
                { role: 'assistant' as const, content: t.modelRightResponse, id: t.id + 'r' }
            ]);

            // Add current user message
            historyLeft.push({ role: 'user', content: userMessage, id: newTurnId + 'u' });
            historyRight.push({ role: 'user', content: userMessage, id: newTurnId + 'u' });

            // Run parallel requests
            const [resLeft, resRight] = await Promise.all([
                generateChatResponse(historyLeft, false, false, null, settings.systemInstruction, settings.temperature, 'comparator', modelLeft),
                generateChatResponse(historyRight, false, false, null, settings.systemInstruction, settings.temperature, 'comparator', modelRight)
            ]);

            // Update the turn with results
            const finalTurns = newTurns.map(t => t.id === newTurnId ? {
                ...t,
                modelLeftResponse: resLeft.text,
                modelRightResponse: resRight.text,
                usageLeft: resLeft.usage,
                usageRight: resRight.usage
            } : t);

            updateSession({ turns: finalTurns, status: 'IDLE' });

        } catch (e: any) {
            console.error("Comparator Error", e);
            showToast("Error comparing models.");
            updateSession({ status: 'IDLE' });
        } finally {
            setIsLoading(false);
        }
    };

    const handleCopy = (text: string) => {
        copyToClipboard(text).then(() => showToast("Copied!"));
    };

    const renderMarkdown = (content: string) => {
        if ((window as any).marked) {
            return { __html: (window as any).marked.parse(content) };
        }
        return { __html: content };
    };

    return (
        <div className="flex flex-col h-full bg-gray-50 dark:bg-gray-900 p-4 md:p-6">
            <div className="text-center mb-4">
                <h2 className="text-2xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-blue-600 to-cyan-600 mb-1">
                    Model Arena
                </h2>
                <p className="text-xs text-gray-500 dark:text-gray-400">Compare outputs side-by-side.</p>
            </div>

            {/* Headers / Selectors */}
            <div className="grid grid-cols-2 gap-4 mb-4 flex-shrink-0">
                <div className="bg-white dark:bg-gray-800 p-3 rounded-xl border-l-4 border-blue-500 shadow-sm">
                    <select 
                        value={modelLeft} 
                        onChange={(e) => setModelLeft(e.target.value)}
                        className="w-full bg-transparent font-bold text-gray-800 dark:text-gray-200 focus:outline-none"
                        disabled={isLoading}
                    >
                        {MODELS.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
                    </select>
                </div>
                <div className="bg-white dark:bg-gray-800 p-3 rounded-xl border-l-4 border-cyan-500 shadow-sm">
                    <select 
                        value={modelRight} 
                        onChange={(e) => setModelRight(e.target.value)}
                        className="w-full bg-transparent font-bold text-gray-800 dark:text-gray-200 focus:outline-none"
                        disabled={isLoading}
                    >
                        {MODELS.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
                    </select>
                </div>
            </div>

            {/* Split View */}
            <div className="flex-1 grid grid-cols-2 gap-4 overflow-hidden min-h-0">
                {/* Left Column */}
                <div 
                    ref={scrollLeftRef}
                    onScroll={() => handleScroll('left')}
                    className="bg-white dark:bg-gray-800 rounded-2xl shadow-inner border border-gray-200 dark:border-gray-700 overflow-y-auto custom-scrollbar p-4 space-y-6"
                >
                    {(session.turns || []).map(turn => (
                        <div key={turn.id}>
                            <div className="bg-gray-100 dark:bg-gray-700/50 p-3 rounded-lg text-sm text-gray-600 dark:text-gray-300 mb-2 font-medium">
                                {turn.userMessage}
                            </div>
                            <div className="prose prose-sm dark:prose-invert max-w-none">
                                {turn.modelLeftResponse ? (
                                    <div dangerouslySetInnerHTML={renderMarkdown(turn.modelLeftResponse)} />
                                ) : isLoading && turn.id === (session.turns[session.turns.length-1]?.id) ? (
                                    <div className="animate-pulse h-4 bg-gray-200 dark:bg-gray-700 rounded w-3/4"></div>
                                ) : null}
                            </div>
                            {turn.modelLeftResponse && (
                                <div className="flex justify-between items-center mt-2 pt-2 border-t border-gray-100 dark:border-gray-700">
                                    <span className="text-[10px] text-gray-400 font-mono">{turn.usageLeft?.totalTokens || 0} tokens</span>
                                    <button onClick={() => handleCopy(turn.modelLeftResponse)} className="text-gray-400 hover:text-blue-500"><CopyIcon className="w-3 h-3"/></button>
                                </div>
                            )}
                        </div>
                    ))}
                </div>

                {/* Right Column */}
                <div 
                    ref={scrollRightRef}
                    onScroll={() => handleScroll('right')}
                    className="bg-white dark:bg-gray-800 rounded-2xl shadow-inner border border-gray-200 dark:border-gray-700 overflow-y-auto custom-scrollbar p-4 space-y-6"
                >
                    {(session.turns || []).map(turn => (
                        <div key={turn.id}>
                            <div className="bg-gray-100 dark:bg-gray-700/50 p-3 rounded-lg text-sm text-gray-600 dark:text-gray-300 mb-2 font-medium">
                                {turn.userMessage}
                            </div>
                            <div className="prose prose-sm dark:prose-invert max-w-none">
                                {turn.modelRightResponse ? (
                                    <div dangerouslySetInnerHTML={renderMarkdown(turn.modelRightResponse)} />
                                ) : isLoading && turn.id === (session.turns[session.turns.length-1]?.id) ? (
                                    <div className="animate-pulse h-4 bg-gray-200 dark:bg-gray-700 rounded w-3/4"></div>
                                ) : null}
                            </div>
                            {turn.modelRightResponse && (
                                <div className="flex justify-between items-center mt-2 pt-2 border-t border-gray-100 dark:border-gray-700">
                                    <span className="text-[10px] text-gray-400 font-mono">{turn.usageRight?.totalTokens || 0} tokens</span>
                                    <button onClick={() => handleCopy(turn.modelRightResponse)} className="text-gray-400 hover:text-cyan-500"><CopyIcon className="w-3 h-3"/></button>
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            </div>

            {/* Input Area */}
            <div className="mt-4 relative">
                <input 
                    type="text" 
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleSend()}
                    placeholder="Enter a prompt to compare..."
                    className="w-full p-4 pr-12 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    disabled={isLoading}
                />
                <button 
                    onClick={handleSend} 
                    disabled={!input.trim() || isLoading}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-2 bg-gradient-to-r from-blue-600 to-cyan-600 text-white rounded-lg shadow-md disabled:opacity-50 hover:shadow-lg transition-all"
                >
                    <ComparatorIcon className="w-5 h-5" />
                </button>
            </div>
        </div>
    );
};

export default ComparatorView;
