const crypto = require('crypto');
const fs = require('fs');

/**
 * Calculate genuine SHA-256 hash of a file on disk using streaming.
 * @param {string} filePath
 * @returns {Promise<string>} lowercase hex SHA-256 digest
 */
const calculateFileSHA256 = (filePath) => {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('sha256');
    const stream = fs.createReadStream(filePath);
    stream.on('data', (chunk) => hash.update(chunk));
    stream.on('end', () => resolve(hash.digest('hex')));
    stream.on('error', (err) => reject(err));
  });
};

/**
 * Calculate genuine SHA-256 hash of an in-memory Buffer.
 * @param {Buffer} buffer
 * @returns {string}
 */
const calculateBufferSHA256 = (buffer) => {
  return crypto.createHash('sha256').update(buffer).digest('hex');
};

module.exports = {
  calculateFileSHA256,
  calculateBufferSHA256,
};
