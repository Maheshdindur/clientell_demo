/**
 * Native fetch API client for CASCADE backend services.
 * Uses uniform relative /api/* paths across both local development (via Vite proxy)
 * and production (via Vercel Serverless Function rewrites).
 */

export async function fetchHealth() {
  const res = await fetch('/api/health', {
    method: 'GET',
    headers: { 'Accept': 'application/json' }
  });
  if (!res.ok) {
    throw new Error(`Health check failed with status: ${res.status}`);
  }
  return res.json();
}

export async function fetchDemoScenarios() {
  const res = await fetch('/api/demo-scenarios', {
    method: 'GET',
    headers: { 'Accept': 'application/json' }
  });
  if (!res.ok) {
    throw new Error(`Failed to load demo scenarios: ${res.status}`);
  }
  return res.json();
}

export async function fetchDemoMetadata() {
  const res = await fetch('/api/demo-metadata', {
    method: 'GET',
    headers: { 'Accept': 'application/json' }
  });
  if (!res.ok) {
    throw new Error(`Failed to load demo metadata: ${res.status}`);
  }
  return res.json();
}

export async function analyzeAction(proposedAction) {
  const res = await fetch('/api/analyze', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Accept': 'application/json'
    },
    body: JSON.stringify(proposedAction)
  });
  if (!res.ok) {
    const errorBody = await res.text();
    throw new Error(`Analysis failed (${res.status}): ${errorBody}`);
  }
  return res.json();
}
