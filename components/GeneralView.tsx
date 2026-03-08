
import React, { useState, useEffect, useRef } from 'react';
import type { GeneralSession, ChatMessage } from '../types';
import { generateChatResponse, generateTitleForChat, ApiKeyError } from '../services/geminiService';
import { SearchIcon } from './icons/SearchIcon';
import { AuroraLogo } from './icons/AuroraLogo';
import { LinkIcon } from './icons/LinkIcon';
import { CopyIcon } from './icons/CopyIcon';
import { copyToClipboard } from '../utils/clipboard';

const InfoCard: React.FC<{ title: string; value: string | null; error: string | null; icon: string; isLive?: boolean; }> = ({ title, value, error, icon, isLive = false }) => (
    <div className="bg-gray-800/50 p-4 rounded-xl shadow-sm border border-gray-700/50 flex items-start gap-4 transition-all hover:bg-gray-800">
        <div className="text-3xl flex-shrink-0 mt-1">{icon}</div>
        <div className="min-w-0 flex-1">
             <div className="flex items-center gap-2 mb-1">
                <h3 className="text-xs font-black uppercase text-gray-500 tracking-widest">{title}</h3>
                {isLive && (
                    <div className="flex items-center gap-1.5">
                        <span className="relative flex h-2 w-2">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
                            <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500"></span>
                        </span>
                        <span className="text-[10px] font-bold text-green-500 uppercase tracking-tighter">Live</span>
                    </div>
                )}
            </div>
            {value ? <p className="text-lg font-bold text-indigo-300 break-all leading-tight">{value}</p> : error ? <p className="text-sm text-yellow-400/80 leading-snug">{error}</p> : <div className="h-6 w-32 bg-gray-700 rounded animate-pulse mt-1"></div>}
        </div>
    </div>
);

const GeneralView: React.FC<{
  session: GeneralSession;
  updateSession: (data: Partial<GeneralSession>) => void;
  showToast: (message: string) => void;
}> = ({ session, updateSession, showToast }) => {
  const [location, setLocation] = useState<{ latitude: number; longitude: number } | null>(null);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [ipAddress, setIpAddress] = useState<string | null>(null);
  const [ipError, setIpError] = useState<string | null>(null);
  const [isLiveLocation, setIsLiveLocation] = useState(false);
  const locationWatchId = useRef<number | null>(null);
  
  const [query, setQuery] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [searchResult, setSearchResult] = useState<ChatMessage | null>(null);

  useEffect(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => setLocation({ latitude: position.coords.latitude, longitude: position.coords.longitude }),
        (error) => setLocationError(`Error: ${error.message}`)
      );
    } else setLocationError("Geolocation not supported.");

    fetch('https://api.ipify.org?format=json')
      .then(res => res.json())
      .then(data => setIpAddress(data.ip))
      .catch(() => setIpError('Fetch failed.'));

    return () => { if (locationWatchId.current !== null) navigator.geolocation.clearWatch(locationWatchId.current); };
  }, [session.id]);
  
  const handleToggleLiveLocation = () => {
    if (isLiveLocation) {
        if (locationWatchId.current !== null) navigator.geolocation.clearWatch(locationWatchId.current);
        setIsLiveLocation(false);
    } else {
        if (!navigator.geolocation) return;
        locationWatchId.current = navigator.geolocation.watchPosition(
            (pos) => setLocation({ latitude: pos.coords.latitude, longitude: pos.coords.longitude }),
            (err) => { setLocationError(err.message); setIsLiveLocation(false); },
            { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
        );
        setIsLiveLocation(true);
    }
  };

  const handleSearch = async () => {
    if (!query.trim() || isLoading) return;
    if (!location) { showToast("Location needed for search."); return; }
    
    setIsLoading(true);
    setSearchResult(null);
    try {
      const userMsg: ChatMessage = { id: `${Date.now()}-u`, role: 'user', content: query };
      const res = await generateChatResponse([userMsg], false, true, location, "You are a local search guide. Help user find nearby places.");
      const asstMsg: ChatMessage = { id: `${Date.now()}-a`, role: 'assistant', content: res.text, groundingMetadata: res.groundingMetadata };
      setSearchResult(asstMsg);
      if (session.title === 'New General') {
          const title = await generateTitleForChat(query);
          updateSession({ title });
      }
    } catch (error: any) {
        setSearchResult({ id: `e`, role: 'assistant', content: `Search failed: ${error.message}` });
    } finally {
        setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-full p-4 md:p-8 overflow-y-auto">
        <div className="w-full max-w-4xl mx-auto space-y-8 pb-10">
            <div className="text-center md:text-left">
                <h2 className="text-3xl font-extrabold mb-2 text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-pink-500">Local Intelligence</h2>
                <p className="text-gray-400 font-medium">Real-time coordinates, network diagnostics, and proximity search.</p>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <InfoCard title="Coordinates" value={location ? `${location.latitude.toFixed(4)}, ${location.longitude.toFixed(4)}` : null} error={locationError} icon="📍" isLive={isLiveLocation} />
                <InfoCard title="Network Address" value={ipAddress} error={ipError} icon="🌐" />
            </div>

            <div className="bg-gray-800/40 p-5 rounded-2xl border border-gray-700/50 flex items-center justify-between flex-wrap gap-4 shadow-xl">
                <div className="min-w-[200px]">
                    <h3 className="font-bold text-gray-200">Live Tracker</h3>
                    <p className="text-xs text-gray-500 mt-0.5">Continuously sync position for precise nearby logic.</p>
                </div>
                <div className="flex items-center gap-4">
                    <button onClick={() => location && copyToClipboard(`https://www.google.com/maps?q=${location.latitude},${location.longitude}`).then(() => showToast("Copied"))} disabled={!location} className="flex items-center gap-2 px-4 py-2 bg-white/5 hover:bg-white/10 text-xs font-black uppercase tracking-widest rounded-xl transition-all border border-white/10 disabled:opacity-30"><LinkIcon /> Maps Link</button>
                    <div onClick={handleToggleLiveLocation} className={`relative w-12 h-6 rounded-full transition-colors cursor-pointer ${isLiveLocation ? 'bg-green-500' : 'bg-gray-600'}`}><span className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full transition-transform ${isLiveLocation ? 'translate-x-6' : 'translate-x-0'}`}></span></div>
                </div>
            </div>

            <div className="space-y-4">
                <h3 className="text-sm font-black uppercase text-gray-500 tracking-widest ml-1">Smart Proximity Search</h3>
                <div className="relative group">
                    <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none transition-colors group-focus-within:text-indigo-500 text-gray-500"><SearchIcon className="w-5 h-5" /></div>
                    <input type="text" value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && handleSearch()} placeholder="Find cafes, shops, or parks nearby..." className="w-full p-5 pl-12 bg-gray-800/50 border border-gray-700/50 rounded-2xl focus:outline-none focus:ring-4 focus:ring-indigo-500/20 focus:bg-gray-800 border-indigo-500/10 focus:border-indigo-500 transition-all text-gray-100 placeholder-gray-500 text-base md:text-lg shadow-inner" disabled={isLoading} />
                    <button onClick={handleSearch} disabled={isLoading || !query.trim()} className="absolute right-2 top-2 bottom-2 px-6 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl shadow-lg transition-all disabled:opacity-50 text-xs uppercase tracking-widest">Search</button>
                </div>
            </div>

            <div className="min-h-[10rem]">
                {isLoading && <div className="flex justify-center items-center pt-8"><div className="flex items-center gap-3 p-5 rounded-2xl bg-gray-800/80 shadow-2xl border border-indigo-500/20"><div className="w-2 h-2 bg-indigo-500 rounded-full animate-bounce"></div><div className="w-2 h-2 bg-indigo-500 rounded-full animate-bounce [animation-delay:0.2s]"></div><div className="w-2 h-2 bg-indigo-500 rounded-full animate-bounce [animation-delay:0.4s]"></div><span className="text-xs font-black uppercase tracking-widest text-indigo-400">Scanning Proximity...</span></div></div>}
                {searchResult && (
                    <div className="relative flex items-start gap-4 mt-6 animate-in fade-in slide-in-from-bottom-4">
                        <div className="flex-shrink-0 mt-1"><AuroraLogo showText={false} className="w-8 h-8" /></div>
                        <div className="flex-grow flex flex-col min-w-0">
                            <div className="text-[10px] font-black text-indigo-500 ml-1 mb-1 uppercase tracking-widest">Aurora Scout</div>
                            <div className="prose prose-invert max-w-none p-5 md:p-8 rounded-3xl shadow-2xl bg-gray-800/60 border border-white/5 rounded-bl-none">
                                <div dangerouslySetInnerHTML={{ __html: (window as any).marked.parse(searchResult.content) }} />
                                {searchResult.groundingMetadata?.groundingChunks && (
                                    <div className="mt-6 pt-4 border-t border-white/10">
                                        <h4 className="text-[10px] font-black text-gray-500 mb-3 uppercase tracking-tighter">Recommended Locations:</h4>
                                        <div className="space-y-3">
                                            {searchResult.groundingMetadata.groundingChunks.filter((c:any)=>c.maps).map((chunk: any, i: number) => (
                                                <a key={i} href={chunk.maps.uri} target="_blank" rel="noreferrer" className="flex items-center gap-3 p-3 bg-white/5 hover:bg-white/10 rounded-xl transition-all border border-white/5 group">
                                                    <span className="text-xl">📍</span>
                                                    <div className="min-w-0">
                                                        <p className="font-bold text-sm text-gray-100 group-hover:text-indigo-400 transition-colors truncate">{chunk.maps.title}</p>
                                                        <p className="text-[10px] text-gray-500 font-mono">View on Google Maps ↗</p>
                                                    </div>
                                                </a>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                        <button onClick={() => copyToClipboard(searchResult.content).then(() => showToast("Copied"))} className="absolute top-8 right-2 text-gray-500 hover:text-white p-2 transition-colors"><CopyIcon className="w-4 h-4" /></button>
                    </div>
                )}
            </div>
        </div>
    </div>
  );
};

export default GeneralView;
