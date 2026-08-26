import React from 'react';

export const ErrorPage: React.FC = () => {
  return (
    <div className="flex flex-col items-center justify-center flex-grow p-6 text-center max-w-md mx-auto">
      <div className="w-16 h-16 bg-red-950/40 border border-red-900/30 rounded-2xl flex items-center justify-center mb-6 text-red-500 shadow-lg shadow-red-500/10">
        <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
        </svg>
      </div>

      <h2 className="text-2xl font-bold tracking-tight text-white mb-2">Connection Error</h2>
      <p className="text-gray-400 text-sm mb-8 leading-relaxed">
        We could not connect to the Stranger Talk server. This might be due to server maintenance or network restrictions.
      </p>

      <button
        onClick={() => window.location.reload()}
        className="px-6 py-2.5 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-xl active:scale-95 transition"
      >
        Retry Connection
      </button>
    </div>
  );
};
