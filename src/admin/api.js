export class ApiError extends Error { constructor(code) { super(code); this.code = code; } }
export async function api(method, path, body) {
  let reply;
  try { reply = await fetch(`/api/admin/${path}`, { method, headers: body ? { 'content-type': 'application/json' } : {}, body: body && JSON.stringify(body) }); } catch { throw new ApiError('network'); }
  const data = await reply.json().catch(() => ({}));
  if (!reply.ok) throw new ApiError(data.error || 'other');
  return data;
}
/** Raw upload with progress, which fetch cannot report. */
export function upload(path, blob, headers = {}, progress = () => {}) {
  return new Promise((ok, no) => {
    const x = new XMLHttpRequest(); x.open('POST', `/api/admin/${path}`); x.responseType = 'json';
    for (const [k, v] of Object.entries(headers)) x.setRequestHeader(k, v);
    x.upload.onprogress = (e) => e.lengthComputable && progress(Math.round(e.loaded / e.total * 100));
    x.onload = () => (x.status < 300 ? ok(x.response) : no(new ApiError(x.response?.error || (x.status === 413 ? 'too_large' : 'other'))));
    x.onerror = () => no(new ApiError('network')); x.send(blob);
  });
}
/** Phone photos are many megabytes; the gift needs far less. */
export async function shrinkPhoto(file) {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image(); image.src = url; await image.decode();
    const k = Math.min(1, 1400 / Math.max(image.naturalWidth, image.naturalHeight)), c = document.createElement('canvas');
    c.width = Math.round(image.naturalWidth * k); c.height = Math.round(image.naturalHeight * k);
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(image, 0, 0, c.width, c.height);
    const blob = await new Promise((done) => c.toBlob(done, 'image/jpeg', .85));
    if (!blob) throw new Error('blob'); return blob;
  } catch { throw new ApiError('not_image'); } finally { URL.revokeObjectURL(url); }
}
