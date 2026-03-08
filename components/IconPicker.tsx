
import React from 'react';

interface IconPickerProps {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (icon: string) => void;
}

const emojiCategories = {
  'People': ['😀', '😎', '🧑‍💻', '🎨', '🤔', '💡', '💬', '🎉'],
  'Nature': ['🌍', '🌲', '🌿', '🚀', '⭐', '☀️', '🌙', '🌊'],
  'Objects': ['💻', '📱', '📝', '📎', '📁', '🎵', '🎬', '🎙️'],
  'Symbols': ['❤️', '✅', '❌', '🔍', '⚙️', '💡', '❓', '🔊'],
  'Food': ['🍕', '🍔', '☕', '🧪', '🧬', '🔬', '💡', '🤖'],
};


const IconPicker: React.FC<IconPickerProps> = ({ isOpen, onClose, onSelect }) => {
  if (!isOpen) return null;

  const handleSelect = (icon: string) => {
    onSelect(icon);
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div 
        className="bg-gray-800 rounded-2xl shadow-2xl w-full max-w-sm border border-gray-700/50 transform transition-all flex flex-col" 
        onClick={e => e.stopPropagation()}
      >
        <div className="p-4 border-b border-gray-700/50">
          <h3 className="text-lg font-semibold text-center">Select an Icon</h3>
        </div>
        <div className="p-4 space-y-4 overflow-y-auto max-h-80">
          {Object.entries(emojiCategories).map(([category, emojis]) => (
            <div key={category}>
              <h4 className="text-sm font-semibold text-gray-400 mb-2">{category}</h4>
              <div className="grid grid-cols-8 gap-2">
                {emojis.map(emoji => (
                  <button 
                    key={emoji} 
                    onClick={() => handleSelect(emoji)}
                    className="p-2 text-2xl rounded-lg hover:bg-gray-700/50 transition-colors"
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default IconPicker;
