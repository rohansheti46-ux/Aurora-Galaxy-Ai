
import React, { useRef, useState, useEffect } from 'react';
import { CloseIcon } from './icons/CloseIcon';
import { BrushIcon } from './icons/BrushIcon';
import { TrashIcon } from './icons/TrashIcon';

interface DrawingModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (dataUrl: string) => void;
}

const colors = ['#000000', '#FFFFFF', '#EF4444', '#22C55E', '#3B82F6', '#EAB308', '#A855F7'];
const brushSizes = [2, 5, 10, 20];

const DrawingModal: React.FC<DrawingModalProps> = ({ isOpen, onClose, onSave }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [color, setColor] = useState('#000000');
  const [size, setSize] = useState(5);
  
  useEffect(() => {
      if (isOpen && canvasRef.current) {
          const canvas = canvasRef.current;
          const ctx = canvas.getContext('2d');
          if (ctx) {
              // Fill white background
              ctx.fillStyle = '#FFFFFF';
              ctx.fillRect(0, 0, canvas.width, canvas.height);
          }
      }
  }, [isOpen]);

  if (!isOpen) return null;

  const startDrawing = (e: React.MouseEvent | React.TouchEvent) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    setIsDrawing(true);
    const { offsetX, offsetY } = getCoordinates(e, canvas);
    ctx.beginPath();
    ctx.moveTo(offsetX, offsetY);
    ctx.lineWidth = size;
    ctx.lineCap = 'round';
    ctx.strokeStyle = color;
  };

  const draw = (e: React.MouseEvent | React.TouchEvent) => {
    if (!isDrawing || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    
    const { offsetX, offsetY } = getCoordinates(e, canvas);
    ctx.lineTo(offsetX, offsetY);
    ctx.stroke();
  };

  const stopDrawing = () => {
    setIsDrawing(false);
    if (canvasRef.current) {
        const ctx = canvasRef.current.getContext('2d');
        ctx?.closePath();
    }
  };

  const getCoordinates = (e: React.MouseEvent | React.TouchEvent, canvas: HTMLCanvasElement) => {
      let clientX, clientY;
      if ('touches' in e) {
          const rect = canvas.getBoundingClientRect();
          clientX = e.touches[0].clientX - rect.left;
          clientY = e.touches[0].clientY - rect.top;
      } else {
          clientX = (e as React.MouseEvent).nativeEvent.offsetX;
          clientY = (e as React.MouseEvent).nativeEvent.offsetY;
      }
      return { offsetX: clientX, offsetY: clientY };
  };

  const handleSave = () => {
      if (canvasRef.current) {
          onSave(canvasRef.current.toDataURL('image/png'));
          onClose();
      }
  };
  
  const handleClear = () => {
      if (canvasRef.current) {
          const ctx = canvasRef.current.getContext('2d');
          if (ctx) {
              ctx.fillStyle = '#FFFFFF';
              ctx.fillRect(0, 0, canvasRef.current.width, canvasRef.current.height);
          }
      }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl w-full max-w-3xl flex flex-col max-h-[95vh] overflow-hidden border border-gray-200 dark:border-gray-700">
        
        {/* Header */}
        <div className="p-4 border-b border-gray-200 dark:border-gray-700 flex justify-between items-center bg-gray-50 dark:bg-gray-900">
            <h3 className="font-bold text-gray-800 dark:text-white flex items-center gap-2">
                <BrushIcon className="w-5 h-5 text-indigo-500" />
                Whiteboard
            </h3>
            <button onClick={onClose} className="p-2 hover:bg-gray-200 dark:hover:bg-gray-700 rounded-full transition-colors text-gray-500 dark:text-gray-400">
                <CloseIcon className="w-6 h-6" />
            </button>
        </div>

        {/* Canvas Area */}
        <div className="flex-1 bg-gray-200 dark:bg-gray-900 relative overflow-auto flex items-center justify-center p-4">
            <canvas
                ref={canvasRef}
                width={800}
                height={600}
                onMouseDown={startDrawing}
                onMouseMove={draw}
                onMouseUp={stopDrawing}
                onMouseLeave={stopDrawing}
                onTouchStart={startDrawing}
                onTouchMove={draw}
                onTouchEnd={stopDrawing}
                className="bg-white shadow-lg cursor-crosshair rounded-md touch-none"
                style={{ maxWidth: '100%', maxHeight: '100%' }}
            />
        </div>

        {/* Toolbar */}
        <div className="p-4 bg-white dark:bg-gray-800 border-t border-gray-200 dark:border-gray-700 flex flex-wrap gap-4 items-center justify-between">
            <div className="flex items-center gap-4 flex-wrap">
                {/* Colors */}
                <div className="flex gap-1.5">
                    {colors.map(c => (
                        <button
                            key={c}
                            onClick={() => setColor(c)}
                            className={`w-8 h-8 rounded-full border-2 shadow-sm transition-transform hover:scale-110 ${color === c ? 'border-indigo-500 scale-110' : 'border-gray-200 dark:border-gray-600'}`}
                            style={{ backgroundColor: c }}
                        />
                    ))}
                </div>
                
                {/* Sizes */}
                <div className="flex items-center gap-2 border-l border-gray-200 dark:border-gray-700 pl-4">
                    {brushSizes.map(s => (
                        <button
                            key={s}
                            onClick={() => setSize(s)}
                            className={`rounded-full bg-gray-800 dark:bg-gray-200 transition-all ${size === s ? 'opacity-100 ring-2 ring-indigo-500' : 'opacity-30 hover:opacity-60'}`}
                            style={{ width: s + 4, height: s + 4 }}
                        />
                    ))}
                </div>
                
                <button onClick={handleClear} className="p-2 hover:bg-red-100 dark:hover:bg-red-900/30 rounded-lg text-red-500 transition-colors" title="Clear Canvas">
                    <TrashIcon className="w-5 h-5" />
                </button>
            </div>

            <div className="flex gap-2">
                <button onClick={onClose} className="px-4 py-2 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors font-medium">Cancel</button>
                <button onClick={handleSave} className="px-6 py-2 bg-indigo-600 text-white rounded-lg shadow-md hover:bg-indigo-500 transition-colors font-bold">Use Drawing</button>
            </div>
        </div>
      </div>
    </div>
  );
};

export default DrawingModal;
