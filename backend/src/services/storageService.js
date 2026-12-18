const fs = require('fs');
const path = require('path');
const { S3Client, PutObjectCommand, GetObjectCommand, HeadObjectCommand, DeleteObjectCommand } = require('@aws-sdk/client-s3');
const config = require('../config/env');

class StorageService {
  constructor() {
    this.uploadDir = config.uploadDir;
    this._s3Client = null;
    this.ensureBaseDirectory();
  }

  ensureBaseDirectory() {
    if (!fs.existsSync(this.uploadDir)) {
      fs.mkdirSync(this.uploadDir, { recursive: true });
    }
    const subdirs = ['projects', 'staging', 'renders'];
    for (const sub of subdirs) {
      const subPath = path.join(this.uploadDir, sub);
      if (!fs.existsSync(subPath)) {
        fs.mkdirSync(subPath, { recursive: true });
      }
    }
  }

  ensureDirectory(dirPath) {
    if (!fs.existsSync(dirPath)) {
      fs.mkdirSync(dirPath, { recursive: true });
    }
  }

  isS3Configured() {
    return (
      config.storageProvider === 's3' &&
      Boolean(config.s3?.bucket && config.s3?.accessKeyId && config.s3?.secretAccessKey)
    );
  }

  getS3Client() {
    if (!this.isS3Configured()) return null;
    if (!this._s3Client) {
      this._s3Client = new S3Client({
        region: config.s3.region || 'auto',
        ...(config.s3.endpoint ? { endpoint: config.s3.endpoint, forcePathStyle: true } : {}),
        credentials: {
          accessKeyId: config.s3.accessKeyId,
          secretAccessKey: config.s3.secretAccessKey
        }
      });
    }
    return this._s3Client;
  }

  getStorageInfo() {
    return {
      provider: this.isS3Configured() ? 's3' : 'local',
      uploadDir: this.uploadDir,
      bucket: config.s3?.bucket || null,
      endpoint: config.s3?.endpoint || null
    };
  }

  getFilePath(storageKey) {
    return path.resolve(this.uploadDir, storageKey);
  }

  fileExists(storageKey) {
    const filePath = this.getFilePath(storageKey);
    return fs.existsSync(filePath);
  }

  async objectExists(storageKey) {
    if (!this.isS3Configured()) {
      return this.fileExists(storageKey);
    }
    try {
      const client = this.getS3Client();
      await client.send(
        new HeadObjectCommand({
          Bucket: config.s3.bucket,
          Key: storageKey
        })
      );
      return true;
    } catch (err) {
      return false;
    }
  }

  async saveUploadedFile(localFilePath, storageKey, mimeType = 'application/octet-stream') {
    if (!this.isS3Configured()) {
      return storageKey;
    }

    const client = this.getS3Client();
    const fileStream = fs.createReadStream(localFilePath);
    fileStream.on('error', () => {});
    try {
      await client.send(
        new PutObjectCommand({
          Bucket: config.s3.bucket,
          Key: storageKey,
          Body: fileStream,
          ContentType: mimeType
        })
      );
    } finally {
      if (typeof fileStream.destroy === 'function') {
        fileStream.destroy();
      }
    }

    if (fs.existsSync(localFilePath)) {
      await fs.promises.unlink(localFilePath).catch(() => {});
    }
    return storageKey;
  }

  async saveBuffer(storageKey, buffer, mimeType = 'application/octet-stream') {
    if (!this.isS3Configured()) {
      const destPath = this.getFilePath(storageKey);
      this.ensureDirectory(path.dirname(destPath));
      await fs.promises.writeFile(destPath, buffer);
      return storageKey;
    }

    const client = this.getS3Client();
    await client.send(
      new PutObjectCommand({
        Bucket: config.s3.bucket,
        Key: storageKey,
        Body: buffer,
        ContentType: mimeType
      })
    );
    return storageKey;
  }

  async getBuffer(storageKey) {
    if (!this.isS3Configured()) {
      return fs.promises.readFile(this.getFilePath(storageKey));
    }

    const stream = await this.getReadStream(storageKey);
    const chunks = [];
    for await (const chunk of stream) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }
    return Buffer.concat(chunks);
  }

  async getReadStream(storageKey) {
    if (!this.isS3Configured()) {
      return fs.createReadStream(this.getFilePath(storageKey));
    }

    const client = this.getS3Client();
    const response = await client.send(
      new GetObjectCommand({
        Bucket: config.s3.bucket,
        Key: storageKey
      })
    );
    return response.Body;
  }

  async resolveReadableAsset(storageKey, missingMessage = 'File is missing from storage') {
    const exists = this.isS3Configured()
      ? await this.objectExists(storageKey)
      : this.fileExists(storageKey);

    if (!exists) {
      const error = new Error(missingMessage);
      error.statusCode = 404;
      throw error;
    }

    const filePath = this.getFilePath(storageKey);
    const stream = this.isS3Configured() ? await this.getReadStream(storageKey) : null;
    let size = null;
    if (!this.isS3Configured()) {
      try {
        const stat = await fs.promises.stat(filePath);
        size = stat.size;
      } catch (e) {
        size = null;
      }
    }
    return { filePath, stream, size };
  }

  async deleteFile(storageKey) {
    try {
      if (this.isS3Configured()) {
        const client = this.getS3Client();
        await client.send(
          new DeleteObjectCommand({
            Bucket: config.s3.bucket,
            Key: storageKey
          })
        );
      }

      const filePath = this.getFilePath(storageKey);
      if (fs.existsSync(filePath)) {
        await fs.promises.unlink(filePath);
      }
      return true;
    } catch (error) {
      console.error(`Failed to delete file at storage key ${storageKey}:`, error);
      return false;
    }
  }
}

module.exports = new StorageService();
