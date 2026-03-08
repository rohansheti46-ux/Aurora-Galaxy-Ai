
import React, { useRef, useState, useEffect, useCallback } from 'react';
import type { AnimateSession } from '../types';
import { generateNextFrame, generateTitleForChat, ApiKeyError } from '../services/geminiService';
import { BrushIcon } from './icons/BrushIcon';
import { EraserIcon } from './icons/EraserIcon';
import { UndoIcon } from './icons/UndoIcon';
import { PlayIcon } from './icons/PlayIcon';
import { PlusIcon } from './icons/PlusIcon';
import { TrashIcon } from './icons/TrashIcon';
import { SparklesIcon } from './icons/SparklesIcon';
import { CopyIcon } from './icons/CopyIcon';
import { DownloadIcon } from './icons/DownloadIcon';
import { ZoomInIcon } from './icons/ZoomInIcon';
import { ZoomOutIcon } from './icons/ZoomOutIcon';
import { HandIcon } from './icons/HandIcon';

interface AnimateViewProps {
    session: AnimateSession;
    updateSession: (data: Partial<AnimateSession>) => void;
    showToast: (message: string) => void;
}

const colors = ['#000000', '#FFFFFF', '#EF4444', '#22C55E', '#3B82F6', '#EAB308', '#A855F7'];

const AnimateView: React.FC<AnimateViewProps> = ({ session, updateSession, showToast }) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const onionRef = useRef<HTMLCanvasElement>(null);
    const containerRef = useRef<HTMLDivElement>(null);
    
    // Editor State
    const [currentFrameIndex, setCurrentFrameIndex] = useState(0);
    const [frames, setFrames] = useState<string[]>(session.frames || []);
    const [tool, setTool] = useState<'brush' | 'eraser' | 'hand'>('brush');
    const [color, setColor] = useState('#000000');
    const [size, setSize] = useState(5);
    const [isDrawing, setIsDrawing] = useState(false);
    const [isPlaying, setIsPlaying] = useState(false);
    const [fps, setFps] = useState(session.fps || 5);
    const [onionSkin, setOnionSkin] = useState(session.onionSkin ?? true);
    const [onionOpacity, setOnionOpacity] = useState(0.3);
    const [isExporting, setIsExporting] = useState(false);
    
    // Zoom & Pan State
    const [zoom, setZoom] = useState(0.8);
    const [pan, setPan] = useState({ x: 0, y: 0 });
    const lastClientPos = useRef({ x: 0, y: 0 });
    
    // AI Gen State
    const [aiPrompt, setAiPrompt] = useState('');
    const [isGenerating, setIsGenerating] = useState(false);

    const createBlankFrame = () => {
        const c = document.createElement('canvas');
        c.width = 800;
        c.height = 600;
        const ctx = c.getContext('2d');
        if (ctx) {
            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(0, 0, 800, 600);
        }
        return c.toDataURL('image/png');
    };

    // Initial Setup
    useEffect(() => {
        if (frames.length === 0) {
            // Create initial blank frame
            const blank = createBlankFrame();
            setFrames([blank]);
            updateSession({ frames: [blank] });
        }
    }, []);

    // Sync with Session
    useEffect(() => {
        if (session.frames && session.frames.length > 0 && frames.length === 0) {
            setFrames(session.frames);
        }
    }, [session.id]);

    // Keyboard Shortcuts & Wheel Zoom
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
            
            if (e.key === 'ArrowRight') {
                setCurrentFrameIndex(prev => (prev + 1) % frames.length);
            } else if (e.key === 'ArrowLeft') {
                setCurrentFrameIndex(prev => (prev - 1 + frames.length) % frames.length);
            } else if (e.key === ' ') { // Space to toggle play
                e.preventDefault();
                setIsPlaying(prev => !prev);
            }
        };

        const container = containerRef.current;
        const handleWheel = (e: WheelEvent) => {
            if (e.ctrlKey || e.metaKey) {
                e.preventDefault();
                const delta = e.deltaY > 0 ? -0.1 : 0.1;
                setZoom(prev => Math.min(Math.max(prev + delta, 0.1), 5));
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        if (container) container.addEventListener('wheel', handleWheel, { passive: false });

        return () => {
            window.removeEventListener('keydown', handleKeyDown);
            if (container) container.removeEventListener('wheel', handleWheel);
        };
    }, [frames.length]);

    // Load current frame onto canvas
    useEffect(() => {
        const canvas = canvasRef.current;
        const onion = onionRef.current;
        if (!canvas || !onion) return;

        const ctx = canvas.getContext('2d');
        const onionCtx = onion.getContext('2d');
        if (!ctx || !onionCtx) return;

        // Clear canvas to prevent artifacts
        ctx.clearRect(0,0, canvas.width, canvas.height);
        
        // Draw Current Frame
        const img = new Image();
        img.src = frames[currentFrameIndex] || createBlankFrame();
        img.onload = () => {
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        };

        // Draw Onion Skin (Previous Frame)
        if (onionSkin && currentFrameIndex > 0) {
            const prevImg = new Image();
            prevImg.src = frames[currentFrameIndex - 1];
            prevImg.onload = () => {
                onionCtx.clearRect(0,0, onion.width, onion.height);
                onionCtx.globalAlpha = onionOpacity;
                onionCtx.drawImage(prevImg, 0, 0, onion.width, onion.height);
            };
        } else {
            onionCtx.clearRect(0,0, onion.width, onion.height);
        }

    }, [currentFrameIndex, frames, onionSkin, onionOpacity]);

    // Playback Loop
    useEffect(() => {
        let interval: number;
        if (isPlaying) {
            interval = window.setInterval(() => {
                setCurrentFrameIndex(prev => (prev + 1) % frames.length);
            }, 1000 / fps);
        }
        return () => clearInterval(interval);
    }, [isPlaying, fps, frames.length]);

    const saveCurrentFrame = () => {
        if (!canvasRef.current) return;
        const dataUrl = canvasRef.current.toDataURL('image/png');
        const newFrames = [...frames];
        newFrames[currentFrameIndex] = dataUrl;
        setFrames(newFrames);
        updateSession({ frames: newFrames });
    };

    const handleAddFrame = () => {
        const newFrames = [...frames];
        const currentData = frames[currentFrameIndex];
        newFrames.splice(currentFrameIndex + 1, 0, currentData); // Insert after current
        setFrames(newFrames);
        setCurrentFrameIndex(currentFrameIndex + 1);
        updateSession({ frames: newFrames });
    };

    const handleDeleteFrame = () => {
        if (frames.length <= 1) {
            // If it's the last frame, just clear it to white instead of deleting
            const blank = createBlankFrame();
            setFrames([blank]);
            updateSession({ frames: [blank] });
            return;
        }
        
        const newFrames = frames.filter((_, i) => i !== currentFrameIndex);
        setFrames(newFrames);
        
        // Calculate new index to stay as close to current position as possible
        const newIndex = Math.min(currentFrameIndex, newFrames.length - 1);
        setCurrentFrameIndex(newIndex);
        updateSession({ frames: newFrames });
    };

    const handleDuplicateFrame = () => {
        const newFrames = [...frames];
        newFrames.splice(currentFrameIndex + 1, 0, frames[currentFrameIndex]);
        setFrames(newFrames);
        setCurrentFrameIndex(currentFrameIndex + 1);
        updateSession({ frames: newFrames });
    }

    const handleExportVideo = async () => {
        if (frames.length === 0 || isExporting) return;
        setIsExporting(true);
        showToast("Rendering video...");

        try {
            const canvas = document.createElement('canvas');
            canvas.width = 800; 
            canvas.height = 600;
            const ctx = canvas.getContext('2d');
            if (!ctx) throw new Error("No context");

            const stream = canvas.captureStream(30);
            const recorder = new MediaRecorder(stream, { mimeType: 'video/webm' });
            const chunks: Blob[] = [];
            
            recorder.ondataavailable = (e) => {
                if (e.data.size > 0) chunks.push(e.data);
            };
            
            recorder.onstop = () => {
                const blob = new Blob(chunks, { type: 'video/webm' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `animation-${Date.now()}.webm`;
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                setIsExporting(false);
                showToast("Export complete!");
            };

            recorder.start();

            // Draw frames
            for (let i = 0; i < frames.length; i++) {
                const img = new Image();
                img.src = frames[i];
                await new Promise(resolve => { img.onload = resolve; });
                
                ctx.fillStyle = '#FFFFFF';
                ctx.fillRect(0, 0, canvas.width, canvas.height);
                ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                
                await new Promise(r => setTimeout(r, 1000 / fps));
            }
            
            recorder.stop();
        } catch (e) {
            console.error(e);
            showToast("Export failed. Browser might not support it.");
            setIsExporting(false);
        }
    };

    const getCoordinates = (e: React.MouseEvent | React.TouchEvent, canvas: HTMLCanvasElement) => {
        const rect = canvas.getBoundingClientRect();
        let clientX, clientY;
        if ('touches' in e) {
            clientX = e.touches[0].clientX;
            clientY = e.touches[0].clientY;
        } else {
            clientX = (e as React.MouseEvent).clientX;
            clientY = (e as React.MouseEvent).clientY;
        }
        const scaleX = canvas.width / rect.width;
        const scaleY = canvas.height / rect.height;
        return { 
            offsetX: (clientX - rect.left) * scaleX, 
            offsetY: (clientY - rect.top) * scaleY 
        };
    };

    const startDrawing = (e: React.MouseEvent | React.TouchEvent) => {
        if (isPlaying) return;
        
        let clientX, clientY;
        if ('touches' in e) {
            clientX = e.touches[0].clientX;
            clientY = e.touches[0].clientY;
        } else {
            clientX = (e as React.MouseEvent).clientX;
            clientY = (e as React.MouseEvent).clientY;
        }
        lastClientPos.current = { x: clientX, y: clientY };

        setIsDrawing(true);

        if (tool === 'hand') return;

        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        
        const { offsetX, offsetY } = getCoordinates(e, canvas);
        ctx.beginPath();
        ctx.moveTo(offsetX, offsetY);
        ctx.lineWidth = size;
        ctx.lineCap = 'round';
        ctx.strokeStyle = tool === 'eraser' ? '#FFFFFF' : color;
    };

    const draw = (e: React.MouseEvent | React.TouchEvent) => {
        if (!isDrawing) return;

        if (tool === 'hand') {
            let clientX, clientY;
            if ('touches' in e) {
                clientX = e.touches[0].clientX;
                clientY = e.touches[0].clientY;
            } else {
                clientX = (e as React.MouseEvent).clientX;
                clientY = (e as React.MouseEvent).clientY;
            }
            const dx = clientX - lastClientPos.current.x;
            const dy = clientY - lastClientPos.current.y;
            setPan(prev => ({ x: prev.x + dx, y: prev.y + dy }));
            lastClientPos.current = { x: clientX, y: clientY };
            return;
        }

        if (!canvasRef.current) return;
        const ctx = canvasRef.current.getContext('2d');
        if (!ctx) return;
        const { offsetX, offsetY } = getCoordinates(e, canvasRef.current);
        ctx.lineTo(offsetX, offsetY);
        ctx.stroke();
    };

    const stopDrawing = () => {
        if (isDrawing) {
            setIsDrawing(false);
            if (tool !== 'hand') saveCurrentFrame();
        }
    };

    const handleZoomIn = () => setZoom(prev => Math.min(prev + 0.1, 5));
    const handleZoomOut = () => setZoom(prev => Math.max(prev - 0.1, 0.1));
    const handleFit = () => { setZoom(0.8); setPan({ x: 0, y: 0 }); };

    const handleAiGenerate = async () => {
        if (!aiPrompt.trim() || isGenerating) return;
        setIsGenerating(true);
        try {
            const currentFrameData = frames[currentFrameIndex];
            const nextFrameData = await generateNextFrame(currentFrameData, aiPrompt);
            
            const newFrames = [...frames];
            newFrames.splice(currentFrameIndex + 1, 0, nextFrameData);
            setFrames(newFrames);
            setCurrentFrameIndex(currentFrameIndex + 1);
            updateSession({ frames: newFrames });
            setAiPrompt('');
            
            if (session.title === 'New Animation') {
                generateTitleForChat(`Anim: ${aiPrompt}`).then(title => updateSession({ title }));
            }

        } catch (e: any) {
            showToast(e.message || "Failed to generate frame");
        } finally {
            setIsGenerating(false);
        }
    };

    return (
        <div className="flex flex-col h-full bg-gray-100 dark:bg-gray-900 overflow-hidden">
            {/* Top Toolbar */}
            <div className="flex items-center justify-between p-2 bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 shadow-sm z-10 flex-wrap gap-2">
                <div className="flex items-center gap-2">
                    <button onClick={() => setTool('brush')} className={`p-2 rounded-lg ${tool === 'brush' ? 'bg-indigo-100 dark:bg-indigo-900 text-indigo-600' : 'text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-700'}`} title="Brush"><BrushIcon className="w-5 h-5"/></button>
                    <button onClick={() => setTool('eraser')} className={`p-2 rounded-lg ${tool === 'eraser' ? 'bg-indigo-100 dark:bg-indigo-900 text-indigo-600' : 'text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-700'}`} title="Eraser"><EraserIcon className="w-5 h-5"/></button>
                    <button onClick={() => setTool('hand')} className={`p-2 rounded-lg ${tool === 'hand' ? 'bg-indigo-100 dark:bg-indigo-900 text-indigo-600' : 'text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-700'}`} title="Pan"><HandIcon className="w-5 h-5"/></button>
                    <div className="h-6 w-px bg-gray-300 dark:bg-gray-700 mx-2"></div>
                    {colors.map(c => (
                        <button key={c} onClick={() => setColor(c)} className={`w-6 h-6 rounded-full border border-gray-300 ${color === c ? 'ring-2 ring-indigo-500' : ''}`} style={{background: c}} />
                    ))}
                    <input type="range" min="1" max="50" value={size} onChange={(e) => setSize(parseInt(e.target.value))} className="w-20 ml-2 accent-indigo-500" title="Brush Size" />
                </div>
                
                <div className="flex items-center gap-2">
                    <button onClick={handleExportVideo} disabled={isExporting} className="p-2 bg-gray-100 dark:bg-gray-700 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-200 disabled:opacity-50" title="Export Video">
                        {isExporting ? <span className="animate-spin text-xs">⏳</span> : <DownloadIcon className="w-5 h-5" />}
                    </button>
                    <div className="h-6 w-px bg-gray-300 dark:bg-gray-700 mx-2"></div>
                    <button onClick={() => setIsPlaying(!isPlaying)} className={`px-4 py-1.5 rounded-full font-bold flex items-center gap-2 shadow-md transition-transform hover:scale-105 ${isPlaying ? 'bg-red-500 text-white' : 'bg-green-500 text-white'}`}>
                        {isPlaying ? 'Pause' : <><PlayIcon className="w-4 h-4"/> Play</>}
                    </button>
                    <div className="flex flex-col items-center">
                        <span className="text-[10px] font-mono text-gray-500 uppercase tracking-wider">FPS</span>
                        <input type="range" min="1" max="24" value={fps} onChange={(e) => {setFps(parseInt(e.target.value)); updateSession({fps: parseInt(e.target.value)})}} className="w-20 accent-indigo-500" />
                    </div>
                </div>
            </div>

            {/* Main Stage */}
            <div className="flex-1 relative flex items-center justify-center bg-gray-200 dark:bg-black/50 overflow-hidden touch-none" ref={containerRef}>
                <div 
                    className="relative shadow-2xl border border-gray-300 dark:border-gray-700 bg-white" 
                    style={{
                        width: 800, 
                        height: 600, 
                        transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                        cursor: tool === 'hand' ? (isDrawing ? 'grabbing' : 'grab') : 'crosshair',
                        transformOrigin: 'center'
                    }}
                >
                    {/* Onion Skin Layer */}
                    <canvas 
                        ref={onionRef} 
                        width={800} 
                        height={600} 
                        className="absolute inset-0 pointer-events-none" 
                    />
                    {/* Drawing Layer */}
                    <canvas 
                        ref={canvasRef} 
                        width={800} 
                        height={600} 
                        className="absolute inset-0 touch-none"
                        onMouseDown={startDrawing}
                        onMouseMove={draw}
                        onMouseUp={stopDrawing}
                        onMouseLeave={stopDrawing}
                        onTouchStart={startDrawing}
                        onTouchMove={draw}
                        onTouchEnd={stopDrawing}
                    />
                </div>
                
                {/* Zoom Controls */}
                <div className="absolute bottom-4 right-4 flex flex-col gap-2 bg-white/90 dark:bg-black/80 p-1.5 rounded-xl backdrop-blur-md shadow-xl border border-gray-200 dark:border-gray-700 pointer-events-auto z-20">
                    <button onClick={handleZoomIn} className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg"><ZoomInIcon className="w-5 h-5"/></button>
                    <button onClick={handleFit} className="p-2 text-xs font-bold font-mono">{Math.round(zoom * 100)}%</button>
                    <button onClick={handleZoomOut} className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg"><ZoomOutIcon className="w-5 h-5"/></button>
                </div>

                {/* AI Overlay Input */}
                <div className="absolute top-4 left-1/2 -translate-x-1/2 bg-white dark:bg-gray-800 p-2 rounded-xl shadow-lg border border-gray-200 dark:border-gray-700 flex gap-2 animate-in slide-in-from-top-4 z-20">
                    <div className="bg-indigo-100 dark:bg-indigo-900/30 p-2 rounded-lg text-indigo-600">
                        <SparklesIcon className="w-5 h-5" />
                    </div>
                    <input 
                        type="text" 
                        value={aiPrompt}
                        onChange={(e) => setAiPrompt(e.target.value)}
                        placeholder="AI: Draw next frame doing..." 
                        className="bg-transparent outline-none text-sm w-64 text-gray-700 dark:text-gray-200"
                        onKeyDown={(e) => e.key === 'Enter' && handleAiGenerate()}
                    />
                    <button 
                        onClick={handleAiGenerate}
                        disabled={isGenerating || !aiPrompt.trim()}
                        className="px-3 py-1.5 bg-indigo-600 text-white text-xs font-bold rounded-lg hover:bg-indigo-500 disabled:opacity-50"
                    >
                        {isGenerating ? 'Drawing...' : 'Generate'}
                    </button>
                </div>
            </div>

            {/* Timeline */}
            <div className="h-36 bg-white dark:bg-gray-900 border-t border-gray-200 dark:border-gray-800 flex flex-col z-10">
                <div className="flex items-center justify-between px-4 py-2 border-b border-gray-100 dark:border-gray-800 bg-gray-50 dark:bg-gray-950">
                    <div className="flex gap-2">
                        <button onClick={handleAddFrame} className="p-1.5 bg-gray-200 dark:bg-gray-800 rounded hover:bg-gray-300 dark:hover:bg-gray-700 transition-colors" title="Add Blank Frame"><PlusIcon className="w-4 h-4"/></button>
                        <button onClick={handleDuplicateFrame} className="p-1.5 bg-gray-200 dark:bg-gray-800 rounded hover:bg-gray-300 dark:hover:bg-gray-700 transition-colors" title="Duplicate Frame"><CopyIcon className="w-4 h-4"/></button>
                        <button onClick={handleDeleteFrame} className="p-1.5 bg-red-100 dark:bg-red-900/20 text-red-500 rounded hover:bg-red-200 dark:hover:bg-red-900/40 transition-colors" title="Delete Frame"><TrashIcon className="w-4 h-4"/></button>
                    </div>
                    
                    <div className="flex items-center gap-4">
                        <label className="flex items-center gap-2 text-xs font-bold text-gray-500 cursor-pointer">
                            <input type="checkbox" checked={onionSkin} onChange={(e) => {setOnionSkin(e.target.checked); updateSession({onionSkin: e.target.checked})}} className="accent-indigo-500" />
                            Onion Skin
                        </label>
                        {onionSkin && (
                            <div className="flex items-center gap-1" title="Onion Skin Opacity">
                                <span className="text-[10px] text-gray-400">Opacity</span>
                                <input 
                                    type="range" 
                                    min="0.1" 
                                    max="1" 
                                    step="0.1" 
                                    value={onionOpacity} 
                                    onChange={(e) => setOnionOpacity(parseFloat(e.target.value))} 
                                    className="w-16 accent-indigo-500"
                                />
                            </div>
                        )}
                        <span className="text-xs text-gray-400">
                            Shortcuts: Space (Play), Arrows (Nav)
                        </span>
                    </div>
                </div>
                
                <div className="flex-1 overflow-x-auto p-2 flex gap-2 custom-scrollbar items-center">
                    {frames.map((frame, idx) => (
                        <div 
                            key={`${idx}-${frame.length}`} 
                            onClick={() => setCurrentFrameIndex(idx)}
                            className={`relative flex-shrink-0 w-28 h-20 bg-white border-2 rounded-lg cursor-pointer transition-all overflow-hidden group ${currentFrameIndex === idx ? 'border-indigo-500 ring-2 ring-indigo-500/30 scale-105 z-10' : 'border-gray-200 dark:border-gray-700 opacity-70 hover:opacity-100'}`}
                        >
                            <img src={frame} className="w-full h-full object-contain bg-white" alt={`Frame ${idx}`} />
                            <div className="absolute bottom-0 left-0 bg-black/60 text-white text-[10px] px-1.5 py-0.5 rounded-tr-md font-mono">{idx + 1}</div>
                        </div>
                    ))}
                    <button onClick={handleAddFrame} className="flex-shrink-0 w-12 h-20 border-2 border-dashed border-gray-300 dark:border-gray-700 rounded-lg flex items-center justify-center text-gray-400 hover:text-indigo-500 hover:border-indigo-500 transition-colors">
                        <PlusIcon className="w-5 h-5" />
                    </button>
                </div>
            </div>
        </div>
    );
};

export default AnimateView;
