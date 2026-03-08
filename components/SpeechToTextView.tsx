
import React, { useState, useRef, useCallback, useEffect } from 'react';
import type { SpeechToTextSession } from '../types';
import { transcribeAudioFile, generateTitleForChat, ApiKeyError } from '../services/geminiService';
import { FileAudioIcon } from './icons/FileAudioIcon';
import { UploadIcon } from './icons/UploadIcon';
import { CopyIcon } from './icons/CopyIcon';
import { copyToClipboard } from '../utils/clipboard';

interface SpeechToTextViewProps {
  session: SpeechToTextSession;
  updateSession: (data: Partial<SpeechToTextSession>) => void;
  showToast: (message: string) => void;
}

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

const SpeechToTextView: React.FC<SpeechToTextViewProps> = ({ session, updateSession, showToast }) => {
    const [error, setError] = useState<string | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [transcript, setTranscript] = useState(session.transcript);

    useEffect(() => {
        setTranscript(session.transcript);
    }, [session.transcript]);

    const handleLongPress = useCallback(() => {
        if (!transcript) return;
        copyToClipboard(transcript).then(() => {
            showToast('Copied transcript to clipboard!');
        }).catch(err => {
            console.error('Failed to copy text: ', err);
            showToast('Failed to copy!');
        });
    }, [transcript, showToast]);

    const longPressHandlers = useLongPress(handleLongPress);

    const handleCopy = () => {
        if(!transcript) return;
        copyToClipboard(transcript).then(() => {
            showToast('Copied!');
        }).catch(() => {
            showToast('Failed to copy');
        });
    };

    const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (!file) return;

        if (!file.type.startsWith('audio/')) {
            setError("Please upload a valid audio file (mp3, wav, aac, etc.)");
            return;
        }

        setError(null);
        updateSession({ status: 'UPLOADING', audioUrl: URL.createObjectURL(file), transcript: '' });
        setTranscript('');

        try {
            // Convert to base64
            const reader = new FileReader();
            reader.onload = async () => {
                const base64 = (reader.result as string).split(',')[1];
                
                updateSession({ status: 'PROCESSING' });
                
                try {
                    const resultText = await transcribeAudioFile(base64, file.type);
                    const title = await generateTitleForChat(resultText.substring(0, 100));
                    
                    updateSession({ 
                        transcript: resultText, 
                        status: 'SUCCESS',
                        title: title
                    });
                } catch (apiErr: any) {
                    console.error("API Error", apiErr);
                    setError(apiErr.message || "Failed to transcribe audio.");
                    updateSession({ status: 'ERROR' });
                }
            };
            reader.onerror = () => {
                setError("Failed to read audio file.");
                updateSession({ status: 'ERROR' });
            };
            reader.readAsDataURL(file);

        } catch (err: any) {
            console.error('Error handling file:', err);
            setError('An error occurred.');
            updateSession({ status: 'ERROR' });
        } finally {
            if (event.target) event.target.value = '';
        }
    };

    const isLoading = session.status === 'UPLOADING' || session.status === 'PROCESSING';

    return (
        <div className="flex flex-col h-full p-4 md:p-8 overflow-y-auto">
            <div className="w-full max-w-4xl mx-auto space-y-8">
                <div className="text-center">
                    <h2 className="text-3xl font-bold mb-2 text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-pink-500">
                        Speech to Text
                    </h2>
                    <p className="text-gray-400">Upload an audio file to get a highly accurate text transcription.</p>
                </div>

                <div className="bg-gray-800/30 p-8 rounded-2xl border-2 border-dashed border-gray-700/50 flex flex-col items-center justify-center gap-4 transition-colors hover:bg-gray-800/50">
                    <div className="w-16 h-16 bg-gray-700/50 rounded-full flex items-center justify-center mb-2">
                        <FileAudioIcon className="w-8 h-8 text-indigo-400" />
                    </div>
                    
                    {session.audioUrl && (
                        <audio controls src={session.audioUrl} className="w-full max-w-md mb-4" />
                    )}

                    <input 
                        type="file" 
                        accept="audio/*" 
                        ref={fileInputRef} 
                        onChange={handleFileChange} 
                        className="hidden" 
                    />
                    
                    <button 
                        onClick={() => fileInputRef.current?.click()} 
                        disabled={isLoading} 
                        className="px-6 py-3 bg-indigo-600 text-white font-semibold rounded-lg shadow-lg hover:bg-indigo-500 transition-colors disabled:bg-gray-600 disabled:cursor-not-allowed flex items-center gap-2"
                    >
                        {isLoading ? (
                            <>
                                <svg className="animate-spin h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                </svg>
                                {session.status === 'UPLOADING' ? 'Uploading...' : 'Transcribing...'}
                            </>
                        ) : (
                            <>
                                <UploadIcon className="w-5 h-5" />
                                {session.audioUrl ? 'Upload New File' : 'Upload Audio File'}
                            </>
                        )}
                    </button>
                    <p className="text-xs text-gray-500 mt-2">Supports MP3, WAV, AAC, FLAC, etc.</p>
                </div>

                {error && <div className="p-4 bg-red-900/20 border border-red-800/50 rounded-lg text-red-300 text-center">{error}</div>}

                {transcript && (
                    <div className="relative mt-6" {...longPressHandlers}>
                        <div className="flex items-center justify-between mb-2 px-1">
                            <h3 className="text-lg font-semibold text-gray-300">Transcript</h3>
                            <button onClick={handleCopy} className="text-sm text-gray-400 hover:text-white flex items-center gap-1 transition-colors">
                                <CopyIcon className="w-4 h-4" /> Copy
                            </button>
                        </div>
                        <div className="p-6 bg-white dark:bg-gray-800/80 border border-gray-200 dark:border-gray-700 rounded-xl shadow-inner text-gray-800 dark:text-gray-200 whitespace-pre-wrap leading-relaxed min-h-[200px]">
                            {transcript}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default SpeechToTextView;
