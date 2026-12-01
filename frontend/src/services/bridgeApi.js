/**
 * Read-only HTTP & SSE client for the BitRoom-8086 Python State Bridge.
 */

export const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:5000'
).replace(/\/+$/, '');

export async function fetchInitialState(signal) {
  const response = await fetch(`${API_BASE_URL}/api/state`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    signal,
  });
  if (!response.ok) {
    throw new Error(`State request failed with HTTP ${response.status}`);
  }
  return response.json();
}

export async function fetchBridgeHealth(signal) {
  const response = await fetch(`${API_BASE_URL}/api/health`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    signal,
  });
  if (!response.ok) {
    throw new Error(`Health request failed with HTTP ${response.status}`);
  }
  return response.json();
}

export function openStateEventStream() {
  return new EventSource(`${API_BASE_URL}/api/stream`);
}
