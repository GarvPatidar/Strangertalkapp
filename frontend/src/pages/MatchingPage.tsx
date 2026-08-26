import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';

export const MatchingPage: React.FC = () => {
  const { stopMatching } = useApp();
  const [matchStatusMsg, setMatchStatusMsg] = useState('Finding stranger...');

  const matchingMessages = [
    'Accessing matchmaking queue...',
    'Filtering blocked connection keys...',
    'Searching active pools...',
    'Waiting for another stranger...',
    'Aligning signal channels...',
    'Brokering WebRTC endpoints...',
  ];

  // Rotate messages to keep matching experience interactive
  useEffect(() => {
    let index = 0;
    const interval = setInterval(() => {
      index = (index + 1) % matchingMessages.length;
      setMatchStatusMsg(matchingMessages[index]);
    }, 2500);

    return () => clearInterval(interval);
  }, []);

  return (
    <div className="flex flex-col items-center justify-center flex-grow p-6 text-center max-w-md mx-auto relative">
      
      {/* Radar Scan Container */}
      <div className="relative w-44 h-44 mb-10 flex items-center justify-center">
        {/* Outer glows */}
        <span className="absolute inline-flex h-full w-full rounded-full bg-blue-500/5 animate-pulse"></span>
        <span className="absolute inline-flex h-5/6 w-5/6 rounded-full bg-blue-500/5 border border-blue-500/10"></span>
        
        {/* Spinning sweep line */}
        <div className="absolute w-[90%] h-[90%] rounded-full border border-blue-500/20 flex items-center justify-center overflow-hidden">
          <div className="absolute w-full h-[2px] bg-gradient-to-r from-transparent via-blue-500/50 to-blue-500 origin-center animate-scan"></div>
        </div>

        {/* Center avatar/logo bubble */}
        <div className="relative w-28 h-28 rounded-full bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center shadow-2xl shadow-blue-500/40 border border-blue-400/20">
          <svg
            className="w-12 h-12 text-white animate-pulse"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"
            />
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"
            />
          </svg>
        </div>
      </div>

      {/* Matching details */}
      <h2 className="text-2xl font-black text-white mb-2 tracking-tight">
        Connecting...
      </h2>
      <p className="text-blue-400 text-sm font-semibold tracking-wide h-6 transition-all duration-300">
        {matchStatusMsg}
      </p>
      
      <p className="text-gray-500 text-xs mt-3 mb-10 max-w-[280px] leading-relaxed">
        Hold tight, we're scanning the active waiting list to broker a secure peer link.
      </p>

      {/* Cancel Search Button */}
      <button
        onClick={stopMatching}
        className="px-8 py-3 bg-darkSurface hover:bg-gray-800 border border-gray-800 text-gray-400 hover:text-white font-bold rounded-xl active:scale-95 transition-all text-sm shadow-md"
      >
        Cancel Search
      </button>

    </div>
  );
};
