
import React, { useRef, useState, useEffect, useCallback, useLayoutEffect } from 'react';
import type { CanvasSession } from '../types';
import { BrushIcon } from './icons/BrushIcon';
import { DownloadIcon } from './icons/DownloadIcon';
import { BucketIcon } from './icons/BucketIcon';
import { UndoIcon } from './icons/UndoIcon';
import { RedoIcon } from './icons/RedoIcon';
import { ZoomInIcon } from './icons/ZoomInIcon';
import { ZoomOutIcon } from './icons/ZoomOutIcon';
import { SparklesIcon } from './icons/SparklesIcon';
import { CircleIcon } from './icons/CircleIcon';
import { SquareIcon } from './icons/SquareIcon';
import { LineIcon } from './icons/LineIcon';
import { EraserIcon } from './icons/EraserIcon';
import { LayersIcon } from './icons/LayersIcon';
import { PlusIcon } from './icons/PlusIcon';
import { HandIcon } from './icons/HandIcon';
import { generateImage, generateTitleForChat, ApiKeyError } from '../services/geminiService';

interface CanvasViewProps {
    session: CanvasSession;
    updateSession: (data: Partial<CanvasSession>) => void;
    showToast: (message: string) => void;
}

const colors = ['#000000', '#FFFFFF', '#EF4444', '#22C55E', '#3B82F6', '#EAB308', '#A855F7', '#F472B6', '#64748B'];

const CanvasView: React.FC<CanvasViewProps> = ({ session, updateSession, showToast }) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const containerRef = useRef<HTMLDivElement>(null);
    const [tool, setTool] = useState<'brush' | 'bucket' | 'eraser' | 'line' | 'circle' | 'rectangle' | 'hand'>('brush');
    const [isDrawing, setIsDrawing] = useState(false);
    const [color, setColor] = useState('#000000');
    const [size, setSize] = useState(5);
    const [prompt, setPrompt] = useState('');
    const [isGenerating, setIsGenerating] = useState(false);
    const [isToolbarVisible, setIsToolbarVisible] = useState(true);
    
    // Pan State
    const [pan, setPan] = useState({ x: 0, y: 0 });
    const lastClientPos = useRef({ x: 0, y: 0 });
    
    // Color Picker Ref
    const colorInputRef = useRef<HTMLInputElement>(null);
    
    // Shape drawing state
    const [startPos, setStartPos] = useState<{x: number, y: number} | null>(null);
    const [snapshot, setSnapshot] = useState<ImageData | null>(null);

    // Aspect Ratio State
    const [aspectRatio, setAspectRatio] = useState<'1:1' | '16:9' | '9:16' | '4:3' | '3:4'>('1:1');

    // History & Zoom State
    const [history, setHistory] = useState<string[]>([]);
    const [historyStep, setHistoryStep] = useState(-1);
    const [zoom, setZoom] = useState(1);
    const zoomRef = useRef(1); // Ref to keep track of zoom for event listeners

    // Pinch Zoom State
    const touchDist = useRef<number | null>(null);
    const startZoom = useRef<number>(1);

    useEffect(() => {
        zoomRef.current = zoom;
    }, [zoom]);

    // Helper to get canvas dimensions from aspect ratio
    const getDimensions = (ratio: string) => {
        switch(ratio) {
            case '16:9': return { width: 1024, height: 576 };
            case '9:16': return { width: 576, height: 1024 };
            case '4:3': return { width: 1024, height: 768 };
            case '3:4': return { width: 768, height: 1024 };
            case '1:1': 
            default: return { width: 1024, height: 1024 };
        }
    };

    const { width: canvasWidth, height: canvasHeight } = getDimensions(aspectRatio);

    // Auto-Fit Zoom Logic
    const fitCanvas = useCallback(() => {
        if (containerRef.current) {
            const { clientWidth, clientHeight } = containerRef.current;
            const padding = 20; // Padding for safe area
            const availableWidth = clientWidth - padding * 2;
            const availableHeight = clientHeight - padding * 2;
            
            const scaleX = availableWidth / canvasWidth;
            const scaleY = availableHeight / canvasHeight;
            const fitZoom = Math.min(scaleX, scaleY, 0.95); 
            
            setZoom(Math.max(fitZoom, 0.1)); // Ensure it doesn't go negative or too small
            setPan({ x: 0, y: 0 }); // Reset pan when fitting
        }
    }, [canvasWidth, canvasHeight]);

    // Initialize canvas
    useEffect(() => {
        const canvas = canvasRef.current;
        if (canvas) {
            const ctx = canvas.getContext('2d', { willReadFrequently: true });
            if (ctx) {
                if (session.canvasData) {
                    const img = new Image();
                    img.src = session.canvasData;
                    img.onload = () => {
                        ctx.clearRect(0, 0, canvas.width, canvas.height);
                        ctx.drawImage(img, 0, 0);
                        if (history.length === 0) {
                            setHistory([session.canvasData!]);
                            setHistoryStep(0);
                        }
                    };
                } else {
                    ctx.fillStyle = '#FFFFFF';
                    ctx.fillRect(0, 0, canvas.width, canvas.height);
                    const initialData = canvas.toDataURL('image/png');
                    updateSession({ canvasData: initialData });
                    setHistory([initialData]);
                    setHistoryStep(0);
                }
            }
        }
        // Delay fitCanvas slightly to ensure container is sized
        setTimeout(fitCanvas, 100);
    }, [session.id]); // Reload on session switch

    // Trigger fit on resize or dimension change
    useEffect(() => {
        fitCanvas();
        window.addEventListener('resize', fitCanvas);
        return () => window.removeEventListener('resize', fitCanvas);
    }, [fitCanvas]);

    // Pinch-to-Zoom Logic
    useEffect(() => {
        const container = containerRef.current;
        if (!container) return;

        const handleTouchStart = (e: TouchEvent) => {
            if (e.touches.length === 2) {
                e.preventDefault(); // Prevent browser zoom
                const dist = Math.hypot(
                    e.touches[0].pageX - e.touches[1].pageX,
                    e.touches[0].pageY - e.touches[1].pageY
                );
                touchDist.current = dist;
                startZoom.current = zoomRef.current;
            }
        };

        const handleTouchMove = (e: TouchEvent) => {
            if (e.touches.length === 2 && touchDist.current) {
                e.preventDefault();
                const dist = Math.hypot(
                    e.touches[0].pageX - e.touches[1].pageX,
                    e.touches[0].pageY - e.touches[1].pageY
                );
                const scaleChange = dist / touchDist.current;
                const newZoom = Math.min(Math.max(startZoom.current * scaleChange, 0.1), 5);
                setZoom(newZoom);
            }
        };

        const handleTouchEnd = () => {
            touchDist.current = null;
        };

        // Attach active listeners to prevent default behavior
        container.addEventListener('touchstart', handleTouchStart, { passive: false });
        container.addEventListener('touchmove', handleTouchMove, { passive: false });
        container.addEventListener('touchend', handleTouchEnd);

        return () => {
            container.removeEventListener('touchstart', handleTouchStart);
            container.removeEventListener('touchmove', handleTouchMove);
            container.removeEventListener('touchend', handleTouchEnd);
        };
    }, []);

    // Handle Aspect Ratio Change - Resets canvas to white + new size
    const handleAspectRatioChange = (newRatio: any) => {
        setAspectRatio(newRatio);
        const { width, height } = getDimensions(newRatio);
        
        // We need to wait for React to update the DOM width/height attributes of the canvas
        setTimeout(() => {
            const canvas = canvasRef.current;
            if (canvas) {
                const ctx = canvas.getContext('2d');
                if (ctx) {
                    ctx.fillStyle = '#FFFFFF';
                    ctx.fillRect(0, 0, width, height);
                    const newData = canvas.toDataURL('image/png');
                    setHistory([newData]);
                    setHistoryStep(0);
                    updateSession({ canvasData: newData });
                    fitCanvas();
                }
            }
        }, 50);
    };

    const saveToHistory = () => {
        if (!canvasRef.current) return;
        const dataUrl = canvasRef.current.toDataURL('image/png');
        const newHistory = history.slice(0, historyStep + 1);
        newHistory.push(dataUrl);
        if (newHistory.length > 20) newHistory.shift();
        setHistory(newHistory);
        setHistoryStep(newHistory.length - 1);
        updateSession({ canvasData: dataUrl });
    };

    const handleUndo = () => {
        if (historyStep > 0) {
            const newStep = historyStep - 1;
            setHistoryStep(newStep);
            loadCanvasFromData(history[newStep]);
            updateSession({ canvasData: history[newStep] });
        }
    };

    const handleRedo = () => {
        if (historyStep < history.length - 1) {
            const newStep = historyStep + 1;
            setHistoryStep(newStep);
            loadCanvasFromData(history[newStep]);
            updateSession({ canvasData: history[newStep] });
        }
    };

    const loadCanvasFromData = (dataUrl: string) => {
        const canvas = canvasRef.current;
        if (canvas) {
            const ctx = canvas.getContext('2d');
            if (ctx) {
                const img = new Image();
                img.src = dataUrl;
                img.onload = () => {
                    ctx.clearRect(0, 0, canvas.width, canvas.height);
                    ctx.drawImage(img, 0, 0);
                };
            }
        }
    };

    const handleZoomIn = () => setZoom(prev => Math.min(prev + 0.1, 3));
    const handleZoomOut = () => setZoom(prev => Math.max(prev - 0.1, 0.1));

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

        // Map the coordinate from the zoomed visual size to actual canvas pixels
        const scaleX = canvas.width / rect.width;
        const scaleY = canvas.height / rect.height;

        return { 
            offsetX: (clientX - rect.left) * scaleX, 
            offsetY: (clientY - rect.top) * scaleY 
        };
    };

    const handleGenerateSketch = async () => {
        if (!prompt.trim() || isGenerating) return;
        setIsGenerating(true);
        
        try {
            const sketchPrompt = `Black and white line art sketch of ${prompt}. Coloring book style, simple outlines, white background, no shading, high contrast. Aspect Ratio ${aspectRatio}.`;
            const images = await generateImage(sketchPrompt, { aspectRatio });
            const imageUrl = images[0];
            
            // Load image onto canvas
            const img = new Image();
            img.crossOrigin = "anonymous";
            img.src = imageUrl;
            img.onload = () => {
                const canvas = canvasRef.current;
                if (canvas) {
                    const ctx = canvas.getContext('2d');
                    if (ctx) {
                        // Fill white first to ensure transparency handling if any
                        ctx.fillStyle = '#FFFFFF';
                        ctx.fillRect(0, 0, canvas.width, canvas.height);
                        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                        saveToHistory();
                    }
                }
            };
            
            if (session.title === 'New Canvas') {
                generateTitleForChat(`Sketch: ${prompt}`).then(title => updateSession({ title }));
            }
            setPrompt('');

        } catch (e: any) {
            showToast(e.message || "Failed to generate sketch.");
        } finally {
            setIsGenerating(false);
        }
    };

    const startDrawing = (e: React.MouseEvent | React.TouchEvent) => {
        // Prevent drawing if pinch zooming (2 touches)
        if ('touches' in e && e.touches.length > 1) {
            setIsDrawing(false);
            return;
        }

        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) return;

        // Capture raw client coordinates for panning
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

        const { offsetX, offsetY } = getCoordinates(e, canvas);
        setStartPos({ x: offsetX, y: offsetY });

        if (tool === 'brush' || tool === 'eraser') {
            ctx.beginPath();
            ctx.moveTo(offsetX, offsetY);
            ctx.lineWidth = size;
            ctx.lineCap = 'round';
            ctx.strokeStyle = tool === 'eraser' ? '#FFFFFF' : color;
        } else {
            // For shapes, save the current canvas state
            setSnapshot(ctx.getImageData(0, 0, canvas.width, canvas.height));
        }
    };

    const draw = (e: React.MouseEvent | React.TouchEvent) => {
        // Prevent drawing if pinch zooming
        if ('touches' in e && e.touches.length > 1) {
            setIsDrawing(false);
            return;
        }
        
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
        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        
        const { offsetX, offsetY } = getCoordinates(e, canvas);

        if (tool === 'brush' || tool === 'eraser') {
            ctx.lineTo(offsetX, offsetY);
            ctx.stroke();
        } else if (snapshot && startPos) {
            // Restore state to clear previous frame of the shape being dragged
            ctx.putImageData(snapshot, 0, 0);
            ctx.beginPath();
            ctx.strokeStyle = color;
            ctx.lineWidth = size;
            
            if (tool === 'line') {
                ctx.moveTo(startPos.x, startPos.y);
                ctx.lineTo(offsetX, offsetY);
            } else if (tool === 'rectangle') {
                ctx.rect(startPos.x, startPos.y, offsetX - startPos.x, offsetY - startPos.y);
            } else if (tool === 'circle') {
                const radius = Math.sqrt(Math.pow(offsetX - startPos.x, 2) + Math.pow(offsetY - startPos.y, 2));
                ctx.arc(startPos.x, startPos.y, radius, 0, 2 * Math.PI);
            }
            ctx.stroke();
        }
    };

    const stopDrawing = () => {
        if (isDrawing) {
            setIsDrawing(false);
            if (canvasRef.current && tool !== 'hand') {
                const ctx = canvasRef.current.getContext('2d');
                ctx?.closePath();
                saveToHistory();
            }
            setSnapshot(null);
            setStartPos(null);
        }
    };

    const floodFill = (startX: number, startY: number, fillColor: string) => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) return;

        const w = canvas.width;
        const h = canvas.height;
        const x = Math.floor(startX);
        const y = Math.floor(startY);
        
        // Create a temporary canvas to parse color efficiently
        const tempCanvas = document.createElement('canvas');
        tempCanvas.width = 1; tempCanvas.height = 1;
        const tempCtx = tempCanvas.getContext('2d');
        if(!tempCtx) return;
        tempCtx.fillStyle = fillColor;
        tempCtx.fillRect(0,0,1,1);
        const fillData = tempCtx.getImageData(0,0,1,1).data;
        const [tR, tG, tB, tA] = [fillData[0], fillData[1], fillData[2], fillData[3]];

        const imageData = ctx.getImageData(0, 0, w, h);
        const data = imageData.data;
        const startPos = (y * w + x) * 4;
        const [sR, sG, sB, sA] = [data[startPos], data[startPos+1], data[startPos+2], data[startPos+3]];

        // If color matches, don't fill
        if (sR === tR && sG === tG && sB === tB && sA === tA) return;

        // Tolerance for compression artifacts
        const tolerance = 50; 
        const matchStartColor = (pos: number) => {
            const r = data[pos], g = data[pos+1], b = data[pos+2], a = data[pos+3];
            return Math.abs(r - sR) < tolerance && Math.abs(g - sG) < tolerance && Math.abs(b - sB) < tolerance && Math.abs(a - sA) < tolerance;
        };

        const stack = [[x, y]];
        while (stack.length) {
            const pop = stack.pop();
            if (!pop) continue;
            const [cx, cy] = pop;
            let pixelPos = (cy * w + cx) * 4;

            let y1 = cy;
            while(y1 >= 0 && matchStartColor(pixelPos)) {
                y1--;
                pixelPos -= w * 4;
            }
            y1++;
            pixelPos += w * 4;
            
            let spanLeft = false;
            let spanRight = false;

            while(y1 < h && matchStartColor(pixelPos)) {
                data[pixelPos] = tR;
                data[pixelPos+1] = tG;
                data[pixelPos+2] = tB;
                data[pixelPos+3] = tA;

                if(cx > 0) {
                    if(matchStartColor(pixelPos - 4)) {
                        if(!spanLeft) {
                            stack.push([cx - 1, y1]);
                            spanLeft = true;
                        }
                    } else if(spanLeft) spanLeft = false;
                }

                if(cx < w - 1) {
                    if(matchStartColor(pixelPos + 4)) {
                        if(!spanRight) {
                            stack.push([cx + 1, y1]);
                            spanRight = true;
                        }
                    } else if(spanRight) spanRight = false;
                }
                y1++;
                pixelPos += w * 4;
            }
        }
        ctx.putImageData(imageData, 0, 0);
        saveToHistory();
    };

    const handleCanvasClick = (e: React.MouseEvent | React.TouchEvent) => {
        if (!canvasRef.current) return;
        if (tool === 'bucket') {
            const { offsetX, offsetY } = getCoordinates(e, canvasRef.current);
            floodFill(offsetX, offsetY, color);
        }
    };

    return (
        <div className="flex flex-col h-full p-4 overflow-hidden bg-gray-50 dark:bg-gray-900 relative">
            
            {/* Top Bar: AI Sketch Generator */}
            <div className="flex-none mb-4 bg-white dark:bg-gray-800 p-3 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-700 flex flex-col sm:flex-row gap-3 items-center z-10">
                <div className="flex items-center gap-2 w-full sm:w-auto">
                    <div className="p-2 bg-theme-primary rounded-lg shadow-md">
                        <SparklesIcon className="w-5 h-5 text-white" />
                    </div>
                    <input 
                        type="text"
                        value={prompt}
                        onChange={(e) => setPrompt(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && handleGenerateSketch()}
                        placeholder="Describe a sketch (e.g. 'A robot')"
                        className="flex-1 bg-gray-100 dark:bg-gray-900 border-transparent focus:bg-white dark:focus:bg-black border focus:border-indigo-500 rounded-xl px-4 py-2 text-sm transition-all outline-none min-w-0"
                        disabled={isGenerating}
                    />
                </div>
                
                <div className="flex gap-2 w-full sm:w-auto">
                    <select 
                        value={aspectRatio}
                        onChange={(e) => handleAspectRatioChange(e.target.value)}
                        className="p-2 rounded-xl bg-gray-100 dark:bg-gray-900 border-transparent text-sm font-semibold text-gray-700 dark:text-gray-300"
                    >
                        <option value="1:1">1:1 (Square)</option>
                        <option value="16:9">16:9 (Landscape)</option>
                        <option value="9:16">9:16 (Portrait)</option>
                        <option value="4:3">4:3 (Standard)</option>
                    </select>
                    <button 
                        onClick={handleGenerateSketch} 
                        disabled={isGenerating || !prompt.trim()}
                        className="flex-1 sm:flex-none px-4 py-2 bg-black dark:bg-white text-white dark:text-black text-sm font-bold rounded-xl hover:opacity-80 transition-all shadow-lg disabled:opacity-50 whitespace-nowrap"
                    >
                        {isGenerating ? 'Creating...' : 'Create'}
                    </button>
                </div>
            </div>

            {/* Main Canvas Area */}
            <div className="flex-1 bg-gray-200 dark:bg-gray-950 rounded-2xl shadow-inner relative overflow-hidden touch-none border border-gray-300 dark:border-gray-800 z-0" ref={containerRef}>
                <div 
                    className="absolute inset-0 flex items-center justify-center"
                    style={{ 
                        transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`, 
                        transformOrigin: 'center',
                        cursor: tool === 'hand' ? (isDrawing ? 'grabbing' : 'grab') : 'crosshair' 
                    }}
                >
                    <canvas
                        ref={canvasRef}
                        width={canvasWidth}
                        height={canvasHeight}
                        className="bg-white shadow-2xl"
                        onMouseDown={tool !== 'bucket' ? startDrawing : handleCanvasClick}
                        onTouchStart={tool !== 'bucket' ? startDrawing : handleCanvasClick}
                        onMouseMove={tool !== 'bucket' ? draw : undefined}
                        onMouseUp={tool !== 'bucket' ? stopDrawing : undefined}
                        onTouchMove={tool !== 'bucket' ? draw : undefined}
                        onTouchEnd={tool !== 'bucket' ? stopDrawing : undefined}
                        onMouseLeave={tool !== 'bucket' ? stopDrawing : undefined}
                        style={{ touchAction: 'none' }}
                    />
                </div>
                
                {/* Zoom Controls */}
                <div className="absolute bottom-4 right-4 flex flex-col gap-2 bg-white/90 dark:bg-black/80 p-1.5 rounded-xl backdrop-blur-md shadow-xl border border-gray-200 dark:border-gray-700 pointer-events-auto">
                    <button onClick={handleZoomIn} className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg"><ZoomInIcon className="w-5 h-5"/></button>
                    <button onClick={fitCanvas} className="p-2 text-xs font-bold font-mono">{Math.round(zoom * 100)}%</button>
                    <button onClick={handleZoomOut} className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg"><ZoomOutIcon className="w-5 h-5"/></button>
                </div>

                {/* Floating Layer Toggle Button (Always visible) */}
                <div className="absolute bottom-4 left-4 pointer-events-auto">
                    <button 
                        onClick={() => setIsToolbarVisible(!isToolbarVisible)}
                        className={`p-3 rounded-full shadow-lg transition-all ${isToolbarVisible ? 'bg-theme-primary text-white' : 'bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-200'}`}
                        title="Toggle Tools"
                    >
                        <LayersIcon className="w-6 h-6" />
                    </button>
                </div>
            </div>

            {/* Bottom Toolbar */}
            {isToolbarVisible && (
                <div className="mt-4 bg-white dark:bg-gray-800 p-3 rounded-2xl shadow-xl border border-gray-200 dark:border-gray-700 flex flex-col lg:flex-row items-center justify-between gap-4 animate-in slide-in-from-bottom-4 duration-300 z-10">
                    
                    {/* Tools */}
                    <div className="flex gap-1 overflow-x-auto pb-1 w-full lg:w-auto custom-scrollbar">
                        {[
                            { id: 'brush', icon: <BrushIcon />, label: 'Brush' },
                            { id: 'eraser', icon: <EraserIcon />, label: 'Eraser' },
                            { id: 'bucket', icon: <BucketIcon />, label: 'Fill' },
                            { id: 'hand', icon: <HandIcon />, label: 'Pan' },
                            { id: 'line', icon: <LineIcon />, label: 'Line' },
                            { id: 'rectangle', icon: <SquareIcon />, label: 'Rect' },
                            { id: 'circle', icon: <CircleIcon />, label: 'Circle' },
                        ].map((t) => (
                            <button 
                                key={t.id}
                                onClick={() => setTool(t.id as any)} 
                                className={`p-3 rounded-xl transition-all flex-shrink-0 ${tool === t.id ? 'text-theme-primary bg-gray-100 dark:bg-gray-900 shadow-sm scale-105 ring-1 ring-black/5' : 'text-gray-500 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-gray-700'}`}
                                title={t.label}
                            >
                                {t.icon}
                            </button>
                        ))}
                    </div>

                    <div className="w-full h-px bg-gray-200 dark:bg-gray-700 lg:w-px lg:h-8 hidden lg:block"></div>

                    {/* Colors & Size */}
                    <div className="flex items-center gap-4 flex-wrap w-full lg:w-auto justify-center">
                        <div className="flex gap-2 items-center">
                            {colors.map(c => (
                                <button 
                                    key={c}
                                    onClick={() => setColor(c)}
                                    className={`w-8 h-8 rounded-full border-2 transition-transform hover:scale-110 shadow-sm ${color === c ? 'border-black dark:border-white scale-110' : 'border-gray-200 dark:border-gray-600'}`}
                                    style={{ backgroundColor: c }}
                                />
                            ))}
                            {/* Custom Color Picker */}
                            <div className="relative">
                                <input 
                                    type="color" 
                                    ref={colorInputRef}
                                    value={color}
                                    onChange={(e) => setColor(e.target.value)}
                                    className="absolute opacity-0 w-0 h-0"
                                />
                                <button 
                                    onClick={() => colorInputRef.current?.click()}
                                    className="w-8 h-8 rounded-full border-2 border-dashed border-gray-400 dark:border-gray-500 flex items-center justify-center text-gray-500 hover:text-indigo-500 hover:border-indigo-500 transition-colors"
                                    title="Custom Color"
                                >
                                    <PlusIcon className="w-4 h-4" />
                                </button>
                            </div>
                        </div>

                        <div className="flex items-center gap-2 bg-gray-100 dark:bg-gray-700/50 px-3 py-1.5 rounded-lg">
                            <div className="w-1.5 h-1.5 rounded-full bg-current opacity-50"></div>
                            <input 
                                type="range" 
                                min="1" 
                                max="50" 
                                value={size} 
                                onChange={(e) => setSize(parseInt(e.target.value))}
                                className="w-20 h-1.5 bg-gray-300 dark:bg-gray-600 rounded-lg appearance-none cursor-pointer accent-black dark:accent-white"
                            />
                            <div className="w-3 h-3 rounded-full bg-current opacity-50"></div>
                        </div>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-2 lg:ml-auto">
                        <button onClick={handleUndo} disabled={historyStep <= 0} className="p-3 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-xl transition-colors disabled:opacity-30" title="Undo">
                            <UndoIcon />
                        </button>
                        <button onClick={handleRedo} disabled={historyStep >= history.length - 1} className="p-3 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-xl transition-colors disabled:opacity-30" title="Redo">
                            <RedoIcon />
                        </button>
                        <button onClick={() => { 
                            const link = document.createElement('a');
                            link.download = `masterpiece-${Date.now()}.png`;
                            link.href = canvasRef.current?.toDataURL() || '';
                            link.click();
                        }} className="p-3 bg-black dark:bg-white text-white dark:text-black rounded-xl transition-transform hover:scale-105 shadow-lg" title="Download">
                            <DownloadIcon />
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};

export default CanvasView;
