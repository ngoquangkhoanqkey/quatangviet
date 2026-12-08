import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import sharp from 'sharp';
import { readConfig } from '../src/config/env.js';
import { createCloudinaryStorage } from '../src/services/cloudinary.js';
import { cloudinaryImage } from '../src/utils/text.js';

const id = 'givana/connectivity-' + randomBytes(12).toString('hex');
let storage;
let attempted = false;
try {
  storage = createCloudinaryStorage(readConfig().cloudinary);
  if (!storage) throw new Error('Cần CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY và CLOUDINARY_API_SECRET trong .env.');
  const image = await sharp({create:{width:2,height:2,channels:3,background:'#224433'}}).webp().toBuffer();
  attempted = true;
  const asset = await storage.upload(image,id);
  assert.deepEqual(cloudinaryImage(asset.secure_url),{cloudName:storage.cloudName,publicId:id});
  assert.equal(asset.public_id,id);
  const response = await fetch(asset.secure_url,{signal:AbortSignal.timeout(10000)});
  assert.ok(response.ok && response.headers.get('content-type')?.includes('image/webp'));
  await response.arrayBuffer();
  console.log('Cloudinary: tải lên và đọc ảnh WebP thành công.');
} catch (error) {
  console.error('Kiểm tra Cloudinary thất bại:',error.http_code || error.code || (storage ? 'upload hoặc CDN không phản hồi đúng.' : error.message));
  process.exitCode = 1;
} finally {
  if (attempted) {
    try {
      await storage.remove(id);
      console.log('Cloudinary: đã dọn ảnh thử nghiệm.');
    } catch {
      console.error('Cloudinary: chưa dọn được ảnh thử nghiệm',id);
      process.exitCode = 1;
    }
  }
}
