
import React, { useState } from 'react';
import type { NewsSession, Article } from '../types';
import { generateNews, generateTitleForChat } from '../services/geminiService';
import { NewsIcon } from './icons/NewsIcon';
import { SearchIcon } from './icons/SearchIcon';

interface NewsViewProps {
    session: NewsSession;
    updateSession: (data: Partial<NewsSession>) => void;
    showToast: (message: string) => void;
}

const NewsView: React.FC<NewsViewProps> = ({ session, updateSession, showToast }) => {
    const [topic, setTopic] = useState(session.topic || '');
    const [isLoading, setIsLoading] = useState(false);

    const handleSearch = async () => {
        if (!topic.trim() || isLoading) return;
        setIsLoading(true);
        updateSession({ status: 'SEARCHING', topic, articles: [] });

        try {
            const result = await generateNews(topic);
            updateSession({ articles: result.articles || [], status: 'SUCCESS' });
            
            if (session.title === 'New News Briefing') {
                generateTitleForChat(`News about ${topic}`).then(title => updateSession({ title }));
            }
        } catch (e: any) {
            console.error("News Error", e);
            showToast("Failed to fetch news.");
            updateSession({ status: 'ERROR' });
        } finally {
            setIsLoading(false);
        }
    };

    const getValidUrl = (article: Article) => {
        // Fallback: If URL is missing, invalid, or generic 'example.com', create a Google Search link
        if (article.url && article.url.startsWith('http') && !article.url.includes('example.com')) {
            return article.url;
        }
        return `https://www.google.com/search?q=${encodeURIComponent(article.title + " " + article.source)}`;
    };

    return (
        <div className="flex flex-col h-full bg-gray-50 dark:bg-gray-900 p-4 md:p-8 overflow-y-auto">
            <div className="w-full max-w-6xl mx-auto space-y-8">
                {/* Header */}
                <div className="text-center">
                    <h2 className="text-3xl font-bold mb-2 text-gray-800 dark:text-white flex items-center justify-center gap-3">
                        <span className="p-2 bg-blue-600 rounded-lg text-white"><NewsIcon className="w-6 h-6"/></span>
                        Smart Briefing
                    </h2>
                    <p className="text-gray-500 dark:text-gray-400">AI-curated news summaries powered by Google Search.</p>
                </div>

                {/* Search Bar */}
                <div className="max-w-2xl mx-auto relative group">
                    <div className="absolute inset-0 bg-blue-500/20 rounded-xl blur-lg transition-opacity opacity-0 group-hover:opacity-100"></div>
                    <div className="relative flex shadow-lg rounded-xl bg-white dark:bg-gray-800 overflow-hidden border border-gray-200 dark:border-gray-700">
                        <input 
                            type="text" 
                            value={topic}
                            onChange={(e) => setTopic(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                            placeholder="What do you want to know about? (e.g. 'SpaceX', 'AI Regulations')"
                            className="flex-1 p-4 bg-transparent outline-none text-gray-800 dark:text-white placeholder-gray-400"
                            disabled={isLoading}
                        />
                        <button 
                            onClick={handleSearch}
                            disabled={isLoading || !topic.trim()}
                            className="px-6 bg-blue-600 hover:bg-blue-700 text-white font-bold transition-colors flex items-center gap-2"
                        >
                            {isLoading ? <span className="animate-spin">⏳</span> : <SearchIcon className="w-5 h-5" />}
                            Brief Me
                        </button>
                    </div>
                </div>

                {/* Results Grid */}
                {isLoading && (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 animate-pulse">
                        {[1, 2, 3].map(i => (
                            <div key={i} className="h-64 bg-gray-200 dark:bg-gray-800 rounded-2xl"></div>
                        ))}
                    </div>
                )}

                {session.articles.length > 0 && (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
                        {session.articles.map((article, idx) => (
                            <a 
                                key={idx} 
                                href={getValidUrl(article)} 
                                target="_blank" 
                                rel="noopener noreferrer"
                                className="group bg-white dark:bg-gray-800 rounded-2xl p-6 shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all border border-gray-200 dark:border-gray-700 flex flex-col h-full"
                            >
                                <div className="flex justify-between items-start mb-4">
                                    <span className="bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 text-xs font-bold px-3 py-1 rounded-full uppercase tracking-wider">
                                        {article.source}
                                    </span>
                                    <span className="text-xs text-gray-400 font-mono">{article.publishedTime}</span>
                                </div>
                                <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-3 group-hover:text-blue-500 transition-colors line-clamp-2">
                                    {article.title}
                                </h3>
                                <p className="text-gray-600 dark:text-gray-300 text-sm leading-relaxed mb-6 flex-1">
                                    {article.summary}
                                </p>
                                <div className="flex items-center text-blue-600 dark:text-blue-400 text-sm font-bold gap-2">
                                    Read Source <span>→</span>
                                </div>
                            </a>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
};

export default NewsView;
