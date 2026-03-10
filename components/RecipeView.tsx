
import React, { useState } from 'react';
import type { RecipeSession } from '../types';
import { generateRecipeStream, generateImage, generateTitleForChat } from '../services/geminiService';
import { RecipeIcon } from './icons/RecipeIcon';
import { DownloadIcon } from './icons/DownloadIcon';

interface RecipeViewProps {
    session: RecipeSession;
    updateSession: (data: Partial<RecipeSession>) => void;
    showToast: (message: string) => void;
}

const RecipeView: React.FC<RecipeViewProps> = ({ session, updateSession, showToast }) => {
    const [dish, setDish] = useState(session.dish || '');
    const [isLoading, setIsLoading] = useState(false);

    const handleGenerate = async () => {
        if (!dish.trim() || isLoading) return;
        setIsLoading(true);
        updateSession({ status: 'GENERATING', dish, recipe: null, imageUrl: null });

        try {
            const isFirstRecipe = session.title === 'New Recipe';
            
            // 1. Generate Recipe Text (Streaming)
            const stream = generateRecipeStream(dish);
            let finalRecipe: any = null;

            for await (const chunk of stream) {
                if (chunk.recipe) {
                    finalRecipe = chunk.recipe;
                    updateSession({ recipe: finalRecipe as any });
                }
            }

            if (isFirstRecipe) {
                generateTitleForChat(`Recipe: ${dish}`).then(title => updateSession({ title }));
            }

            // 2. Generate Image
            if (finalRecipe && finalRecipe.title) {
                const images = await generateImage(`Professional food photography of ${finalRecipe.title}. Appetizing, restaurant quality, 4k, soft lighting.`, { aspectRatio: '1:1' });
                updateSession({ imageUrl: images[0], status: 'SUCCESS' });
            } else {
                updateSession({ status: 'SUCCESS' });
            }

        } catch (e: any) {
            console.error("Recipe Error", e);
            showToast("Failed to generate recipe.");
            updateSession({ status: 'ERROR' });
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="flex flex-col h-full bg-orange-50 dark:bg-gray-900 p-4 md:p-8 overflow-y-auto">
            <div className="w-full max-w-6xl mx-auto space-y-8">
                {/* Header */}
                <div className="text-center">
                    <h2 className="text-3xl font-bold mb-2 text-orange-800 dark:text-orange-400 flex items-center justify-center gap-3">
                        <span className="p-2 bg-orange-500 rounded-lg text-white"><RecipeIcon className="w-6 h-6"/></span>
                        AI Chef
                    </h2>
                    <p className="text-orange-600 dark:text-gray-400">Turn ingredients into culinary masterpieces.</p>
                </div>

                {/* Input */}
                <div className="max-w-xl mx-auto flex gap-2">
                    <input 
                        type="text" 
                        value={dish}
                        onChange={(e) => setDish(e.target.value)}
                        placeholder="Enter dish name or ingredients..."
                        className="flex-1 p-4 rounded-xl border border-orange-200 dark:border-gray-700 bg-white dark:bg-gray-800 shadow-sm focus:ring-2 focus:ring-orange-500 outline-none"
                        onKeyDown={(e) => e.key === 'Enter' && handleGenerate()}
                    />
                    <button 
                        onClick={handleGenerate} 
                        disabled={isLoading || !dish.trim()}
                        className="px-6 bg-orange-600 hover:bg-orange-500 text-white font-bold rounded-xl shadow-lg disabled:opacity-50 transition-all"
                    >
                        {isLoading ? 'Cooking...' : 'Create'}
                    </button>
                </div>

                {/* Content */}
                {session.recipe && (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 animate-in fade-in slide-in-from-bottom-8 duration-700">
                        {/* Left: Visuals */}
                        <div className="space-y-4">
                            <div className="aspect-square w-full rounded-3xl overflow-hidden shadow-2xl bg-gray-200 dark:bg-gray-800 relative group">
                                {session.imageUrl ? (
                                    <img src={session.imageUrl} alt={session.recipe.title} className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105" />
                                ) : (
                                    <div className="absolute inset-0 flex items-center justify-center text-orange-400 animate-pulse font-bold">Generating Photo...</div>
                                )}
                            </div>
                            <div className="bg-white dark:bg-gray-800 p-6 rounded-2xl shadow-lg border border-orange-100 dark:border-gray-700">
                                <div className="flex justify-between items-center text-sm font-bold text-gray-500 uppercase tracking-wider mb-2">
                                    <span>Time: {session.recipe.time}</span>
                                    <span>Calories: {session.recipe.calories}</span>
                                </div>
                                <p className="text-gray-700 dark:text-gray-300 italic">"{session.recipe.description}"</p>
                            </div>
                        </div>

                        {/* Right: Recipe Details */}
                        <div className="bg-white dark:bg-gray-800 p-8 rounded-3xl shadow-xl border border-orange-100 dark:border-gray-700">
                            <h3 className="text-3xl font-serif font-bold text-gray-900 dark:text-white mb-6 border-b-2 border-orange-500 inline-block pb-1">
                                {session.recipe.title}
                            </h3>

                            <div className="mb-8">
                                <h4 className="text-lg font-bold text-orange-600 dark:text-orange-400 mb-4 uppercase tracking-wide">Ingredients</h4>
                                <ul className="space-y-3">
                                    {session.recipe.ingredients.map((ing, i) => (
                                        <li key={i} className="flex items-start gap-3 text-gray-700 dark:text-gray-300">
                                            <input type="checkbox" className="mt-1 w-4 h-4 accent-orange-500 rounded cursor-pointer" />
                                            <span>{ing}</span>
                                        </li>
                                    ))}
                                </ul>
                            </div>

                            <div>
                                <h4 className="text-lg font-bold text-orange-600 dark:text-orange-400 mb-4 uppercase tracking-wide">Instructions</h4>
                                <ol className="space-y-6 relative border-l-2 border-orange-200 dark:border-gray-700 ml-3 pl-8">
                                    {session.recipe.instructions.map((step, i) => (
                                        <li key={i} className="relative">
                                            <span className="absolute -left-[41px] flex items-center justify-center w-6 h-6 bg-orange-500 text-white rounded-full text-xs font-bold ring-4 ring-white dark:ring-gray-800">
                                                {i + 1}
                                            </span>
                                            <p className="text-gray-700 dark:text-gray-300 leading-relaxed">{step}</p>
                                        </li>
                                    ))}
                                </ol>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default RecipeView;
