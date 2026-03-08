import React, { useState, useCallback, useRef, useEffect } from 'react';
import { CopyIcon } from './icons/CopyIcon';
import { copyToClipboard } from '../utils/clipboard';

interface CodeBlockProps {
  files: { fileName: string; language: string; content: string; }[];
  showToast: (message: string) => void;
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

const CodeBlock: React.FC<CodeBlockProps> = ({ files, showToast }) => {
  const [activeFile, setActiveFile] = useState(files.find(f => f.fileName === 'index.html')?.fileName || files[0]?.fileName || '');
  const [copyStatus, setCopyStatus] = useState('Copy');
  
  const activeFileContent = files.find(f => f.fileName === activeFile)?.content || '';
  const codeRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (codeRef.current && (window as any).hljs) {
        (window as any).hljs.highlightElement(codeRef.current);
    }
  }, [activeFileContent, activeFile]);

  const handleCopy = () => {
    copyToClipboard(activeFileContent).then(() => {
        setCopyStatus('Copied!');
        setTimeout(() => setCopyStatus('Copy'), 2000);
    }, () => {
        setCopyStatus('Failed!');
        setTimeout(() => setCopyStatus('Copy'), 2000);
    });
  };
  
  const handleLongPressCode = useCallback(() => {
    if (!activeFileContent) return;
    copyToClipboard(activeFileContent).then(() => {
        showToast('Copied code to clipboard!');
    }).catch(err => {
        console.error('Failed to copy code: ', err);
        showToast('Failed to copy code!');
    });
  }, [activeFileContent, showToast]);

  const longPressHandlers = useLongPress(handleLongPressCode);

  if (files.length === 0) return null;

  return (
    <div className="bg-gray-900/70 rounded-xl border border-gray-700/50 my-2 overflow-hidden">
        <div className="flex items-center justify-between bg-gray-800/50 p-2 border-b border-gray-700/50">
            <div className="flex items-center gap-2 overflow-x-auto">
                {files.map(file => (
                    <button 
                        key={file.fileName}
                        onClick={() => setActiveFile(file.fileName)}
                        className={`px-3 py-1 text-xs rounded-md font-semibold transition-colors ${activeFile === file.fileName ? 'bg-indigo-600' : 'bg-gray-700 hover:bg-gray-600'}`}
                    >
                        {file.fileName}
                    </button>
                ))}
            </div>
            <button onClick={handleCopy} className="flex items-center gap-1.5 px-3 py-1 text-xs bg-gray-700 rounded-md hover:bg-gray-600 flex-shrink-0">
                <CopyIcon className="w-4 h-4" />
                {copyStatus}
            </button>
        </div>
        <div className="max-h-96 overflow-auto" {...longPressHandlers}>
            <pre className="p-0 m-0 bg-transparent border-0"><code ref={codeRef} className={`language-${files.find(f => f.fileName === activeFile)?.language} p-4 block`}>{activeFileContent}</code></pre>
        </div>
    </div>
  )
};

export default CodeBlock;