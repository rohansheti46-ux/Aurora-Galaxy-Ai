
import React, { useState, useRef, useEffect, useCallback } from 'react';
import { GoogleGenAI, LiveServerMessage, Modality } from "@google/genai";
import type { TranscribeSession } from '../types';
import { encode, createPcmBlob } from '../services/audioUtils';
import { generateTitleForChat, ApiKeyError, getGenAIClient } from '../services/geminiService';
import { TranscribeIcon } from './icons/TranscribeIcon';
import { CopyIcon } from './icons/CopyIcon';
import { copyToClipboard } from '../utils/clipboard';

interface TranscribeViewProps {
  session: TranscribeSession;
  updateSession: (data: Partial<TranscribeSession>) => void;
  showToast: (message: string) => void;
}

const TranscribeView: React.FC<TranscribeViewProps> = ({ session, updateSession, showToast }) => {
    const [status, setStatus] = useState<'idle' | 'connecting' | 'recording' | 'error'>('idle');
    const [error, setError] = useState<string | null>(null);
    const [transcript, setTranscript] = useState(session.transcript);
    const [copySuccess, setCopySuccess] = useState('');

    const sessionRef = useRef<any | null>(null);
    const inputAudioContextRef = useRef<AudioContext | null>(null);
    const mediaStreamRef = useRef<MediaStream | null>(null);
    const scriptProcessorRef = useRef<ScriptProcessorNode | null>(null);
    const mediaStreamSourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
    
    useEffect(() => {
        setTranscript(session.transcript);
        setStatus('idle');
    }, [session.id, session.transcript]);

    const stopRecording = useCallback(async () => {
        console.log('Stopping transcription...');
        if (sessionRef.current) {
            sessionRef.current.close();
            sessionRef.current = null;
        }

        if (scriptProcessorRef.current) {
            scriptProcessorRef.current.disconnect();
            scriptProcessorRef.current.onaudioprocess = null;
            scriptProcessorRef.current = null;
        }

        if (mediaStreamSourceRef.current) {
            mediaStreamSourceRef.current.disconnect();
            mediaStreamSourceRef.current = null;
        }

        if (mediaStreamRef.current) {
            mediaStreamRef.current.getTracks().forEach(track => track.stop());
            mediaStreamRef.current = null;
        }
        
        if (inputAudioContextRef.current && inputAudioContextRef.current.state !== 'closed') {
           await inputAudioContextRef.current.close().catch(console.error);
           inputAudioContextRef.current = null;
        }

        const finalTranscript = transcript.trim();
        const isFirstTranscription = session.transcript.length === 0 && finalTranscript.length > 0;
        
        const dataToUpdate: Partial<TranscribeSession> = {
            transcript: finalTranscript,
            status: 'SUCCESS',
        };

        if (isFirstTranscription) {
            try {
                dataToUpdate.title = await generateTitleForChat(finalTranscript);
            } catch(e) {
                console.error("Failed to generate title for transcription", e);
                dataToUpdate.title = finalTranscript.slice(0, 50) + '...';
            }
        }
        
        if (session.transcript !== finalTranscript || isFirstTranscription) {
            updateSession(dataToUpdate);
        }

        setStatus('idle');
    }, [transcript, session.transcript, updateSession]);

    const startRecording = useCallback(async () => {
        if (status !== 'idle' && status !== 'error') return;

        setStatus('connecting');
        setError(null);
        setTranscript('');
        
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            mediaStreamRef.current = stream;
            inputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
            
            const ai = getGenAIClient();
            
            const sessionPromise = ai.live.connect({
                model: 'gemini-2.5-flash-native-audio-preview-09-2025',
                callbacks: {
                    onopen: () => {
                        console.log('Transcription session opened.');
                        setStatus('recording');
                        
                        const source = inputAudioContextRef.current!.createMediaStreamSource(stream);
                        mediaStreamSourceRef.current = source;
                        const scriptProcessor = inputAudioContextRef.current!.createScriptProcessor(4096, 1, 1);
                        scriptProcessorRef.current = scriptProcessor;

                        scriptProcessor.onaudioprocess = (audioProcessingEvent) => {
                            const inputData = audioProcessingEvent.inputBuffer.getChannelData(0);
                            const pcmBlob = createPcmBlob(inputData, encode);
                            
                            sessionPromise.then((session) => {
                                session.sendRealtimeInput({ media: pcmBlob });
                            }).catch(err => console.error("Error sending realtime input:", err));
                        };
                        source.connect(scriptProcessor);
                        scriptProcessor.connect(inputAudioContextRef.current!.destination);
                    },
                    onmessage: async (message: LiveServerMessage) => {
                        if (message.serverContent?.inputTranscription) {
                            setTranscript(prev => prev + message.serverContent.inputTranscription.text);
                        }
                    },
                    onerror: (e: ErrorEvent) => {
                        console.error('Session error:', e);
                        setError('An error occurred during transcription.');
                        stopRecording();
                    },
                    onclose: (e: CloseEvent) => {
                        console.log('Session closed.');
                        stopRecording();
                    },
                },
                config: {
                    responseModalities: [Modality.AUDIO], // Mandatory, but we will ignore the audio output
                    inputAudioTranscription: {},
                }
            });
            sessionRef.current = await sessionPromise;
        } catch (err: any) {
            console.error('Error starting transcription:', err);
            let message = err.message || 'Failed to start microphone. Please check permissions.';
            if (err instanceof ApiKeyError) {
                message = err.message; // Use the specific error message from ApiKeyError
            }
            setError(message);
            setStatus('error');
            await stopRecording();
        }
    }, [status, stopRecording]);
    
    useEffect(() => {
        return () => {
            stopRecording();
        };
    }, [session.id, stopRecording]);

    const handleCopy = () => {
        copyToClipboard(transcript).then(() => {
            setCopySuccess('Copied!');
            setTimeout(() => setCopySuccess(''), 2000);
        }, (err) => {
            setCopySuccess('Failed to copy');
            console.error('Could not copy text: ', err);
        });
    };

    return (
        <div className="flex flex-col h-full p-4 md:p-8 overflow-y-auto">
            <div className="w-full max-w-4xl mx-auto space-y-8">
                <div>
                    <h2 className="text-3xl font-bold mb-2 text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-pink-500">
                        Transcribe Audio
                    </h2>
                    <p className="text-gray-400">Record your voice and get a real-time text transcription.</p>
                </div>

                <div className="flex flex-col items-center gap-4 pt-4">
                    <button 
                        onClick={status === 'recording' ? stopRecording : startRecording}
                        className={`px-8 py-4 rounded-full text-lg font-semibold transition-all duration-300 flex items-center gap-3 shadow-lg transform hover:scale-105
                            ${status === 'recording' ? 'bg-red-600 hover:bg-red-500' : 'bg-indigo-600 hover:bg-indigo-500'}
                        `}
                    >
                        <TranscribeIcon className="w-6 h-6" />
                        {status === 'idle' && 'Start Recording'}
                        {status === 'connecting' && 'Connecting...'}
                        {status === 'recording' && 'Stop Recording'}
                        {status === 'error' && 'Retry Recording'}
                    </button>
                    {error && <p className="text-red-500 text-center">{error}</p>}
                </div>

                <div className="relative">
                    <textarea
                        value={transcript}
                        readOnly
                        placeholder={status === 'recording' ? 'Listening...' : 'Your transcription will appear here...'}
                        className="w-full p-4 bg-gray-800/50 border border-gray-700/50 rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-shadow min-h-[250px]"
                        rows={10}
                    />
                    {transcript && (
                        <button 
                            onClick={handleCopy}
                            className="absolute top-3 right-3 p-2 bg-gray-700/80 rounded-lg hover:bg-gray-700 transition-colors text-gray-300"
                            title="Copy to clipboard"
                        >
                            {copySuccess ? copySuccess : <CopyIcon />}
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
};

export default TranscribeView;