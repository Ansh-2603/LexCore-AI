export interface ApiRequestOptions {
  timeoutMs?: number;
}

const DEFAULT_TIMEOUT_MS = 70_000;

export async function postJsonWithTimeout<T>(
  url: string,
  body: unknown,
  options: ApiRequestOptions = {}
): Promise<T> {
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);

  let response: Response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error(
        'The request timed out while waiting for the AI service. Please wait a moment and try again.'
      );
    }
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      throw new Error('You appear to be offline. Please check your internet connection and retry.');
    }
    throw new Error('Unable to reach the LexCore AI server. Please check your connection and retry.');
  } finally {
    window.clearTimeout(timer);
  }

  const contentType = response.headers.get('content-type') || '';
  let parsed: { error?: string } & Record<string, unknown> | null = null;
  if (contentType.includes('application/json')) {
    try {
      parsed = (await response.json()) as { error?: string } & Record<string, unknown>;
    } catch {
      parsed = null;
    }
  } else {
    // Drain non-JSON body safely without leaking raw HTML/stack traces
    await response.text().catch(() => '');
  }

  if (!response.ok) {
    if (parsed?.error && typeof parsed.error === 'string') {
      throw new Error(parsed.error);
    }
    if (response.status === 413) {
      throw new Error(
        'The uploaded file is too large for processing. Please upload a document smaller than 12 MB.'
      );
    }
    if (response.status === 429) {
      throw new Error(
        'AI request quota has been reached for now. Please wait a moment and try again.'
      );
    }
    if (response.status === 504 || response.status === 502 || response.status === 503) {
      throw new Error(
        'The AI service is temporarily slow or unavailable. Please wait a few seconds and retry.'
      );
    }
    throw new Error('Unable to complete the request right now. Please try again in a moment.');
  }

  if (!parsed) {
    throw new Error('Received an unexpected response format from the server. Please retry.');
  }

  return parsed as T;
}
