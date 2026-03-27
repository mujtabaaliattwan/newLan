/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { io, Socket } from 'socket.io-client';
import { Send, User, Server as ServerIcon, LogIn, LogOut } from 'lucide-react';

interface ChatMessage {
  username: string;
  text: string;
  timestamp: number;
}

export default function App() {
  const [username, setUsername] = useState('');
  const [serverIp, setServerIp] = useState('');
  const [isConnected, setIsConnected] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [error, setError] = useState('');
  
  const socketRef = useRef<Socket | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom of messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Cleanup socket on unmount
  useEffect(() => {
    return () => {
      if (socketRef.current) {
        socketRef.current.disconnect();
      }
    };
  }, []);

  const handleConnect = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!username.trim()) {
      setError('Username is required');
      return;
    }

    if (!serverIp.trim()) {
      setError('Server IP is required');
      return;
    }

    try {
      // Connect to the specified IP on port 3000
      // In a real LAN environment, this would be ws://10.20.30.40:3000
      // For this web preview, we also support connecting to the current host
      let url = serverIp;
      if (!url.startsWith('http://') && !url.startsWith('https://') && !url.startsWith('ws://') && !url.startsWith('wss://')) {
        url = `ws://${serverIp}:3000`;
      }

      const socket = io(url, {
        transports: ['websocket', 'polling'], // Fallback to polling if websocket fails
        reconnectionAttempts: 3,
        timeout: 5000,
      });

      socket.on('connect', () => {
        setIsConnected(true);
        setError('');
        // Add a system message locally
        setMessages(prev => [...prev, {
          username: 'System',
          text: `Connected to ${serverIp}`,
          timestamp: Date.now()
        }]);
      });

      socket.on('connect_error', (err) => {
        console.error('Connection error:', err);
        setError(`Failed to connect: ${err.message}. Make sure the server is running on ${serverIp}:3000`);
        setIsConnected(false);
      });

      socket.on('chat_message', (msg: ChatMessage) => {
        setMessages(prev => [...prev, msg]);
      });

      socket.on('disconnect', () => {
        setIsConnected(false);
        setMessages(prev => [...prev, {
          username: 'System',
          text: 'Disconnected from server',
          timestamp: Date.now()
        }]);
      });

      socketRef.current = socket;
    } catch (err) {
      setError('Invalid server address format');
    }
  };

  const handleDisconnect = () => {
    if (socketRef.current) {
      socketRef.current.disconnect();
    }
    setIsConnected(false);
    setMessages([]);
  };

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim() || !socketRef.current || !isConnected) return;

    const msg: ChatMessage = {
      username,
      text: newMessage.trim(),
      timestamp: Date.now(),
    };

    socketRef.current.emit('chat_message', msg);
    setNewMessage('');
  };

  // Screen 1: Setup/Login
  if (!isConnected) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden">
          <div className="bg-blue-600 p-6 text-white text-center">
            <h1 className="text-2xl font-bold mb-2">LAN Messenger</h1>
            <p className="text-blue-100 text-sm">Connect to your local network chat</p>
          </div>
          
          <form onSubmit={handleConnect} className="p-6 space-y-6">
            {error && (
              <div className="bg-red-50 text-red-600 p-3 rounded-lg text-sm border border-red-200">
                {error}
              </div>
            )}
            
            <div className="space-y-2">
              <label className="text-sm font-medium text-slate-700 flex items-center gap-2">
                <User size={16} />
                Username
              </label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Enter your name"
                className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all"
                required
              />
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium text-slate-700 flex items-center gap-2">
                <ServerIcon size={16} />
                Server IP Address
              </label>
              <input
                type="text"
                value={serverIp}
                onChange={(e) => setServerIp(e.target.value)}
                placeholder="e.g., 10.20.30.40"
                className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all"
                required
              />
              <p className="text-xs text-slate-500 mt-1">
                For testing in this preview, you can use the App URL or leave it empty to connect to the current host.
              </p>
            </div>

            <button
              type="submit"
              className="w-full bg-blue-600 hover:bg-blue-700 text-white font-medium py-2.5 rounded-lg flex items-center justify-center gap-2 transition-colors"
            >
              <LogIn size={18} />
              Connect
            </button>
          </form>
        </div>
      </div>
    );
  }

  // Screen 2: Chat Room
  return (
    <div className="min-h-screen bg-slate-100 flex flex-col max-w-3xl mx-auto shadow-2xl">
      {/* Header */}
      <header className="bg-blue-600 text-white p-4 flex justify-between items-center sticky top-0 z-10">
        <div>
          <h1 className="font-bold text-lg">LAN Chat Room</h1>
          <div className="flex items-center gap-2 text-xs text-blue-100">
            <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse"></span>
            Connected to {serverIp} as {username}
          </div>
        </div>
        <button 
          onClick={handleDisconnect}
          className="p-2 hover:bg-blue-700 rounded-full transition-colors"
          title="Disconnect"
        >
          <LogOut size={20} />
        </button>
      </header>

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50">
        {messages.length === 0 ? (
          <div className="h-full flex items-center justify-center text-slate-400 italic">
            No messages yet. Say hello!
          </div>
        ) : (
          messages.map((msg, index) => {
            const isSystem = msg.username === 'System';
            const isMe = msg.username === username;

            if (isSystem) {
              return (
                <div key={index} className="flex justify-center my-2">
                  <span className="bg-slate-200 text-slate-600 text-xs px-3 py-1 rounded-full">
                    {msg.text}
                  </span>
                </div>
              );
            }

            return (
              <div key={index} className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}>
                {!isMe && (
                  <span className="text-xs text-slate-500 ml-1 mb-1">{msg.username}</span>
                )}
                <div 
                  className={`max-w-[80%] px-4 py-2 rounded-2xl ${
                    isMe 
                      ? 'bg-blue-600 text-white rounded-tr-sm' 
                      : 'bg-white text-slate-800 border border-slate-200 shadow-sm rounded-tl-sm'
                  }`}
                >
                  <p className="break-words">{msg.text}</p>
                </div>
                <span className="text-[10px] text-slate-400 mt-1 mx-1">
                  {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
            );
          })
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input Area */}
      <div className="bg-white p-4 border-t border-slate-200">
        <form onSubmit={handleSendMessage} className="flex gap-2">
          <input
            type="text"
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
            placeholder="Type a message..."
            className="flex-1 px-4 py-3 bg-slate-100 border-transparent focus:bg-white border focus:border-blue-500 rounded-full outline-none transition-all"
            autoFocus
          />
          <button
            type="submit"
            disabled={!newMessage.trim()}
            className="bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white p-3 rounded-full flex items-center justify-center transition-colors"
          >
            <Send size={20} className={newMessage.trim() ? 'translate-x-0.5' : ''} />
          </button>
        </form>
      </div>
    </div>
  );
}
