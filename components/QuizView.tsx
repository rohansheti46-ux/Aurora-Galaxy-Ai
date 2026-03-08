
import React, { useState } from 'react';
import type { QuizSession, QuizQuestion } from '../types';
import { generateQuiz, generateTitleForChat } from '../services/geminiService';
import { QuizIcon } from './icons/QuizIcon';
import { CloseIcon } from './icons/CloseIcon';

interface QuizViewProps {
    session: QuizSession;
    updateSession: (data: Partial<QuizSession>) => void;
    showToast: (message: string) => void;
}

const QuizView: React.FC<QuizViewProps> = ({ session, updateSession, showToast }) => {
    const [topic, setTopic] = useState(session.topic || '');
    const [difficulty, setDifficulty] = useState<any>(session.difficulty || 'Medium');
    const [isLoading, setIsLoading] = useState(false);
    const [showExplanation, setShowExplanation] = useState(false);

    const handleStartQuiz = async () => {
        if (!topic.trim() || isLoading) return;
        setIsLoading(true);
        updateSession({ status: 'GENERATING', topic, difficulty, questions: [], userAnswers: [], currentQuestionIndex: 0, score: 0 });

        try {
            const questions = await generateQuiz(topic, difficulty);
            updateSession({ questions, status: 'ACTIVE', userAnswers: new Array(questions.length).fill(-1) });
            
            if (session.title === 'New Quiz') {
                generateTitleForChat(`Quiz: ${topic}`).then(title => updateSession({ title }));
            }
        } catch (e: any) {
            showToast("Failed to generate quiz. Try again.");
            updateSession({ status: 'IDLE' });
        } finally {
            setIsLoading(false);
        }
    };

    const handleAnswer = (optionIndex: number) => {
        if (session.userAnswers[session.currentQuestionIndex] !== -1) return; // Already answered

        const newAnswers = [...session.userAnswers];
        newAnswers[session.currentQuestionIndex] = optionIndex;
        
        const isCorrect = optionIndex === session.questions[session.currentQuestionIndex].correctAnswerIndex;
        const newScore = isCorrect ? session.score + 1 : session.score;

        updateSession({ userAnswers: newAnswers, score: newScore });
        setShowExplanation(true);
    };

    const handleNext = () => {
        setShowExplanation(false);
        if (session.currentQuestionIndex < session.questions.length - 1) {
            updateSession({ currentQuestionIndex: session.currentQuestionIndex + 1 });
        } else {
            updateSession({ status: 'FINISHED' });
        }
    };

    const handleReset = () => {
        updateSession({ status: 'IDLE', questions: [], userAnswers: [], currentQuestionIndex: 0, score: 0 });
        setTopic('');
    };

    if (session.status === 'IDLE' || session.status === 'GENERATING') {
        return (
            <div className="flex flex-col items-center justify-center h-full p-8 bg-gradient-to-br from-indigo-50 to-purple-50 dark:from-gray-900 dark:to-gray-800">
                <div className="bg-white dark:bg-gray-800 p-8 rounded-3xl shadow-2xl max-w-md w-full border border-white/20 relative overflow-hidden">
                    <div className="absolute top-0 left-0 w-full h-2 bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500"></div>
                    
                    <div className="flex justify-center mb-6">
                        <div className="p-4 bg-indigo-100 dark:bg-indigo-900/30 rounded-full text-indigo-600 dark:text-indigo-400">
                            <QuizIcon className="w-12 h-12" />
                        </div>
                    </div>
                    
                    <h2 className="text-2xl font-bold text-center mb-2 text-gray-800 dark:text-white">Quiz Generator</h2>
                    <p className="text-center text-gray-500 dark:text-gray-400 mb-8 text-sm">Test your knowledge on any topic with AI-generated questions.</p>
                    
                    <div className="space-y-4">
                        <div>
                            <label className="block text-xs font-bold uppercase text-gray-500 dark:text-gray-400 mb-1">Topic</label>
                            <input 
                                type="text" 
                                value={topic} 
                                onChange={(e) => setTopic(e.target.value)}
                                placeholder="e.g., Quantum Physics, Taylor Swift, 90s Movies"
                                className="w-full p-3 bg-gray-50 dark:bg-gray-900/50 border border-gray-200 dark:border-gray-700 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                                disabled={isLoading}
                            />
                        </div>
                        
                        <div>
                            <label className="block text-xs font-bold uppercase text-gray-500 dark:text-gray-400 mb-1">Difficulty</label>
                            <div className="grid grid-cols-4 gap-2">
                                {['Easy', 'Medium', 'Hard', 'Expert'].map(level => (
                                    <button 
                                        key={level}
                                        onClick={() => setDifficulty(level)}
                                        className={`py-2 rounded-lg text-xs font-bold transition-all ${difficulty === level ? 'bg-indigo-600 text-white shadow-md' : 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-600'}`}
                                        disabled={isLoading}
                                    >
                                        {level}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <button 
                            onClick={handleStartQuiz}
                            disabled={!topic.trim() || isLoading}
                            className="w-full py-4 bg-gradient-to-r from-indigo-600 to-purple-600 text-white font-bold rounded-xl shadow-lg hover:shadow-xl hover:scale-[1.02] transition-all disabled:opacity-50 disabled:scale-100 mt-4"
                        >
                            {isLoading ? 'Generating Questions...' : 'Start Quiz'}
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    if (session.status === 'FINISHED') {
        const percentage = Math.round((session.score / session.questions.length) * 100);
        let message = "Nice try!";
        if (percentage >= 80) message = "Expert!";
        else if (percentage >= 60) message = "Good Job!";
        
        return (
            <div className="flex flex-col items-center justify-center h-full p-8 text-center animate-in fade-in zoom-in duration-300">
                <div className="text-6xl mb-4">{percentage >= 80 ? '🏆' : percentage >= 50 ? '👏' : '📚'}</div>
                <h2 className="text-4xl font-bold mb-2 text-gray-800 dark:text-white">{message}</h2>
                <p className="text-xl text-gray-600 dark:text-gray-300 mb-8">
                    You scored <span className="font-bold text-indigo-600 dark:text-indigo-400">{session.score}</span> out of {session.questions.length}
                </p>
                <button onClick={handleReset} className="px-8 py-3 bg-indigo-600 hover:bg-indigo-500 text-white rounded-full font-bold shadow-lg transition-all">
                    Play Again
                </button>
            </div>
        );
    }

    const currentQ = session.questions[session.currentQuestionIndex];
    const hasAnswered = session.userAnswers[session.currentQuestionIndex] !== -1;
    const userChoice = session.userAnswers[session.currentQuestionIndex];

    return (
        <div className="flex flex-col h-full p-4 md:p-8 max-w-3xl mx-auto">
            {/* Progress Bar */}
            <div className="mb-8">
                <div className="flex justify-between text-xs font-bold text-gray-500 uppercase mb-2">
                    <span>Question {session.currentQuestionIndex + 1} of {session.questions.length}</span>
                    <span>Score: {session.score}</span>
                </div>
                <div className="h-2 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
                    <div 
                        className="h-full bg-gradient-to-r from-indigo-500 to-purple-500 transition-all duration-500"
                        style={{ width: `${((session.currentQuestionIndex + 1) / session.questions.length) * 100}%` }}
                    ></div>
                </div>
            </div>

            {/* Question Card */}
            <div className="bg-white dark:bg-gray-800 rounded-3xl shadow-xl border border-gray-200 dark:border-gray-700 p-6 md:p-10 flex-1 flex flex-col justify-center animate-in slide-in-from-right duration-300" key={session.currentQuestionIndex}>
                <h3 className="text-xl md:text-2xl font-bold text-gray-800 dark:text-white mb-8 leading-relaxed">
                    {currentQ.question}
                </h3>

                <div className="space-y-3">
                    {currentQ.options.map((option, idx) => {
                        let btnClass = "bg-gray-50 dark:bg-gray-700/50 border-gray-200 dark:border-gray-600 hover:border-indigo-500 dark:hover:border-indigo-500";
                        
                        if (hasAnswered) {
                            if (idx === currentQ.correctAnswerIndex) {
                                btnClass = "bg-green-100 dark:bg-green-900/30 border-green-500 text-green-800 dark:text-green-300";
                            } else if (idx === userChoice) {
                                btnClass = "bg-red-100 dark:bg-red-900/30 border-red-500 text-red-800 dark:text-red-300";
                            } else {
                                btnClass = "opacity-50 bg-gray-50 dark:bg-gray-800 border-transparent";
                            }
                        }

                        return (
                            <button
                                key={idx}
                                onClick={() => handleAnswer(idx)}
                                disabled={hasAnswered}
                                className={`w-full p-4 rounded-xl border-2 text-left font-medium transition-all ${btnClass}`}
                            >
                                <span className="inline-block w-6 font-bold opacity-50">{String.fromCharCode(65 + idx)}.</span> {option}
                            </button>
                        );
                    })}
                </div>

                {showExplanation && (
                    <div className="mt-6 p-4 bg-indigo-50 dark:bg-indigo-900/20 rounded-xl border border-indigo-100 dark:border-indigo-800 text-sm animate-in fade-in slide-in-from-top-2">
                        <p className="font-bold text-indigo-800 dark:text-indigo-300 mb-1">Explanation</p>
                        <p className="text-indigo-700 dark:text-indigo-200">{currentQ.explanation}</p>
                    </div>
                )}
            </div>

            {/* Next Button */}
            <div className="mt-6 h-12 flex justify-end">
                {hasAnswered && (
                    <button 
                        onClick={handleNext}
                        className="px-8 py-3 bg-black dark:bg-white text-white dark:text-black rounded-xl font-bold shadow-lg hover:scale-105 transition-transform flex items-center gap-2"
                    >
                        {session.currentQuestionIndex === session.questions.length - 1 ? 'Finish Quiz' : 'Next Question'}
                        <span>→</span>
                    </button>
                )}
            </div>
        </div>
    );
};

export default QuizView;
