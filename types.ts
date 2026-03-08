
import React from 'react';

// Updated Tab type
export type Tab = 'all-in-one' | 'chat' | 'image' | 'video' | 'live' | 'tts' | 'general' | 'transcribe' | '3d' | 'analyze' | 'thinking' | 'quick-response' | 'study' | 'code' | 'build' | 'device' | 'speech-text' | 'voice-changer' | 'adventure' | 'social' | 'prompt' | 'podcast' | 'canvas' | 'comparator' | 'quiz' | 'animate' | 'translate' | 'news' | 'recipe' | 'dream';

export interface Project {
  id: string;
  name: string;
  icon: string;
}

// Base for all session types
interface BaseSession {
  id:string;
  title: string;
  timestamp: number;
  icon?: string;
  projectId?: string;
  isLocked?: boolean;
  password?: string;
}

// Attachment type for Chat
export interface Attachment {
  name: string;
  mimeType: string;
  data: string; // base64 encoded string
}

export interface TokenUsage {
    promptTokens: number;
    responseTokens: number;
    totalTokens: number;
}

// Chat
export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  attachments?: Attachment[];
  groundingMetadata?: any; // For Google Search & Maps grounding results
  usage?: TokenUsage;
}

export interface ChatSession extends BaseSession {
  messages: ChatMessage[];
}

// Image (formerly Studio)
export type ImageStatus = 'IDLE' | 'GENERATING' | 'EDITING' | 'UPLOADING' | 'SUCCESS' | 'ERROR';

export interface ImageSession extends BaseSession {
  prompt: string;
  imageUrl: string | null; // Keep for backward compatibility or primary display
  generatedImages?: string[]; // New: Array for multi-image generation
  referenceImageUrl?: string | null; // URL for reference image used in generation
  aspectRatio?: string; // e.g., '1:1', '16:9'
  status?: ImageStatus;
  
  // New Configuration Fields
  selectedModel?: 'gemini-2.5-flash-image' | 'imagen-4.0-generate-001';
  numberOfImages?: number;
  resolution?: '1K' | '2K' | '4K';
  useSearch?: boolean;
}

// Video
export type VideoStatus = 'IDLE' | 'UPLOADING' | 'GENERATING' | 'SUCCESS' | 'ERROR';

export interface VideoGeneration extends BaseSession {
  prompt: string;
  sourceImageUrl: string | null;
  videoUrl: string | null;
  status: VideoStatus;
}

// 3D
export type ThreeDStatus = 'IDLE' | 'GENERATING' | 'SUCCESS' | 'ERROR';
export type ThreeDMode = 'reference-sheet' | 'interactive-scene';

export interface ThreeDSession extends BaseSession {
  prompt: string;
  mode: ThreeDMode;
  resultUrl: string | null; // Can be an image URL (sheet) or a Blob URL (html scene)
  code?: string; // For the interactive scene mode
  status: ThreeDStatus;
}

// Live
export interface LiveMessage {
  role: 'user' | 'assistant';
  content: string;
  groundingMetadata?: any;
}

export interface LiveSession extends BaseSession {
  messages: LiveMessage[];
  mode?: 'assistant' | 'translator';
  sourceLang?: string;
  targetLang?: string;
}

// TTS
export interface TtsSession extends BaseSession {
  mode?: 'single' | 'multi';
  text: string;
  voice: VoiceOption;
  tone?: string; // Tone for single speaker e.g. "Happy", "Sad"
  dialogue?: { speaker: 'A' | 'B'; text: string }[]; // Dialogue for multi-speaker
  speakers?: { // Config for multi-speaker
      A: { name: string; voice: VoiceOption };
      B: { name: string; voice: VoiceOption };
  };
  audioUrl: string | null;
  status: 'IDLE' | 'GENERATING' | 'SUCCESS' | 'ERROR';
}

// Voice Changer (Voice Cloning)
export interface VoiceChangerSession extends BaseSession {
    text: string;
    sampleAudioUrl: string | null;
    generatedAudioUrl: string | null;
    detectedProfile?: {
        gender: string;
        pitch: string;
        speed: string;
        emotion: string;
        accent: string;
        texture: string;
    };
    status: 'IDLE' | 'UPLOADING' | 'GENERATING' | 'SUCCESS' | 'ERROR';
}

// Speech to Text (File Transcription)
export interface SpeechToTextSession extends BaseSession {
    audioUrl: string | null;
    transcript: string;
    status: 'IDLE' | 'UPLOADING' | 'PROCESSING' | 'SUCCESS' | 'ERROR';
}

// General
export interface GeneralSession extends BaseSession {
  // This session type is for history tracking; view state is managed within the component.
}

// Transcribe (Live)
export interface TranscribeSession extends BaseSession {
    transcript: string;
    status: 'IDLE' | 'RECORDING' | 'PROCESSING' | 'SUCCESS' | 'ERROR';
}

// Analyze
export interface AnalyzeSession extends BaseSession {
  inputText: string;
  attachments: Attachment[];
  analysisResult: string | null;
  status: 'IDLE' | 'ANALYZING' | 'SUCCESS' | 'ERROR';
}

// Study
export interface StudySession extends BaseSession {
  studyMaterial: string;
  messages: ChatMessage[];
  status: 'IDLE' | 'READY' | 'ERROR';
}

// Device Controller
export interface DeviceLog {
    id: string;
    type: 'info' | 'success' | 'warning' | 'error' | 'action';
    message: string;
    timestamp: number;
}

export interface DeviceSession extends BaseSession {
    logs: DeviceLog[];
    status: 'IDLE' | 'EXECUTING';
}

// Thinking Mode (uses ChatSession structure)
export interface ThinkingSession extends ChatSession {}

// Quick Response Mode (uses ChatSession structure)
export interface QuickResponseSession extends ChatSession {}

// Code Mode (uses ChatSession structure)
export interface CodeSession extends ChatSession {}

// Build Mode
export interface VirtualFile {
    name: string;
    content: string;
    language: string;
}

export interface BuildStep {
    id: string;
    type: 'thought' | 'file' | 'shell' | 'message' | 'error';
    content: string;
    filename?: string;
}

export interface BuildSession extends BaseSession {
    files: VirtualFile[];
    steps: BuildStep[];
    currentPreviewUrl: string | null;
    status: 'IDLE' | 'BUILDING';
    
    // New Configuration Fields
    systemInstruction?: string;
    model?: string;
    temperature?: number;
    topP?: number;
    topK?: number;
    thinkingBudget?: number;
    useSearch?: boolean;
}

// Adventure Mode
export interface StoryTurn {
    id: string;
    narrative: string;
    imagePrompt: string;
    imageUrl?: string;
    choices: string[];
    userChoice?: string;
}

export interface AdventureSession extends BaseSession {
    genre: string;
    turns: StoryTurn[];
    status: 'IDLE' | 'GENERATING';
}

// Social Mode
export interface SocialSession extends BaseSession {
    topic: string;
    platform: 'twitter' | 'linkedin' | 'instagram';
    tone: string;
    generatedContent: string;
    generatedImageUrl: string | null;
    status: 'IDLE' | 'GENERATING';
}

// Prompt Optimizer Mode
export interface PromptSession extends BaseSession {
    originalPrompt: string;
    optimizedPrompt: string;
    strategy: 'creative' | 'concise' | 'detailed' | 'persona';
    status: 'IDLE' | 'GENERATING';
}

// Podcast Mode
export interface PodcastSession extends BaseSession {
    topic: string;
    script: { speaker: 'Host 1' | 'Host 2'; text: string }[];
    audioUrl: string | null;
    status: 'IDLE' | 'GENERATING_SCRIPT' | 'GENERATING_AUDIO' | 'SUCCESS' | 'ERROR';
}

// Canvas Mode
export interface CanvasSession extends BaseSession {
    canvasData: string | null; // base64 data URL
    status: 'IDLE' | 'SAVING';
}

// Animate Mode
export interface AnimateSession extends BaseSession {
    frames: string[]; // Array of base64 image data
    fps: number;
    onionSkin: boolean;
    status: 'IDLE' | 'GENERATING';
}

// Comparator Mode
export interface ComparatorSession extends BaseSession {
    turns: {
        id: string;
        userMessage: string;
        modelLeftResponse: string;
        modelRightResponse: string;
        usageLeft?: TokenUsage;
        usageRight?: TokenUsage;
    }[];
    modelLeft: string;
    modelRight: string;
    status: 'IDLE' | 'GENERATING';
}

// Quiz Mode
export interface QuizQuestion {
    question: string;
    options: string[];
    correctAnswerIndex: number; // 0-3
    explanation: string;
}

export interface QuizSession extends BaseSession {
    topic: string;
    difficulty: 'Easy' | 'Medium' | 'Hard' | 'Expert';
    questions: QuizQuestion[];
    userAnswers: number[]; // index of user choice per question
    currentQuestionIndex: number;
    score: number;
    status: 'IDLE' | 'GENERATING' | 'ACTIVE' | 'FINISHED';
}

// Translate Mode
export interface TranslateSession extends BaseSession {
    sourceText: string;
    translatedText: string;
    sourceLang: string;
    targetLang: string;
    status: 'IDLE' | 'TRANSLATING' | 'SUCCESS' | 'ERROR';
}

// News Mode
export interface Article {
    title: string;
    summary: string;
    source: string;
    url: string;
    publishedTime?: string;
}

export interface NewsSession extends BaseSession {
    topic: string;
    articles: Article[];
    status: 'IDLE' | 'SEARCHING' | 'SUCCESS' | 'ERROR';
}

// Recipe Mode
export interface Recipe {
    title: string;
    description: string;
    ingredients: string[];
    instructions: string[];
    calories?: string;
    time?: string;
}

export interface RecipeSession extends BaseSession {
    dish: string;
    recipe: Recipe | null;
    imageUrl: string | null;
    status: 'IDLE' | 'GENERATING' | 'SUCCESS' | 'ERROR';
}

// Dream Mode
export interface DreamSession extends BaseSession {
    description: string;
    interpretation: string;
    imageUrl: string | null;
    status: 'IDLE' | 'INTERPRETING' | 'SUCCESS' | 'ERROR';
}

// All-in-One
export interface AllInOneMessage {
  id: string;
  role: 'user' | 'assistant';
  timestamp: number;
  content: string; // The user's text prompt or AI's text response
  attachments?: Attachment[]; // For user uploads
  
  // Assistant-specific payload
  resultType?: 'image' | 'video' | 'code' | 'tts' | 'transcription' | 'chat';
  imageUrl?: string;
  videoUrl?: string;
  audioUrl?: string;
  groundingMetadata?: any;
  progressMessage?: string;
  usage?: TokenUsage;
}

export interface AllInOneSession extends BaseSession {
  messages: AllInOneMessage[];
}

// Settings
// Valid voice names for gemini-2.5-flash-preview-tts
// Grouped by perceived gender for user convenience. The model itself is multilingual.

// English Voices (as requested by user)
export const EnglishMaleVoices = ['Zephyr', 'Puck', 'Charon', 'Fenrir'] as const;
export const EnglishFemaleVoices = ['Kore', 'Umbriel', 'Leda', 'Erinome'] as const;

// Hindi Voices (as requested by user - these are just different voice personas)
export const HindiMaleVoices = ['Achernar', 'Algenib', 'Enceladus', 'Orus'] as const;
export const HindiFemaleVoices = ['Aoede', 'Autonoe', 'Callirrhoe', 'Despina'] as const;


export const AllVoices = [...EnglishMaleVoices, ...EnglishFemaleVoices, ...HindiMaleVoices, ...HindiFemaleVoices] as const;
export type VoiceOption = typeof AllVoices[number];

export type ThemeMode = 'manual' | 'ai-refined' | 'rgb';
export type ElementColorMode = 'default' | 'manual' | 'rgb';
export type BackgroundMode = 'default' | 'manual-solid' | 'manual-gradient' | 'ai-generated' | 'rgb';
export type LogoDesign = 'style-2' | 'style-3' | 'style-4' | 'style-5' | 'style-6' | 'style-7' | 'style-8' | 'style-9' | 'style-10' | 'style-11' | 'style-12' | 'style-13' | 'style-14' | 'style-15' | 'style-16' | 'style-17' | 'style-18' | 'style-19' | 'custom-ai' | 'og-style';

export interface CustomTheme {
    mode: ThemeMode;
    from: string;
    via: string;
    to: string;
}

export interface Persona {
    id: string;
    name: string;
    instruction: string;
}

export interface AppSettings {
  systemInstruction: string;
  ttsVoice: VoiceOption;
  userName: string;
  userAvatar?: string; // Base64
  language: string;
  
  // AI Model Parameters
  temperature: number; // Range: 0.0 to 1.0
  responseLength: 'short' | 'medium' | 'long' | 'extreme';
  thinkingBudget: number; // For Gemini 2.5 thinking models
  topK: number;
  topP: number;
  safetySettings: 'block_none' | 'block_few' | 'block_some' | 'block_most';
  
  theme: 'light' | 'dark' | 'custom';
  customBaseColor?: string; // For "custom" theme mode
  
  // Theme Overhaul (Gradients/Borders)
  customTheme: CustomTheme; 
  
  // Customization Specifics
  textColorMode: ElementColorMode;
  customTextTheme?: CustomTheme;
  
  iconColorMode: ElementColorMode;
  customIconTheme?: CustomTheme;

  // Background Customization
  backgroundMode: BackgroundMode;
  customBackground?: string; // Hex color for solid
  customBackgroundGradient?: { from: string; via: string; to: string }; // For gradients

  // Branding
  appName: string;
  logoStyle: 'default' | 'monochrome' | 'custom' | 'rgb';
  logoDesign: LogoDesign;
  customLogoSVG?: string; // AI Generated Path
  customLogoTheme?: { from: string; via: string; to: string };
  
  // Appearance & Font
  fontFamily: string;
  fontSize: number; // Scale factor, e.g., 14px (base)
  displayDensity: number; // Scale factor for padding
  appearance?: {
      lightTintColor: string;
      darkTintColor: string;
  };

  // Context Settings
  searchRegion: string;
  dateFormat: 'DD/MM/YYYY' | 'MM/DD/YYYY';
  includeTime: boolean;
  
  // Authentication
  isOwner?: boolean;

  personas: Persona[];
}

// Centralize global type definitions to avoid conflicts.
declare global {
  interface Window {
    marked: any;
    hljs: any;
    aistudio: {
      hasSelectedApiKey: () => Promise<boolean>;
      openSelectKey: () => Promise<void>;
    };
  }
}

declare namespace JSX {
  interface IntrinsicElements {
    'model-viewer': React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement> & {
      src: string;
      alt: string;
      'camera-controls'?: boolean;
      'auto-rotate'?: boolean;
      'shadow-intensity'?: string;
      style?: React.CSSProperties;
    }, HTMLElement>;
  }
}
