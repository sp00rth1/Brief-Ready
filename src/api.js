const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');

export async function checkHealth() {
  const res = await fetch(`${API_BASE}/health`);
  if (!res.ok) throw new Error('Health check failed');
  return res.json();
}

// Rates come only from the backend, which caches them for 6 hours
export async function fetchLiveFx() {
  const res = await fetch(`${API_BASE}/fx`);
  if (!res.ok) throw new Error('Could not load exchange rates');
  const data = await res.json();
  return {
    rate: Number(data.rate) || 85.0,
    rates: data.rates,
    cached: Boolean(data.cached),
    source: data.source || 'backend',
  };
}

export async function analyzeBrief({
  rawText,
  provider,
  apiKey,
  model = '',
  clientMode = 'guided',
  requestedProgram = '',
}) {
  const normalizedMode = clientMode === 'strict_stack' ? 'strict_stack' : 'guided';
  const res = await fetch(`${API_BASE}/analyze`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      raw_text: rawText,
      provider,
      api_key: apiKey || '',
      model: model || '',
      client_mode: normalizedMode,
      requested_program: normalizedMode === 'strict_stack' ? (requestedProgram || '').trim() : '',
    }),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data) {
    throw new Error(data?.error || 'Analysis request failed');
  }
  return data;
}