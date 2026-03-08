
import React, { useState, useRef, useEffect } from 'react';
import type { ChatSession, ChatMessage, AppSettings, Attachment, Tab } from '../types';
import { generateChatResponse, generateTitleForChat, ApiKeyError, getTaskIntent } from '../services/geminiService';
import { AuroraLogo } from './icons/AuroraLogo';
import { PaperclipIcon } from './icons/PaperclipIcon';
import { CloseIcon } from './icons/CloseIcon';
import { copyToClipboard } from '../utils/clipboard';
import { PencilIcon } from './icons/PencilIcon';
import { CopyIcon } from './icons/CopyIcon';
import { CodeIcon } from './icons/CodeIcon';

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

interface CodeViewProps {
  session: ChatSession;
  updateSession: (data: Partial<ChatSession>) => void;
  settings: AppSettings;
  showToast: (message: string) => void;
  onTransfer?: (targetTab: Tab, input: string) => void;
}

const CodeView: React.FC<CodeViewProps> = ({ session, updateSession, settings, showToast, onTransfer }) => {
  const [input, setInput] = useState('');
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null);
  const [editingContent, setEditingContent] = useState('');
  const [showTransferModal, setShowTransferModal] = useState(false);
  
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const mainContainerRef = useRef<HTMLDivElement>(null);
  
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(scrollToBottom, [session.messages]);

  // Handle DOM updates for code blocks
  useEffect(() => {
      const observer = new MutationObserver(mutations => {
        mutations.forEach(mutation => {
          if (mutation.type === 'childList') {
            const codeBlocks = mainContainerRef.current?.querySelectorAll('.prose pre:not(.code-block-processed)');
            codeBlocks?.forEach(block => {
              block.classList.add('code-block-processed');
              
              // Get language class from code element
              const codeEl = block.querySelector('code');
              let lang = 'Code';
              if (codeEl) {
                  codeEl.classList.forEach(cls => {
                      if (cls.startsWith('language-')) {
                          lang = cls.replace('language-', '');
                      }
                  });
              }

              const wrapper = document.createElement('div');
              wrapper.className = 'code-block-wrapper';
              
              const header = document.createElement('div');
              header.className = 'code-block-header';
              header.innerHTML = `<span>${lang}</span>`;

              const copyBtn = document.createElement('button');
              copyBtn.className = 'copy-code-btn';
              copyBtn.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"></path></svg> Copy code`;
              
              copyBtn.onclick = () => {
                  if (codeEl) {
                      copyToClipboard(codeEl.innerText).then(() => {
                          copyBtn.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7"></path></svg> Copied!`;
                          setTimeout(() => { 
                              copyBtn.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"></path></svg> Copy code`; 
                          }, 2000);
                      }).catch(() => {
                           copyBtn.textContent = 'Failed!';
                          setTimeout(() => { copyBtn.textContent = 'Copy code'; }, 2000);
                      });
                  }
              };

              header.appendChild(copyBtn);
              
              block.parentNode?.insertBefore(wrapper, block);
              wrapper.appendChild(header);
              wrapper.appendChild(block);
            });
          }
        });
      });
  
      if (mainContainerRef.current) {
        observer.observe(mainContainerRef.current, { childList: true, subtree: true });
      }
  
      return () => observer.disconnect();
    }, [mainContainerRef]);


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

  const removeAttachment = (index: number) => {
    setAttachments(prev => prev.filter((_, i) => i !== index));
  };

  const handleTransfer = (target: Tab) => {
      if (onTransfer) {
          onTransfer(target, input);
          setShowTransferModal(false);
          setInput(''); // Clear input in current view as it's moved
      }
  };

  const handleSend = async () => {
    if ((!input.trim() && attachments.length === 0) || isLoading) return;

    // Intent Check for non-code queries
    if (attachments.length === 0 && input.trim().length > 5 && onTransfer) {
        const intent = await getTaskIntent(input);
        if (intent === 'chat' || intent === 'image' || intent === 'tts') {
            setShowTransferModal(true);
            return;
        }
    }

    const userMessage: ChatMessage = { id: `${Date.now()}-user`, role: 'user', content: input, attachments };
    const newMessages = [...session.messages, userMessage];
    updateSession({ messages: newMessages });
    setInput('');
    setAttachments([]);
    setIsLoading(true);

    try {
      const response = await generateChatResponse(newMessages, false, false, null, settings.systemInstruction, settings.temperature, 'code', undefined, settings.isOwner);
      const assistantMessage: ChatMessage = { 
          id: `${Date.now()}-assistant`,
          role: 'assistant', 
          content: response.text,
          groundingMetadata: response.groundingMetadata
      };
      updateSession({ messages: [...newMessages, assistantMessage] });

      if (session.messages.length === 0) {
          const title = await generateTitleForChat(input);
          updateSession({ title });
      }

    } catch (error: any) {
      console.error('Error getting code response:', error);
      let content = 'Sorry, I encountered an error. Please try again.';
      if (error instanceof ApiKeyError) {
        content = 'The application is not configured correctly. A Google Gemini API key is required.';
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
      const response = await generateChatResponse(newMessagesHistory, false, false, null, settings.systemInstruction, settings.temperature, 'code', undefined, settings.isOwner);
      const assistantMessage: ChatMessage = {
        id: `${Date.now()}-assistant`,
        role: 'assistant',
        content: response.text,
        groundingMetadata: response.groundingMetadata
      };
      updateSession({ messages: [...newMessagesHistory, assistantMessage] });
    } catch (error: any) {
      console.error('Error getting code response after edit:', error);
      let content = 'Sorry, I encountered an error. Please try again.';
      if (error instanceof ApiKeyError) {
        content = 'The application is not configured correctly. A Google Gemini API key is required.';
      } else if (error instanceof Error) {
        content = `An error occurred: ${error.message}`;
      }
      const errorMessage: ChatMessage = { id: `${Date.now()}-error`, role: 'assistant', content };
      updateSession({ messages: [...newMessagesHistory, errorMessage] });
    } finally {
      setIsLoading(false);
    }
  };
  
  const handleCopyMessage = (text: string) => {
      copyToClipboard(text).then(() => {
          showToast("Copied to clipboard!");
      }).catch(() => {
          showToast("Failed to copy.");
      });
  };

  const MessageBubble: React.FC<{ message: ChatMessage }> = ({ message }) => {
    const createMarkup = () => ({ __html: (window as any).marked ? (window as any).marked.parse(message.content) : message.content });

    return (
      <div className={`max-w-3xl p-4 rounded-2xl shadow-lg ${message.role === 'user' ? 'bg-indigo-600/80 rounded-br-none' : 'bg-gray-700/60 rounded-bl-none'}`}>
        {message.role === 'assistant' && (
            <div className="text-xs font-bold text-theme-primary mb-2 select-none">Aurora AI</div>
        )}
        {message.attachments && message.attachments.length > 0 && (
          <div className="grid grid-cols-2 gap-2 mb-2">
            {message.attachments.map((att, attIndex) => (
              att.mimeType.startsWith('image/') &&
              <img key={attIndex} src={`data:${att.mimeType};base64,${att.data}`} alt={att.name} className="rounded-lg object-cover" />
            ))}
          </div>
        )}
        <div className="prose prose-invert max-w-none" dangerouslySetInnerHTML={createMarkup()} />
        
        {/* Dedicated Copy Button for the message text */}
        <div className="mt-2 flex justify-end pt-2 border-t border-white/10">
            <button 
                onClick={() => handleCopyMessage(message.content)} 
                className={`flex items-center gap-1 text-xs hover:text-white transition-colors ${message.role === 'assistant' ? 'text-theme-primary' : 'text-gray-300'}`}
            >
                <CopyIcon className="w-3 h-3" />
                Copy
            </button>
        </div>
      </div>
    );
  };


  return (
    <div className="flex flex-col h-full bg-gray-900/50 relative">
      
      {/* Transfer Modal */}
      {showTransferModal && (
          <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
              <div className="bg-gray-800 rounded-2xl p-6 max-w-md w-full shadow-2xl border border-gray-700">
                  <h3 className="text-xl font-bold text-white mb-2">Switch Context?</h3>
                  <p className="text-gray-300 mb-6">This prompt doesn't look like a coding request. Would you like to switch to a more suitable mode?</p>
                  <div className="flex flex-col gap-3">
                      <button onClick={() => handleTransfer('chat')} className="w-full py-3 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-semibold transition-colors flex items-center justify-center gap-2">
                          Switch to Chat
                      </button>
                      <button onClick={() => handleTransfer('all-in-one')} className="w-full py-3 bg-purple-600 hover:bg-purple-500 text-white rounded-xl font-semibold transition-colors flex items-center justify-center gap-2">
                          Switch to All-in-One
                      </button>
                      <button onClick={() => setShowTransferModal(false)} className="w-full py-3 bg-gray-700 hover:bg-gray-600 text-gray-300 rounded-xl font-medium transition-colors mt-2">
                          Stay in Code Mode
                      </button>
                  </div>
              </div>
          </div>
      )}

      <div className="flex-1 overflow-y-auto p-6 space-y-6" ref={mainContainerRef}>
        {session.messages.length === 0 && (
             <div className="flex flex-col items-center justify-center h-full text-center text-gray-400 opacity-75">
                <div className="mb-6 scale-150">
                    <AuroraLogo />
                </div>
                <h2 className="text-3xl font-bold mb-2">Which code do you want to generate?</h2>
             </div>
        )}
        {session.messages.map((msg, index) => (
            <div key={msg.id || index} className={`flex items-start gap-4 ${msg.role === 'user' ? 'justify-end' : ''}`}>
                 {msg.role === 'assistant' && (
                    <div className="flex-shrink-0 mt-2">
                        <AuroraLogo showText={false} className="w-8 h-8" />
                    </div>
                 )}
                 
                 <div className={`flex flex-col max-w-3xl ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
                    {editingMessageId === msg.id ? (
                        <div className="flex-grow w-full animate-in fade-in zoom-in duration-200">
                            {msg.attachments && msg.attachments.length > 0 && (
                                <div className="flex gap-2 mb-2 p-2 bg-gray-50 dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 overflow-x-auto">
                                    {msg.attachments.map((att, i) => (
                                        <div key={i} className="relative group w-10 h-10 flex-shrink-0">
                                            <img src={`data:${att.mimeType};base64,${att.data}`} className="w-full h-full object-cover rounded-md opacity-70" alt="Attachment" />
                                        </div>
                                    ))}
                                    <span className="text-xs text-gray-400 self-center italic ml-1">Attachments preserved</span>
                                </div>
                            )}
                            <textarea
                                value={editingContent}
                                onChange={e => setEditingContent(e.target.value)}
                                className="w-full p-3 bg-gray-700/80 border border-indigo-500 rounded-lg resize-y focus:outline-none focus:ring-2 focus:ring-indigo-400 font-mono text-sm"
                                rows={8}
                                autoFocus
                            />
                            <div className="flex justify-end gap-2 mt-2">
                                <button onClick={handleCancelEdit} className="px-4 py-1.5 bg-gray-600 text-white font-semibold rounded-md hover:bg-gray-500 transition-colors">Cancel</button>
                                <button onClick={handleSaveEdit} className="px-4 py-1.5 bg-indigo-600 text-white font-semibold rounded-md hover:bg-indigo-500 transition-colors">Save & Submit</button>
                            </div>
                        </div>
                    ) : (
                        <div className="relative group">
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
            <div className="flex items-start gap-4 animate-pulse">
                <div className="flex-shrink-0 mt-2">
                    <AuroraLogo showText={false} className="w-8 h-8" />
                </div>
                <div className="flex flex-col">
                    <div className="p-4 rounded-2xl shadow-lg bg-gray-700/60 rounded-bl-none text-theme-primary">
                        <span className="text-xs font-bold text-theme-primary mb-1 block">Aurora AI</span>
                        <div className="flex items-center gap-2">
                        <div className="w-2 h-2 bg-indigo-400 rounded-full animate-bounce"></div>
                        <div className="w-2 h-2 bg-indigo-400 rounded-full animate-bounce [animation-delay:0.2s]"></div>
                        <div className="w-2 h-2 bg-indigo-400 rounded-full animate-pulse [animation-delay:0.4s]"></div>
                        </div>
                    </div>
                </div>
            </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      <div className="p-4 border-t border-gray-700/50 bg-gray-800/30">
        <div className="max-w-4xl mx-auto relative">
           {attachments.length > 0 && (
             <div className="p-2 mb-2 bg-gray-700/30 rounded-lg flex flex-wrap gap-2">
              {attachments.map((att, index) => (
                <div key={index} className="relative group w-16 h-16">
                  <img src={`data:${att.mimeType};base64,${att.data}`} alt={att.name} className="w-full h-full object-cover rounded-md" />
                   <button onClick={() => removeAttachment(index)} className="absolute -top-1 -right-1 p-0.5 bg-red-600 rounded-full text-white opacity-0 group-hover:opacity-100 transition-opacity">
                        <CloseIcon className="w-3 h-3" />
                    </button>
                </div>
              ))}
             </div>
           )}

           <div className="relative flex items-center">
             <input type="file" multiple ref={fileInputRef} onChange={handleFileChange} className="hidden" />
             <button onClick={() => fileInputRef.current?.click()} disabled={isLoading} className="p-3 text-gray-400 hover:text-white transition-colors">
                <PaperclipIcon className="w-6 h-6"/>
             </button>
             <textarea
               value={input}
               onChange={(e) => setInput(e.target.value)}
               onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && (e.preventDefault(), handleSend())}
               placeholder="Ask a coding question..."
               className="w-full p-3 pr-24 bg-gray-700/50 rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-shadow font-mono text-sm"
               rows={1}
               disabled={isLoading}
             />
             <button onClick={handleSend} disabled={isLoading || (!input.trim() && attachments.length === 0)} className="absolute right-3 top-1/2 -translate-y-1/2 px-4 py-2 bg-indigo-600 rounded-md disabled:bg-gray-500 hover:bg-indigo-500 transition-colors">
               Send
             </button>
           </div>
        </div>
      </div>
    </div>
  );
};

export default CodeView;
