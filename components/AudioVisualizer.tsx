
import React, { useEffect, useRef } from 'react';

interface AudioVisualizerProps {
    analyser: AnalyserNode | null;
    className?: string;
    barColor?: string;
}

const AudioVisualizer: React.FC<AudioVisualizerProps> = ({ analyser, className = "", barColor = "#6366f1" }) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const animationRef = useRef<number>(0);

    useEffect(() => {
        if (!analyser || !canvasRef.current) return;

        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const bufferLength = analyser.frequencyBinCount;
        const dataArray = new Uint8Array(bufferLength);

        const draw = () => {
            animationRef.current = requestAnimationFrame(draw);

            analyser.getByteFrequencyData(dataArray);

            ctx.clearRect(0, 0, canvas.width, canvas.height);

            // Config
            const barWidth = (canvas.width / bufferLength) * 2.5;
            let barHeight;
            let x = 0;

            // Draw bars
            for (let i = 0; i < bufferLength; i++) {
                barHeight = dataArray[i] / 255 * canvas.height;

                // Gradient logic could go here, but simple color for now
                ctx.fillStyle = barColor;
                
                // Rounded tops
                if (barHeight > 0) {
                    ctx.beginPath();
                    ctx.roundRect(x, canvas.height - barHeight, barWidth, barHeight, [4, 4, 0, 0]);
                    ctx.fill();
                }

                x += barWidth + 1;
            }
        };

        draw();

        return () => {
            cancelAnimationFrame(animationRef.current);
        };
    }, [analyser, barColor]);

    return (
        <canvas 
            ref={canvasRef} 
            width={300} 
            height={100} 
            className={`w-full h-full ${className}`} 
        />
    );
};

export default AudioVisualizer;
