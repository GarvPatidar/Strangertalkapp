import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';

export const LandingPage: React.FC = () => {
  const { startMatchingWithName, userNickname } = useApp();
  const [nickname, setNickname] = useState('');
  const [error, setError] = useState('');
  const [strangerCount, setStrangerCount] = useState(1450);

  // Set default nickname if cached
  useEffect(() => {
    if (userNickname) {
      setNickname(userNickname);
    }
  }, [userNickname]);

  // Simulate active online user fluctuations to make page feel live
  useEffect(() => {
    const interval = setInterval(() => {
      setStrangerCount((prev) => {
        const change = Math.floor(Math.random() * 9) - 4; // -4 to +4
        return Math.max(1300, prev + change);
      });
    }, 3000);
    return () => clearInterval(interval);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = nickname.trim();
    if (trimmed.length < 2) {
      setError('Name must be at least 2 characters.');
      return;
    }
    if (trimmed.length > 20) {
      setError('Name must be less than 20 characters.');
      return;
    }
    setError('');
    await startMatchingWithName(trimmed);
  };

  return (
    <div className="relative flex flex-col items-center justify-center flex-grow p-6 overflow-hidden">
      
      {/* Glowing Ambient Background Blobs */}
      <div className="absolute top-1/4 left-1/4 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-blue-500/10 rounded-full blur-[100px] animate-ambient-1 pointer-events-none"></div>
      <div className="absolute bottom-1/4 right-1/4 translate-x-1/2 translate-y-1/2 w-96 h-96 bg-indigo-500/5 rounded-full blur-[120px] animate-ambient-2 pointer-events-none"></div>

      <div className="relative flex flex-col items-center justify-center text-center max-w-4xl mx-auto z-10 w-full">
        
        {/* Dynamic Online Users Badge */}
        <div className="flex items-center gap-2 px-4 py-2 rounded-full border border-gray-800 bg-[#161d30]/60 backdrop-blur-md shadow-inner mb-6">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500"></span>
          </span>
          <span className="text-gray-400 text-xs font-semibold tracking-wide">
            <strong className="text-white tabular-nums">{strangerCount.toLocaleString()}</strong> Strangers Online Now
          </span>
        </div>

        {/* Brand Headline */}
        <h1 className="text-5xl sm:text-7xl font-black tracking-tight mb-4 bg-clip-text text-transparent bg-gradient-to-b from-white via-gray-100 to-gray-400 leading-none">
          Stranger Talk
        </h1>

        <p className="text-gray-400 text-sm sm:text-base max-w-md mb-8 leading-relaxed font-medium">
          Enter a nickname to connect instantly with interesting people around the world anonymously.
        </p>

        {/* Interactive Nickname Card */}
        <form onSubmit={handleSubmit} className="w-full max-w-sm p-6 rounded-3xl bg-[#161d30]/40 border border-gray-800/80 backdrop-blur-md shadow-2xl flex flex-col gap-4 text-left">
          
          <div>
            <label htmlFor="nickname" className="block text-xs font-bold text-gray-400 uppercase tracking-widest mb-2">
              Who are you today?
            </label>
            <input
              type="text"
              id="nickname"
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              placeholder="Enter nickname..."
              className="w-full px-4 py-3.5 bg-[#090d16]/80 border border-gray-800/80 focus:border-blue-500/50 text-white font-semibold text-sm rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/10 transition"
              required
            />
            {error && (
              <p className="text-red-400 text-xs mt-1.5 font-bold">{error}</p>
            )}
          </div>

          <button
            type="submit"
            className="w-full py-3.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 active:scale-[0.98] text-white font-extrabold rounded-xl shadow-lg shadow-blue-500/20 transition-all text-sm tracking-wide flex items-center justify-center gap-2 border border-blue-400/20"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
            </svg>
            Talk to a Stranger
          </button>
        </form>

        {/* Feature grid */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 mt-16 text-left w-full">
          
          <div className="p-6 rounded-2xl bg-[#161d30]/20 border border-gray-800/40 backdrop-blur-md transition hover:border-gray-800/80">
            <div className="text-blue-400 font-bold mb-2 text-sm">⚡ Instant Match</div>
            <p className="text-gray-400 text-xs leading-relaxed">
              No registration or email validations. Type a name and you are automatically placed in the matching pool.
            </p>
          </div>

          <div className="p-6 rounded-2xl bg-[#161d30]/20 border border-gray-800/40 backdrop-blur-md transition hover:border-gray-800/80">
            <div className="text-indigo-400 font-bold mb-2 text-sm">🔒 Fully Secure</div>
            <p className="text-gray-400 text-xs leading-relaxed">
              Sessions are anonymous and auto-expire. Once you close the chat, the connection and room records are cleaned up.
            </p>
          </div>

          <div className="p-6 rounded-2xl bg-[#161d30]/20 border border-gray-800/40 backdrop-blur-md transition hover:border-gray-800/80">
            <div className="text-pink-400 font-bold mb-2 text-sm">📹 Live Calls</div>
            <p className="text-gray-400 text-xs leading-relaxed">
              Enable your camera and mic to start a peer-to-peer WebRTC video stream with your stranger match.
            </p>
          </div>

        </div>

      </div>
    </div>
  );
};
