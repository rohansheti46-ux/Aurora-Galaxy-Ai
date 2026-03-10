
import React, { useState, useRef, useEffect } from 'react';
import type { ChatSession, ChatMessage, AppSettings, Attachment } from '../types';
import { generateChatResponseStream, generateTitleForChat, ApiKeyError } from '../services/geminiService';
import { AuroraLogo } from './icons/AuroraLogo';
import { LocationIcon } from './icons/LocationIcon';
import { PaperclipIcon } from './icons/PaperclipIcon';
import { CloseIcon } from './icons/CloseIcon';
import { copyToClipboard } from '../utils/clipboard';
import { PencilIcon } from './icons/PencilIcon';
import { CopyIcon } from './icons/CopyIcon';
import { ArrowDownIcon } from './icons/ArrowDownIcon';
import { BrushIcon } from './icons/BrushIcon';
import { SearchIcon } from './icons/SearchIcon';
import { VoiceIcon } from './icons/VoiceIcon';
import DrawingModal from './DrawingModal';

const fileToAttachment = (file: File): Promise<Attachment> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const base64 = (reader.result as string).split(',')[1];
      resolve({
        name: file.name,
        mimeType: file.type,
        data: base64,
      });
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
};

interface ChatViewProps {
  session: ChatSession;
  updateSession: (data: Partial<ChatSession>) => void;
  settings: AppSettings;
  mode?: 'thinking' | 'quick';
  showToast: (message: string) => void;
  initialInput?: string;
}

const ChatView: React.FC<ChatViewProps> = ({ session, updateSession, settings, mode, showToast, initialInput }) => {
  const [input, setInput] = useState('');
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [useMaps, setUseMaps] = useState(false);
  const [useSearch, setUseSearch] = useState(true);
  const [location, setLocation] = useState<{latitude: number, longitude: number} | null>(null);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null);
  const [editingContent, setEditingContent] = useState('');
  const [showScrollButton, setShowScrollButton] = useState(false);
  const [isDrawingOpen, setIsDrawingOpen] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [isListening, setIsListening] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<any>(null);

  // Handle Initial Input from Transfer
  useEffect(() => {
      if (initialInput) {
          setInput(initialInput);
      }
  }, [initialInput]);

  useEffect(() => {
      const savedDraft = localStorage.getItem(`draft_${session.id}`);
      if (savedDraft) setInput(savedDraft);
  }, [session.id]);

  useEffect(() => {
      localStorage.setItem(`draft_${session.id}`, input);
  }, [input, session.id]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(scrollToBottom, [session.messages]);

  useEffect(() => {
      const container = scrollContainerRef.current;
      if (!container) return;

      const handleScroll = () => {
          const { scrollTop, scrollHeight, clientHeight } = container;
          const isScrollable = scrollHeight > clientHeight;
          const isNotAtBottom = scrollTop + clientHeight < scrollHeight - 100;
          setShowScrollButton(isScrollable && isNotAtBottom);
      };

      container.addEventListener('scroll', handleScroll);
      handleScroll();
      return () => container.removeEventListener('scroll', handleScroll);
  }, [session.messages]);

  const handleToggleMaps = () => {
      if (!useMaps) {
          if (!navigator.geolocation) {
              setLocationError("Geolocation is not supported by your browser.");
              return;
          }
          setLocationError("Requesting location permission...");
          navigator.geolocation.getCurrentPosition(
              (position) => {
                  setLocation({
                      latitude: position.coords.latitude,
                      longitude: position.coords.longitude,
                  });
                  setUseMaps(true);
                  setLocationError(null);
              },
              (error) => {
                  setLocationError(`Error: ${error.message}`);
                  setUseMaps(false);
              }
          );
      } else {
          setUseMaps(false);
          setLocation(null);
          setLocationError(null);
      }
  };

  const handleVoiceInput = () => {
      const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (!SpeechRecognition) {
          showToast("Voice typing not supported on this browser.");
          return;
      }

      if (isListening) {
          recognitionRef.current?.stop();
          setIsListening(false);
          return;
      }

      const recognition = new SpeechRecognition();
      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.lang = 'en-US';

      recognition.onstart = () => setIsListening(true);
      recognition.onresult = (event: any) => {
          const transcript = event.results[0][0].transcript;
          setInput(prev => prev + (prev ? ' ' : '') + transcript);
      };
      recognition.onend = () => setIsListening(false);
      recognition.onerror = () => setIsListening(false);

      recognitionRef.current = recognition;
      recognition.start();
  };

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    if (!event.target.files) return;
    try {
        const newAttachments = await Promise.all(
            Array.from(event.target.files).map(fileToAttachment)
        );
        setAttachments(prev => [...prev, ...newAttachments]);
    } catch (err) {
        console.error("Failed to attach files", err);
    } finally {
        if (event.target) event.target.value = '';
    }
  };

  const handleDrawingSave = (dataUrl: string) => {
      const base64 = dataUrl.split(',')[1];
      const newAttachment: Attachment = {
          name: `drawing-${Date.now()}.png`,
          mimeType: 'image/png',
          data: base64
      };
      setAttachments(prev => [...prev, newAttachment]);
  };

  const removeAttachment = (index: number) => {
    setAttachments(prev => prev.filter((_, i) => i !== index));
  };

  const handleSend = async () => {
    if ((!input.trim() && attachments.length === 0) || isLoading) return;
    const userMessage: ChatMessage = { id: `${Date.now()}-user`, role: 'user', content: input, attachments };
    const newMessages = [...session.messages, userMessage];
    updateSession({ messages: newMessages });
    setInput('');
    setAttachments([]);
    setIsLoading(true);

    try {
      const systemInstruction = settings.systemInstruction + (settings.userName ? `\n\n[System Note: Address the user as "${settings.userName}"]` : '');
      
      const assistantMessageId = `${Date.now()}-assistant`;
      const assistantMessage: ChatMessage = { 
          id: assistantMessageId,
          role: 'assistant', 
          content: '',
      };
      
      const messagesWithPlaceholder = [...newMessages, assistantMessage];
      updateSession({ messages: messagesWithPlaceholder });

      const stream = generateChatResponseStream(newMessages, useSearch, useMaps, location, systemInstruction, settings.temperature, mode, undefined, settings.isOwner);
      
      for await (const chunk of stream) {
          updateSession(prev => ({
              messages: prev.messages.map(msg => 
                  msg.id === assistantMessageId 
                  ? { ...msg, content: chunk.text, groundingMetadata: chunk.groundingMetadata, usage: chunk.usage } 
                  : msg
              )
          }));
      }

      if (session.messages.length === 0) {
          const title = await generateTitleForChat(input);
          updateSession({ title });
      }

    } catch (error: any) {
      console.error('Error getting chat response:', error);
      let content = 'An error occurred.';
      if (error instanceof ApiKeyError) content = error.message;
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
      const systemInstruction = settings.systemInstruction + (settings.userName ? `\n\n[System Note: Address the user as "${settings.userName}"]` : '');
      
      const assistantMessageId = `${Date.now()}-assistant`;
      const assistantMessage: ChatMessage = {
        id: assistantMessageId,
        role: 'assistant',
        content: '',
      };
      
      const messagesWithPlaceholder = [...newMessagesHistory, assistantMessage];
      updateSession({ messages: messagesWithPlaceholder });

      const stream = generateChatResponseStream(newMessagesHistory, useSearch, useMaps, location, systemInstruction, settings.temperature, mode, undefined, settings.isOwner);
      
      for await (const chunk of stream) {
          updateSession(prev => ({
              messages: prev.messages.map(msg => 
                  msg.id === assistantMessageId 
                  ? { ...msg, content: chunk.text, groundingMetadata: chunk.groundingMetadata, usage: chunk.usage } 
                  : msg
              )
          }));
      }
    } catch (error: any) {
      const errorMessage: ChatMessage = { id: `${Date.now()}-error`, role: 'assistant', content: 'Error occurred.' };
      updateSession({ messages: [...newMessagesHistory, errorMessage] });
    } finally {
      setIsLoading(false);
    }
  };
  
  const MessageBubble: React.FC<{ message: ChatMessage }> = ({ message }) => {
    const createMarkup = () => ({ 
        __html: (window as any).marked 
            ? (window as any).marked.parse(message.content) 
            : message.content 
    });

    const bubbleClass = message.role === 'user' 
        ? 'bg-white dark:bg-black text-gray-900 dark:text-white border border-gray-200 dark:border-gray-800 rounded-br-none shadow-sm' 
        : 'bg-white dark:bg-black text-gray-900 dark:text-white border border-gray-200 dark:border-gray-800 rounded-bl-none shadow-sm';

    return (
      <div className={`w-full max-w-full p-4 sm:p-6 rounded-3xl ${bubbleClass} message-bubble relative overflow-hidden break-words`}>
        {message.role === 'assistant' && (
            <div className="text-[10px] font-black text-theme-primary mb-3 select-none opacity-80 uppercase tracking-widest flex items-center gap-1.5">
                <div className="w-1.5 h-1.5 rounded-full bg-theme-primary animate-pulse"></div>
                {settings.appName}
            </div>
        )}
        {message.attachments && message.attachments.length > 0 && (
          <div className="grid grid-cols-2 gap-2 mb-3">
            {message.attachments.map((att, attIndex) => (
              att.mimeType.startsWith('image/') &&
              <img key={attIndex} src={`data:${att.mimeType};base64,${att.data}`} alt={att.name} className="rounded-xl object-cover w-full h-auto border border-gray-100 dark:border-gray-900" />
            ))}
          </div>
        )}
        <div className="prose prose-sm md:prose-base dark:prose-invert max-w-none" dangerouslySetInnerHTML={createMarkup()} />
        
        <div className="mt-4 flex justify-end items-center gap-3 pt-3 border-t border-gray-100 dark:border-gray-800 opacity-60">
            <button onClick={() => copyToClipboard(message.content).then(() => showToast("Copied"))} className="flex items-center gap-1 text-[10px] hover:opacity-100 transition-colors font-bold text-gray-500 uppercase">
                <CopyIcon className="w-3 h-3" /> Copy
            </button>
        </div>
      </div>
    );
  };

  return (
    <div className="flex flex-col h-full relative">
      <DrawingModal isOpen={isDrawingOpen} onClose={() => setIsDrawingOpen(false)} onSave={handleDrawingSave} />

      <div className="flex-1 overflow-y-auto p-3 md:p-6 space-y-6 custom-scrollbar" ref={scrollContainerRef}>
        {session.messages.length === 0 && (
             <div className="flex flex-col items-center justify-center h-full text-center text-gray-400 dark:text-gray-500 opacity-75 animate-in fade-in zoom-in duration-500">
                <div className="mb-6 bg-gray-100 dark:bg-gray-800 p-6 rounded-full shadow-md">
                    <AuroraLogo showText={true} appName={settings.appName} logoStyle={settings.logoStyle} logoDesign={settings.logoDesign} customTheme={settings.customLogoTheme} customSVG={settings.customLogoSVG} />
                </div>
                <h2 className="text-3xl sm:text-5xl font-extrabold mb-3 text-theme-primary">
                    {settings.userName ? `Hello, ${settings.userName}` : 'How can I help?'}
                </h2>
             </div>
        )}
        <div className="space-y-6 max-w-5xl mx-auto w-full">
            {session.messages.map((msg, index) => (
                <div key={msg.id || index} className={`flex items-start gap-2 sm:gap-3 group ${msg.role === 'user' ? 'justify-end' : ''}`}>
                    {msg.role === 'assistant' && (
                        <div className="flex-shrink-0 mt-2">
                            <AuroraLogo showText={false} className="w-7 h-7" logoStyle={settings.logoStyle} logoDesign={settings.logoDesign} customTheme={settings.customLogoTheme} />
                        </div>
                    )}
                    <div className={`flex flex-col w-full sm:max-w-[92%] ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
                        {editingMessageId === msg.id ? (
                            <div className="flex-grow w-full animate-in fade-in zoom-in duration-200">
                                <textarea value={editingContent} onChange={e => setEditingContent(e.target.value)} className="w-full p-3 bg-white dark:bg-black border border-indigo-500 rounded-2xl resize-y focus:outline-none focus:ring-2 focus:ring-indigo-400 text-gray-900 dark:text-white shadow-xl" rows={4} autoFocus />
                                <div className="flex justify-end gap-2 mt-3">
                                    <button onClick={handleCancelEdit} className="px-3 py-1.5 bg-gray-200 dark:bg-gray-800 text-gray-700 dark:text-white font-bold rounded-xl text-xs">Cancel</button>
                                    <button onClick={handleSaveEdit} className="px-3 py-1.5 bg-black dark:bg-white text-white dark:text-black font-bold rounded-xl shadow-lg text-xs">Update</button>
                                </div>
                            </div>
                        ) : (
                            <div className="relative w-full max-w-4xl flex flex-col items-start">
                                <MessageBubble message={msg} />
                                {msg.role === 'user' && (
                                    <button onClick={() => handleStartEdit(msg)} className="absolute top-0 -left-9 p-1.5 text-gray-400 rounded-full hover:bg-gray-100 dark:hover:bg-gray-800 opacity-0 group-hover:opacity-100 transition-all">
                                        <PencilIcon className="w-4 h-4"/>
                                    </button>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            ))}
        </div>
        {isLoading && (
            <div className="flex items-start gap-3 animate-pulse max-w-5xl mx-auto w-full">
                <div className="flex-shrink-0 mt-2"><AuroraLogo showText={false} className="w-7 h-7" /></div>
                <div className="p-5 rounded-3xl bg-gray-100 dark:bg-gray-900 rounded-bl-md border border-gray-200 dark:border-gray-800 w-24">
                    <div className="flex items-center gap-2">
                        <div className="w-1.5 h-1.5 bg-indigo-400 rounded-full animate-bounce"></div>
                        <div className="w-1.5 h-1.5 bg-indigo-400 rounded-full animate-bounce [animation-delay:0.2s]"></div>
                        <div className="w-1.5 h-1.5 bg-indigo-400 rounded-full animate-bounce [animation-delay:0.4s]"></div>
                    </div>
                </div>
            </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      <div className="p-3 md:p-6 pb-6 relative z-10 bg-white dark:bg-black border-t border-gray-100 dark:border-gray-900">
        <div className="max-w-4xl mx-auto">
            <div className="relative p-2 bg-gray-50 dark:bg-gray-900 rounded-3xl border border-gray-200 dark:border-gray-800 shadow-sm focus-within:shadow-md transition-all">
                {attachments.length > 0 && (
                    <div className="px-4 pt-3 pb-2 flex flex-wrap gap-3">
                    {attachments.map((att, index) => (
                        <div key={index} className="relative group w-14 h-14">
                            <img src={`data:${att.mimeType};base64,${att.data}`} alt={att.name} className="w-full h-full object-cover rounded-xl border border-gray-200 dark:border-gray-700 shadow-md" />
                            <button onClick={() => removeAttachment(index)} className="absolute -top-2 -right-2 p-1 bg-red-500 rounded-full text-white shadow-md">
                                <CloseIcon className="w-3 h-3" />
                            </button>
                        </div>
                    ))}
                    </div>
                )}
                <div className="flex items-end gap-1 p-1">
                    <input type="file" multiple ref={fileInputRef} onChange={handleFileChange} className="hidden" />
                    <div className="flex items-center gap-1 px-1">
                        <button onClick={() => fileInputRef.current?.click()} disabled={isLoading} className="p-2 text-gray-400 hover:text-black dark:hover:text-white rounded-xl hover:bg-gray-200 dark:hover:bg-gray-800" title="Attach">
                            <PaperclipIcon className="w-5 h-5"/>
                        </button>
                        <button onClick={() => setIsDrawingOpen(true)} disabled={isLoading} className="p-2 text-gray-400 hover:text-black dark:hover:text-white rounded-xl hover:bg-gray-200 dark:hover:bg-gray-800 hidden sm:block" title="Draw">
                            <BrushIcon className="w-5 h-5"/>
                        </button>
                        <button onClick={handleVoiceInput} disabled={isLoading} className={`p-2 transition-all rounded-xl ${isListening ? 'text-red-500 bg-red-50 dark:bg-red-900/20 animate-pulse' : 'text-gray-400 hover:text-black dark:hover:text-white hover:bg-gray-200 dark:hover:bg-gray-800'}`} title="Voice Input">
                            <VoiceIcon className="w-5 h-5"/>
                        </button>
                    </div>
                    <div className="flex items-center gap-1 border-l border-gray-200 dark:border-gray-800 ml-1 pl-2">
                        <button onClick={handleToggleMaps} className={`p-2 rounded-xl transition-all ${useMaps ? 'text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-900/20' : 'text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-800'}`} title="Maps">
                            <LocationIcon className="w-5 h-5" />
                        </button>
                        <button onClick={() => setUseSearch(!useSearch)} className={`p-2 rounded-xl transition-all ${useSearch ? 'text-green-600 dark:text-green-400 bg-green-50 dark:bg-green-900/20' : 'text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-800'}`} title="Search">
                            <SearchIcon className="w-5 h-5" />
                        </button>
                    </div>
                    <textarea value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && (e.preventDefault(), handleSend())} placeholder={isListening ? "Listening..." : `Message ${settings.appName}...`} className="flex-1 bg-transparent text-gray-900 dark:text-white placeholder-gray-500 dark:placeholder-gray-400 px-3 py-3 resize-none focus:outline-none text-sm max-h-48 font-medium leading-relaxed" rows={1} disabled={isLoading} style={{ minHeight: '48px' }} />
                    <button onClick={handleSend} disabled={isLoading || (!input.trim() && attachments.length === 0)} className="p-3 bg-black dark:bg-white text-white dark:text-black rounded-2xl shadow-md transform active:scale-95 flex-shrink-0 mb-1">
                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5"><path d="M3.478 2.405a.75.75 0 00-.926.94l2.432 7.905H13.5a.75.75 0 010 1.5H4.984l-2.432 7.905a.75.75 0 00.926.94 60.519 60.519 0 0018.445-8.986.75.75 0 000-1.218A60.517 60.517 0 003.478 2.405z" /></svg>
                    </button>
                </div>
            </div>
        </div>
      </div>
    </div>
  );
};

export default ChatView;
