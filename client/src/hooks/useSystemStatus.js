import { useCallback, useEffect, useState } from 'react';
import { fetchBackendHealth, fetchMlHealth } from '../services/apiClient';
import { socket } from '../services/socketClient';

export function useSystemStatus() {
  const [backend, setBackend] = useState({ status: 'checking', data: null });
  const [mlService, setMlService] = useState({ status: 'checking', data: null });
  const [socketConnected, setSocketConnected] = useState(socket.connected);

  const checkServices = useCallback(async () => {
    setBackend((prev) => ({ ...prev, status: 'checking' }));
    setMlService((prev) => ({ ...prev, status: 'checking' }));

    const [backendResult, mlResult] = await Promise.allSettled([
      fetchBackendHealth(),
      fetchMlHealth(),
    ]);

    if (backendResult.status === 'fulfilled') {
      setBackend({ status: 'online', data: backendResult.value });
    } else {
      setBackend({ status: 'offline', data: null });
    }

    if (mlResult.status === 'fulfilled') {
      setMlService({ status: 'online', data: mlResult.value });
    } else {
      setMlService({ status: 'offline', data: null });
    }
  }, []);

  useEffect(() => {
    checkServices();

    const handleConnect = () => setSocketConnected(true);
    const handleDisconnect = () => setSocketConnected(false);

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.connect();

    return () => {
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
    };
  }, [checkServices]);

  return {
    backend,
    mlService,
    socketConnected,
    refreshStatus: checkServices,
  };
}
