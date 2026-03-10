
import React, { useState, useRef, useCallback } from 'react';
import type { AnalyzeSession, Attachment } from '../types';
import { generateAnalysisStream, generateTitleForChat, ApiKeyError } from '../services/geminiService';
import { PaperclipIcon } from './icons/PaperclipIcon';
import { CloseIcon } from './icons/CloseIcon';
import { AnalyzeIcon } from './icons/AnalyzeIcon';
import { copyToClipboard } from '../utils/clipboard';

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

const fileToAttachment = (file: File): Promise<Attachment> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const base64 = (reader.result as string).split(',')[1];
      resolve({ name: file.name, mimeType: file.type, data: base64 });
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
};

interface AnalyzeViewProps {
  session: AnalyzeSession;
  updateSession: (data: Partial<AnalyzeSession>) => void;
  showToast: (message: string) => void;
}

const AnalyzeView: React.FC<AnalyzeViewProps> = ({ session, updateSession, showToast }) => {
  const [inputText, setInputText] = useState(session.inputText);
  const [attachments, setAttachments] = useState<Attachment[]>(session.attachments || []);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const isLoading = session.status === 'ANALYZING';

  const handleLongPress = useCallback(() => {
    if (!session.analysisResult) return;
    copyToClipboard(session.analysisResult).then(() => {
        showToast('Copied analysis to clipboard!');
    }).catch(err => {
        console.error('Failed to copy text: ', err);
        showToast('Failed to copy!');
    });
  }, [session.analysisResult, showToast]);

  const longPressHandlers = useLongPress(handleLongPress);

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    if (!event.target.files) return;
    try {
      const newAttachments = await Promise.all(Array.from(event.target.files).map(fileToAttachment));
      setAttachments(prev => [...prev, ...newAttachments]);
    } catch (err) {
      console.error("Failed to attach files", err);
      setError("Failed to process one or more files.");
    }
  };

  const removeAttachment = (index: number) => {
    setAttachments(prev => prev.filter((_, i) => i !== index));
  };

  const handleAnalyze = async () => {
    if ((!inputText.trim() && attachments.length === 0) || isLoading) return;
    
    setError(null);
    updateSession({ status: 'ANALYZING', inputText, attachments, analysisResult: '' });

    try {
      const isFirstAnalysis = !session.analysisResult;
      
      // Use streaming for faster feedback
      const stream = generateAnalysisStream(inputText, attachments);
      for await (const text of stream) {
        updateSession({ analysisResult: text });
      }

      const dataToUpdate: Partial<AnalyzeSession> = {
        status: 'SUCCESS',
      };
      
      if (isFirstAnalysis) {
        const titleText = inputText || `Analysis of ${attachments[0]?.name}`;
        dataToUpdate.title = await generateTitleForChat(titleText);
      }
      updateSession(dataToUpdate);
    } catch (err: any) {
      console.error('Error analyzing content:', err);
      let message = err.message || 'Failed to analyze content.';
      if (err instanceof ApiKeyError) {
        message = 'API Key is not configured. Analysis is unavailable.';
      }
      setError(message);
      updateSession({ status: 'ERROR' });
    }
  };
  
  const createMarkup = () => ({ __html: (window as any).marked ? (window as any).marked.parse(session.analysisResult || '') : (session.analysisResult || '') });

  return (
    <div className="flex flex-col h-full p-4 md:p-8 overflow-y-auto">
      <div className="w-full max-w-4xl mx-auto space-y-8">
        <div>
          <h2 className="text-3xl font-bold mb-2 text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-pink-500">
            Analyze Content
          </h2>
          <p className="text-gray-400">Provide text, an image, or a video for a detailed AI-powered analysis.</p>
        </div>

        <div className="space-y-4">
          <textarea
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder="Paste text or describe the content you are uploading..."
            className="w-full p-4 bg-gray-800/50 border border-gray-700/50 rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-shadow"
            rows={5}
            disabled={isLoading}
          />
          {attachments.length > 0 && (
            <div className="p-2 bg-gray-700/30 rounded-lg flex flex-wrap gap-2">
              {attachments.map((att, index) => (
                <div key={index} className="relative group w-20 h-20 bg-gray-900 rounded-md flex flex-col items-center justify-center p-1 text-center">
                  {att.mimeType.startsWith('image/') ? (
                    <img src={`data:${att.mimeType};base64,${att.data}`} alt={att.name} className="w-full h-full object-cover rounded-md" />
                  ) : (
                    <span className="text-xs text-gray-400 truncate">{att.name}</span>
                  )}
                  <button onClick={() => removeAttachment(index)} className="absolute -top-1 -right-1 p-0.5 bg-red-600 rounded-full text-white opacity-0 group-hover:opacity-100 transition-opacity">
                    <CloseIcon className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
          <input type="file" multiple ref={fileInputRef} onChange={handleFileChange} className="hidden" />
        </div>
        
        <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
          <button onClick={() => fileInputRef.current?.click()} disabled={isLoading} className="w-full sm:w-auto flex items-center justify-center gap-2 px-6 py-3 bg-gray-700/50 text-white font-semibold rounded-lg shadow-lg hover:bg-gray-700 transition-colors duration-300 disabled:opacity-50">
            <PaperclipIcon />
            Attach File(s)
          </button>
          <button onClick={handleAnalyze} disabled={isLoading || (!inputText.trim() && attachments.length === 0)} className="w-full sm:w-auto flex items-center justify-center gap-2 px-8 py-3 bg-indigo-600 rounded-md disabled:bg-gray-500 hover:bg-indigo-500 transition-colors font-semibold text-lg">
            <AnalyzeIcon />
            {isLoading ? 'Analyzing...' : 'Analyze'}
          </button>
        </div>
        {error && <p className="text-red-500 text-center">{error}</p>}

        <div className="min-h-[10rem]">
          {isLoading && (
            <div className="flex justify-center items-center pt-8">
              <div className="flex items-center gap-2 p-4 rounded-lg bg-gray-700/60">
                <div className="w-3 h-3 bg-indigo-400 rounded-full animate-pulse"></div>
                <div className="w-3 h-3 bg-indigo-400 rounded-full animate-pulse [animation-delay:0.2s]"></div>
                <div className="w-3 h-3 bg-indigo-400 rounded-full animate-pulse [animation-delay:0.4s]"></div>
                <span className="ml-2 text-gray-300">Analyzing...</span>
              </div>
            </div>
          )}
          {session.analysisResult && session.status === 'SUCCESS' && (
            <div className="mt-6 p-4 bg-gray-800/50 rounded-lg border border-gray-700/50" {...longPressHandlers}>
              <div className="flex items-center justify-between mb-3 border-b border-gray-700 pb-2">
                  <h3 className="text-xl font-semibold text-gray-200">Analysis Result</h3>
                  <span className="text-xs font-bold text-theme-primary uppercase tracking-wider">Aurora AI</span>
              </div>
              <div className="prose prose-invert max-w-none" dangerouslySetInnerHTML={createMarkup()} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default AnalyzeView;
