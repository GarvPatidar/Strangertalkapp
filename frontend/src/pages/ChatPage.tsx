import React, { useState, useEffect, useRef } from 'react';
import { useApp } from '../context/AppContext';
import { useWebRTC } from '../hooks/useWebRTC';

export const ChatPage: React.FC = () => {
  const {
    messages,
    sendMessage,
    nextStranger,
    leaveChat,
    reportStranger,
    blockStranger,
    session,
    matchStatus,
    userNickname,
    peerNickname,
  } = useApp();

  const {
    localStream,
    remoteStream,
    isMuted,
    isCameraOff,
    isInCall,
    callError,
    startCall,
    endCall,
    toggleMute,
    toggleCamera,
  } = useWebRTC();

  const [input, setInput] = useState('');
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [reportStatus, setReportStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle');

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);

  // Auto scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Bind local/remote streams to video tags
  useEffect(() => {
    if (localVideoRef.current && localStream) {
      localVideoRef.current.srcObject = localStream;
    }
  }, [localStream]);

  useEffect(() => {
    if (remoteVideoRef.current && remoteStream) {
      remoteVideoRef.current.srcObject = remoteStream;
    }
  }, [remoteStream]);

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    sendMessage(input.trim());
    setInput('');
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportReason.trim()) return;
    setReportStatus('submitting');
    const success = await reportStranger(reportReason.trim());
    if (success) {
      setReportStatus('success');
      setReportReason('');
      setTimeout(() => {
        setShowReportModal(false);
        setReportStatus('idle');
      }, 1500);
    } else {
      setReportStatus('error');
    }
  };

  return (
    <div className="flex flex-col h-[calc(100vh-4rem)] flex-grow max-w-6xl w-full mx-auto p-4 gap-4 animate-msg">
      
      {/* Top Navbar */}
      <div className="flex items-center justify-between p-4 bg-darkSurface/40 border border-gray-800/80 rounded-2xl backdrop-blur-md">
        <div className="flex items-center gap-3">
          <span className="relative flex h-3 w-3">
            {matchStatus === 'matched' ? (
              <>
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-3 w-3 bg-green-500"></span>
              </>
            ) : (
              <span className="relative inline-flex rounded-full h-3 w-3 bg-red-500"></span>
            )}
          </span>
          <div className="text-sm font-bold text-white tracking-wide">
            {matchStatus === 'matched' ? (
              <span className="flex items-center gap-2">
                Paired with {peerNickname}
                <span className="text-[10px] px-2 py-0.5 bg-blue-500/10 text-blue-400 rounded-md border border-blue-500/20 font-bold uppercase tracking-wider">Active</span>
              </span>
            ) : (
              <span className="text-gray-400">Disconnected</span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          {matchStatus === 'matched' && (
            <>
              <button
                onClick={() => setShowReportModal(true)}
                className="px-4 py-2 text-xs font-bold bg-slate-800 hover:bg-slate-700 text-gray-200 border border-slate-700/50 rounded-xl active:scale-95 transition"
              >
                Report
              </button>
              <button
                onClick={async () => {
                  if (confirm('Block this stranger? You will never match with them again.')) {
                    await blockStranger();
                  }
                }}
                className="px-4 py-2 text-xs font-bold bg-red-950/40 hover:bg-red-900/40 text-red-400 border border-red-900/30 rounded-xl active:scale-95 transition"
              >
                Block
              </button>
            </>
          )}
        </div>
      </div>

      {/* Main Grid: Chat + Call Pane */}
      <div className="flex flex-col md:flex-row flex-grow overflow-hidden gap-4 min-h-0">
        
        {/* Call Panel */}
        <div className="flex flex-col md:w-80 bg-darkSurface/30 border border-gray-800/60 backdrop-blur-sm rounded-2xl p-4 gap-4 flex-shrink-0">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-extrabold text-gray-500 uppercase tracking-widest">WebRTC Call</h3>
            {isInCall && (
              <span className="px-2 py-0.5 bg-green-500/10 text-green-400 text-[10px] font-bold rounded border border-green-500/20 uppercase animate-pulse">
                Live
              </span>
            )}
          </div>

          {/* WebRTC Video Feeds */}
          {isInCall ? (
            <div className="flex flex-col gap-4 flex-grow justify-center min-h-0">
              
              {/* Remote Stranger Video */}
              <div className="relative aspect-video w-full bg-slate-950 rounded-2xl overflow-hidden border border-gray-800 shadow-inner flex-grow">
                <video
                  ref={remoteVideoRef}
                  autoPlay
                  playsInline
                  className="w-full h-full object-cover"
                />
                <div className="absolute bottom-3 left-3 px-2 py-1 text-[10px] font-bold bg-black/60 backdrop-blur-md text-white rounded-lg border border-gray-800">
                  {peerNickname}
                </div>
              </div>

              {/* Local Video */}
              <div className="relative aspect-video w-full bg-slate-950 rounded-2xl overflow-hidden border border-gray-800 shadow-inner flex-grow">
                <video
                  ref={localVideoRef}
                  autoPlay
                  playsInline
                  muted
                  className={`w-full h-full object-cover ${isCameraOff ? 'hidden' : ''}`}
                />
                {isCameraOff && (
                  <div className="flex items-center justify-center w-full h-full text-xs text-gray-500">
                    Camera is muted
                  </div>
                )}
                <div className="absolute bottom-3 left-3 px-2 py-1 text-[10px] font-bold bg-blue-600/70 backdrop-blur-md text-white rounded-lg border border-blue-500/20">
                  You ({userNickname})
                </div>
              </div>

              {/* In-Call Controls */}
              <div className="flex justify-center gap-3 mt-1 flex-shrink-0">
                <button
                  type="button"
                  onClick={toggleMute}
                  className={`p-3.5 rounded-2xl border transition active:scale-95 ${
                    isMuted
                      ? 'bg-red-500/15 border-red-500/30 text-red-400'
                      : 'bg-slate-800/80 border-slate-700 text-gray-300 hover:bg-slate-700'
                  }`}
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    {isMuted ? (
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15zM17 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2" />
                    ) : (
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.536 8.464a5 5 0 010 7.072M18.364 5.636a9 9 0 010 12.728M12 18.75V5.25L7.75 9.5H4.5v5h3.25L12 18.75z" />
                    )}
                  </svg>
                </button>

                <button
                  type="button"
                  onClick={toggleCamera}
                  className={`p-3.5 rounded-2xl border transition active:scale-95 ${
                    isCameraOff
                      ? 'bg-red-500/15 border-red-500/30 text-red-400'
                      : 'bg-slate-800/80 border-slate-700 text-gray-300 hover:bg-slate-700'
                  }`}
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    {isCameraOff ? (
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2zM15 10l-4.553-2.276A1 1 0 009 8.618v6.764a1 1 0 001.447.894L15 14" />
                    ) : (
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
                    )}
                  </svg>
                </button>

                <button
                  type="button"
                  onClick={endCall}
                  className="p-3.5 bg-red-600 border border-red-500 hover:bg-red-500 text-white rounded-2xl active:scale-95 transition"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 8l2 2m0 0l2 2m-2-2l-2 2m2-2l2-2M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
                  </svg>
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center flex-grow bg-darkBg/60 border border-gray-800/40 rounded-2xl p-6 text-center shadow-inner">
              <div className="w-14 h-14 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-center text-gray-500 mb-4">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
                </svg>
              </div>
              {matchStatus === 'matched' ? (
                <>
                  <h4 className="text-white text-sm font-bold mb-1">Video Chat</h4>
                  <p className="text-gray-500 text-xs mb-5 leading-relaxed">Pair face-to-face over secure WebRTC lines.</p>
                  <button
                    onClick={startCall}
                    className="w-full py-2.5 px-4 text-xs font-bold bg-blue-600 hover:bg-blue-500 text-white rounded-xl active:scale-95 transition shadow-lg shadow-blue-500/20"
                  >
                    Start Video Call
                  </button>
                </>
              ) : (
                <p className="text-gray-500 text-xs">Waiting for active paired stranger...</p>
              )}
            </div>
          )}

          {callError && (
            <div className="p-3 bg-red-950/40 border border-red-900/30 rounded-xl text-[11px] text-red-400 text-center leading-relaxed">
              {callError}
            </div>
          )}
        </div>

        {/* Text Chat Panel */}
        <div className="flex flex-col flex-grow bg-darkSurface/20 border border-gray-800/80 rounded-2xl overflow-hidden backdrop-blur-md">
          
          {/* Message List */}
          <div className="flex-grow p-4 overflow-y-auto space-y-4">
            {messages.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-center max-w-sm mx-auto">
                <div className="w-12 h-12 rounded-full bg-blue-500/5 border border-blue-500/10 flex items-center justify-center text-blue-400 mb-3 animate-bounce">
                  👋
                </div>
                <p className="text-white text-sm font-bold mb-1">Matched with {peerNickname}</p>
                <p className="text-gray-500 text-xs leading-relaxed">Introduce yourself to {peerNickname}! Conversation is fully private and anonymous.</p>
              </div>
            ) : (
              messages.map((msg, idx) => {
                const isMe = msg.sender_id === session?.userID;
                const isSystem = msg.sender_id === 'system';

                if (isSystem) {
                  return (
                    <div key={idx} className="flex justify-center animate-msg">
                      <div className="px-4 py-1.5 bg-slate-900/80 border border-slate-800 text-gray-400 text-xs font-semibold rounded-full shadow-sm">
                        {msg.text}
                      </div>
                    </div>
                  );
                }

                return (
                  <div key={idx} className={`flex ${isMe ? 'justify-end' : 'justify-start'} animate-msg`}>
                    <div
                      className={`max-w-[70%] p-3.5 rounded-2xl text-[13px] shadow-sm leading-relaxed ${
                        isMe
                          ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-br-none border border-blue-500/20'
                          : 'bg-darkSurface/80 border border-gray-800/60 text-gray-100 rounded-bl-none'
                      }`}
                    >
                      <p className="break-words font-medium">{msg.text}</p>
                      <div
                        className={`text-[9px] mt-1.5 tabular-nums ${
                          isMe ? 'text-blue-200 text-right' : 'text-gray-500 text-left'
                        }`}
                      >
                        {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Action Footer */}
          <div className="p-4 bg-darkBg/60 border-t border-gray-800/80">
            <form onSubmit={handleSend} className="flex gap-2">
              
              {/* Controls */}
              <button
                type="button"
                onClick={nextStranger}
                className="flex items-center justify-center gap-1.5 px-5 py-3.5 bg-blue-600/10 hover:bg-blue-600/20 text-blue-400 font-extrabold border border-blue-500/20 rounded-2xl active:scale-95 transition text-sm flex-shrink-0"
              >
                Next
              </button>
              
              <button
                type="button"
                onClick={leaveChat}
                className="flex items-center justify-center gap-1.5 px-5 py-3.5 bg-slate-900 hover:bg-slate-800 text-gray-300 font-extrabold border border-slate-800 rounded-2xl active:scale-95 transition text-sm flex-shrink-0"
              >
                Stop
              </button>

              {/* Text input */}
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                disabled={matchStatus !== 'matched'}
                placeholder={matchStatus === 'matched' ? 'Type a message to stranger...' : 'Paired stranger left.'}
                className="flex-grow px-4 py-3.5 bg-darkSurface/40 border border-gray-800 focus:border-blue-500/50 text-white text-sm rounded-2xl focus:outline-none focus:ring-1 focus:ring-blue-500/20 transition disabled:opacity-50"
              />

              <button
                type="submit"
                disabled={matchStatus !== 'matched' || !input.trim()}
                className="px-6 py-3.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 disabled:from-slate-900 disabled:to-slate-900 text-white font-extrabold rounded-2xl active:scale-95 transition disabled:opacity-40 flex-shrink-0 text-sm"
              >
                Send
              </button>

            </form>
          </div>

        </div>

      </div>

      {/* Report Modal */}
      {showReportModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 animate-msg">
          <div className="bg-darkSurface border border-gray-800/80 w-full max-w-sm rounded-2xl p-6 shadow-2xl relative">
            <h3 className="text-lg font-black text-white mb-1.5">Report Stranger</h3>
            <p className="text-xs text-gray-400 mb-5 leading-relaxed">
              Help keep Stranger Talk friendly. Please specify why you are reporting this stranger connection.
            </p>

            <form onSubmit={handleReportSubmit} className="space-y-4">
              <textarea
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value)}
                rows={3}
                required
                placeholder="Reason (e.g., inappropriate language, camera feed violation, spamming, advertisement)"
                className="w-full px-3 py-2.5 bg-darkBg border border-gray-800 focus:border-blue-500/50 text-white text-xs rounded-xl focus:outline-none transition leading-relaxed"
              />

              <div className="flex justify-end gap-2 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setShowReportModal(false)}
                  className="px-4 py-2.5 bg-slate-900 text-gray-300 rounded-xl hover:bg-slate-800 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={reportStatus === 'submitting'}
                  className="px-4 py-2.5 bg-blue-600 text-white rounded-xl hover:bg-blue-500 transition disabled:opacity-50"
                >
                  {reportStatus === 'submitting' ? 'Submitting...' : 'Submit Report'}
                </button>
              </div>

              {reportStatus === 'success' && (
                <div className="text-[11px] text-green-400 text-center font-bold mt-2">
                  Report submitted. Closing window...
                </div>
              )}
              {reportStatus === 'error' && (
                <div className="text-[11px] text-red-400 text-center font-bold mt-2">
                  Failed to submit report. Please try again.
                </div>
              )}
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
