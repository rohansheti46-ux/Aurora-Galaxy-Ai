
import React, { useState } from 'react';
import type { SocialSession } from '../types';
import { generateSocialPostStream, generateImage, generateTitleForChat, ApiKeyError } from '../services/geminiService';
import { SocialIcon } from './icons/SocialIcon';
import { CopyIcon } from './icons/CopyIcon';
import { DownloadIcon } from './icons/DownloadIcon';
import { copyToClipboard } from '../utils/clipboard';

interface SocialViewProps {
    session: SocialSession;
    updateSession: (data: Partial<SocialSession>) => void;
    showToast: (message: string) => void;
}

const platforms = [
    { id: 'twitter', name: 'X (Twitter)', color: 'bg-black', icon: 'X' },
    { id: 'linkedin', name: 'LinkedIn', color: 'bg-blue-700', icon: 'in' },
    { id: 'instagram', name: 'Instagram', color: 'bg-gradient-to-tr from-yellow-400 via-red-500 to-purple-500', icon: 'Ig' },
];

const tones = ['Professional', 'Viral/Hype', 'Casual', 'Funny', 'Inspirational', 'Controversial'];

const SocialView: React.FC<SocialViewProps> = ({ session, updateSession, showToast }) => {
    const [topic, setTopic] = useState(session.topic || '');
    const [platform, setPlatform] = useState<any>(session.platform || 'twitter');
    const [tone, setTone] = useState(session.tone || 'Viral/Hype');
    const [isLoading, setIsLoading] = useState(false);

    const handleGenerate = async () => {
        if (!topic.trim() || isLoading) return;
        setIsLoading(true);
        updateSession({ status: 'GENERATING', topic, platform, tone, generatedContent: '', generatedImageUrl: null });

        try {
            const isFirstPost = session.title === 'New Social Post';
            
            // 1. Generate Text (Streaming)
            const stream = generateSocialPostStream(topic, platform, tone);
            let finalImagePrompt = '';

            for await (const chunk of stream) {
                if (chunk.content) {
                    updateSession({ generatedContent: chunk.content });
                }
                if (chunk.isFinal) {
                    finalImagePrompt = chunk.imagePrompt || '';
                }
            }

            if (isFirstPost) {
                generateTitleForChat(`Post: ${topic}`).then(title => updateSession({ title }));
            }

            // 2. Generate Image
            if (finalImagePrompt) {
                const images = await generateImage(finalImagePrompt, { 
                    aspectRatio: platform === 'instagram' ? '1:1' : '16:9' 
                });
                updateSession({ generatedImageUrl: images[0] });
            }
            
            updateSession({ status: 'IDLE' });

        } catch (error: any) {
            console.error("Social Gen Error", error);
            showToast(error.message);
            updateSession({ status: 'IDLE' });
        } finally {
            setIsLoading(false);
        }
    };

    const handleCopy = () => {
        if (session.generatedContent) {
            copyToClipboard(session.generatedContent).then(() => showToast("Copied text!"));
        }
    };

    const handleDownloadImage = () => {
        if (session.generatedImageUrl) {
            const link = document.createElement('a');
            link.href = session.generatedImageUrl;
            link.download = `social-post-${Date.now()}.png`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
        }
    };

    return (
        <div className="flex flex-col h-full p-4 md:p-8 overflow-y-auto">
            <div className="w-full max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-8">
                {/* Input Panel */}
                <div className="space-y-6">
                    <div>
                        <h2 className="text-3xl font-bold mb-2 text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-pink-500">
                            Social Creator
                        </h2>
                        <p className="text-gray-400">Generate viral posts with matching visuals instantly.</p>
                    </div>

                    <div className="bg-white dark:bg-gray-800 p-6 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-700 space-y-4">
                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Platform</label>
                            <div className="flex gap-2">
                                {platforms.map(p => (
                                    <button 
                                        key={p.id}
                                        onClick={() => setPlatform(p.id)}
                                        className={`flex-1 py-2 px-3 rounded-lg text-sm font-bold transition-all ${platform === p.id ? 'ring-2 ring-indigo-500 bg-gray-100 dark:bg-gray-700' : 'bg-gray-50 dark:bg-gray-900/50 border border-transparent hover:border-gray-300 dark:hover:border-gray-600'}`}
                                    >
                                        <span className={`inline-block w-3 h-3 rounded-full mr-2 ${p.color}`}></span>
                                        {p.name}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Tone</label>
                            <select 
                                value={tone} 
                                onChange={(e) => setTone(e.target.value)}
                                className="w-full p-2.5 bg-gray-50 dark:bg-gray-900/50 border border-gray-200 dark:border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                            >
                                {tones.map(t => <option key={t} value={t}>{t}</option>)}
                            </select>
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Topic / Idea</label>
                            <textarea 
                                value={topic} 
                                onChange={(e) => setTopic(e.target.value)}
                                placeholder="e.g., Launching my new AI app..."
                                className="w-full p-4 bg-gray-50 dark:bg-gray-900/50 border border-gray-200 dark:border-gray-600 rounded-xl resize-none focus:outline-none focus:ring-2 focus:ring-indigo-500 min-h-[120px]"
                            />
                        </div>

                        <button 
                            onClick={handleGenerate} 
                            disabled={isLoading || !topic.trim()} 
                            className="w-full py-3 bg-indigo-600 text-white font-bold rounded-xl hover:bg-indigo-500 transition-colors shadow-lg disabled:opacity-50 flex items-center justify-center gap-2"
                        >
                            {isLoading ? (
                                <>
                                    <span className="animate-spin">⏳</span> Creating...
                                </>
                            ) : (
                                <>
                                    <SocialIcon className="w-5 h-5" /> Generate Post
                                </>
                            )}
                        </button>
                    </div>
                </div>

                {/* Preview Panel */}
                <div className="flex flex-col">
                    <h3 className="text-sm font-bold text-gray-500 uppercase tracking-wider mb-4">Preview</h3>
                    
                    <div className="flex-1 flex items-center justify-center bg-gray-100 dark:bg-gray-900/50 rounded-2xl border border-gray-200 dark:border-gray-800 p-4">
                        {!session.generatedContent && !isLoading ? (
                            <div className="text-center text-gray-400">
                                <SocialIcon className="w-12 h-12 mx-auto mb-2 opacity-20" />
                                <p>Preview will appear here</p>
                            </div>
                        ) : (
                            <div className="w-full max-w-md bg-white dark:bg-black rounded-xl border border-gray-200 dark:border-gray-800 overflow-hidden shadow-xl animate-in fade-in slide-in-from-bottom-4">
                                {/* Fake Header */}
                                <div className="p-4 flex items-center gap-3 border-b border-gray-100 dark:border-gray-800">
                                    <div className="w-10 h-10 bg-gray-300 rounded-full"></div>
                                    <div>
                                        <div className="h-4 w-24 bg-gray-200 dark:bg-gray-800 rounded mb-1"></div>
                                        <div className="h-3 w-16 bg-gray-100 dark:bg-gray-900 rounded"></div>
                                    </div>
                                    <div className="ml-auto text-gray-400">•••</div>
                                </div>
                                
                                {/* Content */}
                                <div className="p-4">
                                    {session.generatedContent ? (
                                        <p className="whitespace-pre-wrap text-gray-900 dark:text-white leading-relaxed">{session.generatedContent}</p>
                                    ) : (
                                        <div className="space-y-2 animate-pulse">
                                            <div className="h-4 bg-gray-200 dark:bg-gray-800 rounded w-3/4"></div>
                                            <div className="h-4 bg-gray-200 dark:bg-gray-800 rounded w-full"></div>
                                            <div className="h-4 bg-gray-200 dark:bg-gray-800 rounded w-5/6"></div>
                                        </div>
                                    )}
                                </div>

                                {/* Image */}
                                <div className="bg-gray-100 dark:bg-gray-900 min-h-[200px] relative">
                                    {session.generatedImageUrl ? (
                                        <img src={session.generatedImageUrl} alt="Post Visual" className="w-full h-auto object-cover" />
                                    ) : isLoading ? (
                                        <div className="absolute inset-0 flex items-center justify-center">
                                            <span className="text-xs text-gray-500 animate-pulse">Generating Visual...</span>
                                        </div>
                                    ) : null}
                                </div>

                                {/* Actions */}
                                <div className="p-4 border-t border-gray-100 dark:border-gray-800 flex justify-between text-gray-500">
                                    <span>❤️ 1.2k</span>
                                    <span>🔁 450</span>
                                    <span>💬 89</span>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Tool Actions */}
                    {session.generatedContent && (
                        <div className="mt-4 flex justify-center gap-4">
                            <button onClick={handleCopy} className="flex items-center gap-2 px-4 py-2 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors text-sm font-medium">
                                <CopyIcon className="w-4 h-4" /> Copy Text
                            </button>
                            <button onClick={handleDownloadImage} disabled={!session.generatedImageUrl} className="flex items-center gap-2 px-4 py-2 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors text-sm font-medium disabled:opacity-50">
                                <DownloadIcon className="w-4 h-4" /> Save Image
                            </button>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default SocialView;
