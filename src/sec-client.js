const { callSignal } = require('./call-scope.js');
const axios = require('axios');
const { setTimeout: delay } = require('node:timers/promises');

// Space request starts across both SEC hosts, including concurrent tool calls.
let queue = Promise.resolve();
let lastStart = -Infinity;
async function request(url, responseType) {
  const signal = callSignal();
  const turn = queue.then(async () => {
    signal?.throwIfAborted();
    let remaining;
    while ((remaining = lastStart + 120 - performance.now()) > 0)
      await delay(Math.ceil(remaining), undefined, { signal });
    signal?.throwIfAborted();
    lastStart = performance.now();
  });
  queue = turn.catch(() => {});
  await turn;
  try {
    const { data } = await axios.get(url, {
      signal,
      responseType,
      timeout: 30000,
      maxContentLength: 64 * 1024 * 1024,
      maxRedirects: 0,
      headers: {
        'User-Agent':
          process.env.SEC_USER_AGENT?.trim() ||
          'BioClaw SEC Filings https://github.com/DanielTillett/sec-mcp',
      },
    });
    if (
      responseType === 'json' &&
      (!data || typeof data !== 'object' || Array.isArray(data))
    )
      throw new Error('Expected EDGAR JSON');
    return data;
  } catch (error) {
    const status = error.response?.status;
    const detail =
      status === 403
        ? ' Check SEC_USER_AGENT and SEC fair access requirements.'
        : status === 429
          ? ' Wait before retrying.'
          : '';
    throw Object.assign(
      new Error(
        `SEC request failed (${status || error.code || 'invalid response'}) at ${url}.${detail}`,
      ),
      { status },
    );
  }
}

module.exports = {
  getJson: (url) => request(url, 'json'),
  getText: (url) => request(url, 'text'),
};
