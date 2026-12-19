const fs = require('fs');
const path = require('path');

const ALLOWED_EXTENSIONS = [
  '.jpg', '.jpeg', '.png', '.webp', '.bmp', '.tiff',
  '.pdf', '.dwg', '.dxf', '.rvt', '.ifc', '.skp', '.pln',
  '.obj', '.fbx', '.blend', '.3ds', '.max', '.dae', '.gltf', '.glb',
  '.zip', '.rar', '.7z',
  '.mp4', '.mov', '.avi', '.mkv'
];

const EXTENSION_MIME_ALLOWLIST = {
  '.jpg': ['image/jpeg', 'image/pjpeg'],
  '.jpeg': ['image/jpeg', 'image/pjpeg'],
  '.png': ['image/png'],
  '.webp': ['image/webp'],
  '.bmp': ['image/bmp', 'image/x-ms-bmp'],
  '.tiff': ['image/tiff'],
  '.pdf': ['application/pdf'],
  '.zip': ['application/zip', 'application/x-zip-compressed', 'application/octet-stream'],
  '.rar': ['application/vnd.rar', 'application/x-rar-compressed', 'application/octet-stream'],
  '.7z': ['application/x-7z-compressed', 'application/octet-stream'],
  '.mp4': ['video/mp4', 'application/mp4'],
  '.mov': ['video/quicktime'],
  '.avi': ['video/x-msvideo', 'video/avi'],
  '.mkv': ['video/x-matroska', 'application/octet-stream'],
  '.gltf': ['model/gltf+json', 'application/json', 'application/octet-stream'],
  '.glb': ['model/gltf-binary', 'application/octet-stream'],
  '.obj': ['model/obj', 'text/plain', 'application/octet-stream'],
  '.fbx': ['application/octet-stream'],
  '.blend': ['application/octet-stream'],
  '.dae': ['model/vnd.collada+xml', 'application/xml', 'text/xml', 'application/octet-stream'],
  '.dwg': ['application/acad', 'image/vnd.dwg', 'application/octet-stream'],
  '.dxf': ['application/dxf', 'image/vnd.dxf', 'text/plain', 'application/octet-stream'],
  '.rvt': ['application/octet-stream'],
  '.ifc': ['application/x-step', 'text/plain', 'application/octet-stream'],
  '.skp': ['application/octet-stream'],
  '.pln': ['application/octet-stream'],
  '.3ds': ['application/x-3ds', 'application/octet-stream'],
  '.max': ['application/octet-stream']
};

function hasPrefix(buf, bytes, offset = 0) {
  if (!buf || buf.length < offset + bytes.length) return false;
  for (let i = 0; i < bytes.length; i += 1) {
    if (buf[offset + i] !== bytes[i]) return false;
  }
  return true;
}

function hasAscii(buf, text, offset = 0) {
  if (!buf || buf.length < offset + text.length) return false;
  return buf.slice(offset, offset + text.length).toString('ascii') === text;
}

function detectSuspiciousPayload(headerBuf) {
  if (!headerBuf || headerBuf.length === 0) return false;
  // Windows PE/MZ executable or ELF binary or shebang script
  if (hasPrefix(headerBuf, [0x4d, 0x5a]) || hasPrefix(headerBuf, [0x7f, 0x45, 0x4c, 0x46]) || hasAscii(headerBuf, '#!')) {
    return true;
  }
  const headText = headerBuf.toString('utf8').trimStart().toLowerCase();
  if (
    headText.startsWith('<!doctype html') ||
    headText.startsWith('<html') ||
    headText.startsWith('<script') ||
    headText.includes('<script')
  ) {
    return true;
  }
  return false;
}

function verifyMagicBytes(ext, buf) {
  switch (ext) {
    case '.jpg':
    case '.jpeg':
      return hasPrefix(buf, [0xff, 0xd8, 0xff]);
    case '.png':
      return hasPrefix(buf, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    case '.webp':
      return hasAscii(buf, 'RIFF', 0) && hasAscii(buf, 'WEBP', 8);
    case '.bmp':
      return hasAscii(buf, 'BM', 0);
    case '.tiff':
      return hasPrefix(buf, [0x49, 0x49, 0x2a, 0x00]) || hasPrefix(buf, [0x4d, 0x4d, 0x00, 0x2a]);
    case '.pdf':
      return hasAscii(buf, '%PDF-', 0);
    case '.zip':
      return (
        hasPrefix(buf, [0x50, 0x4b, 0x03, 0x04]) ||
        hasPrefix(buf, [0x50, 0x4b, 0x05, 0x06]) ||
        hasPrefix(buf, [0x50, 0x4b, 0x07, 0x08])
      );
    case '.rar':
      return hasPrefix(buf, [0x52, 0x61, 0x72, 0x21]);
    case '.7z':
      return hasPrefix(buf, [0x37, 0x7a, 0xbc, 0xaf, 0x27, 0x1c]);
    case '.glb':
      return hasAscii(buf, 'glTF', 0);
    case '.mp4':
    case '.mov':
      return (
        hasAscii(buf, 'ftyp', 4) ||
        hasAscii(buf, 'moov', 4) ||
        hasAscii(buf, 'mdat', 4) ||
        hasAscii(buf, 'wide', 4) ||
        hasAscii(buf, 'free', 4)
      );
    case '.avi':
      return hasAscii(buf, 'RIFF', 0) && hasAscii(buf, 'AVI ', 8);
    case '.mkv':
      return hasPrefix(buf, [0x1a, 0x45, 0xdf, 0xa3]);
    default:
      return true;
  }
}

function validateFileHeaderBuffer(headerBuf, ext) {
  if (!headerBuf || headerBuf.length === 0) {
    const err = new Error('Uploaded file is empty');
    err.statusCode = 400;
    throw err;
  }

  if (detectSuspiciousPayload(headerBuf)) {
    const err = new Error('Uploaded file failed security inspection (executable or active script content is not allowed)');
    err.statusCode = 400;
    throw err;
  }

  if (!verifyMagicBytes(ext, headerBuf)) {
    const err = new Error(`File contents do not match the declared '${ext}' format`);
    err.statusCode = 400;
    throw err;
  }

  return true;
}

function validateUploadMetadata({ originalName = '', mimeType = '', size = 0, maxUploadSizeMb = 50 } = {}) {
  const ext = path.extname(originalName || '').toLowerCase();
  if (!ALLOWED_EXTENSIONS.includes(ext)) {
    const err = new Error(`File format ${ext || '(unknown)'} is not supported.`);
    err.statusCode = 400;
    throw err;
  }

  const mime = String(mimeType || '').toLowerCase();
  const allowedMimes = EXTENSION_MIME_ALLOWLIST[ext];
  if (allowedMimes && mime && !allowedMimes.includes(mime)) {
    const err = new Error(`Uploaded file MIME type '${mime}' does not match extension '${ext}'`);
    err.statusCode = 400;
    throw err;
  }

  const numericSize = Number(size);
  const maxBytes = Number(maxUploadSizeMb || 50) * 1024 * 1024;
  if (Number.isNaN(numericSize) || numericSize <= 0 || numericSize > maxBytes) {
    const err = new Error(`File size must be between 1 byte and ${maxUploadSizeMb} MB`);
    err.statusCode = 400;
    throw err;
  }

  return { ext, mime: mime || (allowedMimes ? allowedMimes[0] : 'application/octet-stream'), size: numericSize };
}

async function validateUploadedFile(file) {
  if (!file || !file.path) return true;

  const ext = path.extname(file.originalname || '').toLowerCase();
  const mime = String(file.mimetype || '').toLowerCase();
  const allowedMimes = EXTENSION_MIME_ALLOWLIST[ext];

  if (allowedMimes && mime && !allowedMimes.includes(mime)) {
    const err = new Error(`Uploaded file MIME type '${mime}' does not match extension '${ext}'`);
    err.statusCode = 400;
    throw err;
  }

  const fd = await fs.promises.open(file.path, 'r');
  let headerBuf;
  try {
    headerBuf = Buffer.alloc(64);
    const { bytesRead } = await fd.read(headerBuf, 0, 64, 0);
    headerBuf = headerBuf.subarray(0, bytesRead);
  } finally {
    await fd.close();
  }

  return validateFileHeaderBuffer(headerBuf, ext);
}

function sanitizeSvgContent(svgText) {
  if (typeof svgText !== 'string') return '';
  return svgText
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/<foreignObject[\s\S]*?>[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/<(iframe|object|embed|applet)[\s\S]*?>[\s\S]*?<\/\1>/gi, '')
    .replace(/<(iframe|object|embed|applet)[^>]*\/?>/gi, '')
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/(href|xlink:href)\s*=\s*("\s*javascript:[^"]*"|'\s*javascript:[^']*')/gi, '$1="#"');
}

module.exports = {
  ALLOWED_EXTENSIONS,
  validateUploadedFile,
  validateUploadMetadata,
  validateFileHeaderBuffer,
  sanitizeSvgContent,
  verifyMagicBytes,
  EXTENSION_MIME_ALLOWLIST
};
