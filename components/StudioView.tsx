
import React, { useState, useRef, useEffect, useCallback } from 'react';
import type { ImageSession, AppSettings } from '../types';
import { generateImage, editImage, generateTitleForChat, ApiKeyError } from '../services/geminiService';
import { DownloadIcon } from './icons/DownloadIcon';
import { UploadIcon } from './icons/UploadIcon';
import { PlusIcon } from './icons/PlusIcon';
import { ImageIcon } from './icons/ImageIcon';
import { CloseIcon } from './icons/CloseIcon';
import { copyToClipboard } from '../utils/clipboard';

interface StudioViewProps {
  session: ImageSession;
  updateSession: (data: Partial<ImageSession>) => void;
  showToast: (message: string) => void;
  settings: AppSettings;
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

const aspectRatios = [
    { label: 'Square', value: '1:1' },
    { label: 'Landscape', value: '16:9' },
    { label: 'Portrait', value: '9:16' },
    { label: 'Wide', value: '4:3' },
    { label: 'Tall', value: '3:4' },
];

const models = [
    { id: 'gemini-2.5-flash-image', name: 'Nano Banana (Fast)' },
    { id: 'imagen-4.0-generate-001', name: 'Imagen 4 (Photoreal)' },
];

const LoadingSpinner: React.FC<{text: string}> = ({ text }) => (
    <div className="absolute inset-0 bg-gray-900/80 flex flex-col items-center justify-center rounded-xl z-10 backdrop-blur-sm">
        <svg className="animate-spin h-10 w-10 text-indigo-400" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
        </svg>
        <p className="mt-4 text-lg font-semibold animate-pulse">{text}</p>
    </div>
);

const StudioView: React.FC<StudioViewProps> = ({ session, updateSession, showToast, settings }) => {
  const [prompt, setPrompt] = useState(session.prompt);
  const [editPrompt, setEditPrompt] = useState('');
  const [extendPrompt, setExtendPrompt] = useState('');
  const [aspectRatio, setAspectRatio] = useState(session.aspectRatio || '1:1');
  const [selectedModel, setSelectedModel] = useState(session.selectedModel || 'gemini-2.5-flash-image');
  const [numberOfImages, setNumberOfImages] = useState(session.numberOfImages || 1);
  const [error, setError] = useState<string | null>(null);
  const [viewImageIndex, setViewImageIndex] = useState(0);
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const refInputRef = useRef<HTMLInputElement>(null);
  const faceSwapFileInputRef = useRef<HTMLInputElement>(null);

  const isLoading = session.status === 'GENERATING' || session.status === 'EDITING' || session.status === 'UPLOADING';

  const getLoadingText = () => {
    switch (session.status) {
        case 'GENERATING': return 'Generating...';
        case 'EDITING': return 'Applying edit...';
        case 'UPLOADING': return 'Uploading...';
        default: return '';
    }
  };
  const loadingText = getLoadingText();

  // Max image logic
  const maxImages = settings.isOwner ? 10 : 3;

  useEffect(() => {
    setPrompt(session.prompt);
    setAspectRatio(session.aspectRatio || '1:1');
    const validModel = models.find(m => m.id === session.selectedModel) ? session.selectedModel : 'gemini-2.5-flash-image';
    setSelectedModel(validModel || 'gemini-2.5-flash-image');
    setNumberOfImages(session.numberOfImages || 1);
  }, [session.id]);

  const handleLongPress = useCallback(() => {
    const currentImage = session.generatedImages && session.generatedImages.length > 0 ? session.generatedImages[viewImageIndex] : session.imageUrl;
    if (!currentImage) return;
    copyToClipboard(currentImage).then(() => {
        showToast('Copied image URL!');
    }).catch(err => {
        console.error('Failed to copy URL: ', err);
        showToast('Failed to copy!');
    });
  }, [session.imageUrl, session.generatedImages, viewImageIndex, showToast]);

  const longPressHandlers = useLongPress(handleLongPress);

  const fileToDataUrl = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });
  };

  const handleUploadClick = () => fileInputRef.current?.click();

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      updateSession({ status: 'UPLOADING' });
      setError(null);
      try {
        const dataUrl = await fileToDataUrl(file);
        updateSession({
          imageUrl: dataUrl,
          generatedImages: [dataUrl],
          prompt: `Uploaded: ${file.name}`,
          title: file.name,
          status: 'SUCCESS',
        });
      } catch (err) {
        setError('Failed to load image.');
        updateSession({ status: 'ERROR' });
        console.error(err);
      } finally {
        if (event.target) event.target.value = ''; // Reset file input
      }
    }
  };

  const handleRefImageChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      if (file) {
          try {
              const dataUrl = await fileToDataUrl(file);
              updateSession({ referenceImageUrl: dataUrl });
          } catch (err) {
              console.error("Failed to load reference image", err);
              showToast("Failed to load reference image");
          } finally {
              if (event.target) event.target.value = '';
          }
      }
  };

  const handleGenerate = async () => {
    if (!prompt.trim() || isLoading) return;
    updateSession({ status: 'GENERATING', prompt, aspectRatio, selectedModel, numberOfImages });
    setError(null);
    try {
      // 1. Generate Images
      const images = await generateImage(prompt, {
          model: selectedModel,
          aspectRatio: aspectRatio,
          referenceImageUrl: session.referenceImageUrl,
          numberOfImages: numberOfImages
      });

      // 2. Generate Title (only for first one if single, or general topic)
      const title = await generateTitleForChat(prompt).catch(() => prompt.substring(0, 20));

      updateSession({ 
          prompt, 
          imageUrl: images[0], // Set primary
          generatedImages: images, // Store all
          title, 
          aspectRatio, 
          status: 'SUCCESS' 
      });
      setViewImageIndex(0); // Reset view to first image

    } catch (err: any) {
      let message = 'Failed to generate image. Please check your API key and try again.';
      if (err instanceof ApiKeyError) {
          message = 'API Key is not configured. Image generation is unavailable.';
      } else if (err.message) {
          message = err.message;
      }
      setError(message);
      updateSession({ status: 'ERROR' });
      console.error(err);
    }
  };

  const handleEdit = async (prompt: string, extraImageUrls: string[] = []) => {
    const currentImage = session.generatedImages && session.generatedImages.length > 0 ? session.generatedImages[viewImageIndex] : session.imageUrl;
    if (!prompt.trim() || isLoading || !currentImage) return;
    
    updateSession({ status: 'EDITING' });
    setError(null);
    try {
        const allImageUrls = [currentImage, ...extraImageUrls];
        const newImageUrl = await editImage(prompt, allImageUrls, selectedModel);
        
        // When editing, we usually get 1 result back. We replace the current view or add to list?
        // Let's replace the current list with the new result to focus on it.
        updateSession({ imageUrl: newImageUrl, generatedImages: [newImageUrl], status: 'SUCCESS' });
        setViewImageIndex(0);
        setEditPrompt('');
    } catch (err: any) {
        let message = 'Failed to edit image. Please try again.';
        if (err instanceof ApiKeyError) {
            message = 'API Key is not configured. Image editing is unavailable.';
        }
        setError(message);
        updateSession({ status: 'ERROR' });
        console.error(err);
    }
  };

  const handleSimpleEdit = () => {
    if (!editPrompt.trim()) return;
    handleEdit(editPrompt);
  };
  
  const handleDownload = () => {
    const currentImage = session.generatedImages && session.generatedImages.length > 0 ? session.generatedImages[viewImageIndex] : session.imageUrl;
    if (!currentImage) return;
    const link = document.createElement('a');
    link.href = currentImage;
    const fileName = (session.title || '').replace(/[^a-z0-9]/gi, '_').slice(0, 50);
    link.download = `${fileName || 'aurora-ai-image'}-${viewImageIndex + 1}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleStartOver = () => {
    updateSession({ imageUrl: null, generatedImages: [], prompt: '', title: 'New Image', aspectRatio: '1:1', status: 'IDLE', referenceImageUrl: null });
    setPrompt('');
    setEditPrompt('');
    setExtendPrompt('');
    setAspectRatio('1:1');
    setNumberOfImages(1);
  };
  
  const handleRemoveBackground = () => {
      handleEdit("Remove the background and make the new background transparent.");
  };
  
  const handleUpscale = () => {
      handleEdit("Upscale this image to a higher resolution. Sharpen details, enhance clarity, and improve the overall quality without changing the content or style.");
  };
  
  const handleFaceSwapClick = () => {
      if (isLoading || !session.imageUrl) return;
      faceSwapFileInputRef.current?.click();
  };

  const handleFaceFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      const currentImage = session.generatedImages && session.generatedImages.length > 0 ? session.generatedImages[viewImageIndex] : session.imageUrl;

      if (file && currentImage) {
          try {
              const faceDataUrl = await fileToDataUrl(file);
              const faceSwapPrompt = "Analyze the two provided images. The first image is the source image. The second image contains a face to use. In the source image, identify the primary face and replace it with the face from the second image. Ensure the swap is seamless, matching the lighting, angle, and skin tone of the source image.";
              await handleEdit(faceSwapPrompt, [faceDataUrl]);
          } catch (err) {
              setError('Failed to perform face swap. Please try again.');
              updateSession({ status: 'ERROR' });
              console.error(err);
          } finally {
              if (event.target) event.target.value = ''; // Reset file input
          }
      }
  };

  const handleExtend = () => {
    const finalPrompt = `Extend this image to an aspect ratio of ${aspectRatio}, filling in the new areas naturally and matching the existing style. The user has described the desired additions as: "${extendPrompt || 'continue the image scenery'}".`;
    handleEdit(finalPrompt);
  }

  const hasImages = (session.generatedImages && session.generatedImages.length > 0) || session.imageUrl;
  const currentDisplayImage = (session.generatedImages && session.generatedImages.length > 0) ? session.generatedImages[viewImageIndex] : session.imageUrl;

  if (hasImages && currentDisplayImage) {
    return (
      <div className="flex flex-col h-full p-4 md:p-8 overflow-y-auto">
        <input type="file" accept="image/*" ref={faceSwapFileInputRef} onChange={handleFaceFileChange} className="hidden" />
        <div className="w-full max-w-5xl mx-auto">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                <div className="flex flex-col gap-4">
                    <div className="relative group w-full aspect-square bg-gray-900/50 rounded-xl flex items-center justify-center overflow-hidden" {...longPressHandlers}>
                        <img src={currentDisplayImage} alt={session.prompt} className="shadow-2xl object-contain w-full h-full" />
                        {isLoading && <LoadingSpinner text={loadingText} />}
                        <div className="absolute top-2 right-2 bg-black/60 text-white px-2 py-1 rounded text-xs">
                            {viewImageIndex + 1} / {session.generatedImages?.length || 1}
                        </div>
                    </div>
                    {/* Thumbnail Grid */}
                    {session.generatedImages && session.generatedImages.length > 1 && (
                        <div className="flex gap-2 overflow-x-auto pb-2 custom-scrollbar">
                            {session.generatedImages.map((img, idx) => (
                                <button 
                                    key={idx} 
                                    onClick={() => setViewImageIndex(idx)}
                                    className={`relative w-16 h-16 flex-shrink-0 rounded-lg overflow-hidden border-2 transition-all ${viewImageIndex === idx ? 'border-indigo-500 scale-105' : 'border-transparent opacity-70 hover:opacity-100'}`}
                                >
                                    <img src={img} className="w-full h-full object-cover" alt={`Variant ${idx + 1}`} />
                                </button>
                            ))}
                        </div>
                    )}
                </div>

                <div className="space-y-6">
                    <div>
                        <h3 className="text-xl font-bold mb-3 text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-pink-500">Editing Tools</h3>
                         <div className="relative">
                            <input
                                type="text"
                                value={editPrompt}
                                onChange={(e) => setEditPrompt(e.target.value)}
                                onKeyDown={(e) => e.key === 'Enter' && handleSimpleEdit()}
                                placeholder="Describe an edit... e.g., 'make the sky purple'"
                                className="w-full p-4 pr-24 bg-gray-800/50 border border-gray-700/50 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-shadow disabled:opacity-50"
                                disabled={isLoading}
                            />
                            <button onClick={handleSimpleEdit} disabled={isLoading || !editPrompt.trim()} className="absolute right-3 top-1/2 -translate-y-1/2 px-4 py-2 bg-indigo-600 rounded-md disabled:bg-gray-500 hover:bg-indigo-500 transition-colors font-semibold">
                                Apply
                            </button>
                        </div>
                    </div>
                    
                    <div className="p-4 bg-gray-800/40 rounded-lg space-y-3">
                        <h4 className="font-semibold text-gray-300">Quick Actions</h4>
                        <div className="grid grid-cols-2 gap-3">
                            <button onClick={handleRemoveBackground} disabled={isLoading} className="p-2 bg-gray-700/70 rounded-md hover:bg-gray-700 disabled:opacity-50 text-sm">Remove Background</button>
                            <button onClick={handleUpscale} disabled={isLoading} className="p-2 bg-gray-700/70 rounded-md hover:bg-gray-700 disabled:opacity-50 text-sm">Upscale Quality</button>
                            <button onClick={handleFaceSwapClick} disabled={isLoading} className="p-2 bg-gray-700/70 rounded-md hover:bg-gray-700 disabled:opacity-50 text-sm">Face Swap</button>
                        </div>
                    </div>

                    <div className="p-4 bg-gray-800/40 rounded-lg space-y-3">
                        <h4 className="font-semibold text-gray-300">Extend Image (Outpainting)</h4>
                        <textarea
                            value={extendPrompt}
                            onChange={(e) => setExtendPrompt(e.target.value)}
                            placeholder="Describe what to add in the new areas..."
                            className="w-full p-3 bg-gray-700/70 rounded-lg resize-none focus:outline-none focus:ring-1 focus:ring-indigo-500 transition-shadow disabled:opacity-50"
                            rows={2}
                            disabled={isLoading}
                        />
                         <div className="flex flex-wrap items-center gap-2">
                            {aspectRatios.map(ratio => (
                                <button key={ratio.value} onClick={() => setAspectRatio(ratio.value)} disabled={isLoading}
                                    className={`px-3 py-1 text-xs rounded-lg font-semibold transition-colors disabled:opacity-50 ${aspectRatio === ratio.value ? 'bg-indigo-600 text-white' : 'bg-gray-700/70 hover:bg-gray-600'}`}>
                                    {ratio.label}
                                </button>
                            ))}
                        </div>
                        <button onClick={handleExtend} disabled={isLoading} className="w-full p-2 bg-indigo-600/80 rounded-md hover:bg-indigo-600 disabled:bg-gray-500 font-semibold">Extend Canvas</button>
                    </div>

                     <div className="flex items-center justify-center gap-4 pt-4">
                        <button onClick={handleDownload} disabled={isLoading} className="flex items-center gap-2 px-4 py-2 bg-gray-700/50 rounded-lg hover:bg-gray-700 transition-colors disabled:opacity-50">
                            <DownloadIcon className="w-5 h-5" /> Download
                        </button>
                        <button onClick={handleStartOver} disabled={isLoading} className="flex items-center gap-2 px-4 py-2 bg-gray-700/50 rounded-lg hover:bg-gray-700 transition-colors disabled:opacity-50">
                            <PlusIcon className="w-5 h-5" /> New Image
                        </button>
                    </div>
                </div>

            </div>
             {error && <p className="text-red-500 mt-4 text-center">{error}</p>}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center h-full p-4 overflow-y-auto">
        <input type="file" accept="image/*" ref={fileInputRef} onChange={handleFileChange} className="hidden" />
        <input type="file" accept="image/*" ref={refInputRef} onChange={handleRefImageChange} className="hidden" />
        <div className="w-full max-w-2xl text-center relative my-auto">
            {isLoading && <LoadingSpinner text={loadingText} />}
            <h2 className="text-3xl font-bold mb-2 text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-pink-500">
                Image Studio
            </h2>
            <p className="text-gray-400 mb-8">Create stunning visuals with Google's most advanced models.</p>
            
            {/* Configuration Panel */}
            <div className="mb-6 grid grid-cols-1 sm:grid-cols-3 gap-4 bg-gray-800/30 p-4 rounded-xl border border-gray-700/30">
                <div className="flex flex-col gap-1 text-left">
                    <label className="text-xs font-semibold text-gray-400 uppercase">Model</label>
                    <select 
                        value={selectedModel}
                        onChange={e => setSelectedModel(e.target.value as any)}
                        disabled={isLoading}
                        className="bg-gray-700 text-white text-sm rounded-lg p-2 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                    >
                        {models.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
                    </select>
                </div>

                <div className="flex flex-col gap-1 text-left">
                    <label className="text-xs font-semibold text-gray-400 uppercase">Aspect Ratio</label>
                    <select 
                        value={aspectRatio}
                        onChange={e => setAspectRatio(e.target.value)}
                        disabled={isLoading}
                        className="bg-gray-700 text-white text-sm rounded-lg p-2 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                    >
                        {aspectRatios.map(r => <option key={r.value} value={r.value}>{r.label} ({r.value})</option>)}
                    </select>
                </div>

                <div className="flex flex-col gap-1 text-left">
                    <label className="text-xs font-semibold text-gray-400 uppercase">Count ({numberOfImages})</label>
                    <input 
                        type="range"
                        min="1"
                        max={maxImages}
                        value={numberOfImages}
                        onChange={(e) => setNumberOfImages(parseInt(e.target.value))}
                        disabled={isLoading}
                        className="w-full h-8 accent-indigo-500 cursor-pointer"
                        title={`Generate up to ${maxImages} images`}
                    />
                </div>
            </div>

            <div className="relative mb-4">
                <textarea
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    placeholder="e.g., A cinematic photo of a raccoon wearing a tiny chef's hat, cooking a gourmet meal in a rustic kitchen"
                    className="w-full p-4 pr-32 pb-16 bg-gray-800/50 border border-gray-700/50 rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-shadow"
                    rows={3}
                    disabled={isLoading}
                />
                
                {session.referenceImageUrl && (
                   <div className="absolute left-4 bottom-4 z-10 animate-in fade-in zoom-in duration-200">
                      <div className="relative group w-12 h-12 bg-gray-700 rounded-lg border border-gray-600 overflow-hidden">
                          <img src={session.referenceImageUrl} className="w-full h-full object-cover" alt="Reference" />
                          <button 
                              onClick={() => updateSession({ referenceImageUrl: null })} 
                              className="absolute inset-0 bg-black/60 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                              title="Remove Reference Image"
                          >
                              <CloseIcon className="w-4 h-4 text-white" />
                          </button>
                      </div>
                   </div>
                )}

                <div className="absolute right-4 bottom-4 flex items-center gap-2">
                    {!session.referenceImageUrl && selectedModel !== 'imagen-4.0-generate-001' && (
                        <button 
                            onClick={() => refInputRef.current?.click()} 
                            className="p-2 bg-gray-700/50 hover:bg-gray-600 rounded-md text-gray-300 hover:text-white transition-colors" 
                            title="Add Reference Image for Generation"
                            disabled={isLoading}
                        >
                            <ImageIcon className="w-5 h-5" />
                        </button>
                    )}
                    <button onClick={handleGenerate} disabled={isLoading || !prompt.trim()} className="px-6 py-2 bg-indigo-600 rounded-md disabled:bg-gray-500 hover:bg-indigo-500 transition-colors font-semibold text-white">
                        {isLoading ? 'Generating...' : 'Generate'}
                    </button>
                </div>
            </div>

            <div className="flex items-center justify-center gap-4 my-6">
                <hr className="w-full border-gray-700/50" />
                <span className="text-gray-500 font-semibold">OR</span>
                <hr className="w-full border-gray-700/50" />
            </div>

            <button onClick={handleUploadClick} disabled={isLoading} className="flex items-center justify-center gap-3 w-full max-w-xs mx-auto p-3 bg-gray-700/50 text-white font-semibold rounded-lg shadow-lg hover:bg-gray-700 transition-colors duration-300 disabled:opacity-50">
                <UploadIcon />
                Upload an Image to Edit
            </button>
            {error && <p className="text-red-500 mt-4">{error}</p>}
        </div>
    </div>
  );
};

export default StudioView;
