
import React, { useState, useRef, useEffect } from 'react';
import type { DeviceSession, DeviceLog } from '../types';
import { generateDevicePlan, generateTitleForChat } from '../services/geminiService';
import { ControllerIcon } from './icons/ControllerIcon';
import { CloseIcon } from './icons/CloseIcon';
import { AuroraLogo } from './icons/AuroraLogo';

interface ControllerViewProps {
    session: DeviceSession;
    updateSession: (data: Partial<DeviceSession>) => void;
    showToast: (message: string) => void;
}

const EyeIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4">
        <path strokeLinecap="round" strokeLinejoin="round" d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
    </svg>
);

const EyeSlashIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4">
        <path strokeLinecap="round" strokeLinejoin="round" d="M3.98 8.223A10.477 10.477 0 001.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.45 10.45 0 0112 4.5c4.756 0 8.773 3.162 10.065 7.498a10.523 10.523 0 01-4.293 5.774M6.228 6.228L3 3m3.228 3.228l3.65 3.65m7.894 7.894L21 21m-3.228-3.228l-3.65-3.65m0 0a3 3 0 10-4.243-4.243m4.242 4.242L9.88 9.88" />
    </svg>
);

const InfoIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5">
        <path strokeLinecap="round" strokeLinejoin="round" d="M11.25 11.25l.041-.02a.75.75 0 011.063.852l-.708 2.836a.75.75 0 001.063.853l.041-.021M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9-3.75h.008v.008H12V8.25z" />
    </svg>
);

const ControllerView: React.FC<ControllerViewProps> = ({ session, updateSession, showToast }) => {
    const [command, setCommand] = useState('');
    const [isScreenSharing, setIsScreenSharing] = useState(false);
    const [hidePreview, setHidePreview] = useState(false);
    const [showInfo, setShowInfo] = useState(session.logs.length === 0);
    const [isScreenShareSupported, setIsScreenShareSupported] = useState(true);
    
    const logsEndRef = useRef<HTMLDivElement>(null);
    const videoRef = useRef<HTMLVideoElement>(null);
    const streamRef = useRef<MediaStream | null>(null);

    useEffect(() => {
        logsEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [session.logs]);

    useEffect(() => {
        // Check for screen share support on mount
        if (!navigator.mediaDevices || typeof navigator.mediaDevices.getDisplayMedia !== 'function') {
            setIsScreenShareSupported(false);
        }

        return () => {
            if (streamRef.current) {
                streamRef.current.getTracks().forEach(track => track.stop());
            }
        };
    }, []);

    const startScreenShare = async () => {
        if (!isScreenShareSupported) {
            showToast("Screen sharing is not supported on this device.");
            return;
        }

        try {
            const stream = await navigator.mediaDevices.getDisplayMedia({ 
                video: true,
                audio: false 
            });
            
            if (videoRef.current) {
                videoRef.current.srcObject = stream;
                if (!hidePreview) videoRef.current.play().catch(e => console.error("Play failed", e));
            }
            streamRef.current = stream;
            setIsScreenSharing(true);
            
            stream.getVideoTracks()[0].onended = () => {
                setIsScreenSharing(false);
                streamRef.current = null;
                addLog("Visual link disconnected by user.", "warning");
            };

            addLog("Visual link established. Ready for analysis.", "success");
            if (!hidePreview) {
                showToast("Tip: Use 'Hide Preview' if the infinite mirror effect is distracting.");
            }

        } catch (e: any) {
            console.error("Failed to share screen", e);
            const msg = e.name === 'NotAllowedError' ? "Permission denied." : e.message || "Unknown error.";
            addLog(`Failed to connect visual link: ${msg}`, "error");
        }
    };

    const stopScreenShare = () => {
        if (streamRef.current) {
            streamRef.current.getTracks().forEach(track => track.stop());
            streamRef.current = null;
        }
        if (videoRef.current) {
            videoRef.current.srcObject = null;
        }
        setIsScreenSharing(false);
        addLog("Visual link disconnected.", "warning");
    };

    useEffect(() => {
        if (videoRef.current && streamRef.current) {
            if (hidePreview) {
                videoRef.current.pause();
            } else {
                videoRef.current.play().catch(() => {});
            }
        }
    }, [hidePreview]);

    const captureFrame = (): string | null => {
        if (!videoRef.current || !streamRef.current) return null;

        const canvas = document.createElement('canvas');
        const vid = videoRef.current;
        
        // Ensure we have dimensions
        if (vid.videoWidth === 0 || vid.videoHeight === 0) return null;

        canvas.width = vid.videoWidth;
        canvas.height = vid.videoHeight;
        const ctx = canvas.getContext('2d');
        if (!ctx) return null;
        
        ctx.drawImage(vid, 0, 0);
        return canvas.toDataURL('image/jpeg').split(',')[1];
    };

    const addLog = (message: string, type: DeviceLog['type'] = 'info') => {
        const newLog: DeviceLog = {
            id: `${Date.now()}-${Math.random()}`,
            type,
            message,
            timestamp: Date.now(),
        };
        updateSession({ logs: [...session.logs, newLog] });
    };

    const executePlan = async (planText: string) => {
        const lines = planText.split('\n').filter(l => l.trim());
        
        for (const line of lines) {
            const trimmed = line.trim();
            let logType: DeviceLog['type'] = 'info';
            let message = trimmed;
            let delay = 600;

            if (trimmed.startsWith('@ ')) {
                 message = trimmed.substring(2);
                 logType = 'info'; 
            } else if (trimmed.startsWith('> ')) {
                message = trimmed.substring(2);
                logType = 'action';
            } else if (trimmed.startsWith('! ')) {
                logType = 'warning';
                message = trimmed.substring(2);
            } else if (trimmed.startsWith('* ')) {
                logType = 'success';
                message = trimmed.substring(2);
            } else if (trimmed.startsWith('$ ')) {
                logType = 'action';
                const url = trimmed.substring(2).trim();
                message = `Opening URL: ${url}`;
                setTimeout(() => {
                     if (url.startsWith('http') || url.startsWith('mailto:')) {
                        window.open(url, '_blank');
                     }
                }, 800);
            } else {
                continue; 
            }

            await new Promise(resolve => setTimeout(resolve, delay));
            addLog(message, trimmed.startsWith('@ ') ? 'info' : logType);
        }
        updateSession({ status: 'IDLE' });
    };

    const handleCommand = async () => {
        if (!command.trim() || session.status === 'EXECUTING') return;
        
        const cmd = command;
        setCommand('');
        updateSession({ status: 'EXECUTING' });
        
        if (session.logs.length <= 2) {
            generateTitleForChat(cmd).then(title => updateSession({ title }));
        }

        addLog(`> ${cmd}`, 'action');
        
        const currentScreenFrame = captureFrame();
        if (currentScreenFrame) {
            addLog("Analyzing screen content...", 'info');
        } else if (!isScreenSharing) {
            addLog("No visual input available. Analyzing text only.", 'warning');
        }

        try {
            const plan = await generateDevicePlan(cmd, currentScreenFrame || undefined);
            await executePlan(plan);
        } catch (err: any) {
            addLog(`Error: ${err.message}`, 'error');
            updateSession({ status: 'IDLE' });
        }
    };

    const getLogBubbleStyle = (type: DeviceLog['type'], isUser: boolean) => {
        if (isUser) return 'bg-indigo-600 text-white rounded-br-none';
        switch (type) {
            case 'error': return 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-800 rounded-bl-none';
            case 'warning': return 'bg-yellow-100 dark:bg-yellow-900/30 text-yellow-800 dark:text-yellow-300 border border-yellow-200 dark:border-yellow-800 rounded-bl-none';
            case 'success': return 'bg-green-100 dark:bg-green-900/30 text-green-800 dark:text-green-300 border border-green-200 dark:border-green-800 rounded-bl-none';
            case 'action': return 'bg-blue-50 dark:bg-blue-900/20 text-blue-800 dark:text-blue-300 border border-blue-100 dark:border-blue-800 font-medium rounded-bl-none';
            default: return 'bg-gray-100 dark:bg-gray-700 text-gray-800 dark:text-gray-200 rounded-bl-none';
        }
    };

    return (
        <div className="flex flex-col h-full bg-gray-50 dark:bg-gray-900 p-4 md:p-6 gap-6 overflow-hidden relative">
            
            {/* Capability Info Modal */}
            {showInfo && (
                <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
                    <div className="bg-white dark:bg-gray-800 rounded-2xl max-w-md w-full shadow-2xl border border-gray-200 dark:border-gray-700 animate-in fade-in zoom-in duration-200">
                        <div className="p-5 border-b border-gray-200 dark:border-gray-700 flex justify-between items-center bg-gray-50 dark:bg-gray-800/50 rounded-t-2xl">
                            <h3 className="text-lg font-bold flex items-center gap-2 text-gray-800 dark:text-gray-100">
                                <InfoIcon /> Controller Capabilities
                            </h3>
                            <button onClick={() => setShowInfo(false)} className="text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 transition-colors">
                                <CloseIcon className="w-5 h-5" />
                            </button>
                        </div>
                        <div className="p-6 space-y-4 text-sm text-gray-600 dark:text-gray-300">
                            <div className="space-y-3">
                                <p className="flex gap-2">
                                    <span className="font-bold text-indigo-600 dark:text-indigo-400 whitespace-nowrap">Visual Co-Pilot:</span>
                                    <span>Aurora analyzes your screen to provide strategy, debug code, or find UI elements.</span>
                                </p>
                                <p className="flex gap-2">
                                    <span className="font-bold text-red-500 dark:text-red-400 whitespace-nowrap">Limitations:</span>
                                    <span>Due to browser security sandboxing, Aurora <span className="font-bold underline">cannot</span> control your mouse, keyboard, or launch desktop apps directly.</span>
                                </p>
                            </div>
                            
                            <div className="bg-indigo-50 dark:bg-indigo-900/20 p-4 rounded-lg border border-indigo-100 dark:border-indigo-800">
                                <p className="font-bold text-indigo-700 dark:text-indigo-300 mb-1 text-xs uppercase tracking-wide">Example</p>
                                <p className="italic text-gray-700 dark:text-gray-300">"I see Minecraft. I can't mine that block for you, but I recommend you use a Diamond Pickaxe here."</p>
                            </div>
                            
                            <p className="text-xs text-gray-500 dark:text-gray-400 pt-2 border-t border-gray-100 dark:border-gray-700">
                                <strong>Tip:</strong> If you see an "infinite mirror" effect, toggle <strong>Hide Preview</strong> or ensure the controller is not full-screen.
                            </p>
                        </div>
                        <div className="p-4 border-t border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/50 rounded-b-2xl flex justify-end">
                            <button onClick={() => setShowInfo(false)} className="px-5 py-2 bg-indigo-600 text-white rounded-lg font-medium hover:bg-indigo-500 transition-colors shadow-md">
                                Understood
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Main Grid Layout */}
            <div className="flex-1 grid grid-cols-1 lg:grid-cols-3 gap-6 min-h-0">
                
                {/* Visual Feed Panel (Left/Top) */}
                <div className="lg:col-span-2 flex flex-col bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden relative min-h-[300px]">
                    {/* Header */}
                    <div className="px-4 py-3 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between bg-gray-50/50 dark:bg-gray-800/50 flex-wrap gap-2">
                        <div className="flex items-center gap-2">
                            <div className={`w-2.5 h-2.5 rounded-full shadow-sm transition-colors duration-300 ${isScreenSharing ? 'bg-green-500 animate-pulse' : 'bg-red-400'}`} />
                            <h3 className="font-semibold text-gray-700 dark:text-gray-200">Visual Feed</h3>
                        </div>
                        <div className="flex gap-2 flex-wrap">
                            {isScreenSharing && (
                                <button 
                                    onClick={() => setHidePreview(!hidePreview)} 
                                    className="flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 bg-white dark:bg-gray-700 border border-gray-200 dark:border-gray-600 text-gray-600 dark:text-gray-300 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-600 transition-colors whitespace-nowrap"
                                >
                                    {hidePreview ? <EyeIcon /> : <EyeSlashIcon />}
                                    {hidePreview ? 'Show Preview' : 'Hide Preview'}
                                </button>
                            )}
                            <button 
                                onClick={isScreenSharing ? stopScreenShare : startScreenShare}
                                disabled={!isScreenShareSupported && !isScreenSharing}
                                className={`text-xs font-medium px-3 py-1.5 rounded-lg transition-colors shadow-sm flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap flex-shrink-0
                                    ${!isScreenShareSupported 
                                        ? 'bg-gray-200 dark:bg-gray-700 text-gray-500 dark:text-gray-400' 
                                        : isScreenSharing 
                                            ? 'bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-900/30 border border-red-100 dark:border-red-800' 
                                            : 'bg-indigo-600 text-white hover:bg-indigo-500 border border-transparent'
                                    }`}
                            >
                                <ControllerIcon className="w-4 h-4" />
                                {!isScreenShareSupported ? 'Not Supported' : (isScreenSharing ? 'Disconnect' : 'Connect Screen')}
                            </button>
                        </div>
                    </div>
                    
                    {/* Video Content Area */}
                    <div className="flex-1 bg-gray-100 dark:bg-gray-950/50 relative flex items-center justify-center overflow-hidden group">
                        {/* The Video Element - Hidden when not sharing to allow flexbox centering of disconnect message */}
                        <video 
                            ref={videoRef}
                            autoPlay playsInline muted
                            className={`max-w-full max-h-full object-contain transition-all duration-300 ${isScreenSharing ? 'block' : 'hidden'} ${hidePreview ? 'opacity-0 blur-sm scale-95' : 'opacity-100 blur-0 scale-100'}`}
                        />
                        
                        {/* Disconnected State */}
                        {!isScreenSharing && (
                            <div className="text-center p-8 animate-in fade-in zoom-in duration-300 w-full">
                                <div className="w-20 h-20 bg-gray-200 dark:bg-gray-800 rounded-full flex items-center justify-center mx-auto mb-6 shadow-inner">
                                    <ControllerIcon className="w-10 h-10 text-gray-400 dark:text-gray-500" />
                                </div>
                                <h4 className="text-xl font-bold text-gray-800 dark:text-white mb-2">Visual Link Disconnected</h4>
                                <p className="text-gray-500 dark:text-gray-400 max-w-xs mx-auto mb-8 leading-relaxed">
                                    {isScreenShareSupported 
                                        ? "Connect your screen to allow Aurora to analyze applications, games, or debug code in real-time."
                                        : "Screen sharing is unavailable on this browser or device (common on mobile). Text-based commands still work."}
                                </p>
                                {isScreenShareSupported && (
                                    <button 
                                        onClick={startScreenShare} 
                                        className="px-8 py-3 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-semibold transition-all shadow-lg hover:shadow-indigo-500/30 hover:-translate-y-0.5 active:translate-y-0"
                                    >
                                        Start Sharing
                                    </button>
                                )}
                            </div>
                        )}

                        {/* Connected but Hidden Preview State */}
                        {isScreenSharing && hidePreview && (
                            <div className="absolute inset-0 flex flex-col items-center justify-center text-gray-500 dark:text-gray-400 bg-gray-50/50 dark:bg-gray-900/50 backdrop-blur-sm">
                                <div className="p-4 bg-white dark:bg-gray-800 rounded-full mb-4 shadow-sm">
                                    <EyeSlashIcon />
                                </div>
                                <p className="font-medium">Preview Hidden</p>
                                <p className="text-xs opacity-70 mt-1">Aurora is actively analyzing your screen.</p>
                            </div>
                        )}
                    </div>
                </div>

                {/* Logs & Chat Panel (Right/Bottom) */}
                <div className="flex flex-col bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden h-[500px] lg:h-auto">
                    <div className="px-4 py-3 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between bg-gray-50/50 dark:bg-gray-800/50">
                        <h3 className="font-semibold text-gray-700 dark:text-gray-200">Activity Log</h3>
                        <button onClick={() => setShowInfo(true)} className="p-1.5 text-gray-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors rounded-md hover:bg-gray-100 dark:hover:bg-gray-700">
                            <InfoIcon />
                        </button>
                    </div>
                    
                    <div className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar bg-gray-50/30 dark:bg-gray-900/30 scroll-smooth">
                        {session.logs.length === 0 && (
                            <div className="flex flex-col items-center justify-center h-full text-gray-400 dark:text-gray-600 space-y-2">
                                <AuroraLogo />
                                <p className="text-sm font-medium">System Ready.</p>
                            </div>
                        )}
                        {session.logs.map(log => (
                            <div key={log.id} className={`flex flex-col ${log.message.startsWith('>') ? 'items-end' : 'items-start'}`}>
                                <div className={`max-w-[90%] p-3 rounded-2xl text-sm shadow-sm leading-relaxed ${getLogBubbleStyle(log.type, log.message.startsWith('>'))}`}>
                                    {log.message.startsWith('>') ? log.message.substring(2) : log.message}
                                </div>
                                <span className="text-[10px] text-gray-400 mt-1 px-2 font-mono">
                                    {new Date(log.timestamp).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit', second: '2-digit'})}
                                </span>
                            </div>
                        ))}
                        <div ref={logsEndRef} />
                    </div>

                    <div className="p-4 border-t border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800">
                        <div className="relative">
                            <input 
                                type="text"
                                value={command}
                                onChange={e => setCommand(e.target.value)}
                                onKeyDown={e => e.key === 'Enter' && handleCommand()}
                                placeholder="Type a command or question..."
                                className="w-full pl-4 pr-12 py-3.5 bg-gray-100 dark:bg-gray-900/50 border border-transparent focus:bg-white dark:focus:bg-gray-900 border-gray-200 dark:border-gray-700 rounded-xl focus:ring-2 focus:ring-indigo-500 dark:text-white placeholder-gray-400 text-sm transition-all shadow-sm"
                                disabled={session.status === 'EXECUTING'}
                            />
                            <button 
                                onClick={handleCommand}
                                disabled={!command.trim() || session.status === 'EXECUTING'}
                                className="absolute right-2 top-1/2 -translate-y-1/2 p-2 bg-indigo-600 text-white rounded-lg disabled:bg-gray-300 dark:disabled:bg-gray-700 disabled:text-gray-500 hover:bg-indigo-500 transition-colors shadow-sm"
                            >
                                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4">
                                    <path d="M3.105 2.289a.75.75 0 00-.826.95l1.414 4.925A2 2 0 005.135 9.25h6.115a.75.75 0 010 1.5H5.135a2 2 0 00-1.442 1.086l-1.414 4.926a.75.75 0 00.826.95 28.89 28.89 0 0015.293-7.154.75.75 0 000-1.115A28.897 28.897 0 003.105 2.289z" />
                                </svg>
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default ControllerView;
