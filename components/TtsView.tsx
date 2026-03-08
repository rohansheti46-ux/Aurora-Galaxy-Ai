
import React, { useState, useEffect, useCallback } from 'react';
import type { TtsSession, VoiceOption } from '../types';
import { EnglishMaleVoices, EnglishFemaleVoices, HindiMaleVoices, HindiFemaleVoices, AllVoices } from '../types';
import { generateSpeech, generateMultiSpeakerSpeech, generateTitleForChat, ApiKeyError } from '../services/geminiService';
import { decode, decodeAudioData } from '../services/audioUtils';
import { copyToClipboard } from '../utils/clipboard';
import { SpeakerIcon } from './icons/SpeakerIcon';
import { TrashIcon } from './icons/TrashIcon';
import { PlusIcon } from './icons/PlusIcon';

interface TtsViewProps {
  session: TtsSession;
  updateSession: (data: Partial<TtsSession>) => void;
  showToast: (message: string) => void;
}

const tones = ['Normal', 'Happy', 'Sad', 'Excited', 'Serious', 'Whisper', 'Shouting', 'Professional', 'Robot', 'News Anchor'];

const VoiceSelector: React.FC<{ selectedVoice: VoiceOption; onSelect: (voice: VoiceOption) => void; disabled: boolean; minimal?: boolean; }> = ({ selectedVoice, onSelect, disabled, minimal }) => {
    if (minimal) {
        return (
            <select 
                value={selectedVoice} 
                onChange={(e) => onSelect(e.target.value as VoiceOption)} 
                disabled={disabled}
                className="w-full p-2 bg-gray-700/50 border border-gray-600/50 rounded-lg text-sm text-white focus:ring-2 focus:ring-indigo-500"
            >
                <optgroup label="English Male">
                    {EnglishMaleVoices.map(v => <option key={v} value={v}>{v}</option>)}
                </optgroup>
                <optgroup label="English Female">
                    {EnglishFemaleVoices.map(v => <option key={v} value={v}>{v}</option>)}
                </optgroup>
                <optgroup label="Hindi Male">
                    {HindiMaleVoices.map(v => <option key={v} value={v}>{v}</option>)}
                </optgroup>
                <optgroup label="Hindi Female">
                    {HindiFemaleVoices.map(v => <option key={v} value={v}>{v}</option>)}
                </optgroup>
            </select>
        );
    }

    return (
        <div className="space-y-6">
             <div>
                <h4 className="font-semibold text-gray-200 mb-3 border-b border-gray-700 pb-2">English Voices</h4>
                <div className="space-y-3">
                    <div>
                        <h5 className="font-medium text-gray-400 mb-2">Female</h5>
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                            {EnglishFemaleVoices.map(voice => (
                                <button key={voice} disabled={disabled} onClick={() => onSelect(voice)} className={`p-3 rounded-lg text-center transition-colors disabled:opacity-50 ${selectedVoice === voice ? 'bg-indigo-600 text-white font-semibold' : 'bg-gray-700/50 hover:bg-gray-700'}`}>{voice}</button>
                            ))}
                        </div>
                    </div>
                    <div>
                        <h5 className="font-medium text-gray-400 mb-2">Male</h5>
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                        {EnglishMaleVoices.map(voice => (
                                <button key={voice} disabled={disabled} onClick={() => onSelect(voice)} className={`p-3 rounded-lg text-center transition-colors disabled:opacity-50 ${selectedVoice === voice ? 'bg-indigo-600 text-white font-semibold' : 'bg-gray-700/50 hover:bg-gray-700'}`}>{voice}</button>
                            ))}
                        </div>
                    </div>
                </div>
            </div>
             <div>
                <h4 className="font-semibold text-gray-200 mb-3 border-b border-gray-700 pb-2">Hindi Voices</h4>
                <div className="space-y-3">
                   <div>
                        <h5 className="font-medium text-gray-400 mb-2">Female</h5>
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                            {HindiFemaleVoices.map(voice => (
                                <button key={voice} disabled={disabled} onClick={() => onSelect(voice)} className={`p-3 rounded-lg text-center transition-colors disabled:opacity-50 ${selectedVoice === voice ? 'bg-indigo-600 text-white font-semibold' : 'bg-gray-700/50 hover:bg-gray-700'}`}>{voice}</button>
                            ))}
                        </div>
                    </div>
                    <div>
                        <h5 className="font-medium text-gray-400 mb-2">Male</h5>
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                        {HindiMaleVoices.map(voice => (
                                <button key={voice} disabled={disabled} onClick={() => onSelect(voice)} className={`p-3 rounded-lg text-center transition-colors disabled:opacity-50 ${selectedVoice === voice ? 'bg-indigo-600 text-white font-semibold' : 'bg-gray-700/50 hover:bg-gray-700'}`}>{voice}</button>
                            ))}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

const TtsView: React.FC<TtsViewProps> = ({ session, updateSession, showToast }) => {
    const [mode, setMode] = useState<'single' | 'multi'>(session.mode || 'single');
    const [text, setText] = useState(session.text);
    const [voice, setVoice] = useState<VoiceOption>(session.voice);
    const [tone, setTone] = useState<string>(session.tone || 'Normal');
    const [error, setError] = useState<string | null>(null);
    
    // Multi-speaker state
    const [speakers, setSpeakers] = useState<{
        A: { name: string; voice: VoiceOption };
        B: { name: string; voice: VoiceOption };
    }>(session.speakers || {
        A: { name: 'Speaker 1', voice: 'Zephyr' },
        B: { name: 'Speaker 2', voice: 'Kore' }
    });
    const [dialogue, setDialogue] = useState<{ speaker: 'A' | 'B'; text: string }[]>(session.dialogue || [
        { speaker: 'A', text: 'Hello there!' },
        { speaker: 'B', text: 'Hi! How are you doing?' }
    ]);

    useEffect(() => {
        setText(session.text);
        setVoice(session.voice);
        if (session.mode) setMode(session.mode);
        if (session.tone) setTone(session.tone);
        if (session.speakers) setSpeakers(session.speakers);
        if (session.dialogue) setDialogue(session.dialogue);
    }, [session.id]);

    // Helper to create a WAV file from an AudioBuffer, as the <audio> tag needs a proper file format.
    function bufferToWave(abuffer: AudioBuffer): Blob {
        const numOfChan = abuffer.numberOfChannels;
        const length = abuffer.length * numOfChan * 2 + 44;
        const buffer = new ArrayBuffer(length);
        const view = new DataView(buffer);
        const channels = [];
        let offset = 0;
        let pos = 0;

        const setUint16 = (data: number) => {
            view.setUint16(pos, data, true);
            pos += 2;
        };
        const setUint32 = (data: number) => {
            view.setUint32(pos, data, true);
            pos += 4;
        };

        setUint32(0x46464952); // "RIFF"
        setUint32(length - 8); // file length - 8
        setUint32(0x45564157); // "WAVE"

        setUint32(0x20746d66); // "fmt " chunk
        setUint32(16); // length = 16
        setUint16(1); // PCM (uncompressed)
        setUint16(numOfChan);
        setUint32(abuffer.sampleRate);
        setUint32(abuffer.sampleRate * 2 * numOfChan); // avg. bytes/sec
        setUint16(numOfChan * 2); // block-align
        setUint16(16); // 16-bit

        setUint32(0x61746164); // "data" - chunk
        setUint32(length - pos - 4); // chunk length

        for (let i = 0; i < abuffer.numberOfChannels; i++) {
            channels.push(abuffer.getChannelData(i));
        }

        while (pos < length - 44) {
            for (let i = 0; i < numOfChan; i++) {
                let sample = Math.max(-1, Math.min(1, channels[i][offset])); // clamp
                sample = sample < 0 ? sample * 32768 : sample * 32767; // scale to 16-bit signed int
                view.setInt16(pos, sample, true); // write 16-bit sample
                pos += 2;
            }
            offset++;
        }
        
        return new Blob([view], {type: "audio/wav"});
    }

    const handleGenerate = async () => {
        if (session.status === 'GENERATING') return;
        
        setError(null);
        const isFirstGeneration = !session.audioUrl;
        
        updateSession({ status: 'GENERATING', mode, text, voice, tone, speakers, dialogue, audioUrl: null });

        try {
            let base64Audio = '';
            
            if (mode === 'single') {
                if (!text.trim()) return;
                base64Audio = await generateSpeech(text, voice, tone);
            } else {
                if (dialogue.length === 0) return;
                const formattedDialogue = dialogue.map(line => ({
                    speaker: speakers[line.speaker].name,
                    text: line.text
                }));
                const formattedSpeakers = [
                    { name: speakers.A.name, voice: speakers.A.voice },
                    { name: speakers.B.name, voice: speakers.B.voice }
                ];
                base64Audio = await generateMultiSpeakerSpeech(formattedDialogue, formattedSpeakers);
            }
            
            const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
            const decodedBytes = decode(base64Audio);
            const audioBuffer = await decodeAudioData(decodedBytes, audioCtx, 24000, 1);
            
            const wavBlob = bufferToWave(audioBuffer);
            const audioUrl = URL.createObjectURL(wavBlob);
            await audioCtx.close();
            
            const sessionData: Partial<TtsSession> = { status: 'SUCCESS', audioUrl };

            if (isFirstGeneration) {
                if (mode === 'single') {
                    sessionData.title = await generateTitleForChat(text);
                } else {
                    sessionData.title = "Conversation";
                }
            }
            
            updateSession(sessionData);

        } catch (err: any) {
            console.error('Error generating speech:', err);
            let message = err.message || 'Failed to generate speech.';
            if (err instanceof ApiKeyError) {
                message = 'API Key is not configured. TTS is unavailable.';
            }
            setError(message);
            updateSession({ status: 'ERROR' });
        }
    };
    
    const handleAddLine = () => {
        setDialogue(prev => [...prev, { speaker: 'A', text: '' }]);
    };

    const handleRemoveLine = (index: number) => {
        setDialogue(prev => prev.filter((_, i) => i !== index));
    };

    const handleDialogueChange = (index: number, field: 'speaker' | 'text', value: any) => {
        const newDialogue = [...dialogue];
        newDialogue[index] = { ...newDialogue[index], [field]: value };
        setDialogue(newDialogue);
    };

    const isLoading = session.status === 'GENERATING';

    return (
        <div className="flex flex-col h-full p-4 md:p-8 overflow-y-auto">
            <div className="w-full max-w-4xl mx-auto space-y-8">
                <div className="text-center">
                    <h2 className="text-3xl font-bold mb-2 text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-pink-500">
                        Text to Speech
                    </h2>
                    <p className="text-gray-400">Transform text into lifelike audio with single or multi-speaker options.</p>
                </div>

                {/* Mode Selection */}
                <div className="flex justify-center">
                    <div className="bg-gray-800/50 p-1 rounded-xl inline-flex border border-gray-700/50">
                        <button 
                            onClick={() => setMode('single')} 
                            className={`px-6 py-2 rounded-lg text-sm font-semibold transition-all ${mode === 'single' ? 'bg-indigo-600 text-white shadow-md' : 'text-gray-400 hover:text-white'}`}
                        >
                            Single Speaker
                        </button>
                        <button 
                            onClick={() => setMode('multi')} 
                            className={`px-6 py-2 rounded-lg text-sm font-semibold transition-all ${mode === 'multi' ? 'bg-indigo-600 text-white shadow-md' : 'text-gray-400 hover:text-white'}`}
                        >
                            Conversation
                        </button>
                    </div>
                </div>

                {/* Single Speaker Mode */}
                {mode === 'single' && (
                    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-300">
                        <div className="bg-gray-800/30 p-6 rounded-xl border border-gray-700/50 space-y-4">
                            <div className="flex justify-between items-center">
                                <label className="text-sm font-medium text-gray-300">Text Prompt</label>
                                <div className="flex items-center gap-2">
                                    <label className="text-xs font-medium text-gray-400">Tone:</label>
                                    <select 
                                        value={tone} 
                                        onChange={(e) => setTone(e.target.value)}
                                        disabled={isLoading}
                                        className="bg-gray-700/50 text-xs text-white border border-gray-600 rounded px-2 py-1 focus:outline-none focus:border-indigo-500"
                                    >
                                        {tones.map(t => <option key={t} value={t}>{t}</option>)}
                                    </select>
                                </div>
                            </div>
                            <textarea
                                value={text}
                                onChange={(e) => setText(e.target.value)}
                                placeholder="Type something to say..."
                                className="w-full p-4 bg-gray-900/50 border border-gray-600/50 rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-indigo-500 min-h-[120px]"
                                disabled={isLoading}
                            />
                        </div>
                        <VoiceSelector selectedVoice={voice} onSelect={setVoice} disabled={isLoading} />
                    </div>
                )}

                {/* Conversation Mode */}
                {mode === 'multi' && (
                    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-300">
                        {/* Speaker Config */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {/* Speaker A */}
                            <div className="bg-gray-800/30 p-4 rounded-xl border border-gray-700/50 space-y-3">
                                <div className="flex items-center gap-2 border-b border-gray-700/50 pb-2">
                                    <div className="w-6 h-6 rounded-full bg-indigo-500 flex items-center justify-center text-xs font-bold text-white">A</div>
                                    <input 
                                        type="text" 
                                        value={speakers.A.name}
                                        onChange={(e) => setSpeakers(prev => ({...prev, A: { ...prev.A, name: e.target.value }}))}
                                        className="bg-transparent font-semibold text-white focus:outline-none w-full"
                                    />
                                </div>
                                <VoiceSelector 
                                    selectedVoice={speakers.A.voice} 
                                    onSelect={(v) => setSpeakers(prev => ({...prev, A: { ...prev.A, voice: v }}))} 
                                    disabled={isLoading}
                                    minimal
                                />
                            </div>
                            
                            {/* Speaker B */}
                            <div className="bg-gray-800/30 p-4 rounded-xl border border-gray-700/50 space-y-3">
                                <div className="flex items-center gap-2 border-b border-gray-700/50 pb-2">
                                    <div className="w-6 h-6 rounded-full bg-purple-500 flex items-center justify-center text-xs font-bold text-white">B</div>
                                    <input 
                                        type="text" 
                                        value={speakers.B.name}
                                        onChange={(e) => setSpeakers(prev => ({...prev, B: { ...prev.B, name: e.target.value }}))}
                                        className="bg-transparent font-semibold text-white focus:outline-none w-full"
                                    />
                                </div>
                                <VoiceSelector 
                                    selectedVoice={speakers.B.voice} 
                                    onSelect={(v) => setSpeakers(prev => ({...prev, B: { ...prev.B, voice: v }}))} 
                                    disabled={isLoading}
                                    minimal
                                />
                            </div>
                        </div>

                        {/* Dialogue Editor */}
                        <div className="bg-gray-900/30 p-4 rounded-xl border border-gray-700/50 space-y-3">
                            <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-2">Script</h3>
                            {dialogue.map((line, index) => (
                                <div key={index} className="flex gap-3 items-start group">
                                    <button 
                                        onClick={() => handleDialogueChange(index, 'speaker', line.speaker === 'A' ? 'B' : 'A')}
                                        className={`w-8 h-8 rounded-full flex-shrink-0 flex items-center justify-center text-xs font-bold text-white transition-colors ${line.speaker === 'A' ? 'bg-indigo-500 hover:bg-indigo-600' : 'bg-purple-500 hover:bg-purple-600'}`}
                                    >
                                        {line.speaker}
                                    </button>
                                    <textarea 
                                        value={line.text}
                                        onChange={(e) => handleDialogueChange(index, 'text', e.target.value)}
                                        placeholder={`What does ${line.speaker === 'A' ? speakers.A.name : speakers.B.name} say?`}
                                        className="flex-1 bg-gray-800/50 border border-gray-700/50 rounded-lg p-2 text-sm focus:ring-1 focus:ring-indigo-500 focus:outline-none resize-y min-h-[2.5rem]"
                                        rows={1}
                                    />
                                    <button 
                                        onClick={() => handleRemoveLine(index)}
                                        className="p-2 text-gray-500 hover:text-red-400 opacity-0 group-hover:opacity-100 transition-opacity"
                                    >
                                        <TrashIcon className="w-4 h-4" />
                                    </button>
                                </div>
                            ))}
                            <button 
                                onClick={handleAddLine}
                                className="w-full py-2 border-2 border-dashed border-gray-700 rounded-lg text-gray-500 hover:text-gray-300 hover:border-gray-600 transition-colors flex items-center justify-center gap-2 text-sm font-medium"
                            >
                                <PlusIcon className="w-4 h-4" /> Add Line
                            </button>
                        </div>
                    </div>
                )}

                {/* Generate Button */}
                <div className="flex flex-col items-center gap-4 pt-4">
                    <button 
                        onClick={handleGenerate} 
                        disabled={isLoading || (mode === 'single' ? !text.trim() : dialogue.length === 0)} 
                        className="w-full max-w-sm px-8 py-3 bg-gradient-to-r from-indigo-600 to-purple-600 text-white font-bold rounded-full shadow-lg hover:shadow-indigo-500/30 hover:scale-105 transition-all disabled:opacity-50 disabled:cursor-not-allowed disabled:scale-100 flex items-center justify-center gap-2"
                    >
                        {isLoading ? (
                            <>
                                <svg className="animate-spin h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                </svg>
                                Generating Audio...
                            </>
                        ) : (
                            <>
                                <SpeakerIcon className="w-5 h-5" />
                                Generate Speech
                            </>
                        )}
                    </button>
                    {error && <p className="text-red-500 text-center text-sm bg-red-900/10 p-2 rounded-lg px-4 border border-red-500/20">{error}</p>}
                </div>

                {/* Audio Player */}
                {session.audioUrl && session.status === 'SUCCESS' && (
                    <div className="p-6 bg-gray-800/80 border border-gray-700/50 rounded-xl shadow-lg animate-in fade-in slide-in-from-bottom-4">
                        <div className="flex items-center justify-between mb-4">
                            <h3 className="text-lg font-semibold text-gray-200 flex items-center gap-2">
                                <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></span>
                                Generated Audio
                            </h3>
                            <button 
                                onClick={() => session.audioUrl && copyToClipboard(session.audioUrl).then(() => showToast("Copied Link"))} 
                                className="text-xs text-indigo-400 hover:text-indigo-300"
                            >
                                Copy Link
                            </button>
                        </div>
                        <audio controls src={session.audioUrl} className="w-full h-12 rounded-lg" autoPlay>
                            Your browser does not support the audio element.
                        </audio>
                        <div className="mt-4 flex justify-center">
                             <a 
                                href={session.audioUrl} 
                                download={`aurora-speech-${Date.now()}.wav`}
                                className="text-sm text-gray-400 hover:text-white flex items-center gap-1 transition-colors"
                             >
                                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4">
                                    <path d="M10.75 2.75a.75.75 0 00-1.5 0v8.614L6.295 8.235a.75.75 0 10-1.09 1.03l4.25 4.5a.75.75 0 001.09 0l4.25-4.5a.75.75 0 00-1.09-1.03l-2.965 3.129V2.75z" />
                                    <path d="M3.5 12.75a.75.75 0 00-1.5 0v2.5A2.75 2.75 0 004.75 18h10.5A2.75 2.75 0 0018 15.25v-2.5a.75.75 0 00-1.5 0v2.5c0 .69-.56 1.25-1.25 1.25H4.75c-.69 0-1.25-.56-1.25-1.25v-2.5z" />
                                </svg>
                                Download WAV
                             </a>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default TtsView;
