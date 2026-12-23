import React, { useEffect, useState, useRef } from 'react';

const HEALTH_URL = `${import.meta.env.VITE_API_URL || ''}/api/v1/health`;

const BackendStatusBanner = ({ onReady }) => {
    const [status, setStatus] = useState('checking'); // 'checking' | 'waiting' | 'ready'
    const hadToWaitRef = useRef(false);
    const onReadyRef = useRef(onReady);
    onReadyRef.current = onReady;

    useEffect(() => {
        let cancelled = false;
        let retryTimer = null;

        // Only show the banner if the backend hasn't responded within 1.5s
        const slowTimer = setTimeout(() => {
            if (!cancelled) {
                hadToWaitRef.current = true;
                setStatus((prev) => (prev === 'ready' ? 'ready' : 'waiting'));
            }
        }, 1500);

        const checkHealth = async () => {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 5000);
            try {
                const res = await fetch(HEALTH_URL, {
                    method: 'GET',
                    signal: controller.signal,
                });
                clearTimeout(timeoutId);
                if (res.ok && !cancelled) {
                    clearTimeout(slowTimer);
                    setStatus('ready');
                    if (hadToWaitRef.current && onReadyRef.current) {
                        onReadyRef.current();
                    }
                    return;
                }
            } catch {
                clearTimeout(timeoutId);
            }

            if (!cancelled) {
                hadToWaitRef.current = true;
                setStatus('waiting');
                retryTimer = setTimeout(checkHealth, 3000);
            }
        };

        checkHealth();

        return () => {
            cancelled = true;
            clearTimeout(slowTimer);
            if (retryTimer) clearTimeout(retryTimer);
        };
    }, []);

    if (status !== 'waiting') return null;

    return (
        <div
            role="status"
            aria-live="polite"
            className="fixed top-0 inset-x-0 z-[9998] bg-amber-500 text-amber-950 px-4 py-2.5 shadow-md flex items-center justify-center gap-3 text-sm font-medium"
        >
            <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-amber-950 border-t-transparent" />
            <span>
                Waiting for the backend server to start… This may take a few seconds on first load.
            </span>
        </div>
    );
};

export default BackendStatusBanner;
