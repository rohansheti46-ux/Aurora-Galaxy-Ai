import { GoogleGenAI, Modality, Type } from "@google/genai";
import type { ChatMessage, VoiceOption, Attachment, AllInOneMessage, VirtualFile, BuildStep, CustomTheme, StoryTurn, QuizQuestion, TokenUsage, Article, Recipe } from '../types';
import { decode } from './audioUtils';

export class ApiKeyError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ApiKeyError';
  }
}

export function isApiKeySet(): boolean {
    return !!process.env.GEMINI_API_KEY;
}

export function getGenAIClient() {
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
        throw new ApiKeyError("Google Gemini API key is missing. Please ensure GEMINI_API_KEY is set in your environment.");
    }
    return new GoogleGenAI({ apiKey });
}

function cleanJson(text: string) {
    let cleaned = text.replace(/```json/gi, '').replace(/```/g, '').trim();
    const firstBrace = cleaned.indexOf('{');
    const firstBracket = cleaned.indexOf('[');
    let startIndex = -1;
    if (firstBrace !== -1 && firstBracket !== -1) startIndex = Math.min(firstBrace, firstBracket);
    else if (firstBrace !== -1) startIndex = firstBrace;
    else if (firstBracket !== -1) startIndex = firstBracket;
    if (startIndex !== -1) cleaned = cleaned.substring(startIndex);
    const lastBrace = cleaned.lastIndexOf('}');
    const lastBracket = cleaned.lastIndexOf(']');
    let endIndex = -1;
    if (lastBrace !== -1 && lastBracket !== -1) endIndex = Math.max(lastBrace, lastBracket);
    else if (lastBrace !== -1) endIndex = lastBrace;
    else if (lastBracket !== -1) endIndex = lastBracket;
    if (endIndex !== -1) cleaned = cleaned.substring(0, endIndex + 1);
    return cleaned;
}

export async function validateAvatar(base64Image: string): Promise<{ isSafe: boolean; reason?: string }> {
    const ai = getGenAIClient();
    if (!ai) return { isSafe: true };
    try {
        const response = await ai.models.generateContent({
            model: 'gemini-3-flash-preview',
            contents: {
                parts: [
                    { inlineData: { mimeType: 'image/png', data: base64Image } },
                    { text: "Analyze this user profile image. Does it contain offensive content? Return JSON {'isSafe': boolean, 'reason': string}." }
                ]
            },
            config: {
                responseMimeType: 'application/json',
                responseSchema: {
                    type: Type.OBJECT,
                    properties: {
                        isSafe: { type: Type.BOOLEAN },
                        reason: { type: Type.STRING }
                    }
                }
            }
        });
        return JSON.parse(cleanJson(response.text || '{"isSafe": true}'));
    } catch (e) {
        return { isSafe: true };
    }
}

export async function generateThemeFromImage(base64Image: string): Promise<{ from: string; via: string; to: string }> {
    const ai = getGenAIClient();
    if (!ai) return { from: '#4f46e5', via: '#818cf8', to: '#c084fc' };
    try {
        const response = await ai.models.generateContent({
            model: 'gemini-3-flash-preview',
            contents: {
                parts: [
                    { inlineData: { mimeType: 'image/png', data: base64Image } },
                    { text: "Extract 3 dominant colors for a gradient. Return JSON {'from': hex, 'via': hex, 'to': hex}." }
                ]
            },
            config: {
                responseMimeType: 'application/json',
                responseSchema: {
                    type: Type.OBJECT,
                    properties: {
                        from: { type: Type.STRING },
                        via: { type: Type.STRING },
                        to: { type: Type.STRING }
                    }
                }
            }
        });
        return JSON.parse(cleanJson(response.text || '{"from": "#4f46e5", "via": "#818cf8", "to": "#c084fc"}'));
    } catch (e) {
        return { from: '#4f46e5', via: '#818cf8', to: '#c084fc' };
    }
}

export async function generateAiTheme(description: string): Promise<{ from: string; via: string; to: string }> {
    const ai = getGenAIClient();
    if (!ai) return { from: '#4f46e5', via: '#818cf8', to: '#c084fc' };
    try {
        const response = await ai.models.generateContent({
            model: 'gemini-3-flash-preview',
            contents: `Generate a 3-color gradient theme based on: "${description}". Return JSON with hex codes for 'from', 'via', and 'to'.`,
            config: {
                responseMimeType: 'application/json',
                responseSchema: {
                    type: Type.OBJECT,
                    properties: {
                        from: { type: Type.STRING },
                        via: { type: Type.STRING },
                        to: { type: Type.STRING }
                    }
                }
            }
        });
        return JSON.parse(cleanJson(response.text || '{"from": "#000000", "via": "#555555", "to": "#ffffff"}'));
    } catch (e) {
        return { from: '#4f46e5', via: '#818cf8', to: '#c084fc' };
    }
}

export async function generateLogoShape(prompt: string): Promise<string> {
    const ai = getGenAIClient();
    if (!ai) return '';
    const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: `Generate a minimalist SVG path for: "${prompt}". Output JSON {"path": string}. Viewbox 24x24.`,
        config: {
            responseMimeType: 'application/json',
            responseSchema: {
                type: Type.OBJECT,
                properties: {
                    path: { type: Type.STRING }
                }
            }
        }
    });
    const result = JSON.parse(cleanJson(response.text || '{}'));
    return result.path || '';
}

export async function getTaskIntent(prompt: string): Promise<'image' | 'tts' | 'code' | 'chat'> {
    if (!prompt) return 'chat';
    
    const ai = getGenAIClient();
    if (!ai) return 'chat';
    try {
        const response = await ai.models.generateContent({
            model: 'gemini-3-flash-preview',
            contents: `Classify intent (image, tts, code, chat) for: "${prompt}". Single word only.`,
            config: { temperature: 0 }
        });
        const intent = (response.text || '').trim().toLowerCase();
        return ['image', 'tts', 'code', 'chat'].includes(intent) ? (intent as any) : 'chat';
    } catch (error) {
        return 'chat';
    }
}

export async function refineImagePrompt(history: {role: string, content: string}[], currentPrompt: string): Promise<string> {
    const ai = getGenAIClient();
    const context = history.map(m => `${m.role}: ${m.content}`).join('\n');
    try {
        const response = await ai.models.generateContent({
            model: 'gemini-3-flash-preview',
            contents: `Rewrite this image request into a detailed prompt based on history:\n${context}\nRequest: "${currentPrompt}"\nReturn raw text only.`,
            config: { temperature: 0.7 }
        });
        return response.text?.trim() || currentPrompt;
    } catch (e) {
        return currentPrompt;
    }
}

export async function generateChatResponse(
    messages: Omit<ChatMessage, 'groundingMetadata' | 'usage'>[], 
    useSearch: boolean,
    useMaps: boolean,
    location: {latitude: number, longitude: number} | null,
    systemInstruction?: string,
    temperature: number = 0.7,
    mode?: 'thinking' | 'quick' | 'code' | 'comparator',
    specificModel?: string,
    isOwner: boolean = false
): Promise<{ text: string, groundingMetadata?: any, usage?: TokenUsage }> {
    let model = specificModel;
    if (!model) {
        if (useMaps) {
            model = 'gemini-2.5-flash'; 
        } else if (mode === 'code') {
            model = 'gemini-3-flash-preview';
        } else if (useSearch) {
            model = 'gemini-3-flash-preview'; // Flash is faster for search too
        } else {
            model = 'gemini-3-flash-preview';
        }
    }

    const ai = getGenAIClient();
    if (!ai) throw new ApiKeyError("No API key available.");

    const contents = messages.map(msg => ({
        role: msg.role === 'user' ? 'user' : 'model',
        parts: [
            ...(msg.attachments || []).map(att => ({ inlineData: { mimeType: att.mimeType, data: att.data } })),
            { text: msg.content || "" }
        ]
    }));

    let finalSystemInstruction = systemInstruction || "You are Aurora.";
    if (isOwner) finalSystemInstruction += " You are owned by the user.";
    else if (mode !== 'comparator') finalSystemInstruction += " I am created by Mannan Sahota.";
    
    const config: any = {
        temperature: mode === 'thinking' ? 0.7 : temperature,
        systemInstruction: finalSystemInstruction,
        topK: 64,
        topP: 0.95,
    };

    if (mode === 'thinking') config.thinkingConfig = { thinkingBudget: 16000 };
    
    // NOTE: Maps grounding MUST use Gemini 2.5 series models.
    // If Maps is requested, we MUST use a 2.5 model and ensure tools are compatible.
    
    if (useSearch) config.tools = [{ googleSearch: {} }];
    if (useMaps && location) {
        config.tools = [...(config.tools || []), { googleMaps: {} }];
        config.toolConfig = { retrievalConfig: { latLng: { latitude: location.latitude, longitude: location.longitude } } };
    }

    const response = await ai.models.generateContent({
        model: model,
        contents: contents,
        config: config,
    });

    if (!response) {
        throw new Error("No response received from Gemini API.");
    }

    const usage: TokenUsage | undefined = response.usageMetadata ? {
        promptTokens: response.usageMetadata.promptTokenCount || 0,
        responseTokens: response.usageMetadata.candidatesTokenCount || 0,
        totalTokens: response.usageMetadata.totalTokenCount || 0
    } : undefined;

    return { text: response.text || "No response generated.", groundingMetadata: response.candidates?.[0]?.groundingMetadata, usage };
}

export async function* generateChatResponseStream(
    messages: Omit<ChatMessage, 'groundingMetadata' | 'usage'>[], 
    useSearch: boolean,
    useMaps: boolean,
    location: {latitude: number, longitude: number} | null,
    systemInstruction?: string,
    temperature: number = 0.7,
    mode?: 'thinking' | 'quick' | 'code' | 'comparator',
    specificModel?: string,
    isOwner: boolean = false
): AsyncGenerator<{ text: string, groundingMetadata?: any, usage?: TokenUsage, isFinal?: boolean }> {
    let model = specificModel;
    if (!model) {
        if (useMaps) {
            model = 'gemini-2.5-flash'; 
        } else if (mode === 'code') {
            model = 'gemini-3-flash-preview';
        } else {
            model = 'gemini-3-flash-preview';
        }
    }

    const ai = getGenAIClient();
    if (!ai) throw new ApiKeyError("No API key available.");

    const contents = messages.map(msg => ({
        role: msg.role === 'user' ? 'user' : 'model',
        parts: [
            ...(msg.attachments || []).map(att => ({ inlineData: { mimeType: att.mimeType, data: att.data } })),
            { text: msg.content || "" }
        ]
    }));

    let finalSystemInstruction = systemInstruction || "You are Aurora.";
    if (isOwner) finalSystemInstruction += " You are owned by the user.";
    else if (mode !== 'comparator') finalSystemInstruction += " I am created by Mannan Sahota.";
    
    const config: any = {
        temperature: mode === 'thinking' ? 0.7 : temperature,
        systemInstruction: finalSystemInstruction,
        topK: 64,
        topP: 0.95,
    };

    if (mode === 'thinking') config.thinkingConfig = { thinkingBudget: 16000 };
    
    if (useSearch) config.tools = [{ googleSearch: {} }];
    if (useMaps && location) {
        config.tools = [...(config.tools || []), { googleMaps: {} }];
        config.toolConfig = { retrievalConfig: { latLng: { latitude: location.latitude, longitude: location.longitude } } };
    }

    const responseStream: any = await ai.models.generateContentStream({
        model: model,
        contents: contents,
        config: config,
    });

    let fullText = "";
    for await (const chunk of responseStream) {
        if (!chunk) continue;
        const text = chunk.text || "";
        fullText += text;
        yield { text: fullText, groundingMetadata: chunk.candidates?.[0]?.groundingMetadata };
    }

    // Final yield with usage metadata if available
    const finalResponse = await responseStream.response;
    if (!finalResponse) {
        yield { text: fullText, isFinal: true };
        return;
    }

    const usage: TokenUsage | undefined = finalResponse.usageMetadata ? {
        promptTokens: finalResponse.usageMetadata.promptTokenCount || 0,
        responseTokens: finalResponse.usageMetadata.candidatesTokenCount || 0,
        totalTokens: finalResponse.usageMetadata.totalTokenCount || 0
    } : undefined;

    yield { text: fullText, groundingMetadata: finalResponse.candidates?.[0]?.groundingMetadata, usage, isFinal: true };
}

export async function generateQuiz(topic: string, difficulty: string): Promise<QuizQuestion[]> {
    const ai = getGenAIClient();
    if (!ai) return [];
    const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: `Create a ${difficulty} 5-question quiz about "${topic}". JSON array of {question, options, correctAnswerIndex, explanation}.`,
        config: {
            responseMimeType: 'application/json',
            responseSchema: {
                type: Type.OBJECT,
                properties: {
                    question: { type: Type.STRING },
                    options: { type: Type.ARRAY, items: { type: Type.STRING } },
                    correctAnswerIndex: { type: Type.INTEGER },
                    explanation: { type: Type.STRING }
                    }
                }
            }
        });
    return JSON.parse(cleanJson(response.text || '[]'));
}

export async function generateTitleForChat(prompt: string): Promise<string> {
    const ai = getGenAIClient();
    if (!ai) return 'New Chat';
    try {
        const response = await ai.models.generateContent({
            model: 'gemini-3-flash-preview',
            contents: `Short title (5 words max) for: "${prompt}". Raw text only.`,
            config: { temperature: 0.5 }
        });
        return response.text?.trim() || 'New Chat';
    } catch (e) {
        return 'New Chat';
    }
}

export async function generateSpeech(text: string, voice: string = 'Zephyr', tone?: string): Promise<string> {
    const ai = getGenAIClient();
    if (!ai) throw new ApiKeyError("No API key available.");
    const promptText = tone && tone !== 'Normal' ? `Say with a ${tone} tone: ${text}` : text;
    try {
        const response = await ai.models.generateContent({
            model: "gemini-2.5-flash-preview-tts",
            contents: [{ parts: [{ text: promptText }] }],
            config: {
                responseModalities: [Modality.AUDIO],
                speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } },
            },
        });
        const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
        if (!base64Audio) throw new Error("No audio data returned");
        return base64Audio;
    } catch (e: any) {
        console.error("Gemini TTS failed:", e);
        if (e.message?.includes("INVALID_ARGUMENT") || e.message?.includes("non-audio response")) {
            throw new Error("Speech generation failed: The prompt might be too long or contains unsupported content for the current voice model.");
        }
        throw e;
    }
}

export async function generateMultiSpeakerSpeech(dialogue: { speaker: string; text: string }[], speakers: { name: string; voice: string }[]): Promise<string> {
    const ai = getGenAIClient();
    if (!ai) throw new ApiKeyError("No API key available.");
    const speakerConfig = speakers.slice(0, 2).map(s => ({ speaker: s.name, voiceConfig: { prebuiltVoiceConfig: { voiceName: s.voice } } }));
    const script = dialogue.map(d => `${d.speaker}: ${d.text}`).join('\n');
    const response = await ai.models.generateContent({
        model: "gemini-2.5-flash-preview-tts",
        contents: [{ parts: [{ text: `TTS conversation:\n${script}` }] }],
        config: {
            responseModalities: [Modality.AUDIO],
            speechConfig: { multiSpeakerVoiceConfig: { speakerVoiceConfigs: speakerConfig } }
        }
    });
    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!base64Audio) throw new Error("No audio data returned");
    return base64Audio;
}

export async function generateImage(prompt: string, options: any = {}): Promise<string[]> {
    const ai = getGenAIClient();
    if (!ai) throw new ApiKeyError("No API key available.");
    const model = 'gemini-2.5-flash-image';
    const aspectRatio = options.aspectRatio || '1:1';
    const count = options.numberOfImages || 1;

    const results: string[] = [];
    for (let i = 0; i < count; i++) {
        const parts: any[] = [{ text: prompt }];
        if (options.referenceImageUrl) {
            const match = options.referenceImageUrl.match(/^data:(.+);base64,(.+)$/);
            if (match) parts.unshift({ inlineData: { mimeType: match[1], data: match[2] } });
        }
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash-image',
            contents: { parts },
            config: { imageConfig: { aspectRatio } }
        });
        for (const part of response.candidates?.[0]?.content?.parts || []) {
            if (part.inlineData) results.push(`data:${part.inlineData.mimeType || 'image/png'};base64,${part.inlineData.data}`);
        }
    }
    return results;
}

export async function editImage(prompt: string, imageUrls: string[], model: string = 'gemini-2.5-flash-image'): Promise<string> {
    const ai = getGenAIClient();
    if (!ai) throw new ApiKeyError("No API key available.");
    const parts: any[] = [];
    for (const url of imageUrls) {
        const match = url.match(/^data:(.+);base64,(.+)$/);
        if (match) parts.push({ inlineData: { mimeType: match[1], data: match[2] } });
    }
    parts.push({ text: prompt });
    const response = await ai.models.generateContent({ model: model, contents: { parts } });
    for (const part of response.candidates?.[0]?.content?.parts || []) {
        if (part.inlineData) return `data:${part.inlineData.mimeType || 'image/png'};base64,${part.inlineData.data}`;
    }
    throw new Error("No image returned");
}

export async function generateNextFrame(previousFrame: string, prompt: string): Promise<string> {
    const ai = getGenAIClient();
    if (!ai) throw new ApiKeyError("No API key available.");
    const match = previousFrame.match(/^data:(.+);base64,(.+)$/);
    if (!match) throw new Error("Invalid image");
    const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash-image',
        contents: { parts: [{ inlineData: { mimeType: match[1], data: match[2] } }, { text: `Draw next frame: ${prompt}. Consistent style.` }] },
        config: { imageConfig: { aspectRatio: '4:3' } }
    });
    for (const part of response.candidates?.[0]?.content?.parts || []) {
        if (part.inlineData) return `data:${part.inlineData.mimeType || 'image/png'};base64,${part.inlineData.data}`;
    }
    throw new Error("Failed");
}

export async function generateAnalysis(inputText: string, attachments: Attachment[]): Promise<string> {
    const ai = getGenAIClient();
    if (!ai) return "No analysis.";
    const parts: any[] = attachments.map(att => ({ inlineData: { mimeType: att.mimeType, data: att.data } }));
    if (inputText) parts.push({ text: inputText });
    const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: { parts },
        config: { systemInstruction: "Analyze content thoroughly." }
    });
    return response.text || "No analysis.";
}

export async function* generateAnalysisStream(inputText: string, attachments: Attachment[]): AsyncGenerator<string> {
    const ai = getGenAIClient();
    if (!ai) {
        yield "No analysis.";
        return;
    }
    const parts: any[] = attachments.map(att => ({ inlineData: { mimeType: att.mimeType, data: att.data } }));
    if (inputText) parts.push({ text: inputText });
    
    const responseStream = await ai.models.generateContentStream({
        model: 'gemini-3-flash-preview',
        contents: { parts },
        config: { systemInstruction: "Analyze content thoroughly." }
    });

    let fullText = "";
    for await (const chunk of responseStream) {
        fullText += chunk.text || "";
        yield fullText;
    }
}

export async function generateBuildPlan(
    userPrompt: string, 
    files: VirtualFile[], 
    history: BuildStep[], 
    config: {
        model?: string;
        systemInstruction?: string;
        temperature?: number;
        topP?: number;
        topK?: number;
        thinkingBudget?: number;
        useSearch?: boolean;
    } = {}
): Promise<any> {
    const modelName = config.model || 'gemini-3-flash-preview';

    const ai = getGenAIClient();
    if (!ai) return {};
    
    const finalConfig: any = {
        temperature: config.temperature ?? 0.7,
        topP: config.topP ?? 0.95,
        topK: config.topK ?? 64,
        systemInstruction: config.systemInstruction || `You are an expert AI Architect and Full-Stack Web Developer. 
Your goal is to build high-quality, responsive, and modern web applications.
You have access to a virtual file system. 

GUIDELINES:
1. Use modern UI/UX principles (Tailwind CSS is preferred).
2. Write clean, modular, and well-commented code.
3. When creating a new project, always start with an 'index.html' that serves as the entry point.
4. You can write multiple files if needed (CSS, JS, HTML).
5. If the user asks for a game, focus on game loop efficiency and "juice" (feedback).
6. Always explain your reasoning in the 'thought' field before taking an action.

ACTIONS:
- 'write_file': Use this to create or update a file. Provide 'filename' and 'content'.
- 'final_answer': Use this when you have completed the requested task or need to provide a final message to the user.`,
        responseMimeType: 'application/json',
        responseSchema: {
            type: Type.OBJECT,
            properties: {
                thought: { type: Type.STRING, description: "Your internal reasoning process." },
                action: { type: Type.STRING, enum: ['write_file', 'final_answer'], description: "The action to take." },
                filename: { type: Type.STRING, description: "The name of the file to write (required for write_file)." },
                content: { type: Type.STRING, description: "The content of the file (required for write_file)." },
                message: { type: Type.STRING, description: "A message to the user (required for final_answer)." },
            },
            required: ['action', 'thought']
        }
    };

    if (config.useSearch) {
        finalConfig.tools = [{ googleSearch: {} }];
    }

    if (config.thinkingBudget && config.thinkingBudget > 0) {
        finalConfig.thinkingConfig = { thinkingBudget: config.thinkingBudget };
    }

    const response = await ai.models.generateContent({
        model: modelName,
        contents: `Build plan for: ${userPrompt}. Context: ${JSON.stringify(files)}. History: ${JSON.stringify(history)}. Return JSON with thought, action (write_file|final_answer), filename, content, message.`,
        config: finalConfig
    });
    return JSON.parse(cleanJson(response.text || '{}'));
}

export async function generateDevicePlan(command: string, screenBase64?: string): Promise<string> {
    const ai = getGenAIClient();
    if (!ai) return "";
    const parts: any[] = screenBase64 ? [{ inlineData: { mimeType: 'image/jpeg', data: screenBase64 } }] : [];
    parts.push({ text: `User: ${command}` });
    const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: { parts },
        config: { systemInstruction: "Visual co-pilot. Output plan lines starting with > (action), @ (info), ! (warn), * (success), $ (url)." }
    });
    return response.text || "";
}

export async function transcribeAudioFile(base64Audio: string, mimeType: string): Promise<string> {
    const ai = getGenAIClient();
    if (!ai) throw new ApiKeyError("No API key available.");
    const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: { parts: [{ inlineData: { mimeType, data: base64Audio } }, { text: "Transcribe audio." }] }
    });
    return response.text || "";
}

export async function* generateAdventureTurnStream(history: StoryTurn[], action: string, genre: string): AsyncGenerator<{ narrative?: string, imagePrompt?: string, choices?: string[], isFinal?: boolean }> {
    const ai = getGenAIClient();
    if (!ai) return;

    const prompt = `You are a Game Master for a ${genre} adventure. 
    History: ${JSON.stringify(history)}
    User Action: ${action}
    
    First, write the narrative for this turn.
    Then, at the very end, provide a JSON block with the imagePrompt and choices.
    
    Format:
    [NARRATIVE]
    (Your story text here)
    
    [DATA]
    {
      "imagePrompt": "...",
      "choices": ["...", "...", "..."]
    }`;

    const responseStream: any = await ai.models.generateContentStream({
        model: 'gemini-3-flash-preview',
        contents: prompt,
    });

    let fullText = "";
    for await (const chunk of responseStream) {
        fullText += chunk.text || "";
        
        // Extract narrative
        const narrativeMatch = fullText.match(/\[NARRATIVE\]([\s\S]*?)(?=\[DATA\]|$)/);
        const narrative = narrativeMatch ? narrativeMatch[1].trim() : "";
        
        yield { narrative };
    }

    // Final extraction
    const narrativeMatch = fullText.match(/\[NARRATIVE\]([\s\S]*?)(?=\[DATA\]|$)/);
    const narrative = narrativeMatch ? narrativeMatch[1].trim() : "";
    
    const finalResponse = await responseStream.response;
    if (!finalResponse) return;
    const dataMatch = finalResponse.text.match(/\[DATA\]([\s\S]*)/);
    let data = { imagePrompt: "", choices: [] };
    if (dataMatch) {
        try {
            data = JSON.parse(cleanJson(dataMatch[1]));
        } catch (e) {
            console.error("Failed to parse adventure data", e);
        }
    }

    yield { narrative, imagePrompt: data.imagePrompt, choices: data.choices, isFinal: true };
}

export async function* generateSocialPostStream(topic: string, platform: string, tone: string): AsyncGenerator<{ content?: string, imagePrompt?: string, isFinal?: boolean }> {
    const ai = getGenAIClient();
    if (!ai) return;

    const prompt = `Create a ${platform} post about ${topic} (${tone}). 
    First, write the post content.
    Then, at the end, provide a JSON block with the imagePrompt.
    
    Format:
    [CONTENT]
    (Your post text here)
    
    [DATA]
    { "imagePrompt": "..." }`;

    const responseStream = await ai.models.generateContentStream({
        model: 'gemini-3-flash-preview',
        contents: prompt,
    });

    let fullText = "";
    for await (const chunk of responseStream) {
        fullText += chunk.text || "";
        const contentMatch = fullText.match(/\[CONTENT\]([\s\S]*?)(?=\[DATA\]|$)/);
        yield { content: contentMatch ? contentMatch[1].trim() : "" };
    }

    const contentMatch = fullText.match(/\[CONTENT\]([\s\S]*?)(?=\[DATA\]|$)/);
    const dataMatch = fullText.match(/\[DATA\]([\s\S]*)/);
    let data = { imagePrompt: "" };
    if (dataMatch) {
        try {
            data = JSON.parse(cleanJson(dataMatch[1]));
        } catch (e) {}
    }

    yield { content: contentMatch ? contentMatch[1].trim() : "", imagePrompt: data.imagePrompt, isFinal: true };
}

export async function optimizePrompt(original: string, strategy: string): Promise<string> {
    const ai = getGenAIClient();
    const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: `Optimize prompt using ${strategy}: "${original}". Raw text only.`
    });
    return response.text || original;
}

export async function* generatePodcastScriptStream(topic: string): AsyncGenerator<{ speaker: string, text: string, isFinal?: boolean }> {
    const ai = getGenAIClient();
    if (!ai) return;

    const prompt = `Podcast script for: ${topic}. 2 hosts (Host 1 and Host 2). 
    Provide the script line by line.
    
    Format:
    Host 1: (text)
    Host 2: (text)
    ...`;

    const responseStream = await ai.models.generateContentStream({
        model: 'gemini-3-flash-preview',
        contents: prompt,
    });

    let fullText = "";
    let lastProcessedIndex = 0;

    for await (const chunk of responseStream) {
        fullText += chunk.text || "";
        
        // Try to extract complete lines
        const lines = fullText.substring(lastProcessedIndex).split('\n');
        for (let i = 0; i < lines.length - 1; i++) {
            const line = lines[i].trim();
            if (line) {
                const match = line.match(/^(Host \d+):\s*(.*)/i);
                if (match) {
                    yield { speaker: match[1], text: match[2] };
                }
            }
            lastProcessedIndex += lines[i].length + 1;
        }
    }

    // Process remaining text
    const remaining = fullText.substring(lastProcessedIndex).trim();
    if (remaining) {
        const match = remaining.match(/^(Host \d+):\s*(.*)/i);
        if (match) {
            yield { speaker: match[1], text: match[2], isFinal: true };
        }
    }
}

export async function generateNews(topic: string): Promise<any> {
    const ai = getGenAIClient();
    if (!ai) return { articles: [] };
    const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: `Search news for: ${topic}. JSON {articles: [{title, summary, source, url, publishedTime}]}.`,
        config: { tools: [{ googleSearch: {} }] }
    });
    return JSON.parse(cleanJson(response.text || '{"articles": []}'));
}

export async function* generateRecipeStream(dish: string): AsyncGenerator<{ recipe?: Partial<Recipe>, isFinal?: boolean }> {
    const ai = getGenAIClient();
    if (!ai) return;

    const prompt = `Recipe for: ${dish}. 
    Provide the recipe in a structured format.
    Return a JSON object with title, description, ingredients (array), instructions (array), calories, time.`;

    const responseStream: any = await ai.models.generateContentStream({
        model: 'gemini-3-flash-preview',
        contents: prompt,
        config: {
            responseMimeType: 'application/json',
            responseSchema: {
                type: Type.OBJECT,
                properties: {
                    title: { type: Type.STRING },
                    description: { type: Type.STRING },
                    ingredients: { type: Type.ARRAY, items: { type: Type.STRING } },
                    instructions: { type: Type.ARRAY, items: { type: Type.STRING } },
                    calories: { type: Type.STRING },
                    time: { type: Type.STRING },
                }
            }
        }
    });

    let fullText = "";
    for await (const chunk of responseStream) {
        fullText += chunk.text || "";
        try {
            // Attempt to parse partial JSON (this is tricky, so we might just yield the raw text if it's not valid yet)
            // For now, let's just yield the accumulated text and let the UI handle it or wait for final.
            // Actually, streaming JSON is hard without a specialized parser.
            // Let's just yield the full text so far.
        } catch (e) {}
    }
    
    const finalResponse = await responseStream.response;
    const recipe = JSON.parse(cleanJson(finalResponse.text || '{}'));
    yield { recipe, isFinal: true };
}

export async function* interpretDreamStream(description: string): AsyncGenerator<string> {
    const ai = getGenAIClient();
    if (!ai) {
        yield "";
        return;
    }
    const responseStream = await ai.models.generateContentStream({
        model: 'gemini-3-flash-preview',
        contents: `Interpret dream: ${description}. Markdown output.`,
        config: { systemInstruction: "Professional interpreter." }
    });

    let fullText = "";
    for await (const chunk of responseStream) {
        fullText += chunk.text || "";
        yield fullText;
    }
}

export async function interpretDream(description: string): Promise<string> {
    const ai = getGenAIClient();
    if (!ai) return "";
    const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: `Interpret dream: ${description}. Markdown output.`,
        config: { systemInstruction: "Professional interpreter." }
    });
    return response.text || "";
}