const fs = require('fs');
const path = require('path');
const sharp = require('sharp');
const storageService = require('./storageService');
const Asset = require('../models/Asset');
const { sanitizeSvgContent } = require('../utils/fileValidation');

const RASTER_IMAGE_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp']);
const SUPPORTED_IMAGE_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.svg']);
const SUPPORTED_IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml']);

class ImageProcessingService {
  isImageAsset(mimeType = '', originalName = '') {
    const ext = path.extname(originalName || '').toLowerCase();
    return SUPPORTED_IMAGE_MIMES.has(String(mimeType).toLowerCase()) || SUPPORTED_IMAGE_EXTENSIONS.has(ext);
  }

  isSvgAsset(mimeType = '', originalName = '') {
    const ext = path.extname(originalName || '').toLowerCase();
    return String(mimeType).toLowerCase() === 'image/svg+xml' || ext === '.svg';
  }

  isRasterAsset(mimeType = '', originalName = '') {
    const ext = path.extname(originalName || '').toLowerCase();
    return (
      ['image/jpeg', 'image/png', 'image/webp'].includes(String(mimeType).toLowerCase()) ||
      RASTER_IMAGE_EXTENSIONS.has(ext)
    );
  }

  _escapeXml(text = '') {
    return String(text)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }

  _buildTiledWatermarkSvg(width, height, labelText = 'ARCHVIZON • PREVIEW ONLY') {
    const safeText = this._escapeXml(labelText);
    const fontSize = Math.max(16, Math.round(Math.min(width, height) * 0.032));
    const stepX = Math.max(260, Math.round(fontSize * 12));
    const stepY = Math.max(160, Math.round(fontSize * 6.5));

    return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <defs>
    <pattern id="archvizon-wm-pattern" width="${stepX}" height="${stepY}" patternUnits="userSpaceOnUse" patternTransform="rotate(-28)">
      <text x="20" y="${Math.round(stepY * 0.52)}" font-family="Arial, Helvetica, sans-serif" font-size="${fontSize}" font-weight="700" letter-spacing="2" fill="rgba(15,23,42,0.28)">${safeText}</text>
      <text x="18" y="${Math.round(stepY * 0.52) - 2}" font-family="Arial, Helvetica, sans-serif" font-size="${fontSize}" font-weight="700" letter-spacing="2" fill="rgba(255,255,255,0.34)">${safeText}</text>
    </pattern>
  </defs>
  <rect width="100%" height="100%" fill="url(#archvizon-wm-pattern)" />
</svg>`;
  }

  _injectSvgWatermark(svgBuffer, labelText = 'ARCHVIZON • PREVIEW ONLY') {
    const rawSvg = sanitizeSvgContent(svgBuffer.toString('utf8'));
    const safeText = this._escapeXml(labelText);
    const wmGroup = `
  <g pointer-events="none" opacity="0.34">
    <defs>
      <pattern id="av-wm" width="320" height="180" patternUnits="userSpaceOnUse" patternTransform="rotate(-26)">
        <text x="16" y="96" font-family="Arial, Helvetica, sans-serif" font-size="18" font-weight="700" letter-spacing="2" fill="#0f172a">${safeText}</text>
        <text x="14" y="94" font-family="Arial, Helvetica, sans-serif" font-size="18" font-weight="700" letter-spacing="2" fill="#f8fafc">${safeText}</text>
      </pattern>
    </defs>
    <rect width="100%" height="100%" fill="url(#av-wm)" />
  </g>
</svg>`;

    if (/<\/svg>/i.test(rawSvg)) {
      return Buffer.from(rawSvg.replace(/<\/svg>/i, wmGroup), 'utf8');
    }
    return svgBuffer;
  }

  _deriveVariantKeys(baseStorageKey, wmExt) {
    const normalized = String(baseStorageKey || '').replace(/\\/g, '/').replace(/^\/+/, '');
    const parsed = path.posix.parse(normalized);
    const dir = parsed.dir ? `${parsed.dir}/variants` : 'variants';
    return {
      thumbnailStorageKey: `${dir}/${parsed.name}_thumb.webp`,
      watermarkedStorageKey: `${dir}/${parsed.name}_wm.${wmExt}`
    };
  }

  async generateThumbnailBuffer(inputBuffer, { mimeType = '', originalName = '', width = 480, height = 320 } = {}) {
    if (!this.isImageAsset(mimeType, originalName) || !Buffer.isBuffer(inputBuffer) || inputBuffer.length === 0) {
      return null;
    }

    try {
      const thumbBuffer = await sharp(inputBuffer)
        .rotate()
        .resize({
          width,
          height,
          fit: 'cover',
          withoutEnlargement: true
        })
        .webp({ quality: 78 })
        .toBuffer();
      return {
        buffer: thumbBuffer,
        mimeType: 'image/webp'
      };
    } catch (error) {
      return null;
    }
  }

  async generateWatermarkedBuffer(
    inputBuffer,
    { mimeType = '', originalName = '', watermarkText = 'ARCHVIZON • PREVIEW ONLY' } = {}
  ) {
    if (!this.isImageAsset(mimeType, originalName) || !Buffer.isBuffer(inputBuffer) || inputBuffer.length === 0) {
      return null;
    }

    if (this.isSvgAsset(mimeType, originalName)) {
      return {
        buffer: this._injectSvgWatermark(inputBuffer, watermarkText),
        mimeType: 'image/svg+xml',
        ext: 'svg'
      };
    }

    try {
      const resized = sharp(inputBuffer)
        .rotate()
        .resize({
          width: 1600,
          height: 1600,
          fit: 'inside',
          withoutEnlargement: true
        });

      const { data: baseData, info } = await resized.toBuffer({ resolveWithObject: true });
      const outW = Math.max(info.width || 800, 1);
      const outH = Math.max(info.height || 600, 1);
      const overlaySvg = Buffer.from(this._buildTiledWatermarkSvg(outW, outH, watermarkText), 'utf8');

      const isJpeg = String(mimeType).toLowerCase() === 'image/jpeg' || ['.jpg', '.jpeg'].includes(path.extname(originalName).toLowerCase());
      let pipeline = sharp(baseData).composite([{ input: overlaySvg, top: 0, left: 0 }]);

      if (isJpeg) {
        const buffer = await pipeline.jpeg({ quality: 84 }).toBuffer();
        return { buffer, mimeType: 'image/jpeg', ext: 'jpg' };
      }

      const buffer = await pipeline.webp({ quality: 84 }).toBuffer();
      return { buffer, mimeType: 'image/webp', ext: 'webp' };
    } catch (error) {
      return null;
    }
  }

  async processAndSaveVariants({ inputBuffer, storageKey, mimeType, originalName, projectCode = '' }) {
    if (!this.isImageAsset(mimeType, originalName)) {
      return {};
    }

    const label = projectCode ? `ARCHVIZON • ${projectCode} PREVIEW` : 'ARCHVIZON • PREVIEW ONLY';
    const [thumbResult, watermarkResult] = await Promise.all([
      this.generateThumbnailBuffer(inputBuffer, { mimeType, originalName }),
      this.generateWatermarkedBuffer(inputBuffer, { mimeType, originalName, watermarkText: label })
    ]);

    const result = {};
    const keys = this._deriveVariantKeys(storageKey, watermarkResult?.ext || 'webp');

    if (thumbResult?.buffer) {
      await storageService.saveBuffer(keys.thumbnailStorageKey, thumbResult.buffer, thumbResult.mimeType);
      result.thumbnailStorageKey = keys.thumbnailStorageKey;
      result.thumbnailMimeType = thumbResult.mimeType;
    }

    if (watermarkResult?.buffer) {
      await storageService.saveBuffer(keys.watermarkedStorageKey, watermarkResult.buffer, watermarkResult.mimeType);
      result.watermarkedStorageKey = keys.watermarkedStorageKey;
      result.watermarkedMimeType = watermarkResult.mimeType;
    }

    return result;
  }

  async generateFromFilePath(filePath, storageKey, mimeType, originalName, projectCode = '') {
    try {
      if (!filePath || !this.isImageAsset(mimeType, originalName) || !fs.existsSync(filePath)) {
        return {};
      }
      const inputBuffer = await fs.promises.readFile(filePath);
      return await this.processAndSaveVariants({
        inputBuffer,
        storageKey,
        mimeType,
        originalName,
        projectCode
      });
    } catch (error) {
      return {};
    }
  }

  /**
   * Lazily generates and persists thumbnail/watermarked variants for legacy or seeded assets.
   */
  async ensureVariantsForAsset(asset, projectCode = '') {
    if (!asset || !asset.storageKey || !this.isImageAsset(asset.mimeType, asset.originalName)) {
      return null;
    }

    const hasThumb = asset.thumbnailStorageKey && (await storageService.objectExists(asset.thumbnailStorageKey));
    const hasWm = asset.watermarkedStorageKey && (await storageService.objectExists(asset.watermarkedStorageKey));

    if (hasThumb && hasWm) {
      return {
        thumbnailStorageKey: asset.thumbnailStorageKey,
        thumbnailMimeType: asset.thumbnailMimeType || 'image/webp',
        watermarkedStorageKey: asset.watermarkedStorageKey,
        watermarkedMimeType: asset.watermarkedMimeType || asset.mimeType
      };
    }

    try {
      const inputBuffer = await storageService.getBuffer(asset.storageKey);
      const generated = await this.processAndSaveVariants({
        inputBuffer,
        storageKey: asset.storageKey,
        mimeType: asset.mimeType,
        originalName: asset.originalName,
        projectCode
      });

      if (asset._id && (generated.thumbnailStorageKey || generated.watermarkedStorageKey)) {
        await Asset.findByIdAndUpdate(asset._id, {
          ...(generated.thumbnailStorageKey
            ? {
                thumbnailStorageKey: generated.thumbnailStorageKey,
                thumbnailMimeType: generated.thumbnailMimeType
              }
            : {}),
          ...(generated.watermarkedStorageKey
            ? {
                watermarkedStorageKey: generated.watermarkedStorageKey,
                watermarkedMimeType: generated.watermarkedMimeType
              }
            : {})
        }).catch(() => {});
      }

      return generated;
    } catch (error) {
      return null;
    }
  }
}

module.exports = new ImageProcessingService();
