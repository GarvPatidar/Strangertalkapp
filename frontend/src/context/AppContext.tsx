import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import type { PageState, UserSession, ChatMessage, WSMessage } from '../types';

interface AppContextType {
  session: UserSession | null;
  page: PageState;
  wsStatus: 'disconnected' | 'connecting' | 'connected';
  matchStatus: 'idle' | 'waiting' | 'matched';
  roomID: string | null;
  peerID: string | null;
  userNickname: string;
  peerNickname: string;
  messages: ChatMessage[];
  startMatching: () => void;
  startMatchingWithName: (nickname: string) => Promise<boolean>;
  stopMatching: () => void;
  sendMessage: (text: string) => void;
  nextStranger: () => void;
  leaveChat: () => void;
  reportStranger: (reason: string) => Promise<boolean>;
  blockStranger: () => Promise<boolean>;
  setPage: (page: PageState) => void;
  wsRef: React.MutableRefObject<WebSocket | null>;
  rtcSignalCallback: ((data: any) => void) | null;
  setRtcSignalCallback: (cb: ((data: any) => void) | null) => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

const API_BASE = (import.meta.env.VITE_API_BASE as string) || (window.location.hostname === 'localhost' ? 'http://localhost:8080/api' : '/api');
const WS_BASE = (import.meta.env.VITE_WS_BASE as string) || (window.location.hostname === 'localhost' ? 'ws://localhost:8080/ws' : `ws://${window.location.host}/ws`);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [session, setSession] = useState<UserSession | null>(null);
  const [page, setPageState] = useState<PageState>('landing');
  const [wsStatus, setWsStatus] = useState<'disconnected' | 'connecting' | 'connected'>('disconnected');
  const [matchStatus, setMatchStatus] = useState<'idle' | 'waiting' | 'matched'>('idle');
  const [roomID, setRoomID] = useState<string | null>(null);
  const [peerID, setPeerID] = useState<string | null>(null);
  const [userNickname, setUserNickname] = useState<string>('');
  const [peerNickname, setPeerNickname] = useState<string>('Stranger');
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<number | null>(null);
  const shouldAutoMatchRef = useRef<boolean>(false);
  const [rtcSignalCallback, setRtcSignalCallback] = useState<((data: any) => void) | null>(null);

  // Sync state with URL hash/history without full reloads
  const setPage = (newPage: PageState) => {
    setPageState(newPage);
    const path = newPage === 'landing' ? '/' : `/${newPage}`;
    window.history.pushState(null, '', path);
  };

  // Sync back-button navigation
  useEffect(() => {
    const handlePopState = () => {
      const path = window.location.pathname;
      if (path === '/') setPageState('landing');
      else if (path === '/chat') setPageState('chat');
      else if (path === '/matching') setPageState('matching');
      else if (path === '/error') setPageState('error');
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Check for cached nickname on load
  useEffect(() => {
    const cachedNick = localStorage.getItem('stranger_talk_nickname');
    if (cachedNick) {
      setUserNickname(cachedNick);
    }
  }, []);

  // Connect WebSocket once session is loaded
  useEffect(() => {
    if (!session) return;

    const connectWS = () => {
      if (wsRef.current) return;

      setWsStatus('connecting');
      const ws = new WebSocket(`${WS_BASE}?token=${session.token}`);
      wsRef.current = ws;

      ws.onopen = () => {
        setWsStatus('connected');
        if (reconnectTimeoutRef.current) {
          clearTimeout(reconnectTimeoutRef.current);
          reconnectTimeoutRef.current = null;
        }

        // Auto trigger queue search if requested
        if (shouldAutoMatchRef.current) {
          shouldAutoMatchRef.current = false;
          ws.send(JSON.stringify({ type: 'join_queue' }));
        }
      };

      ws.onmessage = (event) => {
        const rawText = event.data;
        const lines = rawText.split('\n');
        for (const line of lines) {
          if (!line.trim()) continue;
          try {
            const msg: WSMessage = JSON.parse(line);
            handleIncomingWSMessage(msg);
          } catch (e) {
            console.error('Failed to parse WS msg:', e);
          }
        }
      };

      ws.onclose = () => {
        setWsStatus('disconnected');
        wsRef.current = null;
        reconnectTimeoutRef.current = window.setTimeout(() => {
          connectWS();
        }, 3000);
      };

      ws.onerror = (err) => {
        console.error('WS Error:', err);
        ws.close();
      };
    };

    connectWS();

    return () => {
      if (wsRef.current) {
        wsRef.current.close();
      }
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
    };
  }, [session]);

  const handleIncomingWSMessage = (msg: WSMessage) => {
    switch (msg.type) {
      case 'connection_status':
        console.log('WS Connection Verified:', msg.payload);
        break;

      case 'match_status': {
        const { status, room_id, peer_id, peer_nickname } = msg.payload;
        setMatchStatus(status);
        if (status === 'matched') {
          setRoomID(room_id);
          setPeerID(peer_id);
          setPeerNickname(peer_nickname || 'Stranger');
          setMessages([]);
          setPage('chat');
        } else if (status === 'waiting') {
          setRoomID(null);
          setPeerID(null);
          setPage('matching');
        } else if (status === 'idle') {
          setRoomID(null);
          setPeerID(null);
          setPage('landing');
        }
        break;
      }

      case 'chat_message': {
        const chatMsg: ChatMessage = msg.payload;
        setMessages((prev) => [...prev, chatMsg]);
        break;
      }

      case 'stranger_left': {
        setMessages((prev) => [
          ...prev,
          {
            text: `${peerNickname} has left the chat.`,
            sender_id: 'system',
            timestamp: new Date().toISOString(),
          },
        ]);
        setMatchStatus('idle');
        break;
      }

      case 'rtc_signal':
        if (rtcSignalCallback) {
          rtcSignalCallback(msg.payload);
        }
        break;

      case 'error':
        console.error('Server error:', msg.payload);
        break;
    }
  };

  const startMatching = () => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'join_queue' }));
    }
  };

  const startMatchingWithName = async (nickname: string): Promise<boolean> => {
    try {
      setUserNickname(nickname);
      localStorage.setItem('stranger_talk_nickname', nickname);

      // Create new session with nickname payload
      const res = await fetch(`${API_BASE}/session`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ nickname }),
      });

      if (res.ok) {
        const data = await res.json();
        const newSession: UserSession = {
          token: data.token,
          userID: data.user_id,
          expiresAt: data.expires_at,
        };
        localStorage.setItem('stranger_talk_session', JSON.stringify(newSession));
        shouldAutoMatchRef.current = true;
        setSession(newSession); // This triggers WebSocket connection
        setPage('matching');
        return true;
      } else {
        setPage('error');
        return false;
      }
    } catch (err) {
      console.error('Session error:', err);
      setPage('error');
      return false;
    }
  };

  const stopMatching = () => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'leave_queue' }));
    }
  };

  const sendMessage = (text: string) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'send_message', payload: { text } }));
      setMessages((prev) => [
        ...prev,
        {
          text,
          sender_id: session?.userID || 'me',
          timestamp: new Date().toISOString(),
        },
      ]);
    }
  };

  const nextStranger = () => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'next_stranger' }));
      setMessages([]);
    }
  };

  const leaveChat = () => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'leave_chat' }));
      setMessages([]);
    }
  };

  const reportStranger = async (reason: string): Promise<boolean> => {
    if (!session || !peerID) return false;
    try {
      const res = await fetch(`${API_BASE}/report`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.token}`,
        },
        body: JSON.stringify({ reported_id: peerID, reason }),
      });
      return res.ok;
    } catch (_) {
      return false;
    }
  };

  const blockStranger = async (): Promise<boolean> => {
    if (!session || !peerID) return false;
    try {
      const res = await fetch(`${API_BASE}/block`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.token}`,
        },
        body: JSON.stringify({ blocked_id: peerID }),
      });
      if (res.ok) {
        setMessages([]);
        setMatchStatus('idle');
        setPage('landing');
        return true;
      }
      return false;
    } catch (_) {
      return false;
    }
  };

  return (
    <AppContext.Provider
      value={{
        session,
        page,
        wsStatus,
        matchStatus,
        roomID,
        peerID,
        userNickname,
        peerNickname,
        messages,
        startMatching,
        startMatchingWithName,
        stopMatching,
        sendMessage,
        nextStranger,
        leaveChat,
        reportStranger,
        blockStranger,
        setPage,
        wsRef,
        rtcSignalCallback,
        setRtcSignalCallback,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};
