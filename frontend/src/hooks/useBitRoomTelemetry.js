import { useCallback, useEffect, useRef, useState } from 'react';
import {
  fetchBridgeHealth,
  fetchInitialState,
  openStateEventStream,
} from '../services/bridgeApi';
import {
  binaryToDecimal,
  binaryToDeviceStates,
  binaryToHex,
  createTransitionEvents,
  DEFAULT_BINARY,
  formatTimestamp,
  getChangedBits,
  parseBridgePayload,
} from '../utils/telemetry';

const RECONNECT_DELAY_MS = 2500;
const BIT_HIGHLIGHT_MS = 1000;
const MAX_ACTIVITY_EVENTS = 5;

export const CONNECTION_STATUS = {
  CONNECTING: 'CONNECTING',
  LIVE: 'LIVE',
  WAITING_FOR_DOSBOX: 'WAITING FOR DOSBOX',
  RECONNECTING: 'RECONNECTING',
  OFFLINE: 'OFFLINE',
};

/**
 * Single shared hardware telemetry hook driving the entire BitRoom-8086 dashboard.
 * Maintains read-only synchronization with /api/state, /api/health, and SSE /api/stream.
 */
export function useBitRoomTelemetry() {
  const [binary, setBinary] = useState(DEFAULT_BINARY);
  const [mode, setMode] = useState('ALL SYSTEMS OFF');
  const [deviceStates, setDeviceStates] = useState(() => binaryToDeviceStates(DEFAULT_BINARY));
  const [connectionStatus, setConnectionStatus] = useState(CONNECTION_STATUS.WAITING_FOR_DOSBOX);
  const [lastUpdatedAt, setLastUpdatedAt] = useState(null);
  const [changedBits, setChangedBits] = useState([]);
  const [activityEvents, setActivityEvents] = useState([]);
  const [errorDetail, setErrorDetail] = useState(null);

  const lastValidBinaryRef = useRef(DEFAULT_BINARY);
  const hasReceivedInitialRef = useRef(false);
  const hadLiveConnectionRef = useRef(false);
  const highlightTimerRef = useRef(null);

  const applyValidPayload = useCallback((rawPayload, { recordTransitions = true } = {}) => {
    const normalized = parseBridgePayload(rawPayload);
    if (!normalized) {
      // Ignore invalid or incomplete payloads while preserving last valid hardware state
      return false;
    }

    const prevBinary = lastValidBinaryRef.current;
    const isChanged = prevBinary !== normalized.binary;

    lastValidBinaryRef.current = normalized.binary;
    setBinary(normalized.binary);
    setMode(normalized.mode);
    setDeviceStates(normalized.deviceStates);
    setErrorDetail(null);

    if (normalized.updatedAt) {
      setLastUpdatedAt(formatTimestamp(normalized.updatedAt));
      setConnectionStatus(CONNECTION_STATUS.LIVE);
      hadLiveConnectionRef.current = true;
    } else {
      // Bridge is running and reachable, but DOSBox has not written a valid STATE.TXT yet
      setConnectionStatus(CONNECTION_STATUS.WAITING_FOR_DOSBOX);
    }

    if (recordTransitions && hasReceivedInitialRef.current && isChanged) {
      const diffBits = getChangedBits(prevBinary, normalized.binary);
      if (diffBits.length > 0) {
        setChangedBits(diffBits);
        if (highlightTimerRef.current) {
          clearTimeout(highlightTimerRef.current);
        }
        highlightTimerRef.current = setTimeout(() => {
          setChangedBits([]);
        }, BIT_HIGHLIGHT_MS);
      }

      const newEvents = createTransitionEvents(
        prevBinary,
        normalized.binary,
        normalized.mode,
        normalized.updatedAt
      );
      if (newEvents.length > 0) {
        setActivityEvents((prev) => [...newEvents, ...prev].slice(0, MAX_ACTIVITY_EVENTS));
      }
    }

    hasReceivedInitialRef.current = true;
    return true;
  }, []);

  useEffect(() => {
    let isMounted = true;
    let activeEventSource = null;
    let reconnectTimer = null;
    let activeAbortController = null;

    const syncSnapshot = async ({ recordTransitions }) => {
      if (activeAbortController) {
        activeAbortController.abort();
      }
      const controller = new AbortController();
      activeAbortController = controller;

      try {
        const [stateData, healthData] = await Promise.all([
          fetchInitialState(controller.signal),
          fetchBridgeHealth(controller.signal).catch(() => null),
        ]);

        if (!isMounted) return false;

        const accepted = applyValidPayload(stateData, { recordTransitions });
        if (accepted && healthData && healthData.valid_state_received === false) {
          setConnectionStatus(CONNECTION_STATUS.WAITING_FOR_DOSBOX);
        }
        return accepted;
      } catch (err) {
        if (!isMounted || err?.name === 'AbortError') return false;
        setErrorDetail(err?.message || 'Bridge unavailable');
        return false;
      }
    };

    const connectSSE = async (isReconnect = false) => {
      if (!isMounted) return;

      if (isReconnect) {
        setConnectionStatus(CONNECTION_STATUS.RECONNECTING);
      } else {
        setConnectionStatus(CONNECTION_STATUS.CONNECTING);
      }

      // Fetch initial or post-reconnect state snapshot from /api/state
      const synced = await syncSnapshot({ recordTransitions: isReconnect });
      if (!isMounted) return;

      if (!synced && !hadLiveConnectionRef.current) {
        setConnectionStatus(CONNECTION_STATUS.OFFLINE);
      }

      if (activeEventSource) {
        activeEventSource.close();
        activeEventSource = null;
      }

      const es = openStateEventStream();
      activeEventSource = es;

      es.onopen = () => {
        if (!isMounted) return;
        setErrorDetail(null);
        if (isReconnect) {
          // Re-fetch /api/state after reconnection succeeds to ensure no missed state
          syncSnapshot({ recordTransitions: true });
        }
      };

      es.onmessage = (event) => {
        if (!isMounted) return;
        try {
          const parsed = JSON.parse(event.data);
          applyValidPayload(parsed, { recordTransitions: true });
        } catch {
          // Ignore malformed SSE frames and retain last valid state
        }
      };

      es.onerror = () => {
        if (!isMounted) return;
        es.close();
        if (activeEventSource === es) {
          activeEventSource = null;
        }

        // Preserve last valid hardware state; never reset devices to OFF on drop
        setConnectionStatus(
          hadLiveConnectionRef.current
            ? CONNECTION_STATUS.RECONNECTING
            : CONNECTION_STATUS.OFFLINE
        );

        if (!reconnectTimer) {
          reconnectTimer = setTimeout(() => {
            reconnectTimer = null;
            connectSSE(true);
          }, RECONNECT_DELAY_MS);
        }
      };
    };

    connectSSE(false);

    return () => {
      isMounted = false;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
      if (activeAbortController) activeAbortController.abort();
      if (activeEventSource) {
        activeEventSource.close();
        activeEventSource = null;
      }
    };
  }, [applyValidPayload]);

  return {
    binary,
    hex: binaryToHex(binary),
    decimal: binaryToDecimal(binary),
    mode,
    deviceStates,
    connectionStatus,
    lastUpdatedAt,
    changedBits,
    activityEvents,
    errorDetail,
  };
}
