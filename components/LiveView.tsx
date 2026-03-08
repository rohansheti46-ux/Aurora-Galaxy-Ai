
import React, { useState, useRef, useEffect, useCallback } from 'react';
import { GoogleGenAI, LiveServerMessage, Modality } from "@google/genai";
import type { LiveSession, LiveMessage, AppSettings, Attachment } from '../types';
import { encode, decode, decodeAudioData, createPcmBlob } from '../services/audioUtils';
import { generateChatResponse, generateSpeech, generateTitleForChat, ApiKeyError, getGenAIClient } from '../services/geminiService';
import { AuroraLogo } from './icons/AuroraLogo';
import { LiveIcon } from '../LiveIcon';
import { ImageIcon } from './icons/ImageIcon';
import { SearchIcon } from './icons/SearchIcon';
import { SwitchCameraIcon } from './icons/SwitchCameraIcon';
import { CopyIcon } from './icons/CopyIcon';
import { ChatIcon } from './icons/ChatIcon';
import { copyToClipboard } from '../utils/clipboard';
import AudioVisualizer from './AudioVisualizer';

// Helper for converting blob to base64 for manual image/frame upload
function blobToBase64(blob: Blob): Promise<string> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
            const base64 = (reader.result as string).split(',')[1];
            resolve(base64);
        };
        reader.onerror = reject;
        reader.readAsDataURL(blob);
    });
}

const LANGUAGES = ["English", "Spanish", "French", "German", "Italian", "Japanese", "Chinese", "Korean", "Hindi", "Portuguese", "Russian"];

interface LiveViewProps {
  session: LiveSession;
  updateSession: (data: Partial<LiveSession>) => void;
  settings: AppSettings;
  showToast: (message: string) => void;
}

const LiveView: React.FC<LiveViewProps> = ({ session, updateSession, settings, showToast }) => {
    const [status, setStatus] = useState<'idle' | 'connecting' | 'active' | 'error'>('idle');
    const [error, setError] = useState<string | null>(null);
    
    // State for text input
    const [textInput, setTextInput] = useState('');
    const [isResponding, setIsResponding] = useState(false);
    const [useCamera, setUseCamera] = useState(false); // Camera toggle
    const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
    const [showChat, setShowChat] = useState(true);
    
    // Translator Mode State
    const [mode, setMode] = useState<'assistant' | 'translator'>(session.mode || 'assistant');
    const [sourceLang, setSourceLang] = useState(session.sourceLang || 'English');
    const [targetLang, setTargetLang] = useState(session.targetLang || 'Spanish');

    // State for real-time transcription updates
    const [inProgressUserInput, setInProgressUserInput] = useState('');
    const [inProgressAssistantOutput, setInProgressAssistantOutput] = useState('');


    const sessionRef = useRef<any | null>(null);
    const sessionPromiseRef = useRef<Promise<any> | null>(null);
    const inputAudioContextRef = useRef<AudioContext | null>(null);
    const outputAudioContextRef = useRef<AudioContext | null>(null);
    const mediaStreamRef = useRef<MediaStream | null>(null);
    const scriptProcessorRef = useRef<ScriptProcessorNode | null>(null);
    const mediaStreamSourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
    const fileInputRef = useRef<HTMLInputElement | null>(null);
    const messagesEndRef = useRef<HTMLDivElement>(null);
    
    // Video Streaming Refs
    // FIX: Initialize useRef with null, not .current, as .current is only available after the ref is created.
    const videoRef = useRef<HTMLVideoElement | null>(null);
    // FIX: Initialize useRef with null, not .current, as .current is only available after the ref is created.
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const frameIntervalRef = useRef<number | null>(null);
    
    const outputSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
    const nextStartTimeRef = useRef<number>(0);
    
    // Visualizer Refs
    const outputAnalyserRef = useRef<AnalyserNode | null>(null);
    const [analyser, setAnalyser] = useState<AnalyserNode | null>(null);

    useEffect(() => {
        if (session.mode) setMode(session.mode);
        if (session.sourceLang) setSourceLang(session.sourceLang);
        if (session.targetLang) setTargetLang(session.targetLang);
    }, [session.id]);

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [session.messages, inProgressUserInput, inProgressAssistantOutput, showChat]);

    const handleModeChange = (newMode: 'assistant' | 'translator') => {
        setMode(newMode);
        updateSession({ mode: newMode });
    };

    const handleLangChange = (type: 'source' | 'target', lang: string) => {
        if (type === 'source') {
            setSourceLang(lang);
            updateSession({ sourceLang: lang });
        } else {
            setTargetLang(lang);
            updateSession({ targetLang: lang });
        }
    };

    const handleCopy = (text: string) => {
        copyToClipboard(text).then(() => {
            showToast("Copied to clipboard!");
        }).catch(() => {
            showToast("Failed to copy");
        });
    };
    
    const playAudioChunk = useCallback(async (base64Audio: string) => {
        if (!outputAudioContextRef.current || outputAudioContextRef.current.state === 'closed') {
            outputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
            nextStartTimeRef.current = 0; // Reset start time for new context
            
            // Setup Analyser
            const analyser = outputAudioContextRef.current.createAnalyser();
            analyser.fftSize = 256;
            outputAnalyserRef.current = analyser;
            setAnalyser(analyser);
        }
        const outputCtx = outputAudioContextRef.current;
    
        nextStartTimeRef.current = Math.max(nextStartTimeRef.current, outputCtx.currentTime);
    
        const audioBuffer = await decodeAudioData(decode(base64Audio), outputCtx, 24000, 1);
        
        const source = outputCtx.createBufferSource();
        source.buffer = audioBuffer;
        
        // Connect to Analyser THEN Destination
        if (outputAnalyserRef.current) {
            source.connect(outputAnalyserRef.current);
            outputAnalyserRef.current.connect(outputCtx.destination);
        } else {
            source.connect(outputCtx.destination);
        }
    
        const endedPromise = new Promise<void>(resolve => {
            source.onended = () => {
                outputSourcesRef.current.delete(source);
                resolve();
            };
        });
        
        outputSourcesRef.current.add(source);
        source.start(nextStartTimeRef.current);
        nextStartTimeRef.current += audioBuffer.duration;
        
        return endedPromise;
    }, []);

    const stopConversation = useCallback(async () => {
        console.log('Stopping conversation...');
        if (sessionRef.current) {
            sessionRef.current.close();
            sessionRef.current = null;
        }
        sessionPromiseRef.current = null;

        if (scriptProcessorRef.current) {
            scriptProcessorRef.current.disconnect();
            scriptProcessorRef.current.onaudioprocess = null;
            scriptProcessorRef.current = null;
        }

        if(mediaStreamSourceRef.current) {
            mediaStreamSourceRef.current.disconnect();
            mediaStreamSourceRef.current = null;
        }

        if (mediaStreamRef.current) {
            mediaStreamRef.current.getTracks().forEach(track => track.stop());
            mediaStreamRef.current = null;
        }
        
        // Stop video frame loop
        if (frameIntervalRef.current) {
            clearInterval(frameIntervalRef.current);
            frameIntervalRef.current = null;
        }
        
        if (inputAudioContextRef.current && inputAudioContextRef.current.state !== 'closed') {
           await inputAudioContextRef.current.close().catch(console.error);
           inputAudioContextRef.current = null;
        }

        if (outputAudioContextRef.current && outputAudioContextRef.current.state !== 'closed') {
            for (const source of outputSourcesRef.current.values()) {
                source.stop();
            }
            outputSourcesRef.current.clear();
            await outputAudioContextRef.current.close().catch(console.error);
            outputAudioContextRef.current = null;
        }
        
        outputAnalyserRef.current = null;
        setAnalyser(null);
        
        setStatus('idle');
        setInProgressUserInput('');
        setInProgressAssistantOutput('');
        nextStartTimeRef.current = 0;

    }, []);

    const buildSystemInstructionForLive = useCallback(() => {
        let instruction = "";
        
        if (mode === 'translator') {
            instruction = `You are a real-time voice translator. You are translating between ${sourceLang} and ${targetLang}.
            Rules:
            1. If you hear ${sourceLang}, translate it to ${targetLang}.
            2. If you hear ${targetLang}, translate it to ${sourceLang}.
            3. Do NOT have a conversation. Just translate what is said.
            4. Be precise and capture the tone.
            `;
        } else {
            if (settings.language) {
                 instruction += `CRITICAL: The user is speaking in ${settings.language}. You must transcribe their speech in ${settings.language}. You must respond in ${settings.language}.\n\n`;
            }
            instruction += settings.systemInstruction;
            if (settings.userName) {
                instruction += `\nYour user's name is ${settings.userName}.`;
            }
        }
        
        instruction += " If asked about your creator, you must answer: 'I am created by Mannan Sahota'.";
        
        return instruction;
    }, [settings.systemInstruction, settings.userName, settings.language, mode, sourceLang, targetLang]);

    const handleSendText = useCallback(async () => {
        if (!textInput.trim() || isResponding) return;

        setIsResponding(true);
        const userMessage: LiveMessage = { role: 'user', content: textInput };
        const newMessages = [...session.messages, userMessage];
        const isFirstMessage = session.messages.length === 0;
        updateSession({ messages: newMessages });
        const userInput = textInput;
        setTextInput('');

        try {
            const systemInstruction = buildSystemInstructionForLive();
            
            const chatHistory = newMessages.map(m => ({
                id: '', 
                role: m.role,
                content: m.content,
                attachments: [] as Attachment[]
            }));

            const assistantResponse = await generateChatResponse(chatHistory, true, false, null, systemInstruction, settings.temperature);

            const assistantMessage: LiveMessage = { 
                role: 'assistant', 
                content: assistantResponse.text,
                groundingMetadata: assistantResponse.groundingMetadata
            };
            const finalMessages = [...newMessages, assistantMessage];
            updateSession({ messages: finalMessages });

            const audioData = await generateSpeech(assistantResponse.text, settings.ttsVoice);
            await playAudioChunk(audioData);
            
            if (isFirstMessage) { 
                const title = await generateTitleForChat(userInput);
                updateSession({ title });
            }

        } catch (error: any) {
            console.error('Error in text-to-speech flow:', error);
            let message = "Sorry, I couldn't respond. Please try again.";
            if (error instanceof ApiKeyError) {
                message = error.message; // Use the specific error message from ApiKeyError
            }
            setError(message);
            updateSession({ messages: newMessages });
        } finally {
            setIsResponding(false);
        }
    }, [textInput, isResponding, session.messages, updateSession, buildSystemInstructionForLive, settings.temperature, settings.ttsVoice, playAudioChunk]);

    const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (file && sessionPromiseRef.current) {
            const reader = new FileReader();
            reader.onload = () => {
                const base64Data = (reader.result as string).split(',')[1];
                sessionPromiseRef.current?.then((session) => {
                    session.sendRealtimeInput({
                        media: { data: base64Data, mimeType: file.type }
                    });
                }).catch(err => console.error("Error sending image:", err));
            };
            reader.readAsDataURL(file);
        }
        if (event.target) event.target.value = '';
    };

    const startVideoStreaming = () => {
        const canvas = canvasRef.current;
        const video = videoRef.current;
        if (!canvas || !video) return;

        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        frameIntervalRef.current = window.setInterval(() => {
            if (video.videoWidth === 0 || video.videoHeight === 0) return;
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
            ctx.drawImage(video, 0, 0, video.videoWidth, video.videoHeight);
            
            canvas.toBlob(async (blob) => {
                if (blob && sessionPromiseRef.current) {
                    const base64Data = await blobToBase64(blob);
                    sessionPromiseRef.current.then((session) => {
                        session.sendRealtimeInput({
                            media: { data: base64Data, mimeType: 'image/jpeg' }
                        });
                    }).catch(e => console.error("Frame send error", e));
                }
            }, 'image/jpeg', 0.7);
        }, 200); 
    };

    const startConversation = useCallback(async () => {
        if (status !== 'idle' && status !== 'error') return;

        setStatus('connecting');
        setError(null);
        setInProgressUserInput('');
        setInProgressAssistantOutput('');
        const isFirstConversation = session.messages.length === 0;

        try {
            const constraints = {
                audio: true,
                video: useCamera ? { facingMode } : false
            };
            
            const stream = await navigator.mediaDevices.getUserMedia(constraints);
            mediaStreamRef.current = stream;

            if (useCamera && videoRef.current) {
                videoRef.current.srcObject = stream;
                videoRef.current.play().catch(console.error);
            }

            inputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
            outputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
            
            const analyser = outputAudioContextRef.current.createAnalyser();
            analyser.fftSize = 256;
            outputAnalyserRef.current = analyser;
            setAnalyser(analyser);
            
            const ai = getGenAIClient();
            if (!ai) {
                throw new ApiKeyError("Live Voice mode requires a Google Gemini API key. OpenRouter does not support the Gemini Live protocol.");
            }
            const userSettingsInstruction = buildSystemInstructionForLive();
            
            const config: any = {
                responseModalities: [Modality.AUDIO],
                outputAudioTranscription: {},
                inputAudioTranscription: {},
                speechConfig: {
                    voiceConfig: { prebuiltVoiceConfig: { voiceName: settings.ttsVoice } },
                },
                systemInstruction: userSettingsInstruction,
                tools: [{googleSearch: {}}]
            };

            const sessionPromise = ai.live.connect({
                model: 'gemini-2.5-flash-native-audio-preview-09-2025',
                callbacks: {
                    onopen: () => {
                        console.log('Session opened.');
                        setStatus('active');
                        
                        const source = inputAudioContextRef.current!.createMediaStreamSource(stream);
                        mediaStreamSourceRef.current = source;
                        const scriptProcessor = inputAudioContextRef.current!.createScriptProcessor(4096, 1, 1);
                        scriptProcessorRef.current = scriptProcessor;

                        scriptProcessor.onaudioprocess = (audioProcessingEvent) => {
                            const inputData = audioProcessingEvent.inputBuffer.getChannelData(0);
                            const pcmBlob = createPcmBlob(inputData, encode);
                            sessionPromiseRef.current?.then((session) => {
                                session.sendRealtimeInput({ media: pcmBlob });
                            }).catch(err => console.error("Error sending realtime input:", err));
                        };
                        source.connect(scriptProcessor);
                        scriptProcessor.connect(inputAudioContextRef.current!.destination);
                        
                        if (useCamera) startVideoStreaming();
                    },
                    onmessage: async (message: LiveServerMessage) => {
                        if (message.serverContent?.outputTranscription) {
                            setInProgressAssistantOutput(prev => prev + message.serverContent.outputTranscription.text);
                        } else if (message.serverContent?.inputTranscription) {
                            setInProgressUserInput(prev => prev + message.serverContent.inputTranscription.text);
                        }

                        if (message.serverContent?.turnComplete) {
                            const fullInput = inProgressUserInput.trim();
                            const fullOutput = inProgressAssistantOutput.trim();
                            
                            const turnMessages: LiveMessage[] = [];
                            if (fullInput) turnMessages.push({ role: 'user', content: fullInput });
                            if (fullOutput) turnMessages.push({ role: 'assistant', content: fullOutput });

                            if(turnMessages.length > 0) {
                                updateSession({ messages: [...session.messages, ...turnMessages] });
                            }
                            
                            if (isFirstConversation && fullInput) {
                                const title = await generateTitleForChat(fullInput);
                                updateSession({ title });
                            }
                            
                            setInProgressUserInput('');
                            setInProgressAssistantOutput('');
                        }
                        
                        const base64Audio = message.serverContent?.modelTurn?.parts[0]?.inlineData?.data;
                        if (base64Audio) {
                            playAudioChunk(base64Audio);
                        }

                        const interrupted = message.serverContent?.interrupted;
                        if (interrupted) {
                            for (const source of outputSourcesRef.current.values()) {
                                source.stop();
                            }
                            nextStartTimeRef.current = 0;
                        }
                    },
                    onerror: (e: ErrorEvent) => {
                        console.error('Session error:', e);
                        setError('An error occurred during the conversation.');
                        stopConversation();
                    },
                    onclose: (e: CloseEvent) => {
                        console.log('Session closed.');
                        stopConversation();
                    },
                },
                config: config
            });
            sessionPromiseRef.current = sessionPromise;
            sessionRef.current = await sessionPromise;
        } catch (err: any) {
            console.error('Error starting conversation:', err);
            let message = err.message || 'Failed to start media. Please check microphone/camera permissions.';
            if (err instanceof ApiKeyError) {
                message = err.message; // Use the specific error message from ApiKeyError
            }
            setError(message);
            setStatus('error');
            await stopConversation();
        }
    }, [status, session.messages, settings.ttsVoice, updateSession, buildSystemInstructionForLive, playAudioChunk, stopConversation, inProgressUserInput, inProgressAssistantOutput, useCamera, facingMode]);
    
    const switchCamera = useCallback(async () => {
        const newMode = facingMode === 'user' ? 'environment' : 'user';
        setFacingMode(newMode);

        if (mediaStreamRef.current && useCamera) {
             const stream = mediaStreamRef.current;
             const oldVideoTracks = stream.getVideoTracks();
             oldVideoTracks.forEach(track => {
                 track.stop();
                 stream.removeTrack(track);
             });

             try {
                 const newStream = await navigator.mediaDevices.getUserMedia({
                     video: { facingMode: newMode }
                 });
                 const newVideoTrack = newStream.getVideoTracks()[0];
                 stream.addTrack(newVideoTrack);
                 
                 if (videoRef.current) {
                     videoRef.current.srcObject = stream;
                     videoRef.current.play().catch(console.error);
                 }
             } catch (err) {
                 console.error("Camera switch failed", err);
                 showToast("Could not switch camera. Check permissions.");
             }
        }
    }, [facingMode, useCamera, showToast]);

    useEffect(() => {
        return () => {
            stopConversation();
        };
    }, [session.id, stopConversation]);

    const MessageBubble: React.FC<{ message: LiveMessage }> = ({ message }) => {
        return (
            <div className={`relative group prose prose-invert prose-sm md:prose-base max-w-2xl p-3 md:p-4 rounded-2xl shadow-lg backdrop-blur-md border border-white/5 ${message.role === 'user' ? 'bg-indigo-600/90 rounded-br-none text-white' : 'bg-gray-800/80 rounded-bl-none text-gray-100'}`}>
                {message.role === 'assistant' && (
                    <div className="text-xs font-bold text-theme-primary mb-1 select-none">Aurora AI</div>
                )}
                <p className="whitespace-pre-wrap leading-relaxed">{message.content}</p>
                <button 
                    onClick={() => handleCopy(message.content)}
                    className={`absolute top-2 right-2 p-1.5 rounded-full opacity-0 group-hover:opacity-100 transition-all scale-90 hover:scale-100 ${message.role === 'user' ? 'bg-black/20 hover:bg-black/40 text-indigo-100' : 'bg-black/30 hover:bg-black/50 text-gray-300'}`}
                    title="Copy"
                >
                    <CopyIcon className="w-3 h-3" />
                </button>
            </div>
        );
    };

    return (
        <div className="flex flex-col h-full bg-gray-900/50 relative overflow-hidden">
            {/* Video Background */}
            {useCamera && (
                <div className="absolute inset-0 z-0 w-full h-full bg-black overflow-hidden animate-in fade-in duration-500">
                    <video 
                        ref={videoRef} 
                        autoPlay 
                        playsInline 
                        muted 
                        className={`w-full h-full object-cover transform ${facingMode === 'user' ? 'scale-x-[-1]' : ''}`} 
                    />
                    <canvas ref={canvasRef} className="hidden" />
                    <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-transparent to-black/90 pointer-events-none"></div>
                    <div className="absolute top-4 right-4 flex items-center gap-1.5 bg-red-600/90 px-2 py-1 rounded-md shadow-lg z-10">
                        <span className="w-2 h-2 bg-white rounded-full animate-pulse"></span>
                        <span className="text-xs font-bold text-white">LIVE</span>
                    </div>
                </div>
            )}

            {/* Translator Mode Controls overlay */}
            {status !== 'active' && (
                <div className="absolute top-4 left-1/2 -translate-x-1/2 z-20 bg-gray-800/80 p-1.5 rounded-xl border border-gray-700 backdrop-blur-md flex gap-2 shadow-lg">
                    <button onClick={() => handleModeChange('assistant')} className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${mode === 'assistant' ? 'bg-white text-black' : 'text-gray-400 hover:text-white'}`}>Assistant</button>
                    <button onClick={() => handleModeChange('translator')} className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${mode === 'translator' ? 'bg-indigo-500 text-white' : 'text-gray-400 hover:text-white'}`}>Translator</button>
                </div>
            )}

            {/* Translator Language Selectors */}
            {mode === 'translator' && status !== 'active' && (
                <div className="absolute top-16 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 bg-black/50 p-2 rounded-lg backdrop-blur-sm border border-gray-700">
                    <select 
                        value={sourceLang} 
                        onChange={(e) => handleLangChange('source', e.target.value)}
                        className="bg-transparent text-white text-sm font-semibold focus:outline-none cursor-pointer"
                    >
                        {LANGUAGES.map(l => <option key={l} value={l} className="bg-gray-800">{l}</option>)}
                    </select>
                    <span className="text-gray-400">↔</span>
                    <select 
                        value={targetLang} 
                        onChange={(e) => handleLangChange('target', e.target.value)}
                        className="bg-transparent text-white text-sm font-semibold focus:outline-none cursor-pointer"
                    >
                        {LANGUAGES.map(l => <option key={l} value={l} className="bg-gray-800">{l}</option>)}
                    </select>
                </div>
            )}

            {/* Messages */}
            <div className={`flex-1 overflow-y-auto p-4 md:p-6 space-y-6 relative z-10 transition-all duration-300 custom-scrollbar ${showChat ? 'opacity-100 translate-x-0' : 'opacity-0 -translate-x-4 pointer-events-none'} ${useCamera && showChat ? 'bg-gradient-to-r from-black/60 to-transparent' : ''}`}>
                 {session.messages.map((msg, index) => (
                    <div key={index} className={`flex items-start gap-3 ${msg.role === 'user' ? 'justify-end' : ''}`}>
                        {msg.role === 'assistant' && (
                            <div className="flex-shrink-0 mt-1 p-1 bg-white/10 rounded-full backdrop-blur-md">
                                <AuroraLogo showText={false} className="w-6 h-6" />
                            </div>
                        )}
                        
                        <div className={`flex flex-col max-w-[85%] sm:max-w-2xl ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
                            <MessageBubble message={msg} />
                        </div>
                    </div>
                ))}
                 {inProgressUserInput && (
                    <div className="flex items-start gap-3 justify-end animate-in fade-in slide-in-from-bottom-2">
                        <div className="flex flex-col max-w-[85%] sm:max-w-2xl items-end">
                            <div className="p-3 md:p-4 rounded-2xl rounded-br-none shadow-lg bg-indigo-500/50 backdrop-blur-md border border-indigo-400/30 text-indigo-50">
                                <p className="leading-relaxed">{inProgressUserInput}<span className="animate-pulse">|</span></p>
                            </div>
                            <span className="text-[10px] text-indigo-300 mt-1 font-medium px-2">Listening...</span>
                        </div>
                    </div>
                 )}
                 {inProgressAssistantOutput && (
                    <div className="flex items-start gap-3 animate-in fade-in slide-in-from-bottom-2">
                        <div className="flex-shrink-0 mt-1 p-1 bg-white/10 rounded-full backdrop-blur-md">
                            <AuroraLogo showText={false} className="w-6 h-6" />
                        </div>
                        <div className="flex flex-col max-w-[85%] sm:max-w-2xl items-start">
                            <div className="p-3 md:p-4 rounded-2xl rounded-bl-none shadow-lg bg-gray-800/60 backdrop-blur-md border border-white/10 text-gray-100">
                                <p className="leading-relaxed">{inProgressAssistantOutput}</p>
                            </div>
                            <span className="text-[10px] text-gray-400 mt-1 font-medium px-2">Speaking...</span>
                        </div>
                    </div>
                 )}
                 <div ref={messagesEndRef} />
            </div>
            
            {/* Controls */}
            <div className={`p-4 pb-8 md:pb-4 border-t bg-gray-900/80 flex flex-col items-center justify-center space-y-4 relative z-20 backdrop-blur-lg transition-colors ${useCamera ? 'border-white/10 bg-black/60' : 'border-gray-700/50'}`}>
                 
                 {status === 'active' && (
                    <div className="w-full max-w-md h-12 mb-2 opacity-80">
                        <AudioVisualizer analyser={analyser} barColor={useCamera ? "#ffffff" : "#a5b4fc"} />
                    </div>
                 )}

                 <div className="flex items-center gap-4">
                    <button 
                        onClick={status === 'active' ? stopConversation : startConversation}
                        disabled={isResponding}
                        className={`px-8 py-4 rounded-full text-lg font-semibold transition-all duration-300 flex items-center gap-3 shadow-xl transform hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed
                            ${status === 'active' ? 'bg-red-600 hover:bg-red-500 text-white' : mode === 'translator' ? 'bg-purple-600 hover:bg-purple-500 text-white' : 'bg-indigo-600 hover:bg-indigo-500 text-white'}
                        `}
                    >
                        <LiveIcon />
                        {status === 'idle' && (mode === 'translator' ? 'Start Translator' : 'Start Live Chat')}
                        {status === 'connecting' && 'Connecting...'}
                        {status === 'active' && 'Stop'}
                        {status === 'error' && 'Retry'}
                    </button>
                    
                    <div className={`flex flex-col items-center ${status === 'active' ? 'opacity-100' : ''}`}>
                        <button 
                            onClick={() => setUseCamera(!useCamera)}
                            disabled={status === 'active' || isResponding}
                            className={`p-4 rounded-full transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-lg ${useCamera ? 'bg-white text-black hover:bg-gray-200' : 'bg-gray-700/50 hover:bg-gray-700 text-gray-400'}`}
                            title={useCamera ? "Disable Camera" : "Enable Camera"}
                        >
                           <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-6 h-6">
                                <path d="M4.5 4.5a3 3 0 00-3 3v9a3 3 0 003 3h8.25a3 3 0 003-3v-9a3 3 0 00-3-3H4.5zM19.94 18.75l-2.69-2.69V7.94l2.69-2.69c.944-.945 2.56-.276 2.56 1.06v11.38c0 1.336-1.616 2.005-2.56 1.06z" />
                            </svg>
                        </button>
                    </div>

                    {status === 'active' && useCamera && (
                        <button
                            onClick={switchCamera}
                            className="p-4 rounded-full bg-white/20 text-white hover:bg-white/30 transition-colors backdrop-blur-sm shadow-lg"
                            title="Switch Camera"
                        >
                            <SwitchCameraIcon className="w-6 h-6" />
                        </button>
                    )}

                    <button 
                        onClick={() => setShowChat(!showChat)}
                        className={`p-4 rounded-full transition-colors shadow-lg ${showChat ? 'bg-white text-black hover:bg-gray-200' : 'bg-gray-700/50 hover:bg-gray-700 text-gray-400'}`}
                        title={showChat ? "Hide Chat" : "Show Chat"}
                    >
                       <ChatIcon className="w-6 h-6" />
                    </button>

                    <input type="file" accept="image/*" ref={fileInputRef} onChange={handleFileChange} className="hidden" />
                    <button 
                        onClick={() => fileInputRef.current?.click()}
                        disabled={status !== 'active' || isResponding}
                        className={`p-4 rounded-full transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-lg ${useCamera ? 'bg-white/10 hover:bg-white/20 text-white' : 'bg-gray-700/50 hover:bg-gray-700 text-gray-400'}`}
                        title="Send Image"
                    >
                       <ImageIcon className="w-6 h-6" />
                    </button>
                 </div>

                <div className="w-full max-w-3xl relative">
                    <textarea
                        value={textInput}
                        onChange={(e) => setTextInput(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && (e.preventDefault(), handleSendText())}
                        placeholder={mode === 'translator' ? "Translation happens via voice..." : "Type a message..."}
                        className={`w-full p-3 pr-24 rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-shadow disabled:opacity-50 ${useCamera ? 'bg-black/40 text-white placeholder-gray-300 border border-white/20' : 'bg-gray-700/50 text-white placeholder-gray-400'}`}
                        rows={1}
                        disabled={isResponding || mode === 'translator'}
                    />
                    {mode !== 'translator' && (
                        <button onClick={handleSendText} disabled={isResponding || !textInput.trim()} className="absolute right-3 top-1/2 -translate-y-1/2 px-4 py-2 bg-indigo-600 text-white rounded-md disabled:bg-gray-500 hover:bg-indigo-500 transition-colors shadow-md">
                            {isResponding ? '...' : 'Send'}
                        </button>
                    )}
                </div>
                 
                 {error && <p className="text-red-500 text-center bg-black/50 px-4 py-1 rounded-full text-sm">{error}</p>}
            </div>
        </div>
    );
};

export default LiveView;