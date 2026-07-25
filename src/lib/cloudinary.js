import { v2 as cloudinary } from 'cloudinary';
import fs from 'fs/promises';
import path from 'path';

// Configure Cloudinary if credentials are provided
const isCloudinaryConfigured = 
  process.env.CLOUDINARY_CLOUD_NAME && 
  process.env.CLOUDINARY_API_KEY && 
  process.env.CLOUDINARY_API_SECRET;

if (isCloudinaryConfigured) {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
  });
  console.log('Cloudinary storage engine initialized.');
} else {
  console.log('Cloudinary credentials missing. Falling back to local disk storage (/public/uploads).');
}

/**
 * Uploads a file (provided as a Buffer or base64) to Cloudinary or falls back to local storage.
 * @param {Buffer} buffer The file contents as a buffer.
 * @param {string} fileName The original name of the file.
 * @param {string} folder Optional destination folder.
 * @returns {Promise<{url: string, publicId?: string}>}
 */
export async function uploadFile(buffer, fileName, folder = 'sems') {
  if (isCloudinaryConfigured) {
    return new Promise((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        {
          folder: folder,
          resource_type: 'auto',
          filename_override: fileName,
          use_filename: true,
        },
        (error, result) => {
          if (error) {
            console.error('Cloudinary upload error:', error);
            reject(error);
          } else {
            resolve({
              url: result.secure_url,
              publicId: result.public_id,
            });
          }
        }
      );
      uploadStream.end(buffer);
    });
  } else {
    // Local storage fallback
    try {
      const publicDir = path.join(process.cwd(), 'public');
      const uploadsDir = path.join(publicDir, 'uploads');
      
      // Ensure directories exist
      await fs.mkdir(uploadsDir, { recursive: true });

      // Generate unique name to prevent collisions
      const ext = path.extname(fileName);
      const base = path.basename(fileName, ext).replace(/[^a-zA-Z0-9]/g, '_');
      const uniqueName = `${base}_${Date.now()}${ext}`;
      const filePath = path.join(uploadsDir, uniqueName);

      // Write file to public/uploads
      await fs.writeFile(filePath, buffer);

      // Return the public web URL
      return {
        url: `/uploads/${uniqueName}`,
      };
    } catch (err) {
      console.error('Local upload fallback error:', err);
      throw err;
    }
  }
}
