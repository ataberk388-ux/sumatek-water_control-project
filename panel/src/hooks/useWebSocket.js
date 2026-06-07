import { useEffect, useRef } from 'react';

export function useWebSocket(onMessage) {
  const wsRef      = useRef(null);
  const timerRef   = useRef(null);
  const mountedRef = useRef(true);
  // onMessage referansını sabit tut — her render'da yeniden bağlanmasın
  const cbRef      = useRef(onMessage);
  cbRef.current    = onMessage;

  useEffect(() => {
    mountedRef.current = true;

    function connect() {
      if (!mountedRef.current) return;

      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws    = new WebSocket(`${proto}//${window.location.host}/ws`);
      wsRef.current = ws;

      ws.onmessage = (e) => {
        try {
          const msg = JSON.parse(e.data);
          if (msg.type !== 'connected') cbRef.current(msg);
        } catch { /* malformed JSON */ }
      };

      ws.onclose = () => {
        if (!mountedRef.current) return;
        timerRef.current = setTimeout(connect, 3000);
      };

      ws.onerror = () => ws.close();
    }

    connect();

    return () => {
      mountedRef.current = false;
      clearTimeout(timerRef.current);
      wsRef.current?.close();
    };
  }, []); // bağımlılık yok — bileşen ömrünce bir kez çalışır
}
