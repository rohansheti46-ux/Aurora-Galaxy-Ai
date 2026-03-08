import React from 'react';
import type { LogoDesign } from '../../types';

interface AuroraLogoProps {
    className?: string;
    showText?: boolean;
    appName?: string;
    logoStyle?: 'default' | 'monochrome' | 'custom' | 'rgb';
    logoDesign?: LogoDesign;
    customTheme?: { from?: string; via?: string; to?: string };
    customSVG?: string;
}

export const AuroraLogo: React.FC<AuroraLogoProps> = ({ 
    className, 
    showText = true, 
    appName = 'Aurora AI',
    logoStyle = 'default',
    logoDesign = 'og-style',
    customTheme,
    customSVG
}) => {
    
    const idSuffix = React.useId().replace(/:/g, ''); 
    const grad3 = `paint2_linear_${idSuffix}`;

    const isMonochrome = logoStyle === 'monochrome';
    const isCustom = logoStyle === 'custom' && !!customTheme;
    const isRgb = logoStyle === 'rgb';

    let color1 = '#4f46e5'; // Indigo
    let color2 = '#8b5cf6'; // Violet
    let color3 = '#ec4899'; // Pink

    if (isCustom && customTheme) {
        color1 = customTheme.from || color1;
        color2 = customTheme.via || color2;
        color3 = customTheme.to || color3;
    }

    const rgbStyle = isRgb ? {
        animation: 'hue-rotate-logo 3s linear infinite'
    } : {};

    const renderDefs = () => (
        <defs>
            <linearGradient id={grad3} x1="0%" y1="50%" x2="100%" y2="50%">
                <stop offset="0%" stopColor={color1} />
                <stop offset="50%" stopColor={color2} />
                <stop offset="100%" stopColor={color3} />
            </linearGradient>
            <style>{`
                @keyframes hue-rotate-logo {
                    from { filter: hue-rotate(0deg); }
                    to { filter: hue-rotate(360deg); }
                }
            `}</style>
        </defs>
    );

    const fillUrl = isMonochrome ? "currentColor" : `url(#${grad3})`;
    const strokeUrl3 = isMonochrome ? "currentColor" : `url(#${grad3})`;

    const getPath = () => {
        if (logoDesign === 'custom-ai' && customSVG) {
            return (
                <path d={customSVG} fill={fillUrl} stroke="none" />
            );
        }

        switch (logoDesign) {
            case 'og-style':
                return (
                    <>
                        <path d="M12 2.5L20.5 7L12 11.5L3.5 7L12 2.5Z" stroke={strokeUrl3} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
                        <path d="M3.5 12.5L12 17L20.5 12.5" stroke={strokeUrl3} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
                        <path d="M3.5 18L12 22.5L20.5 18" stroke={strokeUrl3} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
                    </>
                );
            case 'style-2':
                return <path d="M12 2L2 22H22L12 2ZM12 6L18.5 19H5.5L12 6Z" fill={fillUrl} />;
            case 'style-3':
                return <path d="M12 2C6.47 2 2 6.47 2 12C2 17.53 6.47 22 12 22C17.53 22 22 17.53 22 12C22 6.47 17.53 2 12 2ZM12 20C7.58 20 4 16.42 4 12C4 7.58 7.58 4 12 4C16.42 4 20 7.58 20 12C20 16.42 16.42 20 12 20Z" fill={fillUrl} />;
            case 'style-4':
                return <path d="M12 2L4 10L12 18L20 10L12 2ZM12 6.8L15.2 10L12 13.2L8.8 10L12 6.8Z" fill={fillUrl} />;
            case 'style-5':
                return <path d="M4 4H20V20H4V4ZM6 6V18H18V6H6Z" fill={fillUrl} />;
            case 'style-6':
                return <path d="M12 2L2 12L12 22L22 12L12 2Z" fill={fillUrl} />;
            case 'style-7':
                return <path d="M12 2L4.5 20.29L5.21 21L12 18L18.79 21L19.5 20.29L12 2Z" fill={fillUrl} />;
            case 'style-8':
                return <path d="M12 2L9.19 8.63L2 9.24L7.46 13.97L5.82 21L12 17.27L18.18 21L16.54 13.97L22 9.24L14.81 8.63L12 2Z" fill={fillUrl} />;
            case 'style-9':
                return <path d="M12 2L2 7V17L12 22L22 17V7L12 2ZM12 4.6L18.4 7.8L12 11L5.6 7.8L12 4.6Z" fill={fillUrl} />;
            case 'style-10':
                return <path d="M12 2C6.48 2 2 6.48 2 12C2 17.52 6.48 22 12 22C17.52 22 22 17.52 22 12C22 6.48 17.52 2 12 2ZM12 19L8 15H16L12 19ZM12 5L16 9H8L12 5Z" fill={fillUrl} />;
            case 'style-11':
                return <path d="M12 2L3 9V22H21V9L12 2ZM12 6L17 10V18H7V10L12 6Z" fill={fillUrl} />;
            case 'style-12':
                return <path d="M12 2L2 12L12 22L22 12L12 2ZM12 6L18 12L12 18L6 12L12 6Z" fill={fillUrl} />;
            case 'style-13':
                return <path d="M12 2C6.48 2 2 6.48 2 12C2 17.52 6.48 22 12 22C17.52 22 22 17.52 22 12C22 6.48 17.52 2 12 2ZM12 13L8 9H16L12 13Z" fill={fillUrl} />;
            case 'style-14':
                return <path d="M12 2L4 7V17L12 22L20 17V7L12 2ZM12 18L8 15.5V8.5L12 6L16 8.5V15.5L12 18Z" fill={fillUrl} />;
            case 'style-15':
                return <path d="M12 2L2 22H22L12 2ZM12 8L16 18H8L12 8Z" fill={fillUrl} />;
            case 'style-16':
                return <path d="M12 2C6.48 2 2 6.48 2 12C2 17.52 6.48 22 12 22C17.52 22 22 17.52 22 12C22 6.48 17.52 2 12 2ZM12 17L7 12L12 7L17 12L12 17Z" fill={fillUrl} />;
            case 'style-17':
                return <path d="M12 2L4 6V18L12 22L20 18V6L12 2ZM12 5.5L17 8V16L12 18.5L7 16V8L12 5.5Z" fill={fillUrl} />;
            case 'style-18':
                return <path d="M12 2L2 12L12 22L22 12L12 2ZM12 7L17 12L12 17L7 12L12 7Z" fill={fillUrl} />;
            case 'style-19':
                return <path d="M12 2C6.48 2 2 6.48 2 12C2 17.52 6.48 22 12 22C17.52 22 22 17.52 22 12C22 6.48 17.52 2 12 2ZM12 15L9 12H15L12 15Z" fill={fillUrl} />;
            default:
                return (
                    <>
                        <path d="M12 2L2 7L12 12L22 7L12 2Z" stroke={strokeUrl3} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                        <path d="M2 17L12 22L22 17" stroke={strokeUrl3} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                        <path d="M2 12L12 17L22 12" stroke={strokeUrl3} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                    </>
                );
        }
    };

    return (
      <div className={`flex items-center ${showText ? 'space-x-2' : ''} ${className}`}>
        <svg 
            width="32" height="32" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" 
            className={`flex-shrink-0 ${isMonochrome ? 'text-black dark:text-white' : ''}`}
            style={rgbStyle}
        >
            {!isMonochrome && renderDefs()}
            {getPath()}
        </svg>
        {showText && (
            <span 
                className={`text-lg sm:text-xl font-extrabold tracking-tight whitespace-nowrap 
                ${isMonochrome 
                    ? 'text-gray-900 dark:text-white' 
                    : isRgb 
                        ? 'text-transparent bg-clip-text bg-gradient-to-r from-red-500 via-green-500 to-blue-500' 
                        : 'text-transparent bg-clip-text'
                }`}
                style={isRgb ? rgbStyle : (!isMonochrome ? { 
                    backgroundImage: `linear-gradient(to right, ${color1}, ${color2}, ${color3})`,
                    color: color2 // Fallback color if clip fails
                } : {})}
            >
                {appName}
            </span>
        )}
      </div>
    );
};