
import React, { useState, useEffect, useRef } from 'react';
import type { AppSettings, VoiceOption, Persona, ThemeMode, ElementColorMode, BackgroundMode, LogoDesign } from '../types';
import { EnglishMaleVoices, EnglishFemaleVoices, HindiMaleVoices, HindiFemaleVoices } from '../types';
import { CloseIcon } from './icons/CloseIcon';
import { AuroraLogo } from './icons/AuroraLogo';
import { validateAvatar, generateAiTheme, generateLogoShape } from '../services/geminiService';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: AppSettings;
  onSave: (newSettings: AppSettings) => void;
}

const languages = [
    "English", "Spanish", "French", "German", "Italian", "Portuguese", "Dutch", "Russian", 
    "Chinese (Simplified)", "Japanese", "Korean", "Arabic", "Hindi", "Bengali", "Turkish", 
    "Indonesian", "Vietnamese", "Thai", "Polish", "Ukrainian"
];

// Passwords stored in reverse to prevent plain-text scraping/searching in source code
const PASS_1_REV = "4weM2taC"; // Cat2Mew4
const PASS_2_REV = "2weM2taC"; // Cat2Mew2
const PASS_3_REV = "NIHSIAD";  // DAISHIN
const PASS_4_REV = "INAWHSA";  // ASHWANI
const PASS_5_REV = "IA KRAZ";  // ZARK AI

// Simple obfuscation check
const checkHiddenPass = (input: string, targetRev: string) => {
    return input.split('').reverse().join('') === targetRev;
};

// Helper Component for AI Generation in Sub-settings
const AiThemeGenerator = ({ onApply, placeholder = "AI Palette..." }: { onApply: (theme: { from: string; via: string; to: string }) => void, placeholder?: string }) => {
    const [prompt, setPrompt] = useState('');
    const [loading, setLoading] = useState(false);

    const handleGenerate = async () => {
        if (!prompt.trim()) return;
        setLoading(true);
        try {
            const theme = await generateAiTheme(prompt);
            onApply(theme);
            setPrompt(''); // Clear after success
        } catch (e) {
            console.error(e);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="flex gap-2 mt-2 animate-in fade-in slide-in-from-top-1">
            <input 
                type="text" 
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder={placeholder}
                className="flex-1 p-2 text-xs bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                onKeyDown={(e) => e.key === 'Enter' && handleGenerate()}
            />
            <button 
                onClick={handleGenerate}
                disabled={loading || !prompt.trim()}
                className="px-3 py-1.5 bg-indigo-600 text-white rounded-lg text-xs font-bold hover:bg-indigo-500 disabled:opacity-50 flex items-center gap-1 min-w-[60px] justify-center"
            >
                {loading ? <span className="animate-spin">⚡</span> : <>✨ AI</>}
            </button>
        </div>
    )
};

const SettingsModal: React.FC<SettingsModalProps> = ({ isOpen, onClose, settings, onSave }) => {
  const [currentSettings, setCurrentSettings] = useState<AppSettings>(settings);
  const [newPersonaName, setNewPersonaName] = useState('');
  const [activeTab, setActiveTab] = useState<'general' | 'appearance' | 'intelligence'>('appearance');
  
  // Owner Authentication State
  const [passwordInput, setPasswordInput] = useState('');
  const [showAuthFlow, setShowAuthFlow] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(settings.isOwner || false);
  const [authStage, setAuthStage] = useState(0); // 0 to 4 (5 stages)
  const [authError, setAuthError] = useState(false);
  
  // Theme Generator State
  const [themePrompt, setThemePrompt] = useState('');
  const [isGeneratingTheme, setIsGeneratingTheme] = useState(false);
  
  // Logo Generator State
  const [logoPrompt, setLogoPrompt] = useState('');
  const [isGeneratingLogo, setIsGeneratingLogo] = useState(false);

  // Avatar State
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [isValidatingAvatar, setIsValidatingAvatar] = useState(false);

  useEffect(() => {
    setCurrentSettings(settings);
    // Check if owner name matches to show password field
    const isOwnerStart = settings.userName?.trim().toLowerCase() === 'mannan sahota';
    if (isOwnerStart && !settings.isOwner) {
        setShowAuthFlow(true);
    } else {
        setShowAuthFlow(false);
    }
    setIsAuthenticated(settings.isOwner || false);
    setPasswordInput('');
    setAuthStage(0);
    setAuthError(false);
  }, [settings, isOpen]);

  const handleChange = (field: keyof AppSettings, value: any) => {
    setCurrentSettings(prev => {
        const updated = { ...prev, [field]: value };
        
        // Safety initialization for complex modes if switching to them for the first time
        if (field === 'textColorMode' && value === 'manual' && !prev.customTextTheme) {
            updated.customTextTheme = { mode: 'manual', from: '#a855f7', via: '#6366f1', to: '#ec4899' };
        }
        if (field === 'iconColorMode' && value === 'manual' && !prev.customIconTheme) {
            updated.customIconTheme = { mode: 'manual', from: '#22c55e', via: '#3b82f6', to: '#a855f7' };
        }
        if (field === 'backgroundMode' && (value === 'manual-gradient' || value === 'ai-generated') && !prev.customBackgroundGradient) {
            updated.customBackgroundGradient = { from: '#1a1a2e', via: '#16213e', to: '#0f3460' };
        }
        
        return updated;
    });
  };

  const handleModeChange = (mode: ThemeMode) => {
      const currentTheme = currentSettings.customTheme || { from: '#000000', via: '#555555', to: '#ffffff' };
      handleChange('customTheme', { ...currentTheme, mode });
  };

  const handleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const val = e.target.value;
      handleChange('userName', val);
      
      const normalized = val.trim().toLowerCase();
      if (normalized === 'mannan sahota') {
          if (!isAuthenticated) {
              setShowAuthFlow(true);
              setAuthStage(0);
          }
      } else {
          setShowAuthFlow(false);
          setIsAuthenticated(false);
          setPasswordInput('');
          setAuthStage(0);
      }
  };

  const handleAuthSubmit = () => {
      let isValid = false;
      const input = passwordInput.trim();

      if (authStage === 0) {
          isValid = checkHiddenPass(input, PASS_1_REV);
      } else if (authStage === 1) {
          isValid = checkHiddenPass(input, PASS_2_REV);
      } else if (authStage === 2) {
          isValid = checkHiddenPass(input, PASS_3_REV);
      } else if (authStage === 3) {
          isValid = checkHiddenPass(input, PASS_4_REV);
      } else if (authStage === 4) {
          isValid = checkHiddenPass(input.toUpperCase(), PASS_5_REV); 
      }

      if (isValid) {
          setAuthError(false);
          setPasswordInput('');
          
          if (authStage < 4) {
              setAuthStage(prev => prev + 1);
          } else {
              setIsAuthenticated(true);
              setShowAuthFlow(false);
          }
      } else {
          setAuthError(true);
          setTimeout(() => setAuthError(false), 500);
      }
  };

  const handleKeyDownAuth = (e: React.KeyboardEvent) => {
      if (e.key === 'Enter') {
          handleAuthSubmit();
      }
  };

  const getAuthLabel = () => {
      switch(authStage) {
          case 0: return "Initial Security Code";
          case 1: return "Owner Password";
          case 2: return "Re-confirm Password";
          case 3: return "Final Security Code";
          case 4: return "Security: Brother's AI Assistant Name?";
          default: return "Password";
      }
  };

  const handleSave = () => {
    onSave({ ...currentSettings, isOwner: isAuthenticated });
    onClose();
  };

  const handleAvatarSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      
      setAvatarError(null);
      setIsValidatingAvatar(true);
      
      const reader = new FileReader();
      reader.onload = async () => {
          const base64 = (reader.result as string).split(',')[1];
          const validation = await validateAvatar(base64);
          
          if (validation.isSafe) {
              handleChange('userAvatar', reader.result as string);
          } else {
              setAvatarError(validation.reason || "Image detected as unsafe.");
          }
          setIsValidatingAvatar(false);
      };
      reader.readAsDataURL(file);
  };

  const handleGenerateAiTheme = async () => {
      if (!themePrompt.trim()) return;
      setIsGeneratingTheme(true);
      const theme = await generateAiTheme(themePrompt);
      handleChange('customTheme', { mode: 'manual', ...theme });
      setIsGeneratingTheme(false);
  };

  const handleGenerateLogo = async () => {
      if (!logoPrompt.trim()) return;
      setIsGeneratingLogo(true);
      try {
          const path = await generateLogoShape(logoPrompt);
          handleChange('customLogoSVG', path);
          handleChange('logoDesign', 'custom-ai');
      } catch(e) {
          console.error("Failed to generate logo", e);
      } finally {
          setIsGeneratingLogo(false);
      }
  };

  const handleSavePersona = () => {
      if(!newPersonaName.trim()) return;
      const newPersona: Persona = {
          id: Date.now().toString(),
          name: newPersonaName.trim(),
          instruction: currentSettings.systemInstruction
      };
      handleChange('personas', [...(currentSettings.personas || []), newPersona]);
      setNewPersonaName('');
  };

  const handleLoadPersona = (persona: Persona) => {
      handleChange('systemInstruction', persona.instruction);
  };

  const handleLoadGlobalPersona = (name: string, instruction: string) => {
      handleChange('systemInstruction', instruction);
  };

  const handleDeletePersona = (id: string) => {
      handleChange('personas', currentSettings.personas?.filter(p => p.id !== id) || []);
  }

  const getPreviewTextStyle = () => {
      if (currentSettings.textColorMode === 'manual' && currentSettings.customTextTheme) {
          return {
              backgroundImage: `linear-gradient(135deg, ${currentSettings.customTextTheme.from}, ${currentSettings.customTextTheme.via}, ${currentSettings.customTextTheme.to})`,
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
          };
      }
      return {};
  };

  const LOGO_DESIGNS: LogoDesign[] = [
      'style-2', 'style-3', 'style-4', 'style-5', 
      'style-6', 'style-7', 'style-8', 'style-9', 'style-10', 
      'style-11', 'style-12', 'style-13', 'style-14', 'style-15',
      'style-16', 'style-17', 'style-18', 'style-19', 'og-style'
  ];

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 backdrop-blur-sm" onClick={onClose}>
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl w-full max-w-5xl border border-gray-200 dark:border-gray-700 transform transition-all flex flex-col max-h-[95vh] overflow-hidden" onClick={e => e.stopPropagation()}>
        
        {/* Header - Optimized for Mobile wrapping */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between p-6 border-b border-gray-200 dark:border-gray-700 flex-shrink-0 bg-gray-50 dark:bg-gray-900 gap-4 relative">
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 w-full sm:w-auto">
              <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Settings</h2>
              
              <div className="flex bg-gray-200 dark:bg-gray-700 p-1 rounded-lg w-full sm:w-auto overflow-x-auto custom-scrollbar">
                  {(['appearance', 'intelligence', 'general'] as const).map(tab => (
                      <button
                        key={tab}
                        onClick={() => setActiveTab(tab)}
                        className={`px-4 py-1.5 rounded-md text-xs font-bold uppercase tracking-wider transition-all whitespace-nowrap ${activeTab === tab ? 'bg-white dark:bg-gray-600 text-black dark:text-white shadow-sm' : 'text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200'}`}
                      >
                          {tab}
                      </button>
                  ))}
              </div>

              {isAuthenticated && <div className="px-3 py-1 rounded-full bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300 text-[10px] font-bold uppercase tracking-wide">Owner</div>}
          </div>
          <button onClick={onClose} className="absolute top-4 right-4 sm:static p-2 rounded-full hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors">
            <CloseIcon className="text-gray-500 dark:text-gray-400" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto custom-scrollbar p-6">
            
            {/* --- APPEARANCE TAB --- */}
            {activeTab === 'appearance' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                <div className="space-y-8">
                    {/* Live Preview Card */}
                    <section className="bg-gray-100 dark:bg-gray-900 p-6 rounded-2xl border border-gray-200 dark:border-gray-800 shadow-inner relative overflow-hidden">
                        <h3 className="text-xs font-bold uppercase text-gray-400 mb-4 tracking-wider">Live Preview</h3>
                        <div className="flex flex-col items-center justify-center space-y-4 py-4" style={currentSettings.backgroundMode !== 'default' ? { 
                            background: currentSettings.backgroundMode === 'manual-solid' 
                                ? currentSettings.customBackground 
                                : currentSettings.backgroundMode === 'manual-gradient' || currentSettings.backgroundMode === 'ai-generated'
                                    ? `linear-gradient(135deg, ${currentSettings.customBackgroundGradient?.from}, ${currentSettings.customBackgroundGradient?.via}, ${currentSettings.customBackgroundGradient?.to})`
                                    : currentSettings.backgroundMode === 'rgb' ? 'linear-gradient(45deg, #ff0000, #ff7300, #fffb00, #48ff00, #00ffd5, #002bff, #7a00ff, #ff00c8, #ff0000)' : 'transparent',
                            backgroundSize: currentSettings.backgroundMode === 'rgb' ? '400% 400%' : 'cover',
                            animation: currentSettings.backgroundMode === 'rgb' ? 'rgb-flow-bg 10s ease infinite' : 'none',
                            borderRadius: '1rem',
                            padding: '2rem'
                        } : {}}>
                            <AuroraLogo 
                                appName={currentSettings.appName}
                                logoStyle={currentSettings.logoStyle} 
                                logoDesign={currentSettings.logoDesign}
                                customTheme={currentSettings.customLogoTheme}
                                customSVG={currentSettings.customLogoSVG}
                                className="transform scale-125"
                            />
                            <div className="text-center">
                                <h4 style={getPreviewTextStyle()} className="text-xl font-bold text-gray-900 dark:text-white">Sample Heading</h4>
                                <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">This is how your content will look.</p>
                            </div>
                        </div>
                    </section>

                    {/* Branding */}
                    <section>
                        <h3 className="text-lg font-semibold text-gray-800 dark:text-gray-200 mb-4">Branding</h3>
                        <div className="space-y-4 p-4 bg-gray-50 dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700">
                            <div className="flex items-center justify-between">
                                <span className="text-sm font-medium">App Name</span>
                                <input type="text" value={currentSettings.appName} onChange={(e) => handleChange('appName', e.target.value)} disabled={!isAuthenticated} className="p-1.5 text-sm rounded border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 disabled:opacity-50" />
                            </div>
                            <div className="flex items-center justify-between">
                                <span className="text-sm font-medium">Logo Style</span>
                                <select value={currentSettings.logoStyle} onChange={(e) => handleChange('logoStyle', e.target.value)} className="p-1.5 text-sm rounded border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800">
                                    <option value="default">Default</option>
                                    <option value="monochrome">Monochrome</option>
                                    <option value="rgb">RGB Flow</option>
                                    <option value="custom">Custom</option>
                                </select>
                            </div>
                            {(currentSettings.logoStyle === 'custom') && (
                                <div className="mt-2">
                                    <div className="grid grid-cols-3 gap-2">
                                        {['from', 'via', 'to'].map((k) => (
                                            <input key={k} type="color" value={(currentSettings.customLogoTheme as any)?.[k] || '#000000'} onChange={(e) => handleChange('customLogoTheme', { ...currentSettings.customLogoTheme, [k]: e.target.value })} className="w-full h-8 rounded cursor-pointer border border-gray-200 dark:border-gray-700" />
                                        ))}
                                    </div>
                                    <AiThemeGenerator onApply={(theme) => handleChange('customLogoTheme', theme)} />
                                </div>
                            )}
                            
                            <div className="pt-2 border-t border-gray-200 dark:border-gray-700">
                                <span className="block text-xs font-bold uppercase text-gray-500 mb-2">Logo Design</span>
                                <div className="grid grid-cols-5 gap-2">
                                    {LOGO_DESIGNS.map(design => (
                                        <button 
                                            key={design}
                                            onClick={() => handleChange('logoDesign', design)}
                                            className={`p-2 rounded-lg flex items-center justify-center border transition-all hover:scale-105 ${currentSettings.logoDesign === design ? 'bg-indigo-100 dark:bg-indigo-900/30 border-indigo-500' : 'bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700 hover:border-gray-400'}`}
                                            title={design === 'og-style' ? 'Original' : design.replace('-', ' ')}
                                        >
                                            <AuroraLogo showText={false} logoDesign={design} className="w-6 h-6" logoStyle={currentSettings.logoStyle} customTheme={currentSettings.customLogoTheme} />
                                        </button>
                                    ))}
                                </div>

                                {currentSettings.customLogoSVG && (
                                    <div className="mt-4 p-1 rounded-xl bg-gradient-to-r from-pink-500 via-purple-500 to-indigo-500">
                                        <div className="bg-white dark:bg-gray-900 rounded-lg p-3 flex items-center justify-between">
                                            <span className="text-xs font-bold uppercase text-transparent bg-clip-text bg-gradient-to-r from-pink-500 to-indigo-500">AI Custom Design</span>
                                            <button 
                                                onClick={() => handleChange('logoDesign', 'custom-ai')}
                                                className={`p-2 rounded-lg flex items-center justify-center border transition-all ${currentSettings.logoDesign === 'custom-ai' ? 'bg-indigo-100 dark:bg-indigo-900/30 border-indigo-500' : 'bg-gray-50 dark:bg-gray-800 border-gray-200 dark:border-gray-700 hover:border-gray-400'}`}
                                            >
                                                <AuroraLogo showText={false} logoDesign='custom-ai' customSVG={currentSettings.customLogoSVG} className="w-8 h-8" logoStyle={currentSettings.logoStyle} customTheme={currentSettings.customLogoTheme} />
                                            </button>
                                        </div>
                                    </div>
                                )}

                                <div className="mt-3 bg-indigo-50 dark:bg-indigo-900/20 p-3 rounded-lg border border-indigo-100 dark:border-indigo-800">
                                    <label className="text-xs font-bold uppercase text-indigo-700 dark:text-indigo-300 mb-1 block">AI Logo Generator</label>
                                    <div className="flex gap-2">
                                        <input 
                                            type="text" 
                                            value={logoPrompt}
                                            onChange={(e) => setLogoPrompt(e.target.value)}
                                            placeholder="e.g. Minimalist Sun, Cyberpunk Cat" 
                                            className="flex-1 p-2 text-xs rounded border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800"
                                            onKeyDown={(e) => e.key === 'Enter' && handleGenerateLogo()}
                                        />
                                        <button 
                                            onClick={handleGenerateLogo} 
                                            disabled={isGeneratingLogo || !logoPrompt.trim()}
                                            className="px-3 py-1.5 bg-indigo-600 text-white text-xs font-bold rounded hover:bg-indigo-500 disabled:opacity-50"
                                        >
                                            {isGeneratingLogo ? '...' : 'Gen'}
                                        </button>
                                    </div>
                                    <p className="text-[10px] text-gray-500 mt-1">Generates a vector path symbol.</p>
                                </div>
                            </div>
                        </div>
                    </section>

                    {/* Typography & Display (Restored) */}
                    <section>
                        <h3 className="text-lg font-semibold text-gray-800 dark:text-gray-200 mb-4">Typography & Display</h3>
                        <div className="space-y-4 p-4 bg-gray-50 dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700">
                            <div>
                                <label className="block text-xs font-bold uppercase text-gray-500 mb-1">Font Family</label>
                                <select value={currentSettings.fontFamily} onChange={(e) => handleChange('fontFamily', e.target.value)} className="w-full p-2 bg-white dark:bg-gray-800 border rounded text-sm">
                                    <option value="Inter">Inter (Default)</option>
                                    <option value="Roboto">Roboto</option>
                                    <option value="Open Sans">Open Sans</option>
                                    <option value="Lato">Lato</option>
                                    <option value="Montserrat">Montserrat</option>
                                    <option value="JetBrains Mono">JetBrains Mono (Code)</option>
                                </select>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-bold uppercase text-gray-500 mb-1">Font Size ({currentSettings.fontSize}px)</label>
                                    <input type="range" min="10" max="24" value={currentSettings.fontSize} onChange={(e) => handleChange('fontSize', parseInt(e.target.value))} className="w-full" />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold uppercase text-gray-500 mb-1">Density ({currentSettings.displayDensity})</label>
                                    <input type="range" min="0.5" max="1.5" step="0.1" value={currentSettings.displayDensity} onChange={(e) => handleChange('displayDensity', parseFloat(e.target.value))} className="w-full" />
                                </div>
                            </div>
                        </div>
                    </section>
                </div>

                <div className="space-y-8">
                    {/* Theme Engine */}
                    <section>
                        <h3 className="text-lg font-semibold text-gray-800 dark:text-gray-200 mb-4">Theme Engine</h3>
                        <div className="space-y-4 p-4 bg-gray-50 dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700">
                            
                            {/* Base Theme */}
                            <div className="flex bg-gray-200 dark:bg-gray-800 p-1 rounded-lg">
                                <button onClick={() => handleChange('theme', 'light')} className={`flex-1 py-1.5 text-sm font-medium rounded-md transition-all ${currentSettings.theme === 'light' ? 'bg-white text-black shadow' : 'text-gray-500'}`}>Light</button>
                                <button onClick={() => handleChange('theme', 'dark')} className={`flex-1 py-1.5 text-sm font-medium rounded-md transition-all ${currentSettings.theme === 'dark' ? 'bg-gray-600 text-white shadow' : 'text-gray-400'}`}>Dark</button>
                                <button onClick={() => handleChange('theme', 'custom')} className={`flex-1 py-1.5 text-sm font-medium rounded-md transition-all ${currentSettings.theme === 'custom' ? 'bg-indigo-600 text-white shadow' : 'text-gray-400'}`}>Custom</button>
                            </div>

                            {/* Custom Base Color Picker */}
                            {currentSettings.theme === 'custom' && (
                                <div className="animate-in fade-in slide-in-from-top-2">
                                    <label className="block text-xs font-bold uppercase text-gray-500 mb-2">Base Color</label>
                                    <div className="flex gap-2 items-center">
                                        <input 
                                            type="color" 
                                            value={currentSettings.customBaseColor || '#ffffff'} 
                                            onChange={(e) => handleChange('customBaseColor', e.target.value)} 
                                            className="w-full h-10 rounded cursor-pointer border border-gray-300 dark:border-gray-600"
                                        />
                                        <span className="text-xs text-gray-500 font-mono">{currentSettings.customBaseColor || '#ffffff'}</span>
                                    </div>
                                    <p className="text-[10px] text-gray-400 mt-1">
                                        The app will automatically select a contrasting text color (black or white) based on your selection.
                                    </p>
                                </div>
                            )}

                            {/* Border / Accent Style */}
                            <div className="pt-4 border-t border-gray-200 dark:border-gray-700">
                                <label className="block text-xs font-bold uppercase text-gray-500 mb-2">Border & Accent Style</label>
                                <div className="flex gap-2 mb-2">
                                    {(['manual', 'ai-refined', 'rgb'] as ThemeMode[]).map(mode => (
                                        <button key={mode} onClick={() => handleModeChange(mode)} className={`flex-1 py-1.5 text-xs font-bold uppercase tracking-wider rounded-lg border-2 transition-all ${currentSettings.customTheme?.mode === mode ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 dark:text-indigo-400' : 'border-gray-200 dark:border-gray-700 text-gray-500'}`}>
                                            {mode === 'manual' ? 'Custom' : mode.replace('-', ' ')}
                                        </button>
                                    ))}
                                </div>
                                {currentSettings.customTheme?.mode === 'manual' && (
                                    <div className="grid grid-cols-3 gap-2">
                                        {['from', 'via', 'to'].map((k) => (
                                            <input key={k} type="color" value={((currentSettings.customTheme as any) || {})[k] || '#000000'} onChange={(e) => handleChange('customTheme', { ...currentSettings.customTheme, [k]: e.target.value })} className="w-full h-8 rounded cursor-pointer" />
                                        ))}
                                    </div>
                                )}
                                {currentSettings.customTheme?.mode === 'ai-refined' && (
                                    <div className="flex gap-2">
                                        <input type="text" value={themePrompt} onChange={(e) => setThemePrompt(e.target.value)} className="flex-1 p-2 bg-white dark:bg-gray-800 border rounded-lg text-xs" placeholder="e.g. Neon City" onKeyDown={(e) => e.key === 'Enter' && handleGenerateAiTheme()} />
                                        <button onClick={handleGenerateAiTheme} disabled={isGeneratingTheme || !themePrompt.trim()} className="px-3 bg-indigo-600 text-white rounded-lg text-xs font-bold">{isGeneratingTheme ? '...' : 'Gen'}</button>
                                    </div>
                                )}
                            </div>

                            {/* Background Customization (NEW) */}
                            <div className="pt-4 border-t border-gray-200 dark:border-gray-700">
                                <label className="block text-xs font-bold uppercase text-gray-500 mb-2">Background Style</label>
                                <select 
                                    value={currentSettings.backgroundMode}
                                    onChange={(e) => handleChange('backgroundMode', e.target.value)}
                                    className="w-full p-2 bg-white dark:bg-gray-800 border rounded text-sm mb-2"
                                >
                                    <option value="default">Default (Theme Based)</option>
                                    <option value="manual-solid">Solid Color</option>
                                    <option value="manual-gradient">Custom Gradient</option>
                                    <option value="rgb">RGB Flow</option>
                                    <option value="ai-generated">AI Generated Gradient</option>
                                </select>

                                {currentSettings.backgroundMode === 'manual-solid' && (
                                    <input 
                                        type="color" 
                                        value={currentSettings.customBackground || '#000000'}
                                        onChange={(e) => handleChange('customBackground', e.target.value)}
                                        className="w-full h-10 rounded cursor-pointer border border-gray-300 dark:border-gray-600"
                                    />
                                )}

                                {(currentSettings.backgroundMode === 'manual-gradient' || currentSettings.backgroundMode === 'ai-generated') && (
                                    <div className="space-y-2">
                                        {currentSettings.backgroundMode === 'ai-generated' && (
                                            <AiThemeGenerator 
                                                onApply={(theme) => handleChange('customBackgroundGradient', theme)} 
                                                placeholder="Describe background mood..." 
                                            />
                                        )}
                                        <div className="grid grid-cols-3 gap-2">
                                            {['from', 'via', 'to'].map((k) => (
                                                <div key={k} className="flex flex-col">
                                                    <span className="text-[10px] uppercase text-gray-400">{k}</span>
                                                    <input 
                                                        type="color" 
                                                        value={((currentSettings.customBackgroundGradient as any) || {from:'#000',via:'#333',to:'#666'})[k]}
                                                        onChange={(e) => handleChange('customBackgroundGradient', { ...(currentSettings.customBackgroundGradient || {from:'#000',via:'#333',to:'#666'}), [k]: e.target.value })}
                                                        className="w-full h-8 rounded cursor-pointer"
                                                    />
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* Text & Icon Modes */}
                            <div className="grid grid-cols-2 gap-4 pt-4 border-t border-gray-200 dark:border-gray-700">
                                <div>
                                    <label className="block text-xs font-bold uppercase text-gray-500 mb-1">Text Color</label>
                                    <select value={currentSettings.textColorMode} onChange={(e) => handleChange('textColorMode', e.target.value)} className="w-full p-2 bg-white dark:bg-gray-800 border rounded text-xs">
                                        <option value="default">Default</option>
                                        <option value="manual">Gradient</option>
                                        <option value="rgb">RGB Flow</option>
                                    </select>
                                    {currentSettings.textColorMode === 'manual' && <div className="mt-1"><AiThemeGenerator onApply={(t) => handleChange('customTextTheme', t)} placeholder="Text Color..." /></div>}
                                </div>
                                <div>
                                    <label className="block text-xs font-bold uppercase text-gray-500 mb-1">Icon Color</label>
                                    <select value={currentSettings.iconColorMode} onChange={(e) => handleChange('iconColorMode', e.target.value)} className="w-full p-2 bg-white dark:bg-gray-800 border rounded text-xs">
                                        <option value="default">Default</option>
                                        <option value="manual">Gradient</option>
                                        <option value="rgb">RGB Flow</option>
                                    </select>
                                    {currentSettings.iconColorMode === 'manual' && <div className="mt-1"><AiThemeGenerator onApply={(t) => handleChange('customIconTheme', t)} placeholder="Icon Color..." /></div>}
                                </div>
                            </div>
                        </div>
                    </section>
                </div>
            </div>
            )}

            {/* --- INTELLIGENCE TAB --- */}
            {activeTab === 'intelligence' && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                    {/* System Instructions */}
                    <div className="space-y-4">
                        <h3 className="text-lg font-semibold text-gray-800 dark:text-gray-200">System Persona</h3>
                        <div className="p-4 bg-gray-50 dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 h-full flex flex-col">
                            <textarea
                                value={currentSettings.systemInstruction}
                                onChange={(e) => handleChange('systemInstruction', e.target.value)}
                                className="w-full flex-1 p-3 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl resize-none text-sm font-mono min-h-[200px]"
                                placeholder="Define how Aurora should behave..."
                            />
                            <div className="flex gap-2 mt-4">
                                <input type="text" value={newPersonaName} onChange={(e) => setNewPersonaName(e.target.value)} placeholder="Save Persona Name..." className="flex-1 p-2 bg-white dark:bg-gray-800 border rounded-lg text-sm" />
                                <button onClick={handleSavePersona} disabled={!newPersonaName.trim()} className="px-4 bg-indigo-600 text-white rounded-lg text-xs font-bold hover:bg-indigo-500 disabled:opacity-50">Save</button>
                            </div>
                            <div className="flex flex-wrap gap-2 mt-2">
                                {currentSettings.personas.map(p => (
                                    <div key={p.id} className="flex items-center gap-1 bg-gray-200 dark:bg-gray-700 rounded-lg px-2 py-1 text-xs">
                                        <button onClick={() => handleLoadPersona(p)} className="hover:underline font-medium">{p.name}</button>
                                        <button onClick={() => handleDeletePersona(p.id)} className="text-red-500 hover:text-red-700 ml-1">×</button>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>

                    {/* Model Parameters (Restored) */}
                    <div className="space-y-4">
                        <h3 className="text-lg font-semibold text-gray-800 dark:text-gray-200">AI Model Parameters</h3>
                        <div className="p-4 bg-gray-50 dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 space-y-5">
                            <div>
                                <div className="flex justify-between mb-1"><label className="text-xs font-bold text-gray-500 uppercase">Temperature ({currentSettings.temperature})</label></div>
                                <input type="range" min="0" max="1" step="0.1" value={currentSettings.temperature} onChange={(e) => handleChange('temperature', parseFloat(e.target.value))} className="w-full accent-indigo-500" />
                                <div className="flex justify-between text-[10px] text-gray-400"><span>Precise</span><span>Creative</span></div>
                            </div>
                            <div>
                                <div className="flex justify-between mb-1"><label className="text-xs font-bold text-gray-500 uppercase">Top K ({currentSettings.topK})</label></div>
                                <input type="range" min="1" max="100" step="1" value={currentSettings.topK} onChange={(e) => handleChange('topK', parseInt(e.target.value))} className="w-full accent-indigo-500" />
                            </div>
                            <div>
                                <div className="flex justify-between mb-1"><label className="text-xs font-bold text-gray-500 uppercase">Top P ({currentSettings.topP})</label></div>
                                <input type="range" min="0" max="1" step="0.05" value={currentSettings.topP} onChange={(e) => handleChange('topP', parseFloat(e.target.value))} className="w-full accent-indigo-500" />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Safety Settings</label>
                                <select value={currentSettings.safetySettings} onChange={(e) => handleChange('safetySettings', e.target.value)} className="w-full p-2 bg-white dark:bg-gray-800 border rounded text-sm">
                                    <option value="block_none">Block None</option>
                                    <option value="block_few">Block Few</option>
                                    <option value="block_some">Block Some</option>
                                    <option value="block_most">Block Most</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Thinking Budget ({currentSettings.thinkingBudget} tokens)</label>
                                <input type="range" min="0" max="16000" step="1000" value={currentSettings.thinkingBudget} onChange={(e) => handleChange('thinkingBudget', parseInt(e.target.value))} className="w-full accent-indigo-500" />
                                <p className="text-[10px] text-gray-400 mt-1">Set to 0 to disable thinking mode.</p>
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Response Length</label>
                                <div className="flex bg-gray-200 dark:bg-gray-800 rounded-lg p-1 gap-1">
                                    {(['short', 'medium', 'long', 'extreme'] as const).map(l => (
                                        <button 
                                            key={l} 
                                            onClick={() => handleChange('responseLength', l)} 
                                            className={`flex-1 py-1 text-[10px] font-bold uppercase rounded transition-all ${currentSettings.responseLength === l ? 'bg-white dark:bg-gray-600 text-black dark:text-white shadow' : 'text-gray-500'}`}
                                        >
                                            {l}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* --- GENERAL TAB --- */}
            {activeTab === 'general' && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                    <div className="space-y-6">
                        {/* Profile */}
                        <section>
                            <h3 className="text-lg font-semibold text-gray-800 dark:text-gray-200 mb-4">Profile</h3>
                            <div className="flex items-center gap-4 bg-gray-50 dark:bg-gray-900 p-4 rounded-xl border border-gray-200 dark:border-gray-700">
                                <div className="relative w-16 h-16 rounded-full bg-gray-200 dark:bg-gray-700 overflow-hidden flex-shrink-0 border-2 border-gray-300 dark:border-gray-600 group">
                                    {currentSettings.userAvatar ? (
                                        <img src={currentSettings.userAvatar} alt="Avatar" className="w-full h-full object-cover" />
                                    ) : (
                                        <div className="w-full h-full flex items-center justify-center text-2xl">👤</div>
                                    )}
                                    <div className="absolute inset-0 bg-black/50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer" onClick={() => avatarInputRef.current?.click()}>
                                        <span className="text-xs text-white font-bold">Change</span>
                                    </div>
                                    {isValidatingAvatar && (
                                        <div className="absolute inset-0 bg-black/70 flex items-center justify-center">
                                            <div className="animate-spin w-5 h-5 border-2 border-white border-t-transparent rounded-full"></div>
                                        </div>
                                    )}
                                </div>
                                <div className="flex-1">
                                    <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Name</label>
                                    <input type="text" value={currentSettings.userName} onChange={handleNameChange} className={`w-full p-2 bg-white dark:bg-gray-800 border rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm ${isAuthenticated ? 'border-green-500' : 'border-gray-300 dark:border-gray-600'}`} placeholder="Enter name" />
                                    {avatarError && <p className="text-xs text-red-500 mt-1">{avatarError}</p>}
                                </div>
                                <input type="file" ref={avatarInputRef} onChange={handleAvatarSelect} className="hidden" accept="image/*" />
                            </div>
                            {showAuthFlow && (
                                <div className={`mt-2 p-4 bg-red-50 dark:bg-red-900/10 border border-red-200 dark:border-red-800 rounded-xl animate-in fade-in slide-in-from-top-2 ${authError ? 'animate-shake' : ''}`}>
                                    <div className="flex justify-between items-center mb-2">
                                        <label className="block text-xs font-bold text-red-600 dark:text-red-400">{getAuthLabel()}</label>
                                        <span className="text-[10px] bg-red-200 dark:bg-red-800 text-red-800 dark:text-red-200 px-1.5 py-0.5 rounded-md font-mono">Step {authStage + 1}/5</span>
                                    </div>
                                    <div className="flex gap-2">
                                        <input type={authStage === 4 ? "text" : "password"} value={passwordInput} onChange={(e) => setPasswordInput(e.target.value)} className="flex-1 p-2 bg-white dark:bg-gray-800 border border-red-300 dark:border-red-700 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-500" autoFocus placeholder={authStage === 4 ? "Answer..." : "Enter code"} onKeyDown={handleKeyDownAuth} />
                                        <button onClick={handleAuthSubmit} className="px-3 bg-red-600 text-white rounded-lg font-bold text-sm hover:bg-red-500 transition-colors">Next</button>
                                    </div>
                                </div>
                            )}
                        </section>

                        {/* Language & Voice */}
                        <section>
                            <h3 className="text-lg font-semibold text-gray-800 dark:text-gray-200 mb-4">Voice & Language</h3>
                            <div className="grid grid-cols-2 gap-4 p-4 bg-gray-50 dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700">
                                <div>
                                    <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Language</label>
                                    <select value={currentSettings.language} onChange={(e) => handleChange('language', e.target.value)} className="w-full p-2 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-lg text-sm">
                                        {languages.map(l => <option key={l} value={l}>{l}</option>)}
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Voice</label>
                                    <select value={currentSettings.ttsVoice} onChange={(e) => handleChange('ttsVoice', e.target.value as any)} className="w-full p-2 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-lg text-sm">
                                        <optgroup label="English">
                                            {EnglishMaleVoices.map(v => <option key={v} value={v}>{v} (M)</option>)}
                                            {EnglishFemaleVoices.map(v => <option key={v} value={v}>{v} (F)</option>)}
                                        </optgroup>
                                        <optgroup label="International">
                                            {HindiMaleVoices.map(v => <option key={v} value={v}>{v} (M)</option>)}
                                            {HindiFemaleVoices.map(v => <option key={v} value={v}>{v} (F)</option>)}
                                        </optgroup>
                                    </select>
                                </div>
                            </div>
                        </section>
                    </div>

                    <div className="space-y-6">
                        {/* Context & Localization (Restored) */}
                        <section>
                            <h3 className="text-lg font-semibold text-gray-800 dark:text-gray-200 mb-4">Context & Localization</h3>
                            <div className="space-y-4 p-4 bg-gray-50 dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700">
                                <div>
                                    <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Search Region</label>
                                    <input type="text" value={currentSettings.searchRegion} onChange={(e) => handleChange('searchRegion', e.target.value)} className="w-full p-2 bg-white dark:bg-gray-800 border rounded text-sm" placeholder="e.g., US, IN, JP" />
                                </div>
                                <div className="flex items-center justify-between">
                                    <label className="text-xs font-bold text-gray-500 uppercase">Include Time in Context</label>
                                    <input type="checkbox" checked={currentSettings.includeTime} onChange={(e) => handleChange('includeTime', e.target.checked)} className="accent-indigo-500 w-4 h-4" />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Date Format</label>
                                    <select value={currentSettings.dateFormat} onChange={(e) => handleChange('dateFormat', e.target.value)} className="w-full p-2 bg-white dark:bg-gray-800 border rounded text-sm">
                                        <option value="DD/MM/YYYY">DD/MM/YYYY</option>
                                        <option value="MM/DD/YYYY">MM/DD/YYYY</option>
                                    </select>
                                </div>
                            </div>
                        </section>
                    </div>
                </div>
            )}

        </div>

        {/* Footer */}
        <div className="p-6 border-t border-gray-200 dark:border-gray-700 flex justify-end gap-3 bg-gray-50 dark:bg-gray-900 mt-auto flex-shrink-0">
            <button onClick={onClose} className="px-6 py-2.5 rounded-xl font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors">
                Cancel
            </button>
            <button onClick={handleSave} className="px-8 py-2.5 rounded-xl font-bold bg-theme-primary text-white shadow-lg hover:shadow-xl hover:-translate-y-0.5 transition-all">
                Save Changes
            </button>
        </div>
      </div>
    </div>
  );
};

export default SettingsModal;
