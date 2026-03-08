
import React, { useState, useEffect } from 'react';
import type { AllInOneSession, AllInOneMessage, ImageSession, VideoGeneration } from '../types';

const MAX_HISTORY_ITEMS = 50;
const MAX_MESSAGES_PER_SESSION = 100;

/**
 * Sanitizes the all-in-one history to prevent exceeding localStorage quota.
 */
function sanitizeAllInOneHistoryForStorage(history: AllInOneSession[]): AllInOneSession[] {
    if (!Array.isArray(history)) return [];

    const limitedHistory = history.slice(0, MAX_HISTORY_ITEMS);

    return limitedHistory.map(session => {
        if (!session.messages) return session;

        const limitedMessages = session.messages.slice(-MAX_MESSAGES_PER_SESSION);

        const sanitizedMessages = limitedMessages.map(msg => {
            const sanitizedMsg: AllInOneMessage = { ...msg };
            let extraContent = '';

            if (sanitizedMsg.attachments && sanitizedMsg.attachments.length > 0) {
                 extraContent += `\n\n*[${sanitizedMsg.attachments.length} attachment(s) were included but are not saved in history to conserve space.]*`;
                 delete sanitizedMsg.attachments;
            }

            if (sanitizedMsg.imageUrl && sanitizedMsg.imageUrl.startsWith('data:image')) {
                extraContent += "\n\n*[Image was generated but is not saved in history to conserve space.]*";
                delete sanitizedMsg.imageUrl;
            }
            
            if (sanitizedMsg.videoUrl && sanitizedMsg.videoUrl.startsWith('blob:')) {
                extraContent += "\n\n*[Video was generated but is not saved in history to conserve space.]*";
                delete sanitizedMsg.videoUrl;
            }
            
            if (sanitizedMsg.audioUrl && sanitizedMsg.audioUrl.startsWith('blob:')) {
                extraContent += "\n\n*[Audio was generated but is not saved in history to conserve space.]*";
                delete sanitizedMsg.audioUrl;
            }
            
            delete sanitizedMsg.progressMessage;

            if (extraContent) {
                sanitizedMsg.content = (sanitizedMsg.content || '') + extraContent;
            }

            return sanitizedMsg;
        });

        return { ...session, messages: sanitizedMessages };
    });
}

function sanitizeImageHistoryForStorage(history: ImageSession[]): ImageSession[] {
    if (!Array.isArray(history)) return [];
    
    // Limit history length strictly
    const limitedHistory = history.slice(0, MAX_HISTORY_ITEMS);

    return limitedHistory.map(session => {
        const s = { ...session };
        
        // Remove large base64 strings to prevent quota limits
        if (s.imageUrl && s.imageUrl.length > 500) {
             s.imageUrl = null; 
        }
        
        // Clear array of generated images if they contain data
        if (s.generatedImages && s.generatedImages.length > 0) {
             s.generatedImages = [];
        }
        
        if (s.referenceImageUrl && s.referenceImageUrl.length > 500) {
             s.referenceImageUrl = null;
        }
        
        return s;
    });
}

function sanitizeVideoHistoryForStorage(history: VideoGeneration[]): VideoGeneration[] {
    if (!Array.isArray(history)) return [];
    const limitedHistory = history.slice(0, MAX_HISTORY_ITEMS);
    return limitedHistory.map(session => {
        const s = { ...session };
        if (s.videoUrl && s.videoUrl.length > 500) {
             s.videoUrl = null;
        }
        if (s.sourceImageUrl && s.sourceImageUrl.length > 500) {
             s.sourceImageUrl = null;
        }
        return s;
    });
}

// Safety function to prevent circular references and DOM nodes in JSON
const safeStringifyReplacer = (key: string, value: any) => {
    if (value instanceof Element || value instanceof Node || (value && value.nodeType === 1)) {
        return undefined;
    }
    if (key.startsWith('__react') || key === '_reactInternals' || key.startsWith('$$typeof')) {
        return undefined;
    }
    if (value === window || value === document) {
        return undefined;
    }
    return value;
};

export function useLocalStorage<T,>(key: string, initialValue: T): [T, React.Dispatch<React.SetStateAction<T>>] {
  const [storedValue, setStoredValue] = useState<T>(() => {
    if (typeof window === 'undefined') {
      return initialValue;
    }
    try {
      const item = window.localStorage.getItem(key);
      return item ? JSON.parse(item) : initialValue;
    } catch (error) {
      console.error(error);
      return initialValue;
    }
  });

  useEffect(() => {
    try {
      const valueToStore = typeof storedValue === 'function' ? storedValue(storedValue) : storedValue;
      
      let finalValue: any = valueToStore;

      // Apply specific, aggressive sanitization for problematic histories
      if (key === 'aurora-all-in-one-history') {
         finalValue = sanitizeAllInOneHistoryForStorage(finalValue as any[]);
      } else if (key === 'aurora-image-history') {
         finalValue = sanitizeImageHistoryForStorage(finalValue as any[]);
      } else if (key === 'aurora-video-history') {
         finalValue = sanitizeVideoHistoryForStorage(finalValue as any[]);
      }
      // Apply a generic length limit to all other history arrays as a safeguard
      else if (key.endsWith('-history') && Array.isArray(finalValue)) {
         if (finalValue.length > MAX_HISTORY_ITEMS) {
             finalValue = finalValue.slice(0, MAX_HISTORY_ITEMS);
         }
      }
      
      window.localStorage.setItem(key, JSON.stringify(finalValue, safeStringifyReplacer));
    } catch (error: any) {
      console.error(`Could not save to localStorage for key "${key}". Error: ${error.message}`);
      // Catch quota errors explicitly to prevent app crash
      if (error.name === 'QuotaExceededError' || error.name === 'NS_ERROR_DOM_QUOTA_REACHED') {
        console.warn("Warning: Browser storage is full. Saving has been skipped for this update.");
      }
    }
  }, [key, storedValue]);

  return [storedValue, setStoredValue];
}
