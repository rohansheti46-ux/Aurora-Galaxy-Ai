
import React, { useState, useEffect, useRef } from 'react';
import type { AdventureSession, AppSettings, StoryTurn } from '../types';
import { generateAdventureTurnStream, generateImage, generateTitleForChat, ApiKeyError } from '../services/geminiService';
import { AdventureIcon } from './icons/AdventureIcon';
import { AuroraLogo } from './icons/AuroraLogo';

interface AdventureViewProps {
    session: AdventureSession;
    updateSession: (data: Partial<AdventureSession>) => void;
    showToast: (message: string) => void;
}

const genres = ['Fantasy', 'Sci-Fi', 'Cyberpunk', 'Mystery', 'Horror', 'Western', 'Historical'];

const AdventureView: React.FC<AdventureViewProps> = ({ session, updateSession, showToast }) => {
    const [input, setInput] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const messagesEndRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [session.turns]);

    const handleStartGame = (genre: string) => {
        updateSession({ genre });
        handleTurn(genre, "Start the story.");
    };

    const handleTurn = async (genre: string, userAction: string) => {
        if (isLoading) return;
        setIsLoading(true);
        setInput('');

        // Optimistically add previous choice to history if this isn't the first turn
        if (session.turns.length > 0) {
            const lastTurnIndex = session.turns.length - 1;
            const updatedTurns = [...session.turns];
            updatedTurns[lastTurnIndex] = { ...updatedTurns[lastTurnIndex], userChoice: userAction };
            updateSession({ turns: updatedTurns });
        }

        try {
            const newTurnId = Date.now().toString();
            const initialTurn: StoryTurn = {
                id: newTurnId,
                narrative: '',
                imagePrompt: '',
                choices: [],
                userChoice: undefined
            };
            
            const newTurns = [...session.turns, initialTurn];
            updateSession({ turns: newTurns });

            // 1. Generate Narrative (Streaming)
            const stream = generateAdventureTurnStream(session.turns, userAction, genre);
            let finalNarrative = '';
            let finalImagePrompt = '';
            let finalChoices: string[] = [];

            for await (const chunk of stream) {
                if (chunk.narrative) {
                    finalNarrative = chunk.narrative;
                    updateSession({
                        turns: newTurns.map(t => t.id === newTurnId ? { ...t, narrative: finalNarrative } : t)
                    });
                }
                if (chunk.isFinal) {
                    finalImagePrompt = chunk.imagePrompt || '';
                    finalChoices = chunk.choices || [];
                    updateSession({
                        turns: newTurns.map(t => t.id === newTurnId ? { ...t, imagePrompt: finalImagePrompt, choices: finalChoices } : t)
                    });
                }
            }
            
            // 2. Generate Title if first turn
            if (session.turns.length === 0) {
                generateTitleForChat(`Adventure: ${genre}`).then(title => updateSession({ title }));
            }

            // 3. Generate Image (Async)
            if (finalImagePrompt) {
                try {
                    const images = await generateImage(finalImagePrompt, { aspectRatio: '16:9' });
                    const imageUrl = images[0];
                    
                    updateSession({ 
                        turns: [...session.turns, { ...initialTurn, narrative: finalNarrative, imagePrompt: finalImagePrompt, choices: finalChoices, imageUrl }].map(t => t.id === newTurnId ? { ...t, imageUrl } : t)
                    });
                } catch(e) {
                    console.error("Failed to generate adventure image", e);
                }
            }

        } catch (error: any) {
            console.error("Adventure Error", error);
            showToast(error instanceof ApiKeyError ? "API Key Missing" : "Game Master is thinking... try again.");
        } finally {
            setIsLoading(false);
        }
    };

    const handleChoice = (choice: string) => {
        handleTurn(session.genre, choice);
    };

    const handleCustomAction = () => {
        if (!input.trim()) return;
        handleTurn(session.genre, input);
    };

    if (session.turns.length === 0 && !isLoading) {
        return (
            <div className="flex flex-col items-center justify-center h-full p-8 text-center">
                <div className="w-20 h-20 bg-gradient-to-br from-orange-500 to-red-600 rounded-2xl flex items-center justify-center mb-6 shadow-lg transform rotate-3">
                    <AdventureIcon className="w-10 h-10 text-white" />
                </div>
                <h2 className="text-4xl font-bold mb-4 text-gray-800 dark:text-white">Choose Your Adventure</h2>
                <p className="text-gray-500 dark:text-gray-400 mb-8 max-w-md">
                    Select a genre to begin an immersive, AI-generated interactive story with dynamic visuals.
                </p>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-4 w-full max-w-2xl">
                    {genres.map(g => (
                        <button 
                            key={g}
                            onClick={() => handleStartGame(g)}
                            className="p-4 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl hover:border-indigo-500 hover:shadow-md transition-all font-semibold text-gray-700 dark:text-gray-200"
                        >
                            {g}
                        </button>
                    ))}
                </div>
            </div>
        );
    }

    const currentTurn = session.turns[session.turns.length - 1];

    return (
        <div className="flex flex-col h-full bg-gray-100 dark:bg-gray-900">
            {/* Story Feed */}
            <div className="flex-1 overflow-y-auto custom-scrollbar p-4 md:p-8 space-y-8">
                {session.turns.slice(0, -1).map((turn, idx) => (
                    <div key={turn.id} className="max-w-3xl mx-auto opacity-60 hover:opacity-100 transition-opacity">
                        <div className="prose prose-lg dark:prose-invert mb-4 font-serif leading-relaxed">
                            {turn.narrative}
                        </div>
                        {turn.imageUrl && (
                            <img src={turn.imageUrl} alt="Scene" className="w-full h-64 object-cover rounded-xl shadow-md mb-4 grayscale hover:grayscale-0 transition-all" />
                        )}
                        <div className="flex justify-end">
                            <div className="px-4 py-2 bg-gray-200 dark:bg-gray-800 rounded-lg text-sm italic text-gray-600 dark:text-gray-400">
                                You: {turn.userChoice}
                            </div>
                        </div>
                        <div className="w-full h-px bg-gray-300 dark:bg-gray-800 my-8" />
                    </div>
                ))}

                {/* Current Turn (Active) */}
                {currentTurn && (
                    <div className="max-w-3xl mx-auto animate-in fade-in slide-in-from-bottom-4 duration-500">
                        {/* Image Area */}
                        <div className="aspect-video w-full bg-black rounded-xl overflow-hidden shadow-2xl mb-6 relative group">
                            {currentTurn.imageUrl ? (
                                <img src={currentTurn.imageUrl} alt="Current Scene" className="w-full h-full object-cover" />
                            ) : (
                                <div className="absolute inset-0 flex items-center justify-center bg-gray-800 animate-pulse">
                                    <span className="text-gray-500 font-medium flex items-center gap-2">
                                        <AdventureIcon className="w-5 h-5" />
                                        Painting the scene...
                                    </span>
                                </div>
                            )}
                            <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent p-4 opacity-0 group-hover:opacity-100 transition-opacity">
                                <p className="text-xs text-white/70 italic">{currentTurn.imagePrompt}</p>
                            </div>
                        </div>

                        {/* Text Area */}
                        <div className="bg-white dark:bg-gray-800 p-6 md:p-8 rounded-2xl shadow-xl border border-gray-200 dark:border-gray-700/50">
                            <div className="prose prose-lg dark:prose-invert max-w-none font-serif leading-relaxed mb-8">
                                {currentTurn.narrative}
                            </div>

                            {/* Choices */}
                            {!isLoading ? (
                                <div className="space-y-3">
                                    {currentTurn.choices.map((choice, idx) => (
                                        <button
                                            key={idx}
                                            onClick={() => handleChoice(choice)}
                                            className="w-full text-left p-4 rounded-xl border border-gray-200 dark:border-gray-700 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 hover:border-indigo-500 dark:hover:border-indigo-500 transition-all group"
                                        >
                                            <span className="font-semibold text-indigo-600 dark:text-indigo-400 mr-2">{idx + 1}.</span>
                                            <span className="text-gray-800 dark:text-gray-200 group-hover:text-indigo-700 dark:group-hover:text-indigo-300">{choice}</span>
                                        </button>
                                    ))}
                                    
                                    <div className="relative mt-4">
                                        <input 
                                            type="text" 
                                            value={input}
                                            onChange={(e) => setInput(e.target.value)}
                                            onKeyDown={(e) => e.key === 'Enter' && handleCustomAction()}
                                            placeholder="Or type your own action..."
                                            className="w-full p-4 bg-gray-50 dark:bg-gray-900/50 border border-gray-200 dark:border-gray-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
                                        />
                                        <button 
                                            onClick={handleCustomAction}
                                            disabled={!input.trim()}
                                            className="absolute right-2 top-1/2 -translate-y-1/2 px-4 py-2 bg-indigo-600 text-white rounded-lg disabled:opacity-50 hover:bg-indigo-500"
                                        >
                                            Act
                                        </button>
                                    </div>
                                </div>
                            ) : (
                                <div className="flex items-center justify-center gap-3 text-gray-500 py-8">
                                    <div className="w-2 h-2 bg-indigo-500 rounded-full animate-bounce" />
                                    <div className="w-2 h-2 bg-indigo-500 rounded-full animate-bounce [animation-delay:0.2s]" />
                                    <div className="w-2 h-2 bg-indigo-500 rounded-full animate-bounce [animation-delay:0.4s]" />
                                    <span className="text-sm font-medium">The Game Master is writing...</span>
                                </div>
                            )}
                        </div>
                    </div>
                )}
                <div ref={messagesEndRef} />
            </div>
        </div>
    );
};

export default AdventureView;
