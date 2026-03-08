
import React from 'react';

export const FolderPlusIcon: React.FC<{className?: string}> = ({ className = "w-6 h-6" }) => (
    <svg xmlns="http://www.w3.org/2000/svg" className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M10 14l2 2 2-2m-2 2V10M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        {/* Fallback to a cleaner Folder Move style if the circle one is too generic, but let's try a nice Folder with Arrow */}
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 13h6m-3-3v6m5 5H7a2 2 0 01-2-2V7a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" style={{display:'none'}} /> 
        
        {/* Actual Icon: Folder with Arrow Down */}
        <path strokeLinecap="round" strokeLinejoin="round" d="M5 19a2 2 0 01-2-2V7a2 2 0 012-2h4l2 2h4a2 2 0 012 2v1M5 19h14a2 2 0 002-2v-5m-9 2v6m0 0l-3-3m3 3l3-3" />
    </svg>
);
