
import React from 'react';
import { useAuth } from '../context/AuthContext';
import { AuroraLogo } from './icons/AuroraLogo';

const LoginView: React.FC = () => {
    const { login, loading } = useAuth();

    return (
        <div className="flex flex-col items-center justify-center min-h-screen bg-black text-white p-6">
            <div className="w-full max-w-md space-y-8 text-center animate-in fade-in zoom-in duration-700">
                <div className="flex justify-center">
                    <AuroraLogo showText={true} className="w-32 h-32" />
                </div>
                
                <div className="space-y-4">
                    <h1 className="text-5xl font-extrabold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-indigo-400 via-purple-400 to-pink-400">
                        Aurora AI
                    </h1>
                    <p className="text-gray-400 text-lg">
                        Your multimodal creative studio.
                    </p>
                </div>

                <div className="pt-8">
                    <button
                        onClick={() => login()}
                        disabled={loading}
                        className="w-full flex items-center justify-center gap-3 px-8 py-4 bg-white text-black font-bold rounded-2xl hover:bg-gray-200 transition-all transform active:scale-95 shadow-[0_0_30px_rgba(255,255,255,0.1)] disabled:opacity-50"
                    >
                        <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" alt="Google" className="w-6 h-6" />
                        <span>Sign in with Google</span>
                    </button>
                </div>

                <p className="text-xs text-gray-500 pt-8">
                    By signing in, you agree to our Terms of Service and Privacy Policy.
                </p>
            </div>
        </div>
    );
};

export default LoginView;
