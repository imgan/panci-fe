// Susun perintah cURL dari log request API (Log API ESB) untuk dicoba ulang dari terminal / Postman
import { API_ORIGIN } from '@/api/http';

// Header yang ditambahkan proxy / transport, tidak perlu dikirim ulang
const SKIP_HEADERS = new Set(['host', 'content-length', 'connection', 'accept-encoding', 'x-forwarded-for', 'x-forwarded-proto', 'x-forwarded-host', 'x-forwarded-port', 'x-real-ip', 'via', 'cdn-loop', 'cf-ray', 'cf-connecting-ip']);
// Header rahasia yang di log sudah disamarkan → placeholder agar jelas harus diisi
const SECRET_HEADERS = { 'mid-client-key': '<API_KEY>', authorization: '<TOKEN>' };

const quote = (s) => `'${String(s).replace(/'/g, `'\\''`)}'`;

// Host publik dari header log; host internal (Docker / localhost / IP:port) → origin API CMS ini
function baseUrl(headers = {}) {
  const host = headers['x-forwarded-host'] || headers.host;
  if (!host || /docker\.internal|localhost|^127\.|^\d+\.\d+\.\d+\.\d+(:\d+)?$|:\d+$/.test(host)) return API_ORIGIN;
  return `https://${host}`;
}

export function buildCurl(log) {
  if (!log?.path) return null;
  const headers = log.requestHeaders && typeof log.requestHeaders === 'object' ? log.requestHeaders : {};
  const query = log.query && typeof log.query === 'object' ? new URLSearchParams(Object.entries(log.query).filter(([, v]) => v != null).map(([k, v]) => [k, String(v)])).toString() : '';
  const url = `${baseUrl(headers)}${log.path}${query ? `?${query}` : ''}`;

  const parts = [`curl -X ${log.method || 'GET'} ${quote(url)}`];
  for (const [k, v] of Object.entries(headers)) {
    const key = k.toLowerCase();
    if (SKIP_HEADERS.has(key)) continue;
    parts.push(`-H ${quote(`${key}: ${SECRET_HEADERS[key] ?? v}`)}`);
  }
  for (const [k, v] of Object.entries(SECRET_HEADERS)) {
    if (k === 'mid-client-key' && !Object.keys(headers).some((h) => h.toLowerCase() === k)) parts.push(`-H ${quote(`${k}: ${v}`)}`);
  }
  if (log.requestBody != null && !['GET', 'HEAD'].includes(log.method)) {
    if (!Object.keys(headers).some((h) => h.toLowerCase() === 'content-type')) parts.push(`-H ${quote('content-type: application/json')}`);
    parts.push(`--data-raw ${quote(typeof log.requestBody === 'string' ? log.requestBody : JSON.stringify(log.requestBody))}`);
  }
  return parts.join(' \\\n  ');
}
