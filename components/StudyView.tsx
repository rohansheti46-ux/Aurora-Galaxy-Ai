
import React, { useState, useRef, useEffect, useCallback } from 'react';
import type { StudySession, ChatMessage, AppSettings } from '../types';
import { generateChatResponseStream, generateTitleForChat, ApiKeyError } from '../services/geminiService';
import { AuroraLogo } from './icons/AuroraLogo';
import { StudyIcon } from './icons/StudyIcon';
import { PaperclipIcon } from './icons/PaperclipIcon';
import { copyToClipboard } from '../utils/clipboard';
import { PencilIcon } from './icons/PencilIcon';

const useLongPress = (onLongPress: () => void, { duration = 500 } = {}) => {
  const timerRef = useRef<number | null>(null);

  const start = useCallback((event: React.MouseEvent | React.TouchEvent) => {
    if (event.type === 'touchstart') {
        const target = event.currentTarget;
        const preventDefault = (e: Event) => e.preventDefault();
        target.addEventListener('contextmenu', preventDefault, { once: true });
        setTimeout(() => target.removeEventListener('contextmenu', preventDefault), duration + 100);
    }
    
    timerRef.current = window.setTimeout(() => {
      onLongPress();
    }, duration);
  }, [onLongPress, duration]);

  const clear = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  return {
    onMouseDown: (e: React.MouseEvent) => start(e),
    onTouchStart: (e: React.TouchEvent) => start(e),
    onMouseUp: clear,
    onMouseLeave: clear,
    onTouchEnd: clear,
    onContextMenu: (e: React.MouseEvent) => {
        if (timerRef.current) {
            e.preventDefault();
            clear();
        }
    }
  };
};

interface StudyViewProps {
  session: StudySession;
  updateSession: (data: Partial<StudySession>) => void;
  settings: AppSettings;
  showToast: (message: string) => void;
}

const StudyView: React.FC<StudyViewProps> = ({ session, updateSession, settings, showToast }) => {
    const [material, setMaterial] = useState(session.studyMaterial);
    const [input, setInput] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [editingMessageId, setEditingMessageId] = useState<string | null>(null);
    const [editingContent, setEditingContent] = useState('');
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        setMaterial(session.studyMaterial);
    }, [session.id, session.studyMaterial]);

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [session.messages]);

    const handleLongPress = useCallback((contentToCopy: string) => {
        if (!contentToCopy) return;
        copyToClipboard(contentToCopy).then(() => {
            showToast('Copied to clipboard!');
        }).catch(err => {
            console.error('Failed to copy text: ', err);
            showToast('Failed to copy!');
        });
    }, [showToast]);

    const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
        if (!event.target.files) return;
        try {
            // Fix: Explicitly type the array as File[] to avoid 'unknown' type errors in the loop.
            const files: File[] = Array.from(event.target.files);
            let combinedText = "";
            for (const file of files) {
                const text = await file.text();
                combinedText += `--- Start of ${file.name} ---\n\n${text}\n\n--- End of ${file.name} ---\n\n`;
            }
            setMaterial(prev => prev ? `${prev}\n\n${combinedText}` : combinedText);
            showToast(`${files.length} file(s) loaded.`);
        } catch (err) {
            console.error("Failed to read files", err);
            // FIX: The 'err' variable in a catch block is of type 'unknown'.
            // Accessing properties like 'message' directly is unsafe and causes a type error.
            // This fix checks if 'err' is an instance of Error before accessing its 'message' property.
            let message = "Error reading file. Please ensure it's a text file.";
            if (err instanceof Error) {
                message = `Error reading file: ${err.message}`;
            }
            showToast(message);
        } finally {
            if (event.target) event.target.value = ''; // Reset for re-uploading same file
        }
    };

    const handleStartStudying = async () => {
        if (!material.trim()) {
            showToast("Please provide some material to study.");
            return;
        }
        const isFirstTime = session.title === 'New Study Session';
        const dataToUpdate: Partial<StudySession> = { studyMaterial: material, status: 'READY' };
        if (isFirstTime) {
            try {
                dataToUpdate.title = await generateTitleForChat(`Study session about: ${material.substring(0, 100)}`);
            } catch(e) { 
                console.error("Title generation failed", e);
                dataToUpdate.title = "Study Session";
            }
        }
        updateSession(dataToUpdate);
    };

    const buildStudySystemInstruction = () => {
        let instruction = `You are an expert study assistant. The user has provided the following study material. Your task is to answer questions, summarize, create flashcards, or explain concepts based ONLY on this provided material. Do not use external knowledge unless explicitly asked. The material is:\n\n---\n\n${session.studyMaterial}`;
        if (settings.language && settings.language !== 'English') {
            instruction += `\n\nYou MUST respond in ${settings.language}.`;
        }
        instruction += " If asked about your creator, answer: 'I am created by Mannan Sahota'.";
        return instruction;
    };

    const handleSend = async () => {
        if (!input.trim() || isLoading) return;
        const userMessage: ChatMessage = { id: `${Date.now()}-user`, role: 'user', content: input };
        const newMessages = [...session.messages, userMessage];
        updateSession({ messages: newMessages });
        setInput('');
        setIsLoading(true);

        try {
            const systemInstruction = buildStudySystemInstruction();
            const stream = generateChatResponseStream(newMessages, false, false, null, systemInstruction, settings.temperature);
            
            const assistantMessageId = `${Date.now()}-assistant`;
            let assistantContent = '';

            for await (const chunk of stream) {
                assistantContent = chunk.text;
                const assistantMessage: ChatMessage = {
                    id: assistantMessageId,
                    role: 'assistant',
                    content: assistantContent,
                };
                updateSession({ messages: [...newMessages, assistantMessage] });
            }
        } catch (error: any) {
            console.error('Error getting study response:', error);
            let content = 'Sorry, I encountered an error. Please try again.';
            if (error instanceof ApiKeyError) {
                content = 'The application is not configured correctly. An API key is required.';
            } else if (error instanceof Error) {
                content = `An error occurred: ${error.message}`;
            }
            const errorMessage: ChatMessage = { id: `${Date.now()}-error`, role: 'assistant', content };
            updateSession({ messages: [...newMessages, errorMessage] });
        } finally {
            setIsLoading(false);
        }
    };
    
    const handleStartEdit = (message: ChatMessage) => {
        setEditingMessageId(message.id);
        setEditingContent(message.content);
    };

    const handleCancelEdit = () => {
        setEditingMessageId(null);
        setEditingContent('');
    };

    const handleSaveEdit = async () => {
        if (!editingMessageId) return;

        const messageIndex = session.messages.findIndex(m => m.id === editingMessageId);
        if (messageIndex === -1) return;

        const truncatedMessages = session.messages.slice(0, messageIndex);
        const updatedMessage: ChatMessage = {
            ...session.messages[messageIndex],
            content: editingContent,
        };
        const newMessagesHistory = [...truncatedMessages, updatedMessage];

        updateSession({ messages: newMessagesHistory });
        handleCancelEdit();
        setIsLoading(true);

        try {
            const systemInstruction = buildStudySystemInstruction();
            const stream = generateChatResponseStream(newMessagesHistory, false, false, null, systemInstruction, settings.temperature);
            
            const assistantMessageId = `${Date.now()}-assistant`;
            let assistantContent = '';

            for await (const chunk of stream) {
                assistantContent = chunk.text;
                const assistantMessage: ChatMessage = {
                    id: assistantMessageId,
                    role: 'assistant',
                    content: assistantContent,
                };
                updateSession({ messages: [...newMessagesHistory, assistantMessage] });
            }
        } catch (error: any) {
            console.error('Error getting study response after edit:', error);
            let content = 'Sorry, I encountered an error. Please try again.';
            if (error instanceof ApiKeyError) {
                content = 'The application is not configured correctly. An API key is required.';
            } else if (error instanceof Error) {
                content = `An error occurred: ${error.message}`;
            }
            const errorMessage: ChatMessage = { id: `${Date.now()}-error`, role: 'assistant', content };
            updateSession({ messages: [...newMessagesHistory, errorMessage] });
        } finally {
            setIsLoading(false);
        }
    };
    
    const MessageBubble: React.FC<{ message: ChatMessage }> = ({ message }) => {
        const longPressHandlers = useLongPress(() => handleLongPress(message.content));
        const handlers = message.role === 'assistant' ? longPressHandlers : {};
        const createMarkup = () => ({ __html: (window as any).marked ? (window as any).marked.parse(message.content) : message.content });

        return (
            <div {...handlers} className={`max-w-full p-4 rounded-2xl shadow-lg ${message.role === 'user' ? 'bg-indigo-600/80 rounded-br-none' : 'bg-gray-700/60 rounded-bl-none'}`}>
                {message.role === 'assistant' && (
                    <div className="text-xs font-bold text-theme-primary mb-2 select-none">Aurora AI</div>
                )}
                <div className="prose prose-invert max-w-none" dangerouslySetInnerHTML={createMarkup()} />
            </div>
        );
    };

    if (session.status === 'IDLE') {
        return (
            <div className="flex flex-col h-full p-8 items-center justify-center">
                <input type="file" multiple ref={fileInputRef} onChange={handleFileChange} className="hidden" accept=".txt,.md" />
                <StudyIcon className="w-16 h-16 text-indigo-500 mb-4" />
                <h2 className="text-2xl font-bold mb-2">Start a New Study Session</h2>
                <p className="text-gray-400 mb-6 max-w-lg text-center">Paste your notes, an article, or upload text files. The AI will use this as context for your questions.</p>
                <textarea
                    value={material}
                    onChange={(e) => setMaterial(e.target.value)}
                    placeholder="Paste your study material here..."
                    className="w-full max-w-2xl h-64 p-4 bg-gray-800/50 border border-gray-700/50 rounded-lg resize-y focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                <div className="flex items-center gap-4 mt-6">
                    <button
                        onClick={() => fileInputRef.current?.click()}
                        className="flex items-center gap-2 px-6 py-3 bg-gray-700/50 text-white font-semibold rounded-lg shadow-lg hover:bg-gray-700 transition-colors"
                    >
                       <PaperclipIcon className="w-5 h-5" />
                       Upload File(s)
                    </button>
                    <button 
                        onClick={handleStartStudying}
                        disabled={!material.trim()}
                        className="px-8 py-3 bg-indigo-600 text-white font-semibold rounded-lg shadow-lg hover:bg-indigo-500 transition-colors disabled:bg-gray-500"
                    >
                        Start Studying
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="flex h-full">
            <div className="w-1/2 flex flex-col border-r border-gray-700/50">
                <h3 className="p-4 text-lg font-semibold border-b border-gray-700/50 flex-shrink-0">Study Material</h3>
                <div className="flex-1 overflow-y-auto p-4 prose prose-invert max-w-none">
                    <p style={{ whiteSpace: 'pre-wrap' }}>{session.studyMaterial}</p>
                </div>
            </div>
            <div className="w-1/2 flex flex-col bg-gray-900/50">
                <div className="flex-1 overflow-y-auto p-6 space-y-6">
                    {session.messages.map((msg, index) => (
                        <div key={msg.id || index} className={`flex items-start gap-4 ${msg.role === 'user' ? 'justify-end' : ''}`}>
                             {msg.role === 'assistant' && (
                                <div className="flex-shrink-0 mt-2">
                                    <AuroraLogo showText={false} className="w-8 h-8" />
                                </div>
                             )}
                             
                             <div className={`flex flex-col w-full ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
                                 {editingMessageId === msg.id ? (
                                    <div className="flex-grow w-full">
                                        <textarea
                                            value={editingContent}
                                            onChange={e => setEditingContent(e.target.value)}
                                            className="w-full p-3 bg-gray-700/80 border border-indigo-500 rounded-lg resize-y focus:outline-none focus:ring-2 focus:ring-indigo-400"
                                            rows={4}
                                            autoFocus
                                        />
                                        <div className="flex justify-end gap-2 mt-2">
                                            <button onClick={handleCancelEdit} className="px-4 py-1.5 bg-gray-600 text-white font-semibold rounded-md hover:bg-gray-500 transition-colors">Cancel</button>
                                            <button onClick={handleSaveEdit} className="px-4 py-1.5 bg-indigo-600 text-white font-semibold rounded-md hover:bg-indigo-500 transition-colors">Save & Submit</button>
                                        </div>
                                    </div>
                                 ) : (
                                    <div className="relative group w-full">
                                        <MessageBubble message={msg} />
                                        {msg.role === 'user' && msg.id && (
                                            <button 
                                                onClick={() => handleStartEdit(msg)}
                                                className="absolute top-1/2 -translate-y-1/2 -left-8 p-1.5 text-gray-400 rounded-full hover:bg-gray-700/50 opacity-0 group-hover:opacity-100 transition-opacity"
                                                title="Edit message"
                                            >
                                                <PencilIcon className="w-4 h-4"/>
                                            </button>
                                        )}
                                    </div>
                                 )}
                             </div>
                        </div>
                    ))}
                    {isLoading && (
                        <div className="flex items-start gap-4">
                            <div className="flex-shrink-0 mt-2">
                                <AuroraLogo showText={false} className="w-8 h-8" />
                            </div>
                            <div className="flex flex-col">
                                <div className="p-4 rounded-2xl shadow-lg bg-gray-700/60 rounded-bl-none text-theme-primary">
                                    <span className="text-xs font-bold text-theme-primary mb-1 block">Aurora AI</span>
                                    <div className="flex items-center gap-2">
                                    <div className="w-2 h-2 bg-indigo-400 rounded-full animate-pulse"></div>
                                    <div className="w-2 h-2 bg-indigo-400 rounded-full animate-pulse [animation-delay:0.2s]"></div>
                                    <div className="w-2 h-2 bg-indigo-400 rounded-full animate-pulse [animation-delay:0.4s]"></div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}
                    <div ref={messagesEndRef} />
                </div>
                <div className="p-4 border-t border-gray-700/50 bg-gray-800/30">
                    <div className="relative">
                         <textarea
                           value={input}
                           onChange={(e) => setInput(e.target.value)}
                           onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && (e.preventDefault(), handleSend())}
                           placeholder="Ask a question about the material..."
                           className="w-full p-3 pr-24 bg-gray-700/50 rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-shadow"
                           rows={1}
                           disabled={isLoading}
                         />
                         <button onClick={handleSend} disabled={isLoading || !input.trim()} className="absolute right-3 top-1/2 -translate-y-1/2 px-4 py-2 bg-indigo-600 rounded-md disabled:bg-gray-500 hover:bg-indigo-500 transition-colors">
                           Send
                         </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default StudyView;
