
/**
 * Copies a string to the clipboard.
 * This function uses the modern Clipboard API with a fallback to the
 * deprecated `document.execCommand('copy')` for wider browser compatibility
 * and to handle cases where permissions are denied for non-user-initiated events.
 *
 * @param text The string to copy to the clipboard.
 * @returns A promise that resolves when the copy is successful and rejects on failure.
 */
export const copyToClipboard = (text: string): Promise<void> => {
  // Use a hybrid approach: try the modern API first, then fallback.
  if (navigator.clipboard && navigator.clipboard.writeText) {
    return navigator.clipboard.writeText(text).catch((err) => {
      console.warn("Clipboard API failed (likely due to missing user gesture or insecure context), falling back to execCommand.", err);
      return fallbackCopyToClipboard(text);
    });
  } else {
    return fallbackCopyToClipboard(text);
  }
};

const fallbackCopyToClipboard = (text: string): Promise<void> => {
  return new Promise((resolve, reject) => {
    const textArea = document.createElement("textarea");
    textArea.value = text;

    // Ensure element is visible (in DOM) but out of viewport
    textArea.style.position = 'fixed';
    textArea.style.left = '-9999px';
    textArea.style.top = '0';
    textArea.setAttribute('readonly', '');
    
    document.body.appendChild(textArea);
    
    // Select text (mobile compatible)
    textArea.focus();
    textArea.select();
    textArea.setSelectionRange(0, 999999); 

    try {
      const successful = document.execCommand('copy');
      if (successful) {
        resolve();
      } else {
        reject(new Error('Copy command was unsuccessful'));
      }
    } catch (err) {
      reject(err);
    } finally {
      document.body.removeChild(textArea);
    }
  });
};
