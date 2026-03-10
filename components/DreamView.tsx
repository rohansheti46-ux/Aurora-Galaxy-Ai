
import React, { useState } from 'react';
import type { DreamSession } from '../types';
import { generateImage, interpretDreamStream, generateTitleForChat } from '../services/geminiService';
import { DreamIcon } from './icons/DreamIcon';

interface DreamViewProps {
    session: DreamSession;
    updateSession: (data: Partial<DreamSession>) => void;
    showToast: (message: string) => void;
}

const DreamView: React.FC<DreamViewProps> = ({ session, updateSession, showToast }) => {
    const [input, setInput] = useState(session.description || '');
    const [isLoading, setIsLoading] = useState(false);

    const handleInterpret = async () => {
        if (!input.trim() || isLoading) return;
        setIsLoading(true);
        updateSession({ status: 'INTERPRETING', description: input, interpretation: '', imageUrl: null });

        try {
            const isFirstInterpretation = session.title === 'New Dream';
            
            // Start image generation in background
            const imagePromise = generateImage(`Surreal, dreamlike, artistic interpretation of: ${input}. Ethereal lighting, Salvador Dali style, abstract, mystical.`, { aspectRatio: '16:9' });

            // Stream interpretation for immediate feedback
            const stream = interpretDreamStream(input);
            for await (const text of stream) {
                updateSession({ interpretation: text });
            }

            const images = await imagePromise;
            updateSession({ imageUrl: images[0], status: 'SUCCESS' });

            if (isFirstInterpretation) {
                generateTitleForChat(`Dream: ${input}`).then(title => updateSession({ title }));
            }

        } catch (e: any) {
            console.error("Dream Error", e);
            showToast("Failed to interpret dream.");
            updateSession({ status: 'ERROR' });
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="flex flex-col h-full bg-black relative overflow-hidden">
            {/* Dynamic Background */}
            {session.imageUrl && (
                <div className="absolute inset-0 z-0 opacity-40 animate-in fade-in duration-1000">
                    <img src={session.imageUrl} className="w-full h-full object-cover blur-sm scale-105" alt="Dream Background" />
                    <div className="absolute inset-0 bg-gradient-to-t from-black via-black/50 to-transparent"></div>
                </div>
            )}

            <div className="relative z-10 flex flex-col h-full p-6 md:p-12 max-w-4xl mx-auto w-full">
                
                {/* Input Section (Centered initially, moves top when result exists) */}
                <div className={`transition-all duration-700 ease-in-out ${session.interpretation ? 'flex-none' : 'flex-1 flex flex-col justify-center'}`}>
                    <div className="text-center mb-8">
                        <div className={`w-20 h-20 mx-auto bg-indigo-900/50 rounded-full flex items-center justify-center mb-4 border border-indigo-500/30 shadow-[0_0_30px_rgba(99,102,241,0.3)] transition-all duration-700 ${isLoading ? 'animate-pulse scale-110' : ''}`}>
                            <DreamIcon className="w-10 h-10 text-indigo-300" />
                        </div>
                        <h2 className="text-4xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-indigo-200 via-purple-200 to-pink-200 mb-2">
                            Dream Weaver
                        </h2>
                        <p className="text-indigo-200/60 text-lg">Describe your dream to reveal its hidden meaning.</p>
                    </div>

                    <div className="max-w-2xl mx-auto w-full relative">
                        <textarea 
                            value={input}
                            onChange={(e) => setInput(e.target.value)}
                            placeholder="I was flying over a city made of glass..."
                            className="w-full p-6 bg-white/10 backdrop-blur-md border border-white/20 rounded-2xl text-white placeholder-indigo-200/30 outline-none focus:border-indigo-400 focus:bg-white/15 transition-all text-lg shadow-xl resize-none"
                            rows={session.interpretation ? 2 : 4}
                            disabled={isLoading}
                        />
                        <button 
                            onClick={handleInterpret}
                            disabled={isLoading || !input.trim()}
                            className="absolute bottom-4 right-4 px-6 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl shadow-lg transition-all disabled:opacity-0"
                        >
                            {isLoading ? 'Weaving...' : 'Interpret'}
                        </button>
                    </div>
                </div>

                {/* Result Section */}
                {session.interpretation && (
                    <div className="flex-1 overflow-y-auto custom-scrollbar mt-8 animate-in slide-in-from-bottom-10 fade-in duration-700">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-start">
                            {/* Visual */}
                            <div className="relative group rounded-3xl overflow-hidden shadow-2xl border border-white/10 aspect-video md:aspect-square">
                                <img src={session.imageUrl!} alt="Dream Visualization" className="w-full h-full object-cover" />
                                <div className="absolute inset-0 bg-gradient-to-t from-black/80 to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-end p-6">
                                    <p className="text-white/80 italic text-sm">"Visual manifestation of your subconscious"</p>
                                </div>
                            </div>

                            {/* Text */}
                            <div className="bg-black/40 backdrop-blur-xl p-8 rounded-3xl border border-white/10 shadow-2xl">
                                <h3 className="text-2xl font-serif text-indigo-300 mb-4 border-b border-white/10 pb-2">Interpretation</h3>
                                <div className="prose prose-invert prose-lg leading-relaxed text-gray-300">
                                    <div dangerouslySetInnerHTML={{ __html: (window as any).marked ? (window as any).marked.parse(session.interpretation) : session.interpretation }} />
                                </div>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default DreamView;