/**
 * Image & File Upload Service (Catbox.moe primary + fallback hosts)
 * Works in both Node.js and Cloudflare Workers.
 */

export const CATBOX_USERHASH = '457cab18a14302fef9eba0e24';

function base64ToUint8Array(base64) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function parseBase64Input(base64, fallbackMime = 'image/png') {
  if (!base64 || typeof base64 !== 'string') {
    throw new Error('Invalid base64 data for upload');
  }

  let cleanBase64 = base64.trim();
  let mimeType = fallbackMime || 'image/png';

  if (cleanBase64.includes(';base64,')) {
    const parts = cleanBase64.split(';base64,');
    cleanBase64 = parts[1];
    const mimeMatch = parts[0].match(/data:(.*?)$/);
    if (mimeMatch && mimeMatch[1]) {
      mimeType = mimeMatch[1];
    }
  }

  return {
    bytes: base64ToUint8Array(cleanBase64),
    mimeType,
  };
}

async function tryCatbox(blob, filename) {
  const form = new FormData();
  form.append('reqtype', 'fileupload');
  form.append('userhash', CATBOX_USERHASH);
  form.append('fileToUpload', blob, filename);

  const res = await fetch('https://catbox.moe/user/api.php', {
    method: 'POST',
    headers: {
      'User-Agent': 'Mozilla/5.0 (compatible; ERP-H161/1.0)',
    },
    body: form,
  });

  const text = (await res.text()).trim();
  if (!res.ok || !text.startsWith('http')) {
    throw new Error(`Catbox error (${res.status}): ${text}`);
  }
  return text;
}

async function tryPomf(blob, filename) {
  const form = new FormData();
  form.append('files[]', blob, filename);

  const res = await fetch('https://pomf.lain.la/upload.php', {
    method: 'POST',
    headers: {
      'User-Agent': 'Mozilla/5.0 (compatible; ERP-H161/1.0)',
    },
    body: form,
  });

  const data = await res.json().catch(() => null);
  const url = data?.files?.[0]?.url;
  if (!res.ok || !data?.success || !url) {
    throw new Error(`Pomf error (${res.status}): ${JSON.stringify(data)}`);
  }
  return url;
}

async function tryUguu(blob, filename) {
  const form = new FormData();
  form.append('files[]', blob, filename);

  const res = await fetch('https://uguu.se/upload', {
    method: 'POST',
    headers: {
      'User-Agent': 'Mozilla/5.0 (compatible; ERP-H161/1.0)',
    },
    body: form,
  });

  const data = await res.json().catch(() => null);
  const url = data?.files?.[0]?.url;
  if (!res.ok || !data?.success || !url) {
    throw new Error(`Uguu error (${res.status}): ${JSON.stringify(data)}`);
  }
  return url;
}

/**
 * Uploads a base64 encoded file to Catbox.moe, falling back to Pomf/Uguu
 * if Catbox rejects the edge worker (e.g. HTTP 520).
 */
export async function uploadToCatbox({ base64, filename = 'upload.png', mimeType = 'image/png' }) {
  const parsed = parseBase64Input(base64, mimeType);
  const blob = new Blob([parsed.bytes], { type: parsed.mimeType });
  const errors = [];

  for (const [name, fn] of [
    ['catbox', () => tryCatbox(blob, filename)],
    ['pomf', () => tryPomf(blob, filename)],
    ['uguu', () => tryUguu(blob, filename)],
  ]) {
    try {
      return await fn();
    } catch (err) {
      errors.push(`${name}: ${err?.message || err}`);
    }
  }

  throw new Error(`All upload providers failed: ${errors.join(' | ')}`);
}
