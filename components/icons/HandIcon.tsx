
import React from 'react';

export const HandIcon: React.FC<{className?: string}> = ({ className = "w-6 h-6" }) => (
    <svg xmlns="http://www.w3.org/2000/svg" className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M10.05 4.575a1.575 1.575 0 10-3.15 0v3m3.15-3v-1.5a1.575 1.575 0 013.15 0v1.5m-3.15 0l.075 5.925m3.075.75V4.575a1.575 1.575 0 013.15 0v1.5m-3.15 0v6.75m0-.75a1.575 1.575 0 013.15 0v6.825c0 1.38-1.11 2.5-2.475 2.5h-6.27c-1.095 0-2.145-.6-2.775-1.575L8.7 20.475l.84-2.7"/>
    </svg>
);
