import { timingSafeEqual } from 'node:crypto';

// Private integration test. Do not expose this token in the browser.
function authorized(req) {
  const expected = process.env.BITCA_CHAT_TEST_TOKEN;
  const actual = req.headers?.authorization;

  if (!expected || typeof actual !== 'string') return false;

  const a = Buffer.from(actual);
  const b = Buffer.from(`Bearer ${expected}`);

  return a.length === b.length && timingSafeEqual(a, b);
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'POST only' });
  }

  if (!authorized(req)) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const key = process.env.GEMINI_API_KEY;
  const model = process.env.GEMINI_MODEL;

  if (!key || !model || !/^[a-zA-Z0-9._-]+$/.test(model)) {
    return res.status(503).json({
      error: 'Gemini configuration missing or invalid'
    });
  }

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': key
        },
        body: JSON.stringify({
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: 'Reply with exactly: BitCA AI backend connection successful.'
                }
              ]
            }
          ],
          generationConfig: {
            maxOutputTokens: 128,
            temperature: 0
          }
        }),
        signal: AbortSignal.timeout(15000)
      }
    );

    if (!response.ok) {
      console.error('Gemini upstream HTTP status:', response.status);

      return res.status(502).json({
        error: 'Gemini request failed',
        upstreamStatus: response.status
      });
    }

    const data = await response.json();

    const reply = data.candidates?.[0]?.content?.parts
      ?.filter(p => !p.thought && typeof p.text === 'string')
      .map(p => p.text)
      .join('')
      .trim();

    if (!reply) {
      return res.status(502).json({
        error: 'Gemini returned no visible text'
      });
    }

    return res.status(200).json({
      ok: true,
      model,
      reply
    });

  } catch (error) {
    console.error(
      'Gemini transport error:',
      error?.name || 'UnknownError'
    );

    return res.status(502).json({
      error: 'Gemini temporarily unavailable'
    });
  }
}
