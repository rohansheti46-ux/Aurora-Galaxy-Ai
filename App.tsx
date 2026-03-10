
import React, { useState, useMemo, useEffect, useRef } from 'react';
import ReactDOM from 'react-dom/client';
import { Analytics } from "@vercel/analytics/react";
import type { Tab, ChatSession, ImageSession, VideoGeneration, LiveSession, TtsSession, GeneralSession, TranscribeSession, ThreeDSession, AppSettings, Project, AllInOneSession, AnalyzeSession, ThinkingSession, QuickResponseSession, StudySession, CodeSession, BuildSession, DeviceSession, SpeechToTextSession, VoiceChangerSession, AdventureSession, SocialSession, PromptSession, PodcastSession, CanvasSession, ComparatorSession, QuizSession, AnimateSession, TranslateSession, NewsSession, RecipeSession, DreamSession } from './types';
import { useLocalStorage } from './hooks/useLocalStorage';
import { PlusIcon } from './components/icons/PlusIcon';
import { useAuth } from './context/AuthContext';
import LoginView from './components/LoginView';
import Header from './components/Header';
import Sidebar from './components/Sidebar';
import ChatView from './components/ChatView';
import StudioView from './components/StudioView';
import VideoView from './components/VideoView';
import LiveView from './components/LiveView';
import TtsView from './components/TtsView';
import GeneralView from './components/GeneralView';
import TranscribeView from './components/TranscribeView';
import SettingsModal from './components/SettingsModal';
import ProjectManager from './components/ProjectManager';
import AllInOneView from './components/AllInOneView';
import AnalyzeView from './components/AnalyzeView';
import ThreeDView from './components/ThreeDView';
import StudyView from './components/StudyView';
import CodeView from './components/CodeView';
import BuildView from './components/BuildView';
import ControllerView from './components/ControllerView';
import SpeechToTextView from './components/SpeechToTextView';
import VoiceChangerView from './components/VoiceChangerView';
import AdventureView from './components/AdventureView';
import SocialView from './components/SocialView';
import PromptView from './components/PromptView';
import PodcastView from './components/PodcastView';
import CanvasView from './components/CanvasView';
import ComparatorView from './components/ComparatorView';
import QuizView from './components/QuizView';
import AnimateView from './components/AnimateView';
import TranslateView from './components/TranslateView';
import NewsView from './components/NewsView';
import RecipeView from './components/RecipeView';
import DreamView from './components/DreamView';
import Lightbox from './components/Lightbox';

const DEFAULT_SYSTEM_INSTRUCTION = ``;

function getContrastColor(hex: string): string {
    if (!hex) return '#000000';
    hex = hex.replace('#', '');
    const r = parseInt(hex.substring(0, 2), 16);
    const g = parseInt(hex.substring(2, 4), 16);
    const b = parseInt(hex.substring(4, 6), 16);
    const yiq = ((r * 299) + (g * 587) + (b * 114)) / 1000;
    return yiq >= 128 ? '#000000' : '#ffffff';
}

const App: React.FC = () => {
  const { user, loading: authLoading } = useAuth();
  const [activeTab, setActiveTab] = useState<Tab>('all-in-one');
  const [isSidebarOpen, setSidebarOpen] = useState(false);
  const [isSettingsOpen, setSettingsOpen] = useState(false);
  const [isProjectManagerOpen, setProjectManagerOpen] = useState(false);
  
  const [toast, setToast] = useState<{ message: string; visible: boolean } | null>(null);
  const mainContentRef = useRef<HTMLElement>(null);
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);
  
  const [transferData, setTransferData] = useState<{ target: Tab, text: string } | null>(null);

  const showToast = (message: string) => {
    setToast({ message, visible: true });
    setTimeout(() => {
      setToast(prev => (prev ? { ...prev, visible: false } : null));
    }, 2000);
    setTimeout(() => {
      setToast(null);
    }, 2300);
  };

  useEffect(() => {
      const handleKeyDown = (e: KeyboardEvent) => {
          if (e.ctrlKey && e.key === '/') {
              e.preventDefault();
              setSettingsOpen(prev => !prev);
          }
      };
      window.addEventListener('keydown', handleKeyDown);
      return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
      const handleImageClick = (e: MouseEvent) => {
          const target = e.target as HTMLElement;
          if (target.tagName === 'IMG' && !target.closest('button') && !target.closest('.no-lightbox')) {
              const src = (target as HTMLImageElement).src;
              if (src && !src.includes('w3.org')) { 
                  setLightboxImage(src);
              }
          }
      };
      document.addEventListener('click', handleImageClick);
      return () => document.removeEventListener('click', handleImageClick);
  }, []);

  useEffect(() => {
    if (window.marked && (window as any).hljs) {
      const hljs = (window as any).hljs;
      window.marked.setOptions({
        highlight: (code: string, lang: string) => {
          const language = hljs.getLanguage(lang) ? lang : 'plaintext';
          return hljs.highlight(code, { language }).value;
        },
        langPrefix: 'hljs language-',
      });
    }
  }, []);

  const [settings, setSettings] = useLocalStorage<AppSettings>('aurora-settings', {
    systemInstruction: DEFAULT_SYSTEM_INSTRUCTION,
    ttsVoice: 'Kore', 
    userName: '',
    language: 'English',
    temperature: 0.7,
    responseLength: 'medium',
    theme: 'dark',
    thinkingBudget: 0,
    topK: 40,
    topP: 0.95,
    safetySettings: 'block_few',
    personas: [],
    appName: 'Aurora AI',
    logoStyle: 'default',
    logoDesign: 'og-style',
    customLogoSVG: '',
    customTheme: { mode: 'manual', from: '#4f46e5', via: '#818cf8', to: '#c084fc' },
    textColorMode: 'default',
    iconColorMode: 'default',
    backgroundMode: 'default',
    fontFamily: 'Inter',
    fontSize: 14,
    displayDensity: 1,
    appearance: { lightTintColor: '#000000', darkTintColor: '#ffffff' },
    searchRegion: 'US',
    dateFormat: 'DD/MM/YYYY',
    includeTime: true,
    isOwner: false
  });

  useEffect(() => {
      const linkId = 'dynamic-font-loader';
      let link = document.getElementById(linkId) as HTMLLinkElement;
      if (!link) {
          link = document.createElement('link');
          link.id = linkId;
          link.rel = 'stylesheet';
          document.head.appendChild(link);
      }
      const fontName = (settings.fontFamily || 'Inter').replace(/\s+/g, '+');
      link.href = `https://fonts.googleapis.com/css2?family=${fontName}:wght@300;400;500;600;700&display=swap`;
      
      document.body.style.fontFamily = `'${settings.fontFamily || 'Inter'}', sans-serif`;
      document.documentElement.style.fontSize = `${settings.fontSize || 14}px`;
      
      document.documentElement.style.setProperty('--display-density', `${settings.displayDensity || 1}`);
  }, [settings.fontFamily, settings.fontSize, settings.displayDensity]);

  useEffect(() => {
    if (settings.theme === 'custom' && settings.customBaseColor) {
        const contrast = getContrastColor(settings.customBaseColor);
        if (contrast === '#ffffff') {
            document.documentElement.classList.add('dark');
        } else {
            document.documentElement.classList.remove('dark');
        }
    } else if (settings.theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    if (settings.appName) {
        document.title = settings.appName;
    }
  }, [settings.theme, settings.appName, settings.customBaseColor]);

  const computedSettings = useMemo(() => {
      let instruction = settings.systemInstruction || '';
      
      // Time Context
      if (settings.includeTime) {
          const now = new Date();
          const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
          const dateStr = now.toLocaleDateString(); 
          const timeContext = `\n[System Time: ${dateStr} ${timeStr}]`;
          if (!instruction.includes('[System Time:')) {
              instruction += timeContext;
          }
      }

      // Response Length Instruction
      if (settings.responseLength === 'short') {
          instruction += "\n\nCRITICAL: Keep your response concise, short, and to the point. Avoid fluff.";
      } else if (settings.responseLength === 'long') {
          instruction += "\n\nProvide a detailed, comprehensive, and in-depth response.";
      } else if (settings.responseLength === 'extreme') {
          instruction += "\n\nCRITICAL: EXTREME VERBOSITY MODE. You must provide the most exhaustive, comprehensive, and longest response possible. Expand on every nuance, provide technical deep-dives, historical context, multiple detailed examples, and thorough analysis for every point mentioned. Do not summarize or keep things brief. Aim for the absolute maximum token limit of your output. Be encyclopedic and leave no stone unturned.";
      }

      return {
          ...settings,
          systemInstruction: instruction
      };
  }, [settings, settings.includeTime, settings.responseLength]); 

  const getThemeBackground = () => {
      if (settings.theme === 'custom') return '';
      if (settings.theme === 'light') return 'bg-white';
      return 'bg-black'; 
  };

  const mainContentStyle = useMemo(() => {
      if (settings.backgroundMode === 'manual-solid' && settings.customBackground) {
          return { backgroundColor: settings.customBackground };
      }
      const isRgbMode = settings.backgroundMode === 'rgb' || (settings.backgroundMode === 'default' && settings.customTheme?.mode === 'rgb');
      if (isRgbMode) {
          return {
              backgroundImage: 'linear-gradient(45deg, #ff0000, #ff7300, #fffb00, #48ff00, #00ffd5, #002bff, #7a00ff, #ff00c8, #ff0000)',
              backgroundSize: '400% 400%',
              animation: 'rgb-flow-bg 10s ease infinite'
          };
      }
      if ((settings.backgroundMode === 'manual-gradient' || settings.backgroundMode === 'ai-generated') && settings.customBackgroundGradient) {
          return { 
              backgroundImage: `linear-gradient(135deg, ${settings.customBackgroundGradient.from}, ${settings.customBackgroundGradient.via}, ${settings.customBackgroundGradient.to})`,
              backgroundSize: 'cover',
              backgroundPosition: 'center',
              backgroundAttachment: 'fixed'
          };
      }
      if (settings.theme === 'custom' && settings.customBaseColor) {
          return { backgroundColor: settings.customBaseColor };
      }
      return {};
  }, [settings.backgroundMode, settings.customBackground, settings.customBackgroundGradient, settings.theme, settings.customTheme, settings.customBaseColor]);

  const [chatHistory, setChatHistory] = useLocalStorage<ChatSession[]>('aurora-chat-history', []);
  const [imageHistory, setImageHistory] = useLocalStorage<ImageSession[]>('aurora-image-history', []);
  const [videoHistory, setVideoHistory] = useLocalStorage<VideoGeneration[]>('aurora-video-history', []);
  const [threeDHistory, setThreeDHistory] = useLocalStorage<ThreeDSession[]>('aurora-3d-history', []);
  const [liveHistory, setLiveHistory] = useLocalStorage<LiveSession[]>('aurora-live-history', []);
  const [ttsHistory, setTtsHistory] = useLocalStorage<TtsSession[]>('aurora-tts-history', []);
  const [generalHistory, setGeneralHistory] = useLocalStorage<GeneralSession[]>('aurora-general-history', []);
  const [transcribeHistory, setTranscribeHistory] = useLocalStorage<TranscribeSession[]>('aurora-transcribe-history', []);
  const [allInOneHistory, setAllInOneHistory] = useLocalStorage<AllInOneSession[]>('aurora-all-in-one-history', []);
  const [analyzeHistory, setAnalyzeHistory] = useLocalStorage<AnalyzeSession[]>('aurora-analyze-history', []);
  const [studyHistory, setStudyHistory] = useLocalStorage<StudySession[]>('aurora-study-history', []);
  const [thinkingHistory, setThinkingHistory] = useLocalStorage<ThinkingSession[]>('aurora-thinking-history', []);
  const [quickResponseHistory, setQuickResponseHistory] = useLocalStorage<QuickResponseSession[]>('aurora-quick-response-history', []);
  const [codeHistory, setCodeHistory] = useLocalStorage<CodeSession[]>('aurora-code-history', []);
  const [buildHistory, setBuildHistory] = useLocalStorage<BuildSession[]>('aurora-build-history', []);
  const [deviceHistory, setDeviceHistory] = useLocalStorage<DeviceSession[]>('aurora-device-history', []);
  const [speechToTextHistory, setSpeechToTextHistory] = useLocalStorage<SpeechToTextSession[]>('aurora-stt-history', []);
  const [voiceChangerHistory, setVoiceChangerHistory] = useLocalStorage<VoiceChangerSession[]>('aurora-voice-changer-history', []);
  const [adventureHistory, setAdventureHistory] = useLocalStorage<AdventureSession[]>('aurora-adventure-history', []);
  const [socialHistory, setSocialHistory] = useLocalStorage<SocialSession[]>('aurora-social-history', []);
  const [promptHistory, setPromptHistory] = useLocalStorage<PromptSession[]>('aurora-prompt-history', []);
  const [podcastHistory, setPodcastHistory] = useLocalStorage<PodcastSession[]>('aurora-podcast-history', []);
  const [canvasHistory, setCanvasHistory] = useLocalStorage<CanvasSession[]>('aurora-canvas-history', []);
  const [comparatorHistory, setComparatorHistory] = useLocalStorage<ComparatorSession[]>('aurora-comparator-history', []);
  const [quizHistory, setQuizHistory] = useLocalStorage<QuizSession[]>('aurora-quiz-history', []);
  const [animateHistory, setAnimateHistory] = useLocalStorage<AnimateSession[]>('aurora-animate-history', []);
  const [translateHistory, setTranslateHistory] = useLocalStorage<TranslateSession[]>('aurora-translate-history', []);
  const [newsHistory, setNewsHistory] = useLocalStorage<NewsSession[]>('aurora-news-history', []);
  const [recipeHistory, setRecipeHistory] = useLocalStorage<RecipeSession[]>('aurora-recipe-history', []);
  const [dreamHistory, setDreamHistory] = useLocalStorage<DreamSession[]>('aurora-dream-history', []); 
  const [projects, setProjects] = useLocalStorage<Project[]>('aurora-projects', []);

  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [activeImageId, setActiveImageId] = useState<string | null>(null);
  const [activeVideoId, setActiveVideoId] = useState<string | null>(null);
  const [activeThreeDId, setActiveThreeDId] = useState<string | null>(null);
  const [activeLiveId, setActiveLiveId] = useState<string | null>(null);
  const [activeTtsId, setActiveTtsId] = useState<string | null>(null);
  const [activeGeneralId, setActiveGeneralId] = useState<string | null>(null);
  const [activeTranscribeId, setActiveTranscribeId] = useState<string | null>(null);
  const [activeAllInOneId, setActiveAllInOneId] = useState<string | null>(null);
  const [activeAnalyzeId, setActiveAnalyzeId] = useState<string | null>(null);
  const [activeStudyId, setActiveStudyId] = useState<string | null>(null);
  const [activeThinkingId, setActiveThinkingId] = useState<string | null>(null);
  const [activeQuickResponseId, setActiveQuickResponseId] = useState<string | null>(null);
  const [activeCodeId, setActiveCodeId] = useState<string | null>(null);
  const [activeBuildId, setActiveBuildId] = useState<string | null>(null);
  const [activeDeviceId, setActiveDeviceId] = useState<string | null>(null);
  const [activeSpeechToTextId, setActiveSpeechToTextId] = useState<string | null>(null);
  const [activeVoiceChangerId, setActiveVoiceChangerId] = useState<string | null>(null);
  const [activeAdventureId, setActiveAdventureId] = useState<string | null>(null);
  const [activeSocialId, setActiveSocialId] = useState<string | null>(null);
  const [activePromptId, setActivePromptId] = useState<string | null>(null);
  const [activePodcastId, setActivePodcastId] = useState<string | null>(null);
  const [activeCanvasId, setActiveCanvasId] = useState<string | null>(null);
  const [activeComparatorId, setActiveComparatorId] = useState<string | null>(null);
  const [activeQuizId, setActiveQuizId] = useState<string | null>(null);
  const [activeAnimateId, setActiveAnimateId] = useState<string | null>(null);
  const [activeTranslateId, setActiveTranslateId] = useState<string | null>(null);
  const [activeNewsId, setActiveNewsId] = useState<string | null>(null);
  const [activeRecipeId, setActiveRecipeId] = useState<string | null>(null);
  const [activeDreamId, setActiveDreamId] = useState<string | null>(null); 
  
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null); 

  const activeSessionMap = {
    'all-in-one': { history: allInOneHistory, activeId: activeAllInOneId, updateFn: setAllInOneHistory },
    chat: { history: chatHistory, activeId: activeChatId, updateFn: setChatHistory },
    image: { history: imageHistory, activeId: activeImageId, updateFn: setImageHistory },
    video: { history: videoHistory, activeId: activeVideoId, updateFn: setVideoHistory },
    '3d': { history: threeDHistory, activeId: activeThreeDId, updateFn: setThreeDHistory },
    live: { history: liveHistory, activeId: activeLiveId, updateFn: setLiveHistory },
    tts: { history: ttsHistory, activeId: activeTtsId, updateFn: setTtsHistory },
    general: { history: generalHistory, activeId: activeGeneralId, updateFn: setGeneralHistory },
    transcribe: { history: transcribeHistory, activeId: activeTranscribeId, updateFn: setTranscribeHistory },
    analyze: { history: analyzeHistory, activeId: activeAnalyzeId, updateFn: setAnalyzeHistory },
    study: { history: studyHistory, activeId: activeStudyId, updateFn: setStudyHistory },
    code: { history: codeHistory, activeId: activeCodeId, updateFn: setCodeHistory },
    thinking: { history: thinkingHistory, activeId: activeThinkingId, updateFn: setThinkingHistory },
    'quick-response': { history: quickResponseHistory, activeId: activeQuickResponseId, updateFn: setQuickResponseHistory },
    build: { history: buildHistory, activeId: activeBuildId, updateFn: setBuildHistory },
    device: { history: deviceHistory, activeId: activeDeviceId, updateFn: setDeviceHistory },
    'speech-text': { history: speechToTextHistory, activeId: activeSpeechToTextId, updateFn: setSpeechToTextHistory },
    'voice-changer': { history: voiceChangerHistory, activeId: activeVoiceChangerId, updateFn: setVoiceChangerHistory },
    adventure: { history: adventureHistory, activeId: activeAdventureId, updateFn: setAdventureHistory },
    social: { history: socialHistory, activeId: activeSocialId, updateFn: setSocialHistory },
    prompt: { history: promptHistory, activeId: activePromptId, updateFn: setPromptHistory },
    podcast: { history: podcastHistory, activeId: activePodcastId, updateFn: setPodcastHistory },
    canvas: { history: canvasHistory, activeId: activeCanvasId, updateFn: setCanvasHistory },
    comparator: { history: comparatorHistory, activeId: activeComparatorId, updateFn: setComparatorHistory },
    quiz: { history: quizHistory, activeId: activeQuizId, updateFn: setQuizHistory },
    animate: { history: animateHistory, activeId: activeAnimateId, updateFn: setAnimateHistory },
    translate: { history: translateHistory, activeId: activeTranslateId, updateFn: setTranslateHistory },
    news: { history: newsHistory, activeId: activeNewsId, updateFn: setNewsHistory },
    recipe: { history: recipeHistory, activeId: activeRecipeId, updateFn: setRecipeHistory },
    dream: { history: dreamHistory, activeId: activeDreamId, updateFn: setDreamHistory },
  };

  const activeHistory = useMemo(() => {
    const sessionConfig = (activeSessionMap as any)[activeTab];
    if (!sessionConfig) return [];
    const { history } = sessionConfig;
    if (activeProjectId) return history.filter((item: any) => item.projectId === activeProjectId);
    return history;
  }, [activeTab, activeProjectId, chatHistory, imageHistory, videoHistory, liveHistory, ttsHistory, generalHistory, transcribeHistory, threeDHistory, allInOneHistory, analyzeHistory, studyHistory, codeHistory, thinkingHistory, quickResponseHistory, buildHistory, deviceHistory, speechToTextHistory, voiceChangerHistory, adventureHistory, socialHistory, promptHistory, podcastHistory, canvasHistory, comparatorHistory, quizHistory, animateHistory, translateHistory, newsHistory, recipeHistory, dreamHistory]);

  const activeSession = useMemo(() => {
    const map: any = {
        'all-in-one': [allInOneHistory, activeAllInOneId],
        'chat': [chatHistory, activeChatId],
        'image': [imageHistory, activeImageId],
        'video': [videoHistory, activeVideoId],
        '3d': [threeDHistory, activeThreeDId],
        'live': [liveHistory, activeLiveId],
        'tts': [ttsHistory, activeTtsId],
        'general': [generalHistory, activeGeneralId],
        'transcribe': [transcribeHistory, activeTranscribeId],
        'analyze': [analyzeHistory, activeAnalyzeId],
        'study': [studyHistory, activeStudyId],
        'code': [codeHistory, activeCodeId],
        'thinking': [thinkingHistory, activeThinkingId],
        'quick-response': [quickResponseHistory, activeQuickResponseId],
        'build': [buildHistory, activeBuildId],
        'device': [deviceHistory, activeDeviceId],
        'speech-text': [speechToTextHistory, activeSpeechToTextId],
        'voice-changer': [voiceChangerHistory, activeVoiceChangerId],
        'adventure': [adventureHistory, activeAdventureId],
        'social': [socialHistory, activeSocialId],
        'prompt': [promptHistory, activePromptId],
        'podcast': [podcastHistory, activePodcastId],
        'canvas': [canvasHistory, activeCanvasId],
        'comparator': [comparatorHistory, activeComparatorId],
        'quiz': [quizHistory, activeQuizId],
        'animate': [animateHistory, activeAnimateId],
        'translate': [translateHistory, activeTranslateId],
        'news': [newsHistory, activeNewsId],
        'recipe': [recipeHistory, activeRecipeId],
        'dream': [dreamHistory, activeDreamId],
    };
    const target = map[activeTab];
    if(target) return target[0].find((s: any) => s.id === target[1]);
    return undefined;
  }, [activeTab, chatHistory, imageHistory, videoHistory, liveHistory, ttsHistory, generalHistory, transcribeHistory, threeDHistory, allInOneHistory, analyzeHistory, studyHistory, codeHistory, thinkingHistory, quickResponseHistory, buildHistory, deviceHistory, speechToTextHistory, voiceChangerHistory, adventureHistory, socialHistory, promptHistory, podcastHistory, canvasHistory, comparatorHistory, quizHistory, animateHistory, translateHistory, newsHistory, recipeHistory, dreamHistory, activeChatId, activeImageId, activeVideoId, activeLiveId, activeTtsId, activeGeneralId, activeTranscribeId, activeThreeDId, activeAllInOneId, activeAnalyzeId, activeStudyId, activeCodeId, activeThinkingId, activeQuickResponseId, activeBuildId, activeDeviceId, activeSpeechToTextId, activeVoiceChangerId, activeAdventureId, activeSocialId, activePromptId, activePodcastId, activeCanvasId, activeComparatorId, activeQuizId, activeAnimateId, activeTranslateId, activeNewsId, activeRecipeId, activeDreamId]);

  const createNewSession = (tab: Tab, initialData?: any) => {
    const newId = `${Date.now()}-${Math.random()}`;
    const newSessionBase = { 
        id: newId, 
        timestamp: Date.now(), 
        icon: '💬', 
        projectId: activeProjectId || undefined,
        isLocked: false 
    };

    const updates: any = {
        'all-in-one': { fn: setAllInOneHistory, val: { ...newSessionBase, icon: '🌟', title: 'New Session', messages: initialData?.messages || [] }, activeFn: setActiveAllInOneId },
        'chat': { fn: setChatHistory, val: { ...newSessionBase, title: 'New Chat', messages: initialData?.messages || [] }, activeFn: setActiveChatId },
        'image': { fn: setImageHistory, val: { ...newSessionBase, icon: '🖼️', title: 'New Image', prompt: '', imageUrl: null, generatedImages: [], aspectRatio: '1:1', status: 'IDLE', numberOfImages: 1 }, activeFn: setActiveImageId },
        'video': { fn: setVideoHistory, val: { ...newSessionBase, icon: '🎬', title: 'New Video', prompt: '', status: 'IDLE', sourceImageUrl: null, videoUrl: null }, activeFn: setActiveVideoId },
        '3d': { fn: setThreeDHistory, val: { ...newSessionBase, icon: '🧊', title: 'New 3D', status: 'IDLE', resultUrl: null, prompt: '', mode: 'reference-sheet' }, activeFn: setActiveThreeDId },
        'live': { fn: setLiveHistory, val: { ...newSessionBase, icon: '🎙️', title: 'New Live', messages: [] }, activeFn: setActiveLiveId },
        'tts': { fn: setTtsHistory, val: { ...newSessionBase, icon: '🔊', title: 'New Speech', text: '', voice: settings.ttsVoice, audioUrl: null, status: 'IDLE' }, activeFn: setActiveTtsId },
        'general': { fn: setGeneralHistory, val: { ...newSessionBase, icon: '🌍', title: 'New General' }, activeFn: setActiveGeneralId },
        'transcribe': { fn: setTranscribeHistory, val: { ...newSessionBase, icon: '✍️', title: 'New Transcribe', transcript: '', status: 'IDLE' }, activeFn: setActiveTranscribeId },
        'analyze': { fn: setAnalyzeHistory, val: { ...newSessionBase, icon: '🔬', title: 'New Analysis', inputText: '', attachments: [], analysisResult: null, status: 'IDLE' }, activeFn: setActiveAnalyzeId },
        'study': { fn: setStudyHistory, val: { ...newSessionBase, icon: '📚', title: 'New Study', studyMaterial: '', messages: [], status: 'IDLE' }, activeFn: setActiveStudyId },
        'code': { fn: setCodeHistory, val: { ...newSessionBase, icon: '💻', title: 'New Code', messages: [] }, activeFn: setActiveCodeId },
        'thinking': { fn: setThinkingHistory, val: { ...newSessionBase, icon: '🧠', title: 'Thinking Chat', messages: [] }, activeFn: setActiveThinkingId },
        'quick-response': { fn: setQuickResponseHistory, val: { ...newSessionBase, icon: '⚡', title: 'Quick Chat', messages: [] }, activeFn: setActiveQuickResponseId },
        'build': { fn: setBuildHistory, val: { ...newSessionBase, icon: '🛠️', title: 'New Project', files: [], steps: [], currentPreviewUrl: null, status: 'IDLE' }, activeFn: setActiveBuildId },
        'device': { fn: setDeviceHistory, val: { ...newSessionBase, icon: '🎮', title: 'New Controller', logs: [], status: 'IDLE' }, activeFn: setActiveDeviceId },
        'speech-text': { fn: setSpeechToTextHistory, val: { ...newSessionBase, icon: '🎧', title: 'Transcription', transcript: '', audioUrl: null, status: 'IDLE' }, activeFn: setActiveSpeechToTextId },
        'voice-changer': { fn: setVoiceChangerHistory, val: { ...newSessionBase, icon: '🗣️', title: 'Voice Swap', text: '', sampleAudioUrl: null, generatedAudioUrl: null, status: 'IDLE' }, activeFn: setActiveVoiceChangerId },
        'adventure': { fn: setAdventureHistory, val: { ...newSessionBase, icon: '⚔️', title: 'New Adventure', genre: '', turns: [], status: 'IDLE' }, activeFn: setActiveAdventureId },
        'social': { fn: setSocialHistory, val: { ...newSessionBase, icon: '📣', title: 'New Post', topic: '', platform: 'twitter', tone: 'Viral', generatedContent: '', generatedImageUrl: null, status: 'IDLE' }, activeFn: setActiveSocialId },
        'prompt': { fn: setPromptHistory, val: { ...newSessionBase, icon: '✨', title: 'Prompt Opt', originalPrompt: '', optimizedPrompt: '', strategy: 'detailed', status: 'IDLE' }, activeFn: setActivePromptId },
        'podcast': { fn: setPodcastHistory, val: { ...newSessionBase, icon: '🎙️', title: 'New Podcast', topic: '', script: [], audioUrl: null, status: 'IDLE' }, activeFn: setActivePodcastId },
        'canvas': { fn: setCanvasHistory, val: { ...newSessionBase, icon: '🎨', title: 'New Canvas', canvasData: null, status: 'IDLE' }, activeFn: setActiveCanvasId },
        'comparator': { fn: setComparatorHistory, val: { ...newSessionBase, icon: '⚖️', title: 'New Comparison', turns: [], modelLeft: 'gemini-2.5-flash', modelRight: 'gemini-3-flash-preview', status: 'IDLE' }, activeFn: setActiveComparatorId },
        'quiz': { fn: setQuizHistory, val: { ...newSessionBase, icon: '📝', title: 'New Quiz', topic: '', difficulty: 'Medium', questions: [], userAnswers: [], currentQuestionIndex: 0, score: 0, status: 'IDLE' }, activeFn: setActiveQuizId },
        'animate': { fn: setAnimateHistory, val: { ...newSessionBase, icon: '🎞️', title: 'New Animation', frames: [], fps: 5, onionSkin: true, status: 'IDLE' }, activeFn: setActiveAnimateId },
        'translate': { fn: setTranslateHistory, val: { ...newSessionBase, icon: '🌐', title: 'New Translation', sourceText: '', translatedText: '', sourceLang: 'Detect Language', targetLang: 'English', status: 'IDLE' }, activeFn: setActiveTranslateId },
        'news': { fn: setNewsHistory, val: { ...newSessionBase, icon: '📰', title: 'New News Briefing', topic: '', articles: [], status: 'IDLE' }, activeFn: setActiveNewsId },
        'recipe': { fn: setRecipeHistory, val: { ...newSessionBase, icon: '🍳', title: 'New Recipe', dish: '', recipe: null, imageUrl: null, status: 'IDLE' }, activeFn: setActiveRecipeId },
        'dream': { fn: setDreamHistory, val: { ...newSessionBase, icon: '🌙', title: 'New Dream', description: '', interpretation: null, imageUrl: null, status: 'IDLE' }, activeFn: setActiveDreamId },
    };

    const target = updates[tab];
    if(target) {
        target.fn((prev: any[]) => [target.val, ...prev]);
        target.activeFn(newId);
    }
    setSidebarOpen(false);
  };
  
  const handleSelectSession = (id: string) => {
      const map: any = {
          'all-in-one': setActiveAllInOneId, 'chat': setActiveChatId, 'image': setActiveImageId, 'video': setActiveVideoId, '3d': setActiveThreeDId,
          'live': setActiveLiveId, 'tts': setActiveTtsId, 'general': setActiveGeneralId, 'transcribe': setActiveTranscribeId, 'analyze': setActiveAnalyzeId,
          'study': setActiveStudyId, 'code': setActiveCodeId, 'thinking': setActiveThinkingId, 'quick-response': setActiveQuickResponseId,
          'build': setActiveBuildId, 'device': setActiveDeviceId, 'speech-text': setActiveSpeechToTextId, 'voice-changer': setActiveVoiceChangerId,
          'adventure': setActiveAdventureId, 'social': setActiveSocialId, 'prompt': setActivePromptId, 'podcast': setActivePodcastId,
          'canvas': setActiveCanvasId, 'comparator': setActiveComparatorId, 'quiz': setActiveQuizId, 'animate': setActiveAnimateId, 'translate': setActiveTranslateId,
          'news': setActiveNewsId, 'recipe': setActiveRecipeId, 'dream': setActiveDreamId,
      };
      if(map[activeTab]) map[activeTab](id);
      setSidebarOpen(false);
  };

  const handleDeleteSession = (id: string) => {
      const sessionConfig = (activeSessionMap as any)[activeTab];
      if (!sessionConfig) return;
      const { updateFn, activeId } = sessionConfig;
      updateFn((prev: any[]) => prev.filter(s => s.id !== id));
      if (activeId === id) handleSelectSession(null as any); 
  };
  
  const handleUpdateSession = (id: string, update: Partial<any> | ((prevSession: any) => Partial<any>)) => {
      const sessionConfig = (activeSessionMap as any)[activeTab];
      if (!sessionConfig) return;
      const { updateFn } = sessionConfig;
      updateFn((prevHistory: any[]) => prevHistory.map(item => item.id === id ? { ...item, ...(typeof update === 'function' ? update(item) : update) } : item));
  };

  const updateSession = (data: Partial<any> | ((prev: any) => Partial<any>)) => {
    if (activeSession) handleUpdateSession(activeSession.id, data);
  };
  
  const handleTransfer = (targetTab: Tab, input: string) => {
      setTransferData({ target: targetTab, text: input });
      setActiveTab(targetTab);
      setTimeout(() => {
          createNewSession(targetTab);
      }, 0);
  };

  const getTransferInput = () => {
      if (transferData && transferData.target === activeTab) {
          return transferData.text;
      }
      return undefined;
  };
  
  useEffect(() => {
      if (transferData && transferData.target !== activeTab) {
          setTimeout(() => setTransferData(null), 1000);
      }
  }, [activeTab, transferData]);

  const PasswordGate: React.FC<{ session: any; onUnlock: () => void }> = ({ session, onUnlock }) => {
      const [input, setInput] = useState('');
      const [error, setError] = useState(false);
      
      const handleUnlock = () => {
          if (input === session.password) {
              onUnlock();
          } else {
              setError(true);
              setTimeout(() => setError(false), 500);
          }
      };

      return (
          <div className="flex flex-col items-center justify-center h-full space-y-4">
              <div className="p-4 bg-gray-100 dark:bg-gray-800 rounded-full">
                  <div className="w-12 h-12 text-gray-500"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-full h-full"><path fillRule="evenodd" d="M12 1.5a5.25 5.25 0 00-5.25 5.25v3a3 3 0 00-3 3v6.75a3 3 0 003 3h10.5a3 3 0 003-3v-6.75a3 3 0 00-3-3v-3c0-2.9-2.35-5.25-5.25-5.25zm3.75 8.25v-3a3.75 3.75 0 10-7.5 0v3h7.5z" clipRule="evenodd" /></svg></div>
              </div>
              <h2 className="text-xl font-bold">Session Locked</h2>
              <div className="flex gap-2">
                  <input 
                      type="password" 
                      value={input} 
                      onChange={e => setInput(e.target.value)} 
                      placeholder="Enter Password"
                      onKeyDown={e => e.key === 'Enter' && handleUnlock()}
                      className={`p-2 border rounded-lg bg-transparent ${error ? 'border-red-500 animate-shake' : 'border-gray-300 dark:border-gray-600'}`}
                  />
                  <button onClick={handleUnlock} className="px-4 py-2 bg-theme-primary text-white rounded-lg">Unlock</button>
              </div>
          </div>
      );
  };

  const [isSessionUnlocked, setIsSessionUnlocked] = useState(false);
  useEffect(() => { setIsSessionUnlocked(false); }, [activeSession?.id]);

  if (authLoading) {
      return (
          <div className="flex items-center justify-center min-h-screen bg-black">
              <div className="w-12 h-12 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin"></div>
          </div>
      );
  }

  if (!user) {
      return <LoginView />;
  }

  const renderContent = () => {
    if (!activeSession) {
      const isRgb = settings.customTheme?.mode === 'rgb';
      const buttonStyle = isRgb ? {
          background: 'linear-gradient(45deg, #ff0000, #ff7300, #fffb00, #48ff00, #00ffd5, #002bff, #7a00ff, #ff00c8, #ff0000)',
          backgroundSize: '400% 400%',
          animation: 'rgb-flow-bg 10s ease infinite',
          color: 'white',
          border: 'none'
      } : settings.customTheme ? { background: `linear-gradient(135deg, ${settings.customTheme.from}, ${settings.customTheme.to})` } : {};

      return (
        <div className="flex flex-col items-center justify-center h-full text-center text-theme-primary p-8 animate-in fade-in duration-500">
          <div className={`w-20 h-20 sm:w-24 sm:h-24 rounded-3xl shadow-2xl flex items-center justify-center mb-8 transform hover:scale-105 transition-transform duration-300 bg-theme-primary text-white dark:text-black`}
            style={buttonStyle}
          >
             <PlusIcon className="w-10 h-10 sm:w-12 sm:h-12" />
          </div>
          <h2 className="text-2xl sm:text-4xl font-bold mb-4 tracking-tight text-theme-primary welcome-text">Welcome to {settings.appName || 'Aurora AI'}</h2>
          <p className="max-w-lg text-base sm:text-lg leading-relaxed mb-10 opacity-80 welcome-text">
            Select a tab to begin.
          </p>
          <button
              onClick={() => createNewSession(activeTab)}
              className={`group relative flex items-center gap-3 px-6 py-3 sm:px-8 sm:py-4 font-bold rounded-full shadow-xl hover:shadow-2xl hover:-translate-y-1 transition-all duration-300 bg-theme-primary text-white dark:text-black`}
              style={buttonStyle}
          >
              <PlusIcon className="w-5 h-5" />
              <span className="text-sm sm:text-base">Start New {activeTab.replace('-', ' ')}</span>
          </button>
        </div>
      );
    }

    if (activeSession.isLocked && !isSessionUnlocked) {
        return <PasswordGate session={activeSession} onUnlock={() => setIsSessionUnlocked(true)} />;
    }

    const viewProps = {
        settings: computedSettings,
        showToast,
        updateSession 
    };
    
    const transferInput = getTransferInput();

    switch (activeTab) {
      case 'all-in-one': return <AllInOneView session={activeSession as AllInOneSession} {...viewProps} initialInput={transferInput} />;
      case 'chat': return <ChatView session={activeSession as ChatSession} {...viewProps} initialInput={transferInput} />;
      case 'thinking': return <ChatView session={activeSession as ChatSession} {...viewProps} mode="thinking" />;
      case 'quick-response': return <ChatView session={activeSession as ChatSession} {...viewProps} mode="quick" />;
      case 'image': return <StudioView session={activeSession as ImageSession} {...viewProps} />;
      case 'video': return <VideoView session={activeSession as VideoGeneration} {...viewProps} />;
      case '3d': return <ThreeDView session={activeSession as ThreeDSession} {...viewProps} />;
      case 'live': return <LiveView session={activeSession as LiveSession} {...viewProps} />;
      case 'tts': return <TtsView session={activeSession as TtsSession} {...viewProps} />;
      case 'general': return <GeneralView session={activeSession as GeneralSession} {...viewProps} />;
      case 'transcribe': return <TranscribeView session={activeSession as TranscribeSession} {...viewProps} />;
      case 'analyze': return <AnalyzeView session={activeSession as AnalyzeSession} {...viewProps} />;
      case 'study': return <StudyView session={activeSession as StudySession} {...viewProps} />;
      case 'code': return <CodeView session={activeSession as CodeSession} {...viewProps} onTransfer={handleTransfer} />;
      case 'build': return <BuildView session={activeSession as BuildSession} {...viewProps} />;
      case 'device': return <ControllerView session={activeSession as DeviceSession} {...viewProps} />;
      case 'speech-text': return <SpeechToTextView session={activeSession as SpeechToTextSession} {...viewProps} />;
      case 'voice-changer': return <VoiceChangerView session={activeSession as VoiceChangerSession} {...viewProps} />;
      case 'adventure': return <AdventureView session={activeSession as AdventureSession} {...viewProps} />;
      case 'social': return <SocialView session={activeSession as SocialSession} {...viewProps} />;
      case 'prompt': return <PromptView session={activeSession as PromptSession} {...viewProps} />;
      case 'podcast': return <PodcastView session={activeSession as PodcastSession} {...viewProps} />;
      case 'canvas': return <CanvasView session={activeSession as CanvasSession} {...viewProps} />;
      case 'comparator': return <ComparatorView session={activeSession as ComparatorSession} {...viewProps} />;
      case 'quiz': return <QuizView session={activeSession as QuizSession} {...viewProps} />;
      case 'animate': return <AnimateView session={activeSession as AnimateSession} {...viewProps} />;
      case 'translate': return <TranslateView session={activeSession as TranslateSession} {...viewProps} />;
      case 'news': return <NewsView session={activeSession as NewsSession} {...viewProps} />;
      case 'recipe': return <RecipeView session={activeSession as RecipeSession} {...viewProps} />;
      case 'dream': return <DreamView session={activeSession as DreamSession} {...viewProps} />;
      default: return null;
    }
  };

  const generateTintStyles = () => {
      let customContrastColor = '#000000';
      if (settings.theme === 'custom' && settings.customBaseColor) {
          customContrastColor = getContrastColor(settings.customBaseColor);
      }

      let styles = `
        :root {
          --theme-tint-light: ${settings.appearance?.lightTintColor || '#000000'};
          --theme-tint-dark: ${settings.appearance?.darkTintColor || '#ffffff'};
          --display-density: ${settings.displayDensity || 1};
        }
        
        body { 
            font-size: ${settings.fontSize || 14}px;
        }
        
        .p-4 { padding: calc(1rem * var(--display-density)) !important; }
        .py-3 { padding-top: calc(0.75rem * var(--display-density)) !important; padding-bottom: calc(0.75rem * var(--display-density)) !important; }
        .gap-4 { gap: calc(1rem * var(--display-density)) !important; }

        @keyframes rgb-flow-text {
            0% { color: #ef4444; }
            14% { color: #f97316; }
            28% { color: #eab308; }
            42% { color: #22c55e; }
            57% { color: #06b6d4; }
            71% { color: #3b82f6; }
            85% { color: #a855f7; }
            100% { color: #ec4899; }
        }

        @keyframes rgb-flow-text-inverse {
            0% { color: #06b6d4; }
            14% { color: #3b82f6; }
            28% { color: #a855f7; }
            42% { color: #ec4899; }
            57% { color: #ef4444; }
            71% { color: #f97316; }
            85% { color: #eab308; }
            100% { color: #22c55e; }
        }
        
        @keyframes rgb-flow-stroke {
            0% { stroke: #ef4444; color: #ef4444; }
            14% { stroke: #f97316; color: #f97316; }
            28% { stroke: #eab308; color: #eab308; }
            42% { stroke: #22c55e; color: #22c55e; }
            57% { stroke: #06b6d4; color: #06b6d4; }
            71% { stroke: #3b82f6; color: #3b82f6; }
            85% { stroke: #a855f7; color: #a855f7; }
            100% { stroke: #ec4899; color: #ec4899; }
        }
        
        @keyframes rgb-flow {
            0% { background-position: 0% 50%; }
            50% { background-position: 100% 50%; }
            100% { background-position: 0% 50%; }
        }

        @keyframes rgb-flow-bg {
            0% { background-position: 0% 50%; }
            50% { background-position: 100% 50%; }
            100% { background-position: 0% 50%; }
        }

        .rgb-border {
            position: relative;
            background: linear-gradient(60deg, #f79533, #f37055, #ef4e7b, #a166ab, #5073b8, #1098ad, #07b39b, #6fba82);
            background-size: 300% 300%;
            animation: rgb-flow 4s ease infinite;
        }
        
        .bg-theme-primary {
            background-color: var(--theme-tint-light) !important;
            color: #ffffff !important;
        }
        .dark .bg-theme-primary {
            background-color: var(--theme-tint-dark) !important;
            color: #000000 !important;
        }
        
        .message-bubble *:not(.text-theme-primary):not(.token-usage):not(code):not(pre) {
             color: inherit !important;
        }

        .bg-theme-primary:not(.message-bubble), .bg-theme-primary:not(.message-bubble) * {
            animation: none !important;
            -webkit-text-fill-color: initial !important;
            color: #ffffff !important;
        }
        .dark .bg-theme-primary:not(.message-bubble), .dark .bg-theme-primary:not(.message-bubble) * {
            color: #000000 !important;
        }

        .border-theme-primary { border-color: var(--theme-tint-light) !important; }
        .dark .border-theme-primary { border-color: var(--theme-tint-dark) !important; }
        
        .prose:not(.message-bubble .prose), .prose:not(.message-bubble .prose) *, .token-usage {
            animation: none !important;
            -webkit-text-fill-color: initial !important;
            background: none !important;
            color: inherit !important;
        }

        /* CODE BLOCK STYLES */
        .code-block-wrapper {
            margin: 1rem 0;
            border-radius: 0.5rem;
            overflow: hidden;
            border: 1px solid rgba(128, 128, 128, 0.2); 
            background-color: rgba(0, 0, 0, 0.3);
        }

        .code-block-header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            padding: 0.5rem 1rem;
            background-color: rgba(0, 0, 0, 0.2);
            border-bottom: 1px solid rgba(128, 128, 128, 0.2);
            font-size: 0.75rem;
            color: #9ca3af;
            font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace;
        }

        .copy-code-btn {
            display: flex;
            align-items: center;
            gap: 0.25rem;
            cursor: pointer;
            background: transparent;
            border: none;
            color: inherit;
            font-size: inherit;
            transition: color 0.2s;
        }

        .copy-code-btn:hover {
            color: #fff;
        }

        .code-block-wrapper pre {
            margin: 0 !important;
            border-radius: 0 !important;
            background-color: transparent !important;
        }
      `;

      if (settings.theme === 'custom' && settings.customBaseColor) {
          styles += `
            body, .bg-white, .dark .bg-black, .bg-gray-50, .dark .bg-gray-900, .dark .bg-gray-950, .bg-gray-100 {
                background-color: ${settings.customBaseColor} !important;
                color: ${customContrastColor} !important;
            }
            aside, .bg-white.dark\\:bg-gray-800, .bg-gray-800, .dark\\:bg-gray-800 {
                 background-color: ${settings.customBaseColor} !important;
                 border-color: ${customContrastColor === '#ffffff' ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)'} !important;
            }
            .text-gray-900:not(.message-bubble *), .dark\\:text-white:not(.message-bubble *), .text-gray-800:not(.message-bubble *), .dark\\:text-gray-200:not(.message-bubble *), .text-gray-600:not(.message-bubble *), .dark\\:text-gray-400:not(.message-bubble *) {
                color: ${customContrastColor} !important;
                opacity: 0.9;
            }
            input, textarea, select {
                background-color: ${customContrastColor === '#ffffff' ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.05)'} !important;
                color: ${customContrastColor} !important;
                border-color: ${customContrastColor === '#ffffff' ? 'rgba(255,255,255,0.2)' : 'rgba(0,0,0,0.2)'} !important;
            }
            .border-gray-200, .dark\\:border-gray-700, .dark\\:border-gray-800 {
                border-color: ${customContrastColor === '#ffffff' ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)'} !important;
            }
          `;
      }

      if (settings.textColorMode === 'default') {
          styles += `
            .text-theme-primary { color: var(--theme-tint-light) !important; }
            .dark .text-theme-primary { color: var(--theme-tint-dark) !important; }
          `;
      } else if (settings.textColorMode === 'manual' && settings.customTextTheme) {
          styles += `
            .text-theme-primary, h1, h2, h3, h4, h5, h6, .welcome-text {
                background: linear-gradient(135deg, ${settings.customTextTheme.from}, ${settings.customTextTheme.via}, ${settings.customTextTheme.to});
                -webkit-background-clip: text !important;
                background-clip: text !important;
                -webkit-text-fill-color: transparent !important;
                color: transparent !important;
            }
          `;
      } else if (settings.textColorMode === 'rgb') {
          styles += `
            .text-theme-primary, h1, h2, h3, h4, h5, h6 {
                animation: rgb-flow-text 3s linear infinite !important;
                background: none !important;
                -webkit-text-fill-color: initial !important;
                color: #ef4444; 
            }
            .welcome-text {
                animation: rgb-flow-text-inverse 3s linear infinite !important;
                background: none !important;
                -webkit-text-fill-color: initial !important;
            }
          `;
      }

      if (settings.iconColorMode === 'manual' && settings.customIconTheme) {
          styles += `
            .icon-custom-mode svg {
                color: ${settings.customIconTheme.from} !important;
            }
            .icon-custom-mode svg path[stroke] { stroke: ${settings.customIconTheme.from} !important; }
            .icon-custom-mode svg path[fill]:not([fill="none"]) { fill: ${settings.customIconTheme.from} !important; }
          `;
      } else if (settings.iconColorMode === 'rgb') {
          styles += `
            .icon-custom-mode svg {
                animation: rgb-flow-stroke 3s linear infinite !important;
            }
          `;
      }

      return styles;
  };

  return (
    <div className={`flex h-screen transition-colors duration-300 overflow-hidden selection:bg-indigo-500 selection:text-white ${getThemeBackground()} ${settings.customTheme?.mode === 'rgb' ? 'rgb-border' : ''} ${settings.textColorMode !== 'default' ? 'text-custom-mode' : ''} ${settings.iconColorMode !== 'default' ? 'icon-custom-mode' : ''}`}>
      <style>{generateTintStyles()}</style>
      
      {lightboxImage && <Lightbox imageUrl={lightboxImage} onClose={() => setLightboxImage(null)} />}

      <Sidebar
        isOpen={isSidebarOpen}
        onClose={() => setSidebarOpen(false)}
        activeTab={activeTab}
        history={activeHistory as any[]}
        projects={projects}
        activeProjectId={activeProjectId}
        activeSessionId={activeSession?.id || null}
        onSetActiveProjectId={setActiveProjectId}
        onNewSession={() => createNewSession(activeTab)}
        onSelectSession={handleSelectSession}
        onDeleteSession={handleDeleteSession}
        onUpdateSession={handleUpdateSession}
        onSettingsClick={() => setSettingsOpen(true)}
        onProjectsClick={() => setProjectManagerOpen(true)}
        settings={settings}
      />
      <SettingsModal isOpen={isSettingsOpen} onClose={() => setSettingsOpen(false)} settings={settings} onSave={setSettings} />
      <ProjectManager isOpen={isProjectManagerOpen} onClose={() => setProjectManagerOpen(false)} projects={projects} setProjects={setProjects} onDeleteProject={(id) => setProjects(prev => prev.filter(p => p.id !== id))} />
      
      <div className="flex flex-col flex-1 z-10 relative h-full">
        <Header 
            activeTab={activeTab} 
            setActiveTab={setActiveTab} 
            onMenuClick={() => setSidebarOpen(!isSidebarOpen)} 
            settings={settings} 
        />
        <main 
            ref={mainContentRef} 
            className={`flex-1 overflow-hidden relative flex flex-col ${settings.backgroundMode === 'default' && settings.theme !== 'custom' ? 'bg-gray-50 dark:bg-gray-900' : ''}`}
            style={mainContentStyle}
        >
          {renderContent()}
        </main>
      </div>
      {toast && (
        <div className={`fixed bottom-8 left-1/2 -translate-x-1/2 px-6 py-3 rounded-full shadow-2xl z-50 transition-all duration-300 border ${toast.visible ? 'opacity-100 translate-y-0 scale-100' : 'opacity-0 translate-y-4 scale-95'} bg-black text-white border-gray-700 dark:bg-white dark:text-black dark:border-gray-200 font-medium tracking-wide`}>
          {toast.message}
        </div>
      )}
      <Analytics />
    </div>
  );
};

export default App;
