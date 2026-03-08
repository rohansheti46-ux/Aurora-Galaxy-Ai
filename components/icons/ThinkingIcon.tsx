import React from 'react';

export const ThinkingIcon: React.FC<{className?: string}> = ({ className = "w-6 h-6" }) => (
    <svg xmlns="http://www.w3.org/2000/svg" className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 6.75a.75.75 0 000 1.5h7.5a.75.75 0 000-1.5h-7.5zM12 12.75a.75.75 0 00-.75.75v2.25a.75.75 0 001.5 0v-2.25a.75.75 0 00-.75-.75zM12 6a8.25 8.25 0 100 16.5A8.25 8.25 0 0012 6z" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 9a.75.75 0 00-.75.75v2.25a.75.75 0 001.5 0V9.75a.75.75 0 00-.75-.75zM8.25 9a.75.75 0 01.75.75v2.25a.75.75 0 01-1.5 0V9.75a.75.75 0 01.75-.75z" />
    </svg>
);