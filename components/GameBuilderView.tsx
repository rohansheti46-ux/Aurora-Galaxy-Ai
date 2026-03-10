
import React, { useState, useRef, useEffect } from 'react';
import type { BuildSession, AppSettings, BuildStep, VirtualFile } from '../types';
import { generateBuildPlan, ApiKeyError } from '../services/geminiService';
import { GameIcon } from './icons/GameIcon';
import { PlayIcon } from './icons/PlayIcon';
import { AuroraLogo } from './icons/AuroraLogo';
import { DownloadIcon } from './icons/DownloadIcon';
import { CloseIcon } from './icons/CloseIcon';
import { PaperclipIcon } from './icons/PaperclipIcon';
import CodeBlock from './CodeBlock';

interface GameBuilderViewProps {
    session: BuildSession;
    updateSession: (data: Partial<BuildSession>) => void;
    settings: AppSettings;
    showToast: (message: string) => void;
}

interface PendingAttachment {
    file: File;
    id: string;
    previewUrl?: string;
}

const Spinner = () => (
    <svg className="animate-spin h-4 w-4 text-current" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
    </svg>
);

const GameBuilderView: React.FC<GameBuilderViewProps> = ({ session, updateSession, showToast }) => {
    const [input, setInput] = useState('');
    const [activeTab, setActiveTab] = useState<'preview' | 'code'>('preview');
    const [pendingAttachments, setPendingAttachments] = useState<PendingAttachment[]>([]);
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const isBuilding = session.status === 'BUILDING';

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [session.steps]);

    const generatePreviewUrl = (files: VirtualFile[]) => {
        const indexFile = files.find(f => f.name.toLowerCase() === 'index.html' || f.name.toLowerCase() === 'index.htm');
        if (!indexFile) return null;

        let htmlContent = indexFile.content;

        files.filter(f => f.name.endsWith('.css')).forEach(cssFile => {
            const linkTagRegex = new RegExp(`<link\\s+[^>]*href=["']${cssFile.name.replace('.', '\\.')}["'][^>]*>`, 'gi');
            htmlContent = htmlContent.replace(linkTagRegex, `<style>\n/* ${cssFile.name} */\n${cssFile.content}\n</style>`);
        });

        files.filter(f => f.name.endsWith('.js')).forEach(jsFile => {
            const scriptTagRegex = new RegExp(`<script\\s+[^>]*src=["']${jsFile.name.replace('.', '\\.')}["'][^>]*>\\s*<\\/script>`, 'gi');
            htmlContent = htmlContent.replace(scriptTagRegex, `<script>\n/* ${jsFile.name} */\n${jsFile.content}\n</script>`);
        });

        // Replace image assets with base64 data for preview
        files.filter(f => f.language === 'image').forEach(imgFile => {
            const imgTagRegex = new RegExp(`["']${imgFile.name.replace('.', '\\.')}["']`, 'gi'); 
            // Using simple replace for paths in JS or HTML. Be careful with this regex.
            // For games, assets are usually referenced by string paths in JS.
            // We replace "asset.png" with the data URL.
            htmlContent = htmlContent.replace(imgTagRegex, `"${imgFile.content}"`);
        });

        const blob = new Blob([htmlContent], { type: 'text/html' });
        return URL.createObjectURL(blob);
    };

    const handleSend = async () => {
        if ((!input.trim() && pendingAttachments.length === 0) || isBuilding) return;

        const userPrompt = input;
        setInput('');
        
        let currentSteps = [...session.steps];
        let currentFiles = [...session.files];
        
        // Process uploads
        if (pendingAttachments.length > 0) {
             for (const att of pendingAttachments) {
                let content = '';
                let language = 'text';
                
                if (att.file.type.startsWith('image/')) {
                    language = 'image';
                    const reader = new FileReader();
                    content = await new Promise((resolve) => {
                        reader.onload = (e) => resolve(e.target?.result as string);
                        reader.readAsDataURL(att.file);
                    });
                } else {
                    content = await att.file.text();
                    // basic type checking
                    if (att.file.name.endsWith('.js')) language = 'javascript';
                }

                const existingIdx = currentFiles.findIndex(cf => cf.name === att.file.name);
                const newFile = { name: att.file.name, content, language };
                if (existingIdx >= 0) currentFiles[existingIdx] = newFile;
                else currentFiles.push(newFile);

                currentSteps.push({
                    id: Date.now().toString() + Math.random(),
                    type: 'file',
                    content: `Imported Asset: ${att.file.name}`,
                    filename: att.file.name
                });
             }
             setPendingAttachments([]);
        }
        
        if (userPrompt.trim()) {
            currentSteps.push({
                id: Date.now().toString(),
                type: 'message',
                content: userPrompt
            });
        }
        
        updateSession({ files: currentFiles, steps: currentSteps, status: 'BUILDING' });

        try {
            let loopCount = 0;
            const MAX_LOOPS = 12; // Games might need more steps
            let agentDone = false;

            if (userPrompt.trim()) {
                while (!agentDone && loopCount < MAX_LOOPS) {
                    // Pass config object to prompt
                    const response = await generateBuildPlan(userPrompt, currentFiles, currentSteps, {
                        model: 'gemini-3-flash-preview',
                        systemInstruction: "You are an expert Game Developer. Build high-quality, fun browser games using HTML5 Canvas and JavaScript."
                    });

                    if (response.thought) {
                        currentSteps.push({ id: `t-${loopCount}`, type: 'thought', content: response.thought });
                        updateSession({ steps: [...currentSteps] });
                    }

                    if (response.action === 'final_answer') {
                        currentSteps.push({ id: `m-${loopCount}`, type: 'message', content: response.message || 'Ready to play.' });
                        agentDone = true;
                    } else if (response.action === 'write_file' && response.filename && response.content) {
                        const existingIdx = currentFiles.findIndex(f => f.name === response.filename);
                        const newFile: VirtualFile = {
                            name: response.filename,
                            content: response.content,
                            language: response.filename.endsWith('html') ? 'html' : response.filename.endsWith('js') ? 'javascript' : 'text'
                        };

                        if (existingIdx >= 0) currentFiles[existingIdx] = newFile;
                        else currentFiles.push(newFile);

                        currentSteps.push({
                            id: `f-${loopCount}`,
                            type: 'file',
                            content: `Updated ${response.filename}`,
                            filename: response.filename
                        });

                        const previewUrl = generatePreviewUrl(currentFiles);
                        updateSession({ files: [...currentFiles], steps: [...currentSteps], currentPreviewUrl: previewUrl });
                        if (response.filename.endsWith('html')) setActiveTab('preview');

                    } else if (response.action === 'run_command') {
                        currentSteps.push({ id: `s-${loopCount}`, type: 'shell', content: response.command || 'Executed' });
                        updateSession({ steps: [...currentSteps] });
                    }

                    loopCount++;
                    await new Promise(r => setTimeout(r, 800));
                }
            } else {
                updateSession({ status: 'IDLE' });
            }
            
        } catch (error: any) {
            console.error("Game Build error:", error);
            currentSteps.push({ id: Date.now().toString(), type: 'error', content: "Game dev error." });
            updateSession({ steps: currentSteps });
        } finally {
            updateSession({ status: 'IDLE' });
        }
    };

    const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
        const files = event.target.files;
        if (!files) return;
        // Explicitly cast f to File to avoid unknown type error
        const newAtts = Array.from(files).map((f: File) => ({ file: f, id: Math.random().toString(), previewUrl: f.type.startsWith('image/') ? URL.createObjectURL(f) : undefined }));
        setPendingAttachments(prev => [...prev, ...newAtts]);
        if (fileInputRef.current) fileInputRef.current.value = '';
    };

    return (
        <div className="flex flex-col lg:flex-row h-full bg-gray-900 text-gray-100 overflow-hidden">
            {/* Left: Game Dev Console */}
            <div className="w-full lg:w-1/3 flex flex-col border-r border-gray-800 bg-gray-900">
                <div className="p-4 border-b border-gray-800 flex items-center gap-3">
                    <div className="p-2 bg-purple-900/30 rounded-lg text-purple-400">
                         <GameIcon className="w-6 h-6" />
                    </div>
                    <div>
                        <h2 className="font-bold text-gray-200">Game Studio</h2>
                        <p className="text-xs text-gray-500">Assets & Logic</p>
                    </div>
                    {isBuilding && <div className="ml-auto text-xs text-purple-400 flex items-center gap-1"><Spinner/> coding...</div>}
                </div>

                <div className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar">
                    {session.steps.length === 0 && (
                        <div className="text-center text-gray-600 mt-10 px-4">
                            <div className="w-16 h-16 mx-auto mb-4 bg-gray-800 rounded-full flex items-center justify-center opacity-50">
                                <GameIcon className="w-8 h-8" />
                            </div>
                            <p className="text-sm">Upload sprites, textures, or just describe a game concept to start.</p>
                        </div>
                    )}
                    {session.steps.map(step => (
                        <div key={step.id} className="animate-in fade-in slide-in-from-bottom-2">
                            {step.type === 'message' && (
                                <div className="bg-purple-900/10 border border-purple-500/20 p-3 rounded-lg text-sm text-gray-300">{step.content}</div>
                            )}
                            {step.type === 'file' && (
                                <div className="flex items-center gap-2 text-xs text-blue-400 bg-blue-900/10 p-2 rounded border border-blue-900/30">
                                    <span>📄</span> {step.content}
                                </div>
                            )}
                            {step.type === 'thought' && (
                                <div className="text-xs text-gray-600 italic pl-2 border-l-2 border-gray-700">{step.content}</div>
                            )}
                        </div>
                    ))}
                    <div ref={messagesEndRef} />
                </div>

                {/* Input Area */}
                <div className="p-3 border-t border-gray-800 bg-gray-900">
                    {pendingAttachments.length > 0 && (
                        <div className="flex gap-2 mb-2 overflow-x-auto pb-1">
                            {pendingAttachments.map(att => (
                                <div key={att.id} className="relative w-12 h-12 bg-gray-800 rounded border border-gray-700 flex-shrink-0 overflow-hidden group">
                                    {att.previewUrl ? <img src={att.previewUrl} className="w-full h-full object-cover" /> : <div className="flex items-center justify-center h-full text-[10px]">FILE</div>}
                                    <button onClick={() => setPendingAttachments(prev => prev.filter(p => p.id !== att.id))} className="absolute inset-0 bg-black/50 hidden group-hover:flex items-center justify-center text-white"><CloseIcon className="w-4 h-4"/></button>
                                </div>
                            ))}
                        </div>
                    )}
                    <div className="relative flex gap-2">
                        <input type="file" multiple ref={fileInputRef} className="hidden" onChange={handleFileSelect} />
                        <button onClick={() => fileInputRef.current?.click()} className="p-3 bg-gray-800 rounded-xl hover:bg-gray-700 transition-colors text-gray-400 hover:text-white">
                            <PaperclipIcon className="w-5 h-5" />
                        </button>
                        <input 
                            value={input}
                            onChange={e => setInput(e.target.value)}
                            onKeyDown={e => e.key === 'Enter' && handleSend()}
                            placeholder="Describe game mechanics..."
                            className="flex-1 bg-gray-800 border-transparent focus:border-purple-500 rounded-xl px-4 text-sm focus:outline-none focus:ring-1 focus:ring-purple-500 transition-all"
                            disabled={isBuilding}
                        />
                    </div>
                </div>
            </div>

            {/* Right: Preview */}
            <div className="w-full lg:w-2/3 bg-black flex flex-col relative">
                <div className="h-12 border-b border-gray-800 flex items-center px-4 justify-between bg-gray-900">
                    <div className="flex bg-gray-800 rounded p-0.5">
                        <button onClick={() => setActiveTab('preview')} className={`px-3 py-1 text-xs rounded ${activeTab === 'preview' ? 'bg-gray-700 text-white' : 'text-gray-400'}`}>Play</button>
                        <button onClick={() => setActiveTab('code')} className={`px-3 py-1 text-xs rounded ${activeTab === 'code' ? 'bg-gray-700 text-white' : 'text-gray-400'}`}>Code</button>
                    </div>
                    <button 
                        onClick={() => {
                            const index = session.files.find(f => f.name.endsWith('.html'));
                            if(index) {
                                const blob = new Blob([index.content], {type:'text/html'}); // simplified download
                                const url = URL.createObjectURL(blob);
                                const a = document.createElement('a');
                                a.href = url; a.download = 'game.html';
                                a.click();
                            }
                        }} 
                        className="text-gray-400 hover:text-white"
                    >
                        <DownloadIcon className="w-5 h-5" />
                    </button>
                </div>
                
                <div className="flex-1 relative">
                    {activeTab === 'preview' ? (
                        session.currentPreviewUrl ? (
                            <iframe src={session.currentPreviewUrl} className="w-full h-full border-none" sandbox="allow-scripts allow-same-origin" />
                        ) : (
                            <div className="absolute inset-0 flex items-center justify-center text-gray-700">
                                <PlayIcon className="w-20 h-20 opacity-20" />
                            </div>
                        )
                    ) : (
                        <div className="absolute inset-0 overflow-auto p-4">
                            <CodeBlock files={session.files.map(f => ({ fileName: f.name, language: f.language, content: f.language === 'image' ? '[Binary Data]' : f.content }))} showToast={showToast} />
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default GameBuilderView;
