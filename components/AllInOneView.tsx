
import React, { useState, useRef, useEffect } from 'react';
import type { AllInOneSession, AppSettings, AllInOneMessage, Attachment } from '../types';
import { 
    generateChatResponseStream, 
    generateImage, 
    editImage,
    generateSpeech, 
    generateTitleForChat,
    getTaskIntent,
    refineImagePrompt,
    ApiKeyError
} from '../services/geminiService';
import { decode, decodeAudioData, bufferToWave } from '../services/audioUtils';
import { AuroraLogo } from './icons/AuroraLogo';
import { PaperclipIcon } from './icons/PaperclipIcon';
import { CloseIcon } from './icons/CloseIcon';
import { copyToClipboard } from '../utils/clipboard';
import { PencilIcon } from './icons/PencilIcon';
import { LocationIcon } from './icons/LocationIcon';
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

interface AllInOneViewProps {
  session: AllInOneSession;
  updateSession: (data: Partial<AllInOneSession> | ((prev: AllInOneSession) => Partial<AllInOneSession>)) => void;
  settings: AppSettings;
  showToast: (message: string) => void;
  initialInput?: string;
}

const AllInOneView: React.FC<AllInOneViewProps> = ({ session, updateSession, settings, showToast, initialInput }) => {
  const [input, setInput] = useState('');
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null);
  const [editingContent, setEditingContent] = useState('');
  const [useMaps, setUseMaps] = useState(false);
  const [location, setLocation] = useState<{latitude: number, longitude: number} | null>(null);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [showScrollButton, setShowScrollButton] = useState(false);
  const [isDrawingOpen, setIsDrawingOpen] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [isListening, setIsListening] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<any>(null);

  useEffect(() => {
      if (initialInput) setInput(initialInput);
  }, [initialInput]);

  useEffect(() => {
      const savedDraft = localStorage.getItem(`draft_aio_${session.id}`);
      if (savedDraft) setInput(savedDraft);
  }, [session.id]);

  useEffect(() => {
      localStorage.setItem(`draft_aio_${session.id}`, input);
  }, [input, session.id]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [session.messages]);

  useEffect(() => {
      const container = scrollContainerRef.current;
      if (!container) return;
      const handleScroll = () => {
          const { scrollTop, scrollHeight, clientHeight } = container;
          setShowScrollButton(scrollHeight > clientHeight && scrollTop + clientHeight < scrollHeight - 100);
      };
      container.addEventListener('scroll', handleScroll);
      return () => container.removeEventListener('scroll', handleScroll);
  }, [session.messages]);

  const handleToggleMaps = () => {
    if (!useMaps) {
        if (!navigator.geolocation) {
            setLocationError("Geolocation not supported.");
            return;
        }
        navigator.geolocation.getCurrentPosition(
            (position) => {
                setLocation({ latitude: position.coords.latitude, longitude: position.coords.longitude });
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
    }
  };

  const handleVoiceInput = () => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
        showToast("Voice not supported.");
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

  const processMessage = async (promptText: string, promptAttachments: Attachment[], currentMessages: AllInOneMessage[]) => {
    setIsLoading(true);
    const assistantMessageId = `${Date.now()}-assistant`;
    const assistantPlaceholder: AllInOneMessage = {
      id: assistantMessageId,
      role: 'assistant',
      timestamp: Date.now(),
      content: '',
      progressMessage: 'Interpreting request...',
    };

    updateSession({ messages: [...currentMessages, assistantPlaceholder] });

    const updateAssistantMessage = (data: Partial<AllInOneMessage>) => {
        updateSession(prevSession => {
            const messages = (prevSession as AllInOneSession).messages.map(msg => 
                msg.id === assistantMessageId ? { ...msg, ...data } : msg
            );
            return { messages };
        });
    };
    
    try {
        const intent = await getTaskIntent(promptText);
        
        if (session.messages.length === 0) {
            const title = await generateTitleForChat(promptText);
            updateSession({ title });
        }

        let result: Partial<AllInOneMessage> = {};
        const systemInstruction = settings.systemInstruction + (settings.userName ? `\n\n[System Note: User Name is "${settings.userName}"]` : '');

        switch (intent) {
            case 'image':
                const imgAtt = promptAttachments.find(att => att.mimeType.startsWith('image/'));
                let finalPrompt = promptText;
                if (!imgAtt) {
                    updateAssistantMessage({ progressMessage: 'Refining prompt...' });
                    const history = currentMessages.slice(0, -1).map(m => ({ role: m.role, content: m.content }));
                    finalPrompt = await refineImagePrompt(history, promptText);
                }
                updateAssistantMessage({ progressMessage: imgAtt ? 'Editing image...' : 'Painting...' });
                let genUrl: string;
                if (imgAtt) {
                    genUrl = await editImage(finalPrompt, [`data:${imgAtt.mimeType};base64,${imgAtt.data}`]);
                } else {
                    const imgs = await generateImage(finalPrompt, { aspectRatio: '1:1' });
                    genUrl = imgs[0];
                }
                result = { resultType: 'image', imageUrl: genUrl, content: imgAtt ? 'Edit complete.' : 'Generated image for you.' };
                break;
            case 'tts':
                updateAssistantMessage({ progressMessage: 'Synthesizing...' });
                const b64 = await generateSpeech(promptText, settings.ttsVoice);
                const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
                const audioBuffer = await decodeAudioData(decode(b64), audioCtx, 24000, 1);
                const audioUrl = URL.createObjectURL(bufferToWave(audioBuffer));
                await audioCtx.close();
                result = { resultType: 'tts', audioUrl, content: 'Synthesized successfully.' };
                break;
            default:
                const stream = generateChatResponseStream(currentMessages.map(m => ({ id: m.id, role: m.role, content: m.content, attachments: m.attachments })), true, useMaps, location, systemInstruction, settings.temperature);
                for await (const chunk of stream) {
                    updateAssistantMessage({ content: chunk.text, groundingMetadata: chunk.groundingMetadata, usage: chunk.usage, resultType: 'chat' });
                }
                break;
        }

        updateAssistantMessage({ ...result, progressMessage: undefined });
    } catch (error: any) {
        updateAssistantMessage({ content: error.message || 'Error occurred.', progressMessage: undefined, resultType: 'chat' });
    } finally {
        setIsLoading(false);
    }
  };
  
  const handleSend = async () => {
    if ((!input.trim() && attachments.length === 0) || isLoading) return;
    const userMessage: AllInOneMessage = { id: `${Date.now()}-user`, role: 'user', timestamp: Date.now(), content: input, attachments };
    const newMessages = [...session.messages, userMessage];
    updateSession({ messages: newMessages });
    const pText = input;
    const pAtts = attachments;
    setInput('');
    setAttachments([]);
    await processMessage(pText, pAtts, newMessages);
  };

  const handleDrawingSave = (dataUrl: string) => {
      const base64 = dataUrl.split(',')[1];
      setAttachments(prev => [...prev, { name: `sketch-${Date.now()}.png`, mimeType: 'image/png', data: base64 }]);
  };

  return (
    <div className="flex flex-col h-full relative">
      <DrawingModal isOpen={isDrawingOpen} onClose={() => setIsDrawingOpen(false)} onSave={handleDrawingSave} />
      <div className="flex-1 overflow-y-auto p-3 md:p-6 space-y-6 custom-scrollbar" ref={scrollContainerRef}>
        {session.messages.length === 0 && (
             <div className="flex flex-col items-center justify-center h-full text-center opacity-75 animate-in fade-in zoom-in duration-500">
                <div className="mb-6 bg-gray-100 dark:bg-gray-800 p-6 rounded-full shadow-md"><AuroraLogo showText={true} appName={settings.appName} logoStyle={settings.logoStyle} logoDesign={settings.logoDesign} customTheme={settings.customLogoTheme} /></div>
                <h2 className="text-3xl sm:text-4xl font-extrabold mb-3 text-theme-primary">{settings.userName ? `Welcome, ${settings.userName}` : 'Multimodal Studio'}</h2>
                <p className="max-w-md text-sm sm:text-base text-gray-500">Describe what you need: images, voice, or search—I'll adapt automatically.</p>
             </div>
        )}
        <div className="space-y-8 max-w-5xl mx-auto w-full">
            {session.messages.map((msg, index) => (
                <div key={msg.id || index} className={`flex items-start gap-2 sm:gap-4 ${msg.role === 'user' ? 'justify-end' : ''}`}>
                    {msg.role === 'assistant' && (
                        <div className="flex-shrink-0 mt-3"><AuroraLogo showText={false} className="w-8 h-8" logoStyle={settings.logoStyle} logoDesign={settings.logoDesign} customTheme={settings.customLogoTheme} /></div>
                    )}
                    <div className={`flex flex-col w-full sm:max-w-[85%] ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
                        <div className={`max-w-full sm:max-w-3xl p-4 sm:p-6 rounded-3xl shadow-lg relative group ${msg.role === 'user' ? 'bg-indigo-600 text-white rounded-br-none' : 'bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-bl-none'}`}>
                            {msg.role === 'assistant' && <div className="text-[10px] font-black text-theme-primary mb-3 select-none uppercase tracking-widest">Unified Intelligence</div>}
                            {msg.attachments && msg.attachments.length > 0 && (
                                <div className="grid grid-cols-2 gap-3 mb-3">
                                    {msg.attachments.map((att, i) => att.mimeType.startsWith('image/') && <img key={i} src={`data:${att.mimeType};base64,${att.data}`} className="rounded-xl object-cover w-full h-auto" />)}
                                </div>
                            )}
                            {msg.progressMessage && <div className="flex items-center gap-2 text-sm text-gray-500 animate-pulse mb-3 font-bold uppercase text-[10px] tracking-widest"><span className="w-2 h-2 bg-indigo-500 rounded-full animate-bounce"></span>{msg.progressMessage}</div>}
                            {msg.resultType === 'image' && msg.imageUrl && <div className="mb-4"><img src={msg.imageUrl} className="rounded-xl shadow-xl w-full h-auto border border-gray-100 dark:border-gray-900" /></div>}
                            {msg.resultType === 'tts' && msg.audioUrl && <div className="mb-4 bg-gray-100 dark:bg-gray-900 p-3 rounded-2xl border border-gray-200 dark:border-gray-700"><audio controls src={msg.audioUrl} className="w-full" /></div>}
                            <div className="prose prose-sm md:prose-base dark:prose-invert" dangerouslySetInnerHTML={{ __html: (window as any).marked ? (window as any).marked.parse(msg.content) : msg.content }} />
                            <div className={`mt-5 flex justify-end items-center gap-4 pt-3 border-t ${msg.role === 'user' ? 'border-white/20' : 'border-gray-100 dark:border-gray-700'} opacity-60`}>
                                <button onClick={() => copyToClipboard(msg.content).then(() => showToast("Copied"))} className="flex items-center gap-1.5 text-[10px] font-black hover:opacity-100 transition-colors uppercase tracking-widest"><CopyIcon className="w-3 h-3" /> Copy</button>
                            </div>
                        </div>
                    </div>
                </div>
            ))}
        </div>
        <div ref={messagesEndRef} />
      </div>

      <div className="p-3 md:p-6 pb-6 relative z-10 bg-white dark:bg-black border-t border-gray-100 dark:border-gray-900">
        <div className="max-w-4xl mx-auto relative">
            <div className="relative p-2 bg-gray-50 dark:bg-gray-900 rounded-[2rem] border border-gray-200 dark:border-gray-800 shadow-sm transition-all focus-within:border-indigo-300 dark:focus-within:border-indigo-800">
                {attachments.length > 0 && (
                    <div className="px-4 pt-3 pb-2 flex flex-wrap gap-3">
                        {attachments.map((att, i) => (
                            <div key={i} className="relative group w-14 h-14">
                                <img src={`data:${att.mimeType};base64,${att.data}`} className="w-full h-full object-cover rounded-xl border border-gray-200 dark:border-gray-700 shadow-md" />
                                <button onClick={() => setAttachments(prev => prev.filter((_, idx) => idx !== i))} className="absolute -top-2 -right-2 p-1 bg-red-500 rounded-full text-white shadow-md"><CloseIcon className="w-3 h-3" /></button>
                            </div>
                        ))}
                    </div>
                )}
                <div className="flex items-end gap-1 p-1">
                    <input type="file" multiple ref={fileInputRef} onChange={async (e) => { if (e.target.files) { const atts = await Promise.all(Array.from(e.target.files).map(fileToAttachment)); setAttachments(prev => [...prev, ...atts]); } e.target.value = ''; }} className="hidden" />
                    <div className="flex items-center gap-1 px-1">
                        <button onClick={() => fileInputRef.current?.click()} disabled={isLoading} className="p-2 text-gray-400 hover:text-black dark:hover:text-white rounded-xl hover:bg-gray-200 dark:hover:bg-gray-800" title="Attach"><PaperclipIcon className="w-5 h-5"/></button>
                        <button onClick={() => setIsDrawingOpen(true)} disabled={isLoading} className="p-2 text-gray-400 hover:text-black dark:hover:text-white rounded-xl hover:bg-gray-200 dark:hover:bg-gray-800 hidden sm:block" title="Draw"><BrushIcon className="w-5 h-5"/></button>
                        <button onClick={handleVoiceInput} disabled={isLoading} className={`p-2 transition-all rounded-xl ${isListening ? 'text-red-500 bg-red-50 dark:bg-red-900/20 animate-pulse' : 'text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-800'}`} title="Voice Input"><VoiceIcon className="w-5 h-5"/></button>
                    </div>
                    <div className="flex items-center gap-1 border-l border-gray-200 dark:border-gray-800 ml-1 pl-2">
                        <button onClick={handleToggleMaps} className={`p-2 rounded-xl transition-all ${useMaps ? 'text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-900/20' : 'text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-800'}`} title="Maps"><LocationIcon className="w-5 h-5" /></button>
                        <div className="p-2 text-green-600 dark:text-green-400 bg-green-50 dark:bg-green-900/20 rounded-xl" title="Search Active"><SearchIcon className="w-5 h-5" /></div>
                    </div>
                    <textarea value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && (e.preventDefault(), handleSend())} placeholder={isListening ? "Listening..." : "What should I do?"} className="flex-1 bg-transparent text-gray-900 dark:text-white placeholder-gray-500 dark:placeholder-gray-400 px-3 py-3 resize-none focus:outline-none text-sm max-h-48 font-semibold" rows={1} disabled={isLoading} style={{ minHeight: '48px' }} />
                    <button onClick={handleSend} disabled={isLoading || (!input.trim() && attachments.length === 0)} className="p-3.5 bg-black dark:bg-white text-white dark:text-black rounded-2xl disabled:bg-gray-300 shadow-lg transform active:scale-95 flex-shrink-0 mb-1">
                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5"><path d="M3.478 2.405a.75.75 0 00-.926.94l2.432 7.905H13.5a.75.75 0 010 1.5H4.984l-2.432 7.905a.75.75 0 00.926.94 60.519 60.519 0 0018.445-8.986.75.75 0 000-1.218A60.517 60.517 0 003.478 2.405z" /></svg>
                    </button>
                </div>
            </div>
        </div>
      </div>
    </div>
  );
};

export default AllInOneView;
