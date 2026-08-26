export type PageState = 'landing' | 'matching' | 'chat' | 'error';

export interface UserSession {
  token: string;
  userID: string;
  expiresAt: string;
}

export interface ChatMessage {
  text: string;
  sender_id: string;
  timestamp: string;
}

export interface WSMessage {
  type: string;
  payload: any;
}
