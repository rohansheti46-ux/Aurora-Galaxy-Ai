import React from 'react';

export const AllInOneIcon: React.FC<{className?: string}> = ({ className = "w-6 h-6" }) => (
    <svg xmlns="http://www.w3.org/2000/svg" className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12a7.5 7.5 0 0015 0m-15 0a7.5 7.5 0 1115 0m-15 0H3m18 0h-1.5m-15 0a7.5 7.5 0 1115 0m-15 0H3m15 0h1.5m-1.5-1.5l1.414-1.414M6 10.5l-1.414-1.414M6 13.5l-1.414 1.414m13.414-2.828l1.414 1.414M18 13.5l1.414 1.414m-12-3.828l-1.414 1.414" />
    </svg>
);