const { v2: cloudinary } = require('cloudinary');

function isCloudinaryConfigured() {
  return Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
    process.env.CLOUDINARY_API_KEY &&
    process.env.CLOUDINARY_API_SECRET
  );
}

function configureCloudinary() {
  if (!isCloudinaryConfigured()) {
    const err = new Error('Cloudinary is not configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET in .env.local.');
    err.statusCode = 503;
    throw err;
  }
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
    secure: true,
  });
}

/**
 * Upload a data URI (base64 file) directly to Cloudinary.
 */
async function uploadDataUri(dataUri, { folder = 'sems/submissions', publicId } = {}) {
  configureCloudinary();
  const options = {
    folder,
    resource_type: 'auto',
  };
  if (publicId) options.public_id = publicId;

  const result = await cloudinary.uploader.upload(dataUri, options);
  return {
    url: result.secure_url,
    publicId: result.public_id,
    format: result.format,
    bytes: result.bytes,
  };
}

module.exports = {
  isCloudinaryConfigured,
  uploadDataUri,
};
