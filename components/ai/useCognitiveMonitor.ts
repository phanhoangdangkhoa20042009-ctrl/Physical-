import { useState, useEffect, useRef, useCallback } from 'react';
import { UserEvent, CognitiveStatus } from './types';

export const useCognitiveMonitor = (simState: any) => {
    const [status, setStatus] = useState<CognitiveStatus>({
        loadScore: 0.2,
        state: 'flow',
        interventionTriggered: false
    });

    const eventsRef = useRef<UserEvent[]>([]);
    const lastActivityRef = useRef<number>(Date.now());
    const clickCountRef = useRef<number>(0);

    // Log user interaction
    const logEvent = useCallback((type: UserEvent['type'], targetId?: string, value?: any) => {
        const now = Date.now();
        eventsRef.current.push({ type, targetId, timestamp: now, value });
        lastActivityRef.current = now;

        if (type === 'click') {
            clickCountRef.current++;
            // Reset click count every 2 seconds to detect rapid clicking
            setTimeout(() => {
                clickCountRef.current = Math.max(0, clickCountRef.current - 1);
            }, 2000);
        }
    }, []);

    // Monitor Loop
    useEffect(() => {
        const interval = setInterval(() => {
            const now = Date.now();
            const idleTime = now - lastActivityRef.current;

            let newState: CognitiveStatus['state'] = 'flow';
            let newScore = 0.2;

            // Detect Idle
            if (idleTime > 15000) {
                newState = 'idle';
                newScore = 0.1;
            }
            // Detect Gaming (Rapid Clicks)
            else if (clickCountRef.current > 5) {
                newState = 'gaming';
                newScore = 0.8;
            }
            // Detect Struggle (Frequent Errors - Mock logic)
            // In real app, we would check for specific error events

            setStatus(prev => ({
                loadScore: newScore,
                state: newState,
                interventionTriggered: newState === 'gaming' || newState === 'struggle'
            }));

        }, 1000);

        return () => clearInterval(interval);
    }, []);

    return { status, logEvent };
};
