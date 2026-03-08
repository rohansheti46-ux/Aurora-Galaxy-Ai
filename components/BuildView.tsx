
import React, { useState, useRef, useEffect } from 'react';
import type { BuildSession, AppSettings, BuildStep, VirtualFile } from '../types';
import { generateBuildPlan, ApiKeyError } from '../services/geminiService';
import { BuildIcon } from './icons/BuildIcon';
import { CodeIcon } from './icons/CodeIcon';
import { PlayIcon } from './icons/PlayIcon';
import { AuroraLogo } from './icons/AuroraLogo';
import { DownloadIcon } from './icons/DownloadIcon';
import { ExpandIcon } from './icons/ExpandIcon';
import { CloseIcon } from './icons/CloseIcon';
import { PaperclipIcon } from './icons/PaperclipIcon';
import CodeBlock from './CodeBlock';

interface BuildViewProps {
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

const EyeIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4">
        <path d="M12 15a3 3 0 100-6 3 3 0 000 6z" />
        <path fillRule="evenodd" d="M1.323 11.447C2.811 6.976 7.028 3.75 12.001 3.75c4.97 0 9.185 3.223 10.675 7.69.12.362.12.752 0 1.113-1.487 4.471-5.705 7.697-10.677 7.697-4.97 0-9.186-3.223-10.675-7.69a1.762 1.762 0 010-1.113zM17.25 12a5.25 5.25 0 11-10.5 0 5.25 5.25 0 0110.5 0z" clipRule="evenodd" />
    </svg>
);

const Spinner = () => (
    <svg className="animate-spin h-4 w-4 text-current" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
    </svg>
);

const BuildView: React.FC<BuildViewProps> = ({ session, updateSession, settings, showToast }) => {
    const [input, setInput] = useState('');
    const [activeTab, setActiveTab] = useState<'preview' | 'code'>('preview');
    const [isFullScreen, setIsFullScreen] = useState(false);
    const [pendingAttachments, setPendingAttachments] = useState<PendingAttachment[]>([]);
    const [showConfig, setShowConfig] = useState(false);
    
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const isBuilding = session.status === 'BUILDING';

    // Auto-scroll chat
    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [session.steps]);

    // Helper to generate blob URL for preview
    const generatePreviewUrl = (files: VirtualFile[]) => {
        const indexFile = files.find(f => f.name.toLowerCase() === 'index.html' || f.name.toLowerCase() === 'index.htm');
        if (!indexFile) return null;

        let htmlContent = indexFile.content;

        // In-memory replacement of external CSS
        files.filter(f => f.name.endsWith('.css')).forEach(cssFile => {
            const linkTagRegex = new RegExp(`<link\\s+[^>]*href=["']${cssFile.name.replace('.', '\\.')}["'][^>]*>`, 'gi');
            htmlContent = htmlContent.replace(linkTagRegex, `<style>\n/* ${cssFile.name} */\n${cssFile.content}\n</style>`);
        });

        // In-memory replacement of external JS
        files.filter(f => f.name.endsWith('.js')).forEach(jsFile => {
            const scriptTagRegex = new RegExp(`<script\\s+[^>]*src=["']${jsFile.name.replace('.', '\\.')}["'][^>]*>\\s*<\\/script>`, 'gi');
            htmlContent = htmlContent.replace(scriptTagRegex, `<script>\n/* ${jsFile.name} */\n${jsFile.content}\n</script>`);
        });

        // In-memory replacement of Images (if user uploaded them)
        files.filter(f => f.language === 'image').forEach(imgFile => {
            // Replace src="filename.png" with src="data:image..."
            const imgTagRegex = new RegExp(`src=["']${imgFile.name.replace('.', '\\.')}["']`, 'gi');
            htmlContent = htmlContent.replace(imgTagRegex, `src="${imgFile.content}"`);
        });

        const blob = new Blob([htmlContent], { type: 'text/html' });
        return URL.createObjectURL(blob);
    };

    // Recover preview URL on mount
    useEffect(() => {
        if (session.files.length > 0) {
             const url = generatePreviewUrl(session.files);
             if (url && url !== session.currentPreviewUrl) {
                 updateSession({ currentPreviewUrl: url });
             }
        }
    }, []);

    const handleDownload = () => {
        const indexFile = session.files.find(f => f.name.toLowerCase() === 'index.html');
        
        if (!indexFile) {
             if (session.files.length > 0) {
                  const file = session.files[0];
                  const blob = new Blob([file.content], { type: 'text/plain' });
                  const url = URL.createObjectURL(blob);
                  const link = document.createElement('a');
                  link.href = url;
                  link.download = file.name;
                  document.body.appendChild(link);
                  link.click();
                  document.body.removeChild(link);
                  return;
             }
             showToast("Nothing to download yet.");
             return;
        }

        let htmlContent = indexFile.content;
        
        session.files.filter(f => f.name.endsWith('.css')).forEach(cssFile => {
            const linkTagRegex = new RegExp(`<link\\s+[^>]*href=["']${cssFile.name.replace('.', '\\.')}["'][^>]*>`, 'gi');
            htmlContent = htmlContent.replace(linkTagRegex, `<style>\n/* ${cssFile.name} */\n${cssFile.content}\n</style>`);
        });

        session.files.filter(f => f.name.endsWith('.js')).forEach(jsFile => {
            const scriptTagRegex = new RegExp(`<script\\s+[^>]*src=["']${jsFile.name.replace('.', '\\.')}["'][^>]*>\\s*<\\/script>`, 'gi');
            htmlContent = htmlContent.replace(scriptTagRegex, `<script>\n/* ${jsFile.name} */\n${jsFile.content}\n</script>`);
        });

        const blob = new Blob([htmlContent], { type: 'text/html' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `${session.title.replace(/\s+/g, '-').toLowerCase() || 'web-app'}.html`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        showToast("Downloaded project as HTML");
    };

    const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
        const files = event.target.files;
        if (!files || files.length === 0) return;

        const newAttachments: PendingAttachment[] = (Array.from(files) as File[]).map(file => ({
            file,
            id: Math.random().toString(36).substring(7),
            previewUrl: file.type.startsWith('image/') ? URL.createObjectURL(file) : undefined
        }));

        setPendingAttachments(prev => [...prev, ...newAttachments]);
        if (fileInputRef.current) fileInputRef.current.value = '';
    };

    const removeAttachment = (id: string) => {
        setPendingAttachments(prev => prev.filter(att => att.id !== id));
    };

    const processPendingFiles = async (attachments: PendingAttachment[]): Promise<{newFiles: VirtualFile[], uploadSteps: BuildStep[]}> => {
        const processedFiles: VirtualFile[] = [];
        const steps: BuildStep[] = [];

        for (const att of attachments) {
            try {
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
                    if (att.file.name.endsWith('.html')) language = 'html';
                    else if (att.file.name.endsWith('.css')) language = 'css';
                    else if (att.file.name.endsWith('.js') || att.file.name.endsWith('.ts')) language = 'javascript';
                    else if (att.file.name.endsWith('.json')) language = 'json';
                }

                processedFiles.push({
                    name: att.file.name,
                    content,
                    language
                });

                steps.push({
                    id: Date.now().toString() + Math.random(),
                    type: 'file',
                    content: `Uploaded ${att.file.name}`,
                    filename: att.file.name
                });

            } catch (e) {
                console.error("Error processing file", att.file.name, e);
            }
        }
        return { newFiles: processedFiles, uploadSteps: steps };
    };

    // Default values for session config if not present
    useEffect(() => {
        if (session.model === undefined) {
            updateSession({
                model: 'gemini-3-pro-preview',
                temperature: 0.7,
                topP: 0.95,
                topK: 64,
                thinkingBudget: 0,
                useSearch: false,
                systemInstruction: "You are an expert AI Architect. Build high-quality web applications."
            });
        }
    }, []);

    const handleSend = async () => {
        if ((!input.trim() && pendingAttachments.length === 0) || isBuilding) return;

        const userPrompt = input;
        setInput('');
        
        let currentSteps = [...session.steps];
        let currentFiles = [...session.files];
        
        if (pendingAttachments.length > 0) {
             const { newFiles, uploadSteps } = await processPendingFiles(pendingAttachments);
             newFiles.forEach(nf => {
                 const existingIdx = currentFiles.findIndex(cf => cf.name === nf.name);
                 if (existingIdx >= 0) currentFiles[existingIdx] = nf;
                 else currentFiles.push(nf);
             });
             currentSteps = [...currentSteps, ...uploadSteps];
             setPendingAttachments([]);
        }
        
        if (userPrompt.trim()) {
            currentSteps.push({
                id: Date.now().toString(),
                type: 'message',
                content: userPrompt
            });
        }
        
        updateSession({ 
            files: currentFiles,
            steps: currentSteps, 
            status: 'BUILDING' 
        });

        try {
            let loopCount = 0;
            const MAX_LOOPS = 10;
            let agentDone = false;

            if (userPrompt.trim()) {
                while (!agentDone && loopCount < MAX_LOOPS) {
                    const response = await generateBuildPlan(userPrompt, currentFiles, currentSteps, {
                        model: session.model,
                        temperature: session.temperature,
                        topP: session.topP,
                        topK: session.topK,
                        thinkingBudget: session.thinkingBudget,
                        useSearch: session.useSearch,
                        systemInstruction: session.systemInstruction
                    });

                    if (response.thought) {
                        currentSteps.push({
                            id: `${Date.now()}-thought-${loopCount}`,
                            type: 'thought',
                            content: response.thought
                        });
                        updateSession({ steps: [...currentSteps] });
                    }

                    if (response.action === 'final_answer') {
                        currentSteps.push({
                            id: `${Date.now()}-msg-${loopCount}`,
                            type: 'message',
                            content: response.message || 'Done.'
                        });
                        agentDone = true;
                    } else if (response.action === 'write_file' && response.filename && response.content) {
                        const existingIdx = currentFiles.findIndex(f => f.name === response.filename);
                        const newFile: VirtualFile = {
                            name: response.filename,
                            content: response.content,
                            language: response.filename.endsWith('html') ? 'html' : response.filename.endsWith('css') ? 'css' : 'javascript'
                        };

                        if (existingIdx >= 0) currentFiles[existingIdx] = newFile;
                        else currentFiles.push(newFile);

                        currentSteps.push({
                            id: `${Date.now()}-file-${loopCount}`,
                            type: 'file',
                            content: `Updated ${response.filename}`,
                            filename: response.filename
                        });

                        const previewUrl = generatePreviewUrl(currentFiles);
                        updateSession({ 
                            files: [...currentFiles], 
                            steps: [...currentSteps],
                            currentPreviewUrl: previewUrl
                        });
                        
                        if (response.filename.endsWith('html')) setActiveTab('preview');
                    }

                    loopCount++;
                    await new Promise(r => setTimeout(r, 800));
                }
            } else {
                updateSession({ status: 'IDLE' });
            }
        } catch (error: any) {
            console.error("Build error:", error);
            currentSteps.push({
                id: Date.now().toString(),
                type: 'error',
                content: error instanceof ApiKeyError ? "API Key missing." : "An error occurred while building."
            });
            updateSession({ steps: currentSteps });
        } finally {
            updateSession({ status: 'IDLE' });
        }
    };

    const getStepIcon = (type: BuildStep['type']) => {
        switch(type) {
            case 'thought': return <span className="text-gray-500 text-xs uppercase tracking-wider font-bold">Thinking</span>;
            case 'file': return <span className="text-blue-400">📄</span>;
            case 'shell': return <span className="text-green-400">💻</span>;
            case 'error': return <span className="text-red-400">❌</span>;
            default: return <div className="w-6 h-6 rounded-full bg-gradient-to-tr from-indigo-500 to-purple-500 flex items-center justify-center text-white text-[10px] font-bold">AI</div>;
        }
    };

    const renderMarkdown = (content: string) => {
        if ((window as any).marked) {
            return { __html: (window as any).marked.parse(content) };
        }
        return { __html: content };
    };

    return (
        <div className="flex flex-col lg:flex-row h-full bg-gray-900 text-gray-100 overflow-hidden">
            {/* Left Panel: Interaction */}
            <div className="w-full lg:w-1/3 flex flex-col border-r border-gray-800 bg-gray-900/95">
                <div className="p-4 border-b border-gray-800 flex items-center gap-3 bg-gray-900">
                    <div className="p-2 bg-gray-800 rounded-lg">
                         <BuildIcon className="w-5 h-5 text-indigo-500" />
                    </div>
                    <div>
                        <h2 className="font-bold text-sm text-gray-200">AI Architect</h2>
                        <p className="text-xs text-gray-500">{session.model || 'Gemini 3 Pro'}</p>
                    </div>
                    <div className="ml-auto flex items-center gap-2">
                        <button 
                            onClick={() => updateSession({ steps: [], files: [], currentPreviewUrl: null })}
                            className="p-2 bg-gray-800 text-gray-400 hover:text-red-400 rounded-lg transition-colors"
                            title="Clear Project"
                        >
                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" />
                            </svg>
                        </button>
                        <button 
                            onClick={() => setShowConfig(!showConfig)}
                            className={`p-2 rounded-lg transition-colors ${showConfig ? 'bg-indigo-600 text-white' : 'bg-gray-800 text-gray-400 hover:text-white'}`}
                            title="Model Settings"
                        >
                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 6h9.75M10.5 6a1.5 1.5 0 11-3 0m3 0a1.5 1.5 0 10-3 0M3.75 6H7.5m3 12h9.75m-9.75 0a1.5 1.5 0 11-3 0m3 0a1.5 1.5 0 10-3 0m-3.75 0H7.5m9-6h3.75m-3.75 0a1.5 1.5 0 11-3 0m3 0a1.5 1.5 0 10-3 0M3.75 12H13.5" />
                            </svg>
                        </button>
                        {isBuilding && <div className="flex items-center gap-2 text-xs text-indigo-400 font-medium px-2 py-1 bg-indigo-900/20 rounded-full border border-indigo-500/20"><Spinner /> Building...</div>}
                    </div>
                </div>

                {showConfig && (
                    <div className="p-4 border-b border-gray-800 bg-gray-950/50 space-y-4 animate-in slide-in-from-top duration-300">
                        <div className="space-y-1">
                            <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wider">System Instruction</label>
                            <textarea 
                                value={session.systemInstruction || ''}
                                onChange={(e) => updateSession({ systemInstruction: e.target.value })}
                                className="w-full bg-gray-800 border border-gray-700 rounded-lg p-2 text-xs text-gray-200 focus:ring-1 focus:ring-indigo-500 outline-none h-20 resize-none"
                                placeholder="Define how the AI should behave..."
                            />
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1">
                                <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wider">Model</label>
                                <select 
                                    value={session.model || 'gemini-3-pro-preview'}
                                    onChange={(e) => updateSession({ model: e.target.value })}
                                    className="w-full bg-gray-800 border border-gray-700 rounded-lg p-2 text-xs text-gray-200 outline-none"
                                >
                                    <option value="gemini-3-pro-preview">Gemini 3 Pro</option>
                                    <option value="gemini-3-flash-preview">Gemini 3 Flash</option>
                                    <option value="gemini-2.5-flash">Gemini 2.5 Flash</option>
                                </select>
                            </div>
                            <div className="space-y-1">
                                <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wider">Temperature ({session.temperature})</label>
                                <input 
                                    type="range" min="0" max="1" step="0.1"
                                    value={session.temperature || 0.7}
                                    onChange={(e) => updateSession({ temperature: parseFloat(e.target.value) })}
                                    className="w-full accent-indigo-500"
                                />
                            </div>
                        </div>
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <input 
                                    type="checkbox" 
                                    checked={session.useSearch || false}
                                    onChange={(e) => updateSession({ useSearch: e.target.checked })}
                                    className="w-4 h-4 rounded border-gray-700 bg-gray-800 text-indigo-600 focus:ring-indigo-500"
                                />
                                <label className="text-xs text-gray-300">Google Search Grounding</label>
                            </div>
                            <div className="flex items-center gap-2">
                                <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wider">Thinking Budget</label>
                                <select 
                                    value={session.thinkingBudget || 0}
                                    onChange={(e) => updateSession({ thinkingBudget: parseInt(e.target.value) })}
                                    className="bg-gray-800 border border-gray-700 rounded-lg p-1 text-[10px] text-gray-200 outline-none"
                                >
                                    <option value="0">Off</option>
                                    <option value="16000">16K</option>
                                    <option value="32000">32K</option>
                                    <option value="64000">64K</option>
                                </select>
                            </div>
                        </div>
                    </div>
                )}

                <div className="flex-1 overflow-y-auto p-4 space-y-6 custom-scrollbar">
                    {session.steps.length === 0 && (
                        <div className="text-center text-gray-500 mt-10 px-6">
                            <div className="w-16 h-16 mx-auto mb-4 opacity-20">
                                <AuroraLogo />
                            </div>
                            <p className="text-sm font-medium text-gray-400">What are we building today?</p>
                            <p className="text-xs opacity-60 mt-2">Try one of these templates:</p>
                            <div className="grid grid-cols-1 gap-2 mt-4">
                                {[
                                    { label: "Retro Snake Game", prompt: "Create a retro snake game with a neon aesthetic using HTML, CSS and JS." },
                                    { label: "Modern Portfolio", prompt: "Build a modern, responsive portfolio landing page with Tailwind CSS." },
                                    { label: "Task Dashboard", prompt: "Create a task management dashboard with a clean UI and local storage persistence." },
                                    { label: "Weather App", prompt: "Build a weather application that fetches data from an API (use mock data for now)." }
                                ].map(template => (
                                    <button 
                                        key={template.label}
                                        onClick={() => { setInput(template.prompt); }}
                                        className="p-3 bg-gray-800/50 border border-gray-700 rounded-xl text-xs text-gray-300 hover:bg-gray-800 hover:border-indigo-500/50 transition-all text-left flex items-center justify-between group"
                                    >
                                        {template.label}
                                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity">
                                            <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
                                        </svg>
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}
                    {session.steps.map(step => (
                        <div key={step.id} className={`group flex gap-3 animate-in fade-in slide-in-from-bottom-2 duration-300 ${step.type === 'thought' ? 'opacity-70 hover:opacity-100' : ''}`}>
                            <div className="mt-0.5 flex-shrink-0 w-6 flex justify-center">{getStepIcon(step.type)}</div>
                            <div className="flex-1 min-w-0 break-words">
                                {step.type === 'file' ? (
                                    <div className="flex items-center gap-2 bg-gray-800/50 p-2.5 rounded-lg border border-gray-700/50 text-sm font-mono text-blue-300 hover:bg-gray-800 transition-colors">
                                        <span className="opacity-50">Updated:</span>
                                        <span className="font-bold truncate">{step.filename || step.content.replace('Updated ', '')}</span>
                                    </div>
                                ) : step.type === 'shell' ? (
                                    <div className="bg-black/40 p-2.5 rounded-lg border border-gray-800 text-xs font-mono text-green-400">
                                        <span className="opacity-50 mr-2">$</span>{step.content}
                                    </div>
                                ) : step.type === 'message' ? (
                                    <div className="bg-indigo-600/10 border border-indigo-500/20 p-3 rounded-2xl rounded-tl-none text-gray-200 text-sm prose prose-invert prose-sm max-w-none">
                                         <div dangerouslySetInnerHTML={renderMarkdown(step.content)} />
                                    </div>
                                ) : step.type === 'thought' ? (
                                    <div className="text-gray-400 text-xs italic pl-1 border-l-2 border-gray-700">
                                        {step.content}
                                    </div>
                                ) : (
                                    <div className="text-red-400 text-sm bg-red-900/20 p-2 rounded border border-red-900/50">{step.content}</div>
                                )}
                            </div>
                        </div>
                    ))}
                    <div ref={messagesEndRef} />
                </div>

                <div className="p-4 border-t border-gray-800 bg-gray-900">
                    {pendingAttachments.length > 0 && (
                        <div className="flex gap-2 mb-2 overflow-x-auto pb-2 custom-scrollbar">
                            {pendingAttachments.map((att) => (
                                <div key={att.id} className="relative group flex-shrink-0 w-16 h-16 bg-gray-800 rounded-lg border border-gray-700 overflow-hidden">
                                    {att.previewUrl ? (
                                        <img src={att.previewUrl} alt="Preview" className="w-full h-full object-cover" />
                                    ) : (
                                        <div className="w-full h-full flex items-center justify-center text-gray-500">
                                            <span className="text-xs font-mono break-all p-1">{att.file.name.slice(-4)}</span>
                                        </div>
                                    )}
                                    <button 
                                        onClick={() => removeAttachment(att.id)}
                                        className="absolute top-0.5 right-0.5 bg-red-500 text-white rounded-full p-0.5 opacity-0 group-hover:opacity-100 transition-opacity"
                                    >
                                        <CloseIcon className="w-3 h-3" />
                                    </button>
                                </div>
                            ))}
                        </div>
                    )}
                    <div className="relative group flex gap-2">
                        <input 
                            type="file" 
                            multiple 
                            ref={fileInputRef} 
                            className="hidden" 
                            onChange={handleFileSelect}
                        />
                        <button 
                            onClick={() => fileInputRef.current?.click()}
                            className="p-3 bg-gray-800 border border-gray-700 hover:border-gray-600 rounded-xl text-gray-400 hover:text-white transition-colors"
                            title="Upload text files or images"
                            disabled={isBuilding}
                        >
                            <PaperclipIcon className="w-5 h-5" />
                        </button>
                        <div className="relative flex-1">
                            <textarea
                                value={input}
                                onChange={e => setInput(e.target.value)}
                                onKeyDown={e => e.key === 'Enter' && !e.shiftKey && (e.preventDefault(), handleSend())}
                                placeholder="Describe app logic, UI changes, or paste API keys..."
                                className="w-full bg-gray-800/50 border border-gray-700 group-hover:border-gray-600 rounded-xl p-3 pr-12 focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none h-14 text-sm transition-colors"
                                disabled={isBuilding}
                            />
                            <button 
                                onClick={handleSend}
                                disabled={(!input.trim() && pendingAttachments.length === 0) || isBuilding}
                                className="absolute right-2 top-2 p-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:hover:bg-indigo-600 text-white rounded-lg transition-colors shadow-lg"
                            >
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" /></svg>
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            {/* Right Panel: Workspace */}
            <div className="w-full lg:w-2/3 flex flex-col bg-gray-950 relative">
                {/* Toolbar */}
                <div className="h-14 border-b border-gray-800 flex items-center px-4 justify-between bg-gray-900/80 backdrop-blur-sm">
                    <div className="flex bg-gray-800/80 rounded-lg p-1">
                        <button 
                            onClick={() => setActiveTab('preview')}
                            className={`flex items-center gap-2 px-3 py-1.5 rounded-md text-xs font-medium transition-all ${activeTab === 'preview' ? 'bg-gray-700 text-white shadow-sm' : 'text-gray-400 hover:text-gray-200 hover:bg-gray-700/50'}`}
                        >
                            <EyeIcon /> Preview
                        </button>
                        <button 
                            onClick={() => setActiveTab('code')}
                            className={`flex items-center gap-2 px-3 py-1.5 rounded-md text-xs font-medium transition-all ${activeTab === 'code' ? 'bg-gray-700 text-white shadow-sm' : 'text-gray-400 hover:text-gray-200 hover:bg-gray-700/50'}`}
                        >
                            <CodeIcon className="w-4 h-4" /> Code
                        </button>
                    </div>
                    <div className="flex items-center gap-3">
                        <div className="text-xs text-gray-500 font-mono hidden sm:block">
                            {session.files.length} File{session.files.length !== 1 ? 's' : ''}
                        </div>
                        <button 
                            onClick={handleDownload} 
                            className="flex items-center gap-2 text-xs font-medium text-gray-400 hover:text-white px-3 py-1.5 rounded-lg hover:bg-gray-800 transition-colors"
                            title="Download as HTML"
                        >
                            <DownloadIcon className="w-4 h-4" />
                            <span className="hidden sm:inline">Export</span>
                        </button>
                        {activeTab === 'preview' && (
                            <button
                                onClick={() => setIsFullScreen(true)}
                                className="p-1.5 text-gray-400 hover:text-white hover:bg-gray-800 rounded-lg transition-colors"
                                title="Full Screen Preview"
                            >
                                <ExpandIcon className="w-5 h-5" />
                            </button>
                        )}
                    </div>
                </div>

                <div className="flex-1 overflow-hidden relative bg-gray-950">
                    {activeTab === 'preview' && (
                        session.currentPreviewUrl ? (
                            <iframe 
                                src={session.currentPreviewUrl} 
                                className="w-full h-full border-none bg-white"
                                title="Preview"
                                sandbox="allow-scripts allow-modals allow-forms allow-same-origin"
                            />
                        ) : (
                            <div className="flex flex-col items-center justify-center h-full text-gray-600">
                                <div className="w-20 h-20 rounded-full bg-gray-900 flex items-center justify-center mb-4">
                                    <PlayIcon className="w-10 h-10 opacity-40" />
                                </div>
                                <p className="text-lg font-semibold text-gray-500">No preview available</p>
                                <p className="text-sm opacity-60 mt-1">Ask the Architect to build something.</p>
                            </div>
                        )
                    )}

                    {activeTab === 'code' && (
                        <div className="h-full flex overflow-hidden">
                            {/* File Explorer Sidebar */}
                            <div className="w-48 border-r border-gray-800 bg-gray-900/50 flex flex-col overflow-y-auto custom-scrollbar">
                                <div className="p-3 border-b border-gray-800 text-[10px] font-bold text-gray-500 uppercase tracking-widest">Files</div>
                                {session.files.map(file => (
                                    <button
                                        key={file.name}
                                        onClick={() => {
                                            const el = document.getElementById(`file-${file.name}`);
                                            el?.scrollIntoView({ behavior: 'smooth' });
                                        }}
                                        className="flex items-center gap-2 p-3 text-xs text-gray-400 hover:text-white hover:bg-gray-800 transition-colors text-left truncate"
                                    >
                                        <span className={file.name.endsWith('.html') ? 'text-orange-400' : file.name.endsWith('.css') ? 'text-blue-400' : 'text-yellow-400'}>
                                            {file.name.endsWith('.html') ? '<html>' : file.name.endsWith('.css') ? '#css' : '{} js'}
                                        </span>
                                        <span className="truncate">{file.name}</span>
                                    </button>
                                ))}
                            </div>
                            {/* Code Content */}
                            <div className="flex-1 overflow-y-auto p-4 custom-scrollbar bg-gray-950">
                                {session.files.length > 0 ? (
                                    <div className="space-y-8">
                                        {session.files.map(file => (
                                            <div key={file.name} id={`file-${file.name}`} className="space-y-2">
                                                <div className="flex items-center justify-between px-2">
                                                    <div className="flex items-center gap-2">
                                                        <span className="text-xs font-mono text-gray-500">{file.name}</span>
                                                        <span className="text-[10px] px-1.5 py-0.5 bg-gray-800 rounded text-gray-400 uppercase">{file.language}</span>
                                                    </div>
                                                    <button 
                                                        onClick={() => {
                                                            navigator.clipboard.writeText(file.content);
                                                            showToast("Copied to clipboard");
                                                        }}
                                                        className="p-1.5 text-gray-500 hover:text-white hover:bg-gray-800 rounded transition-colors"
                                                        title="Copy Code"
                                                    >
                                                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-3.5 h-3.5">
                                                            <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 17.25v3.375c0 .621-.504 1.125-1.125 1.125h-9.75a1.125 1.125 0 01-1.125-1.125V7.875c0-.621.504-1.125 1.125-1.125H6.75a9.06 9.06 0 011.5.124m7.5 10.376h3.375c.621 0 1.125-.504 1.125-1.125V11.25c0-4.46-3.243-8.161-7.5-8.876a9.06 9.06 0 00-1.5-.124H9.375c-.621 0-1.125.504-1.125 1.125v3.5m7.5 10.375H9.375a1.125 1.125 0 01-1.125-1.125v-9.25m12 6.625v-1.875a3.375 3.375 0 00-3.375-3.375h-1.5a1.125 1.125 0 01-1.125-1.125v-1.5a3.375 3.375 0 00-3.375-3.375H9.75" />
                                                        </svg>
                                                    </button>
                                                </div>
                                                <CodeBlock 
                                                    files={[{ 
                                                        fileName: file.name, 
                                                        language: file.language, 
                                                        content: file.language === 'image' ? '[Binary Image Data]' : file.content 
                                                    }]} 
                                                    showToast={showToast} 
                                                />
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <div className="flex flex-col items-center justify-center h-full text-gray-600">
                                        <div className="w-20 h-20 rounded-full bg-gray-900 flex items-center justify-center mb-4">
                                            <CodeIcon className="w-10 h-10 opacity-40" />
                                        </div>
                                        <p className="text-lg font-semibold text-gray-500">No code generated</p>
                                        <p className="text-sm opacity-60 mt-1">Files will appear here once created.</p>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}
                </div>

                {/* Full Screen Preview Modal */}
                {isFullScreen && session.currentPreviewUrl && (
                    <div className="fixed inset-0 z-50 bg-gray-900 flex flex-col">
                        <div className="h-12 bg-gray-900 border-b border-gray-800 flex items-center justify-between px-4 flex-shrink-0">
                            <h3 className="text-sm font-medium text-gray-300 flex items-center gap-2">
                                <span className="w-2 h-2 rounded-full bg-green-500"></span>
                                Full Screen Preview
                            </h3>
                            <button 
                                onClick={() => setIsFullScreen(false)}
                                className="p-2 text-gray-400 hover:text-white hover:bg-gray-800 rounded-lg transition-colors"
                            >
                                <CloseIcon className="w-6 h-6" />
                            </button>
                        </div>
                        <div className="flex-1 bg-white">
                            <iframe 
                                src={session.currentPreviewUrl} 
                                className="w-full h-full border-none"
                                title="Full Screen Preview"
                                sandbox="allow-scripts allow-modals allow-forms allow-same-origin"
                            />
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default BuildView;
