import React from 'react';
import { useApp } from './context/AppContext';
import { LandingPage } from './pages/LandingPage';
import { MatchingPage } from './pages/MatchingPage';
import { ChatPage } from './pages/ChatPage';
import { ErrorPage } from './pages/ErrorPage';

const AppContent: React.FC = () => {
  const { page, wsStatus } = useApp();

  const renderPage = () => {
    switch (page) {
      case 'landing':
        return <LandingPage />;
      case 'matching':
        return <MatchingPage />;
      case 'chat':
        return <ChatPage />;
      case 'error':
        return <ErrorPage />;
      default:
        return <LandingPage />;
    }
  };

  return (
    <div className="flex flex-col min-h-screen bg-[#070b12] text-gray-100 relative">
      
      {/* Top Header */}
      <header className="px-6 py-4 bg-darkSurface/30 border-b border-gray-900/80 backdrop-blur-md sticky top-0 z-50 flex justify-between items-center">
        <div className="flex items-center gap-2">
          {/* Logo Icon */}
          <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center text-white shadow-lg shadow-blue-500/20">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
            </svg>
          </div>
          <span className="font-black text-white tracking-tight text-lg">Stranger Talk</span>
        </div>

        {/* Global Connection Badge */}
        <div className="flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-darkSurface/50 border border-gray-800">
          <span className={`w-2 h-2 rounded-full ${
            wsStatus === 'connected'
              ? 'bg-green-500'
              : wsStatus === 'connecting'
              ? 'bg-yellow-500 animate-pulse'
              : 'bg-red-500'
          }`} />
          <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest leading-none">
            {wsStatus === 'connected' ? 'Server Connected' : wsStatus === 'connecting' ? 'Connecting' : 'Disconnected'}
          </span>
        </div>
      </header>

      {/* Decorative Slide Glow Divider under header */}
      <div className="h-[1px] w-full bg-gradient-to-r from-transparent via-blue-500/30 to-transparent"></div>

      {/* Main Page Area */}
      <main className="flex-grow flex flex-col justify-center relative">
        {renderPage()}
      </main>

      {/* Footer */}
      <footer className="px-6 py-4 text-center border-t border-gray-950/40 text-gray-600 text-[10px] font-semibold uppercase tracking-wider bg-darkSurface/10">
        &copy; {new Date().getFullYear()} Stranger Talk. Anonymous Real-Time Conversations.
      </footer>
    </div>
  );
};

export const App: React.FC = () => {
  return <AppContent />;
};
