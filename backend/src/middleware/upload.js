const multer = require('multer');
const path = require('path');
const fs = require('fs');
const config = require('../config/env');
const { ALLOWED_EXTENSIONS, validateUploadedFile } = require('../utils/fileValidation');

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const rawId = req.resolvedProjectId || req.params.projectId || req.params.id || 'general';
    const safeProjectId = String(rawId).replace(/[^a-zA-Z0-9_-]/g, '') || 'general';
    const targetDir = path.join(config.uploadDir, 'projects', safeProjectId);

    if (!fs.existsSync(targetDir)) {
      fs.mkdirSync(targetDir, { recursive: true });
    }
    cb(null, targetDir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const baseName = path.basename(file.originalname, ext).replace(/[^a-zA-Z0-9_-]/g, '_');
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `${baseName}-${uniqueSuffix}${ext}`);
  }
});

const fileFilter = (req, file, cb) => {
  const ext = path.extname(file.originalname).toLowerCase();
  if (ALLOWED_EXTENSIONS.includes(ext)) {
    cb(null, true);
  } else {
    const error = new Error(`File format ${ext} is not supported. Supported extensions: images, CAD (DWG/DXF/PDF), 3D models, archives and videos.`);
    error.statusCode = 400;
    cb(error);
  }
};

const multerUpload = multer({
  storage,
  limits: {
    fileSize: config.maxUploadSizeMb * 1024 * 1024
  },
  fileFilter
});

const upload = {
  single: (fieldName) => (req, res, next) => {
    multerUpload.single(fieldName)(req, res, async (err) => {
      if (err) return next(err);
      if (!req.file) return next();
      try {
        await validateUploadedFile(req.file);
        return next();
      } catch (validationErr) {
        if (req.file?.path && fs.existsSync(req.file.path)) {
          await fs.promises.unlink(req.file.path).catch(() => {});
        }
        return next(validationErr);
      }
    });
  }
};

module.exports = upload;
