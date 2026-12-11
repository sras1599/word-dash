const devLocation = import.meta.env.DEV && typeof window !== 'undefined' ? window.location : null;
const devWsProtocol = devLocation?.protocol === 'https:' ? 'wss:' : 'ws:';

export const API_BASE_URL = import.meta.env.VITE_API_URL ?? (import.meta.env.DEV ? '/api' : 'http://localhost:8080');
export const WS_BASE_URL = import.meta.env.VITE_WS_URL ?? (
    devLocation ? `${devWsProtocol}//${devLocation.host}/realtime` : 'ws://localhost:8080'
);
