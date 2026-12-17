const fs = require('fs');

/**
 * Safely pipes a local file or S3 Readable stream to an Express HTTP response.
 * Prevents unhandled stream 'error' events from crashing the process and destroys
 * the upstream stream if the client disconnects early.
 */
function streamFileResponse({
  res,
  next,
  filePath,
  stream = null,
  mimeType = 'application/octet-stream',
  disposition = 'inline',
  originalName = 'file',
  size = null,
  cacheControl = null
}) {
  res.setHeader('Content-Type', mimeType || 'application/octet-stream');
  res.setHeader(
    'Content-Disposition',
    `${disposition}; filename="${encodeURIComponent(originalName || 'file')}"`
  );
  if (size !== null && size !== undefined && !Number.isNaN(Number(size))) {
    res.setHeader('Content-Length', Number(size));
  }
  if (cacheControl) {
    res.setHeader('Cache-Control', cacheControl);
  }

  const readStream = stream || fs.createReadStream(filePath);

  const cleanup = () => {
    if (typeof readStream.destroy === 'function' && !readStream.destroyed) {
      readStream.destroy();
    }
  };

  res.on('close', cleanup);

  readStream.on('error', (err) => {
    res.removeListener('close', cleanup);
    cleanup();
    if (!res.headersSent) {
      next(err);
    } else {
      res.end();
    }
  });

  readStream.pipe(res);
}

module.exports = {
  streamFileResponse
};
