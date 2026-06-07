import { useEffect, useRef, useState } from 'react';
import { useDeviceStore } from '../store/deviceStore';

const RECONNECT_MS = 3000;

export function useBackendSocket() {
  const wsRef       = useRef(null);
  const timerRef    = useRef(null);
  const mountedRef  = useRef(true);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    mountedRef.current = true;

    function connect() {
      if (!mountedRef.current) return;

      // Dev modda Vite proxy üzerinden, prod'da nginx /ws üzerinden
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const url   = `${proto}//${window.location.host}/ws`;

      const ws = new WebSocket(url);
      wsRef.current = ws;

      ws.onopen = () => {
        if (!mountedRef.current) { ws.close(); return; }
        setConnected(true);
      };

      ws.onmessage = (e) => {
        try {
          const msg = JSON.parse(e.data);
          if (msg.type === 'connected') return; // sadece onay mesajı
          useDeviceStore.getState().handleWsMessage(msg);
        } catch { /* malformed JSON — yoksay */ }
      };

      ws.onclose = () => {
        setConnected(false);
        if (!mountedRef.current) return;
        timerRef.current = setTimeout(connect, RECONNECT_MS);
      };

      ws.onerror = () => {
        ws.close(); // onclose tetikler → reconnect
      };
    }

    connect();

    return () => {
      mountedRef.current = false;
      clearTimeout(timerRef.current);
      wsRef.current?.close();
    };
  }, []);

  return connected;
}
