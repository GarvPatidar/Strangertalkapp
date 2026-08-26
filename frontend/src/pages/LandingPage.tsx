import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';

export const LandingPage: React.FC = () => {
  const { startMatching, wsStatus } = useApp();
  const [strangerCount, setStrangerCount] = useState(1280);

  // Simulate active online user fluctuations to make page feel live
  useEffect(() => {
    const interval = setInterval(() => {
      setStrangerCount((prev) => {
        const change = Math.floor(Math.random() * 9) - 4; // -4 to +4
        return Math.max(1200, prev + change);
      });
    }, 3000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="relative flex flex-col items-center justify-center flex-grow p-6 overflow-hidden">
      
      {/* Glowing Ambient Background Blobs */}
      <div className="absolute top-1/4 left-1/4 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-blue-500/10 rounded-full blur-[100px] animate-ambient-1 pointer-events-none"></div>
      <div className="absolute bottom-1/4 right-1/4 translate-x-1/2 translate-y-1/2 w-96 h-96 bg-pink-500/5 rounded-full blur-[120px] animate-ambient-2 pointer-events-none"></div>

      <div className="relative flex flex-col items-center justify-center text-center max-w-4xl mx-auto z-10 w-full">
        
        {/* Dynamic Online Users Badge */}
        <div className="flex items-center gap-2 px-4 py-2 rounded-full border border-gray-800 bg-darkSurface/60 backdrop-blur-md shadow-inner mb-8">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500"></span>
          </span>
          <span className="text-gray-400 text-xs font-semibold tracking-wide">
            <strong className="text-white tabular-nums">{strangerCount.toLocaleString()}</strong> Strangers Online Now
          </span>
        </div>

        {/* Brand Headline */}
        <h1 className="text-5xl sm:text-7xl font-black tracking-tight mb-6 bg-clip-text text-transparent bg-gradient-to-b from-white via-gray-100 to-gray-400 leading-none">
          Stranger Talk
        </h1>

        <p className="text-gray-400 text-base sm:text-lg max-w-xl mb-10 leading-relaxed font-medium">
          Have fun, share ideas, and connect instantly with interesting people worldwide. Full anonymity. No registrations required.
        </p>

        {/* Talk Button */}
        <button
          onClick={startMatching}
          disabled={wsStatus !== 'connected'}
          className="group relative px-10 py-5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 active:scale-95 text-white font-extrabold rounded-2xl shadow-2xl shadow-blue-500/25 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed text-lg tracking-wide flex items-center gap-3 border border-blue-400/20"
        >
          <svg className="w-5 h-5 group-hover:rotate-12 transition-transform duration-200" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
          </svg>
          {wsStatus === 'connected' ? 'Talk to a Stranger' : 'Connecting to Server...'}
        </button>

        {/* Premium feature grid */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 mt-20 text-left w-full">
          
          <div className="p-6 rounded-2xl bg-darkSurface/30 border border-gray-800/40 backdrop-blur-md shadow-xl transition hover:border-gray-800">
            <div className="w-10 h-10 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400 font-bold mb-4">
              ⚡
            </div>
            <h4 className="text-white font-bold mb-1.5 text-sm">Instant Connection</h4>
            <p className="text-gray-400 text-xs leading-relaxed">
              No matching lobby waits. You are paired with an active stranger in milliseconds.
            </p>
          </div>

          <div className="p-6 rounded-2xl bg-darkSurface/30 border border-gray-800/40 backdrop-blur-md shadow-xl transition hover:border-gray-800">
            <div className="w-10 h-10 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400 font-bold mb-4">
              🛡️
            </div>
            <h4 className="text-white font-bold mb-1.5 text-sm">Strictly Anonymous</h4>
            <p className="text-gray-400 text-xs leading-relaxed">
              No chat logs or IP details are logged. All audio and video signaling is brokered privately.
            </p>
          </div>

          <div className="p-6 rounded-2xl bg-darkSurface/30 border border-gray-800/40 backdrop-blur-md shadow-xl transition hover:border-gray-800">
            <div className="w-10 h-10 rounded-xl bg-pink-500/10 border border-pink-500/20 flex items-center justify-center text-pink-400 font-bold mb-4">
              🎥
            </div>
            <h4 className="text-white font-bold mb-1.5 text-sm">WebRTC A/V Calls</h4>
            <p className="text-gray-400 text-xs leading-relaxed">
              Elevate the conversation to face-to-face with built-in mute and camera controls.
            </p>
          </div>

        </div>

      </div>
    </div>
  );
};
