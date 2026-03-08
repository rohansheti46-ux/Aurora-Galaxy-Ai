
import React from 'react';
import { CloseIcon } from './icons/CloseIcon';
import { DownloadIcon } from './icons/DownloadIcon';

interface LightboxProps {
  imageUrl: string | null;
  onClose: () => void;
}

const Lightbox: React.FC<LightboxProps> = ({ imageUrl, onClose }) => {
  if (!imageUrl) return null;

  const handleDownload = () => {
      const link = document.createElement('a');
      link.href = imageUrl;
      link.download = `image-${Date.now()}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
  };

  return (
    <div className="fixed inset-0 z-[100] bg-black/90 backdrop-blur-md flex flex-col items-center justify-center animate-in fade-in duration-200" onClick={onClose}>
        <div className="absolute top-4 right-4 flex gap-4">
            <button 
                onClick={(e) => { e.stopPropagation(); handleDownload(); }} 
                className="p-3 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors backdrop-blur-md"
                title="Download"
            >
                <DownloadIcon />
            </button>
            <button 
                onClick={onClose} 
                className="p-3 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors backdrop-blur-md"
                title="Close"
            >
                <CloseIcon />
            </button>
        </div>
        <img 
            src={imageUrl} 
            alt="Fullscreen" 
            className="max-w-[95vw] max-h-[90vh] object-contain rounded-lg shadow-2xl" 
            onClick={(e) => e.stopPropagation()}
        />
    </div>
  );
};

export default Lightbox;
