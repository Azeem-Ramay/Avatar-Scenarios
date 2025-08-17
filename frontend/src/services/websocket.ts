import { toast } from 'react-hot-toast';

export interface WebSocketMessage {
  type: 'session_update' | 'turn_update' | 'memory_update' | 'state_transition' | 'error';
  data: any;
  timestamp: string;
}

export interface WebSocketCallbacks {
  onSessionUpdate?: (data: any) => void;
  onTurnUpdate?: (data: any) => void;
  onMemoryUpdate?: (data: any) => void;
  onStateTransition?: (data: any) => void;
  onError?: (error: string) => void;
  onConnect?: () => void;
  onDisconnect?: () => void;
}

class WebSocketService {
  private ws: WebSocket | null = null;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  private reconnectDelay = 1000;
  private callbacks: WebSocketCallbacks = {};
  private isConnecting = false;

  constructor(private baseUrl: string = 'ws://localhost:8000/ws') {}

  connect(sessionId?: string, callbacks: WebSocketCallbacks = {}) {
    if (this.ws?.readyState === WebSocket.OPEN || this.isConnecting) {
      return;
    }

    this.callbacks = callbacks;
    this.isConnecting = true;

    try {
      const url = sessionId ? `${this.baseUrl}/session/${sessionId}` : this.baseUrl;
      this.ws = new WebSocket(url);

      this.ws.onopen = () => {
        console.log('WebSocket connected');
        this.reconnectAttempts = 0;
        this.isConnecting = false;
        this.callbacks.onConnect?.();
      };

      this.ws.onmessage = (event) => {
        try {
          const message: WebSocketMessage = JSON.parse(event.data);
          this.handleMessage(message);
        } catch (error) {
          console.error('Failed to parse WebSocket message:', error);
        }
      };

      this.ws.onclose = (event) => {
        console.log('WebSocket disconnected:', event.code, event.reason);
        this.isConnecting = false;
        this.callbacks.onDisconnect?.();
        
        if (!event.wasClean && this.reconnectAttempts < this.maxReconnectAttempts) {
          this.scheduleReconnect();
        }
      };

      this.ws.onerror = (error) => {
        console.error('WebSocket error:', error);
        this.isConnecting = false;
        this.callbacks.onError?.('WebSocket connection error');
      };
    } catch (error) {
      console.error('Failed to create WebSocket connection:', error);
      this.isConnecting = false;
      this.callbacks.onError?.('Failed to create WebSocket connection');
    }
  }

  private handleMessage(message: WebSocketMessage) {
    switch (message.type) {
      case 'session_update':
        this.callbacks.onSessionUpdate?.(message.data);
        break;
      case 'turn_update':
        this.callbacks.onTurnUpdate?.(message.data);
        break;
      case 'memory_update':
        this.callbacks.onMemoryUpdate?.(message.data);
        break;
      case 'state_transition':
        this.callbacks.onStateTransition?.(message.data);
        toast.success(`State transition: ${message.data.from} → ${message.data.to}`);
        break;
      case 'error':
        this.callbacks.onError?.(message.data.message);
        toast.error(message.data.message);
        break;
      default:
        console.warn('Unknown WebSocket message type:', message.type);
    }
  }

  private scheduleReconnect() {
    this.reconnectAttempts++;
    const delay = this.reconnectDelay * Math.pow(2, this.reconnectAttempts - 1);
    
    console.log(`Scheduling WebSocket reconnection attempt ${this.reconnectAttempts} in ${delay}ms`);
    
    setTimeout(() => {
      if (this.ws?.readyState === WebSocket.CLOSED) {
        this.connect();
      }
    }, delay);
  }

  disconnect() {
    if (this.ws) {
      this.ws.close(1000, 'User initiated disconnect');
      this.ws = null;
    }
  }

  send(message: any) {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(message));
    } else {
      console.warn('WebSocket is not connected');
    }
  }

  isConnected(): boolean {
    return this.ws?.readyState === WebSocket.OPEN;
  }

  getConnectionState(): string {
    if (!this.ws) return 'disconnected';
    
    switch (this.ws.readyState) {
      case WebSocket.CONNECTING:
        return 'connecting';
      case WebSocket.OPEN:
        return 'connected';
      case WebSocket.CLOSING:
        return 'closing';
      case WebSocket.CLOSED:
        return 'closed';
      default:
        return 'unknown';
    }
  }
}

export const webSocketService = new WebSocketService();
export default webSocketService;
