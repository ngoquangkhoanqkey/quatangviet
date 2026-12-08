import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import sharp from 'sharp';
import { readCloudinaryConfig, readDatabaseConfig, testDatabaseName } from '../src/config/env.js';
import { createPool } from '../src/config/db.js';
import { adminModel } from '../src/models/admin.js';
import { createCloudinaryStorage } from '../src/services/cloudinary.js';
import { uploadImages } from '../src/services/uploads.js';
import { cloudinaryImage } from '../src/utils/text.js';

const withDb = process.argv.includes('--with-db');
const imageOptions = {create:{width:2,height:2,channels:3,background:'#224433'}};
let storage, pool, testPublicId;
let stage = 'đọc cấu hình';
try {
  storage = createCloudinaryStorage(readCloudinaryConfig());
  if (!storage) throw new Error('Cần CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY và CLOUDINARY_API_SECRET trong .env.');
  let path;
  if (withDb) {
    stage = 'kiểm tra schema TiDB thử nghiệm';
    const name = testDatabaseName();
    pool = createPool({db:readDatabaseConfig({...process.env,DB_NAME:name})});
    await pool.query('SELECT id,path,public_id FROM media LIMIT 0');
    stage = 'tải ảnh qua luồng Admin';
    const buffer = await sharp(imageOptions).png().toBuffer();
    const trackedStorage = {
      ...storage,
      upload(image, publicId) {
        testPublicId = publicId;
        return storage.upload(image,publicId);
      }
    };
    const [asset] = await uploadImages(adminModel(pool),
      [{originalname:'cloudinary-check.png',buffer,size:buffer.length}],trackedStorage);
    path = asset.path;
    stage = 'đối chiếu bản ghi ảnh trong TiDB';
    const [[saved]] = await pool.execute('SELECT path,public_id FROM media WHERE id=?',[asset.id]);
    assert.deepEqual(saved,{path,public_id:testPublicId});
  } else {
    stage = 'tải ảnh lên Cloudinary';
    const image = await sharp(imageOptions).webp().toBuffer();
    testPublicId = 'givana/connectivity-' + randomBytes(16).toString('hex');
    const asset = await storage.upload(image,testPublicId);
    assert.equal(asset.public_id,testPublicId);
    path = asset.secure_url;
  }
  stage = 'đọc ảnh qua Cloudinary CDN';
  assert.deepEqual(cloudinaryImage(path),{cloudName:storage.cloudName,publicId:testPublicId});
  const response = await fetch(path,{signal:AbortSignal.timeout(10000)});
  try {
    assert.ok(response.ok && response.headers.get('content-type')?.includes('image/webp'));
    const info = await sharp(Buffer.from(await response.arrayBuffer())).metadata();
    assert.equal(info.format,'webp');
    assert.equal(info.width,2);
    assert.equal(info.height,2);
  } finally {
    if (!response.bodyUsed) await response.body?.cancel();
  }
  console.log(withDb ? 'Cloudinary và TiDB: tải ảnh qua luồng Admin, đối chiếu URL và public_id, đọc ảnh WebP thành công.'
    : 'Cloudinary: tải lên và đọc ảnh WebP thành công.');
} catch (error) {
  const code = error.http_code || error.code || error.cause?.code || error.status;
  console.error('Kiểm tra Cloudinary thất bại.',storage ? stage : error.message,code || '');
  process.exitCode = 1;
} finally {
  try {
    if (testPublicId) {
      if (pool) await pool.execute('DELETE FROM media WHERE public_id=?',[testPublicId]);
      await storage.remove(testPublicId);
      console.log('Cloudinary: đã dọn ảnh thử nghiệm.');
    }
  } catch {
    console.error('Chưa dọn xong ảnh thử nghiệm',testPublicId);
    process.exitCode = 1;
  } finally {
    await pool?.end();
  }
}
