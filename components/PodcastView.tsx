
import React, { useState, useRef, useEffect } from 'react';
import type { PodcastSession } from '../types';
import { generatePodcastScriptStream, generateMultiSpeakerSpeech, generateTitleForChat, ApiKeyError } from '../services/geminiService';
import { decode, decodeAudioData, bufferToWave } from '../services/audioUtils';
import { PodcastIcon } from './icons/PodcastIcon';
import AudioVisualizer from './AudioVisualizer';
import { DownloadIcon } from './icons/DownloadIcon';

interface PodcastViewProps {
    session: PodcastSession;
    updateSession: (data: Partial<PodcastSession>) => void;
    showToast: (message: string) => void;
}

const PodcastView: React.FC<PodcastViewProps> = ({ session, updateSession, showToast }) => {
    const [topic, setTopic] = useState(session.topic || '');
    const [audioContext, setAudioContext] = useState<AudioContext | null>(null);
    const [analyser, setAnalyser] = useState<AnalyserNode | null>(null);
    const [isPlaying, setIsPlaying] = useState(false);
    
    const audioRef = useRef<HTMLAudioElement>(null);
    const sourceRef = useRef<MediaElementAudioSourceNode | null>(null);

    const isLoading = session.status === 'GENERATING_SCRIPT' || session.status === 'GENERATING_AUDIO';

    // Setup Audio Context for Visualizer
    useEffect(() => {
        if (session.audioUrl && audioRef.current && !sourceRef.current) {
            try {
                const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
                const ctx = new AudioContextClass();
                const ans = ctx.createAnalyser();
                ans.fftSize = 256;
                
                const src = ctx.createMediaElementSource(audioRef.current);
                src.connect(ans);
                ans.connect(ctx.destination);
                
                setAudioContext(ctx);
                setAnalyser(ans);
                sourceRef.current = src;
            } catch (e) {
                console.error("Audio Context Error", e);
            }
        }
    }, [session.audioUrl]);

    const handleGenerate = async () => {
        if (!topic.trim() || isLoading) return;
        
        updateSession({ status: 'GENERATING_SCRIPT', topic, script: [], audioUrl: null });

        try {
            // 1. Generate Script (Streaming)
            const stream = generatePodcastScriptStream(topic);
            const scriptLines: { speaker: 'Host 1' | 'Host 2'; text: string }[] = [];

            for await (const line of stream) {
                const typedLine = { speaker: line.speaker as 'Host 1' | 'Host 2', text: line.text };
                scriptLines.push(typedLine);
                updateSession({ script: [...scriptLines] });
            }

            updateSession({ status: 'GENERATING_AUDIO' });

            if (session.title === 'New Podcast') {
                generateTitleForChat(`Podcast: ${topic}`).then(title => updateSession({ title }));
            }

            // 2. Generate Audio
            const dialogue = scriptLines.map(s => ({ speaker: s.speaker, text: s.text }));
            const speakers = [
                { name: 'Host 1', voice: 'Fenrir' }, // Deep male voice
                { name: 'Host 2', voice: 'Leda' }    // Clear female voice
            ];
            
            const base64Audio = await generateMultiSpeakerSpeech(dialogue, speakers);
            
            // Decode and create URL
            const ctx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
            const decodedBytes = decode(base64Audio);
            const audioBuffer = await decodeAudioData(decodedBytes, ctx, 24000, 1);
            const wavBlob = bufferToWave(audioBuffer);
            const audioUrl = URL.createObjectURL(wavBlob);
            await ctx.close();

            updateSession({ audioUrl, status: 'SUCCESS' });

        } catch (e: any) {
            console.error("Podcast Error", e);
            showToast(e.message);
            updateSession({ status: 'ERROR' });
        }
    };

    return (
        <div className="flex flex-col h-full bg-gray-50 dark:bg-gray-900 p-4 md:p-8 gap-6 overflow-hidden">
            <div className="flex-none">
                <div className="max-w-3xl mx-auto text-center mb-6">
                    <h2 className="text-3xl font-bold mb-2 text-transparent bg-clip-text bg-gradient-to-r from-indigo-500 to-purple-500">
                        Podcast Creator
                    </h2>
                    <p className="text-gray-500 dark:text-gray-400">Turn any topic into an engaging audio conversation.</p>
                </div>

                <div className="max-w-2xl mx-auto flex gap-2 mb-8">
                    <input 
                        type="text" 
                        value={topic}
                        onChange={(e) => setTopic(e.target.value)}
                        placeholder="Enter a topic (e.g., 'The History of Coffee')"
                        className="flex-1 p-4 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 focus:ring-2 focus:ring-indigo-500 outline-none shadow-sm transition-all"
                        disabled={isLoading}
                    />
                    <button 
                        onClick={handleGenerate}
                        disabled={isLoading || !topic.trim()}
                        className="px-6 py-4 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-bold shadow-lg transition-transform hover:scale-105 disabled:opacity-50 disabled:scale-100 flex items-center gap-2"
                    >
                        {isLoading ? (
                            <span className="animate-spin">⏳</span>
                        ) : (
                            <PodcastIcon className="w-5 h-5" />
                        )}
                        {isLoading ? (session.status === 'GENERATING_SCRIPT' ? 'Writing...' : 'Recording...') : 'Create'}
                    </button>
                </div>
            </div>

            <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-2 gap-6 max-w-6xl mx-auto w-full">
                {/* Script View */}
                <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 overflow-hidden flex flex-col shadow-sm">
                    <div className="p-4 border-b border-gray-100 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/50 font-semibold text-gray-700 dark:text-gray-200">
                        Script
                    </div>
                    <div className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar">
                        {session.script.length === 0 && !isLoading && (
                            <div className="text-center text-gray-400 mt-10 italic">
                                Script will appear here...
                            </div>
                        )}
                        {session.script.map((line, idx) => (
                            <div key={idx} className={`flex flex-col ${line.speaker === 'Host 1' ? 'items-start' : 'items-end'}`}>
                                <div className="text-xs text-gray-400 mb-1 px-2">{line.speaker}</div>
                                <div className={`p-3 rounded-2xl max-w-[90%] text-sm leading-relaxed ${line.speaker === 'Host 1' ? 'bg-gray-100 dark:bg-gray-700 rounded-tl-none' : 'bg-indigo-50 dark:bg-indigo-900/20 text-indigo-900 dark:text-indigo-200 rounded-tr-none'}`}>
                                    {line.text}
                                </div>
                            </div>
                        ))}
                        {isLoading && (
                            <div className="space-y-3 animate-pulse">
                                <div className="h-10 bg-gray-200 dark:bg-gray-700 rounded-xl w-3/4"></div>
                                <div className="h-10 bg-gray-200 dark:bg-gray-700 rounded-xl w-2/3 ml-auto"></div>
                                <div className="h-10 bg-gray-200 dark:bg-gray-700 rounded-xl w-1/2"></div>
                            </div>
                        )}
                    </div>
                </div>

                {/* Audio Player & Visualizer */}
                <div className="flex flex-col gap-6">
                    <div className="bg-black rounded-2xl overflow-hidden shadow-xl border border-gray-800 flex flex-col items-center justify-center relative h-64">
                        <div className="absolute inset-0 opacity-30">
                            <AudioVisualizer analyser={analyser} barColor="#818cf8" />
                        </div>
                        
                        {session.audioUrl ? (
                            <div className="z-10 text-center w-full px-8">
                                <div className="w-16 h-16 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-full flex items-center justify-center mx-auto mb-4 shadow-lg animate-pulse">
                                    <PodcastIcon className="w-8 h-8 text-white" />
                                </div>
                                <h3 className="text-white font-bold text-lg mb-1">{session.topic || 'Podcast'}</h3>
                                <p className="text-gray-400 text-sm mb-6">AI Generated • 2 Hosts</p>
                                <audio 
                                    ref={audioRef} 
                                    src={session.audioUrl} 
                                    controls 
                                    className="w-full" 
                                    onPlay={() => { 
                                        setIsPlaying(true); 
                                        if(audioContext?.state === 'suspended') audioContext.resume(); 
                                    }}
                                    onPause={() => setIsPlaying(false)}
                                />
                            </div>
                        ) : (
                            <div className="text-gray-600 flex flex-col items-center">
                                <div className="w-16 h-16 rounded-full border-2 border-gray-800 flex items-center justify-center mb-2">
                                    <PodcastIcon className="w-6 h-6" />
                                </div>
                                <span>Audio Player</span>
                            </div>
                        )}
                    </div>

                    {session.audioUrl && (
                        <a 
                            href={session.audioUrl} 
                            download={`podcast-${Date.now()}.wav`}
                            className="bg-white dark:bg-gray-800 p-4 rounded-xl border border-gray-200 dark:border-gray-700 flex items-center justify-center gap-2 text-indigo-600 dark:text-indigo-400 font-bold hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors cursor-pointer shadow-sm"
                        >
                            <DownloadIcon className="w-5 h-5" />
                            Download Audio
                        </a>
                    )}
                </div>
            </div>
        </div>
    );
};

export default PodcastView;
