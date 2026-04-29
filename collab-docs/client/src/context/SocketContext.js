import React, { createContext, useContext, useRef, useCallback } from 'react';
import { io } from 'socket.io-client';

const Ctx = createContext(null);

export function SocketProvider({ children }) {
  const socketRef = useRef(null);

  const connect = useCallback(() => {
    if (socketRef.current?.connected) return socketRef.current;
    const token = localStorage.getItem('token');
    const socket = io(process.env.REACT_APP_SOCKET_URL || 'http://localhost:5000', {
      auth: { token: token || '' },
      transports: ['websocket'],
      reconnection: true,
      reconnectionDelay: 1000,
    });
    socketRef.current = socket;
    return socket;
  }, []);

  const disconnect = useCallback(() => {
    socketRef.current?.disconnect();
    socketRef.current = null;
  }, []);

  const getSocket = useCallback(() => socketRef.current, []);

  return (
    <Ctx.Provider value={{ connect, disconnect, getSocket }}>
      {children}
    </Ctx.Provider>
  );
}

export const useSocket = () => useContext(Ctx);
