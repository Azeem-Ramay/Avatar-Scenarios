import React, { useState, useRef, useEffect } from 'react';
import {
  PaperAirplaneIcon,
  UserIcon,
  ChatBubbleLeftIcon,
  ClockIcon,
  ExclamationTriangleIcon,
} from '@heroicons/react/24/outline';

interface Message {
  id: string;
  type: 'user' | 'ai';
  content: string;
  timestamp: Date;
  metadata?: {
    tokens_used?: number;
    latency_ms?: number;
    state_transition?: string;
    memory_hits?: number;
  };
}

interface ChatInterfaceProps {
  sessionId: string;
  onSendMessage: (message: string) => Promise<void>;
  messages: Message[];
  isTyping: boolean;
  disabled?: boolean;
}

const ChatInterface: React.FC<ChatInterfaceProps> = ({
  sessionId,
  onSendMessage,
  messages,
  isTyping,
  disabled = false,
}) => {
  const [inputMessage, setInputMessage] = useState('');
  const [isSending, setIsSending] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const [scrollPosition, setScrollPosition] = useState(0);
  const [shouldAutoScroll, setShouldAutoScroll] = useState(true);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    setShouldAutoScroll(true);
  };

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const target = e.target as HTMLDivElement;
    const isNearBottom = target.scrollHeight - target.scrollTop - target.clientHeight < 100;
    setShouldAutoScroll(isNearBottom);
    setScrollPosition(target.scrollTop);
  };

  useEffect(() => {
    // Only auto-scroll if user was near bottom or explicitly requested it
    if (messages.length > 0 && shouldAutoScroll) {
      const messagesContainer = messagesEndRef.current?.parentElement;
      if (messagesContainer) {
        // Small delay to ensure DOM is updated
        setTimeout(() => {
          // Only scroll if we're still in the chat container
          if (messagesContainer.contains(document.activeElement) || 
              messagesContainer.contains(document.querySelector(':focus'))) {
            scrollToBottom();
          }
        }, 100);
      }
    }
  }, [messages, shouldAutoScroll]);

  useEffect(() => {
    if (!isTyping && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isTyping]);

  const handleSendMessage = async () => {
    if (!inputMessage.trim() || isSending || disabled) return;

    try {
      setIsSending(true);
      await onSendMessage(inputMessage.trim());
      setInputMessage('');
    } catch (error) {
      console.error('Failed to send message:', error);
    } finally {
      setIsSending(false);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const formatTimestamp = (timestamp: Date) => {
    return timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const getMessageMetadata = (message: Message) => {
    if (!message.metadata) return null;

    return (
      <div className="flex items-center gap-3 text-xs text-gray-500 mt-2">
        {message.metadata.tokens_used && (
          <span>Tokens: {message.metadata.tokens_used}</span>
        )}
        {message.metadata.latency_ms && (
          <span>Latency: {(message.metadata.latency_ms || 0).toFixed(1)}ms</span>
        )}
        {message.metadata.state_transition && (
          <span className="text-yellow-600">
            State: {message.metadata.state_transition}
          </span>
        )}
        {message.metadata.memory_hits && (
          <span className="text-purple-600">
            Memories: {message.metadata.memory_hits}
          </span>
        )}
      </div>
    );
  };

  return (
    <div className="bg-gradient-to-br from-gray-50 to-blue-50 rounded-2xl border border-gray-100 h-[600px] flex flex-col shadow-sm">
      {/* Chat Header */}
      <div className="p-6 border-b border-gray-100 bg-white rounded-t-2xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-purple-600 rounded-xl flex items-center justify-center">
              <ChatBubbleLeftIcon className="h-5 w-5 text-white" />
            </div>
            <div>
              <h3 className="font-semibold text-gray-900 text-lg">AI Conversation</h3>
              <p className="text-sm text-gray-600">Real-time chat with AI persona</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={scrollToBottom}
              className={`p-2 rounded-xl transition-all duration-200 ${
                shouldAutoScroll 
                  ? 'text-gray-400 hover:text-gray-600 hover:bg-gray-100' 
                  : 'text-blue-500 hover:text-blue-600 hover:bg-blue-50'
              }`}
              title={shouldAutoScroll ? "Scroll to bottom" : "Auto-scroll disabled - click to enable"}
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 14l-7 7m0 0l-7-7m7 7V3" />
              </svg>
            </button>
            <div className="text-sm text-gray-500 bg-gray-100 px-3 py-1 rounded-full font-mono">
              #{sessionId.slice(0, 8)}...
            </div>
          </div>
        </div>
      </div>

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto p-6 space-y-6" onScroll={handleScroll}>
        {messages.length === 0 ? (
          <div className="text-center py-16 text-gray-500">
            <div className="w-20 h-20 bg-gradient-to-br from-blue-100 to-purple-100 rounded-full flex items-center justify-center mx-auto mb-6">
              <ChatBubbleLeftIcon className="h-10 w-10 text-gray-400" />
            </div>
            <h3 className="text-lg font-medium text-gray-900 mb-2">Start a conversation</h3>
            <p className="text-gray-500">Type your message below to begin chatting with the AI</p>
          </div>
        ) : (
          messages.map((message) => (
            <div
              key={message.id}
              className={`flex gap-4 ${
                message.type === 'user' ? 'justify-end' : 'justify-start'
              }`}
            >
              {message.type === 'ai' && (
                <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full flex items-center justify-center flex-shrink-0 shadow-sm">
                  <ChatBubbleLeftIcon className="h-5 w-5 text-white" />
                </div>
              )}
              
              <div
                className={`max-w-md lg:max-w-lg px-5 py-3 rounded-2xl shadow-sm ${
                  message.type === 'user'
                    ? 'bg-gradient-to-br from-blue-500 to-blue-600 text-white'
                    : 'bg-white text-gray-900 border border-gray-100'
                }`}
              >
                <p className="text-sm leading-relaxed whitespace-pre-wrap">{message.content}</p>
                {message.type === 'ai' && getMessageMetadata(message)}
              </div>

              {message.type === 'user' && (
                <div className="w-10 h-10 bg-gradient-to-br from-gray-500 to-slate-600 rounded-full flex items-center justify-center flex-shrink-0 shadow-sm">
                  <UserIcon className="h-5 w-5 text-white" />
                </div>
              )}
            </div>
          ))
        )}

        {/* Typing Indicator */}
        {isTyping && (
          <div className="flex gap-4 justify-start">
            <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full flex items-center justify-center flex-shrink-0 shadow-sm">
              <ChatBubbleLeftIcon className="h-5 w-5 text-white" />
            </div>
            <div className="bg-white px-5 py-3 rounded-2xl border border-gray-100 shadow-sm">
              <div className="flex items-center gap-3">
                <div className="flex space-x-1">
                  <div className="w-2 h-2 bg-blue-400 rounded-full animate-bounce"></div>
                  <div className="w-2 h-2 bg-blue-400 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                  <div className="w-2 h-2 bg-blue-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                </div>
                <span className="text-sm text-gray-600 font-medium">AI is thinking...</span>
              </div>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
        
        {/* New Message Indicator */}
        {!shouldAutoScroll && messages.length > 0 && (
          <div className="sticky bottom-4 left-0 right-0 mx-6">
            <div className="bg-gradient-to-r from-blue-500 to-purple-600 text-white text-center py-3 px-6 rounded-2xl shadow-lg backdrop-blur-sm">
              <button
                onClick={scrollToBottom}
                className="flex items-center justify-center gap-3 w-full hover:from-blue-600 hover:to-purple-700 transition-all duration-200"
              >
                <span className="text-sm font-medium">New messages below</span>
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 14l-7 7m0 0l-7-7m7 7V3" />
                </svg>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Input Area */}
      <div className="p-6 border-t border-gray-100 bg-white rounded-b-2xl">
        <div className="flex gap-3">
          <div className="flex-1 relative">
            <textarea
              ref={inputRef}
              value={inputMessage}
              onChange={(e) => setInputMessage(e.target.value)}
              onKeyPress={handleKeyPress}
              placeholder="Type your message here..."
              className="w-full px-4 py-3 border border-gray-200 rounded-2xl focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none transition-all duration-200 text-gray-900 placeholder-gray-400"
              rows={2}
              disabled={disabled || isSending || isTyping}
            />
            <div className="absolute bottom-3 right-3 text-xs text-gray-400 bg-white px-2 py-1 rounded-full">
              Enter to send • Shift+Enter for new line
            </div>
          </div>
          <button
            onClick={handleSendMessage}
            disabled={!inputMessage.trim() || isSending || disabled || isTyping}
            className="px-6 py-3 bg-gradient-to-r from-blue-500 to-purple-600 text-white rounded-2xl hover:from-blue-600 hover:to-purple-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 transition-all duration-200 shadow-sm hover:shadow-md font-medium"
          >
            <PaperAirplaneIcon className="h-5 w-5" />
            {isSending ? 'Sending...' : 'Send'}
          </button>
        </div>
        
        {disabled && (
          <div className="mt-3 flex items-center gap-2 text-sm text-amber-600 bg-amber-50 px-4 py-2 rounded-xl border border-amber-100">
            <ExclamationTriangleIcon className="h-4 w-4" />
            Chat is disabled. Please wait for the session to be ready.
          </div>
        )}
      </div>
    </div>
  );
};

export default ChatInterface;
