import { randomBytes } from 'node:crypto';
import sharp from 'sharp';
import { HttpError } from '../utils/http.js';
import { cloudinaryImage, slugify, mediaLabel } from '../utils/text.js';

export const maxImageSize = 5 * 1024 * 1024;
export const uploadLimit = 6;

function allowedSignature(buffer) {
  return buffer.subarray(0,3).toString('hex') === 'ffd8ff' ||
    buffer.subarray(0,8).toString('hex') === '89504e470d0a1a0a' ||
    (buffer.toString('ascii',0,4) === 'RIFF' && buffer.toString('ascii',8,12) === 'WEBP');
}

async function cleanup(storage, publicIds) {
  for (const publicId of publicIds) {
    try { await storage.remove(publicId); }
    catch { console.error('Cloudinary: chưa dọn được ảnh của lượt tải lỗi.',publicId); }
  }
}

export async function uploadImages(model, files, storage) {
  if (!files?.length) throw new HttpError(422, 'Chọn ít nhất một ảnh.');
  if (!storage) throw new HttpError(503,'Cloudinary chưa được cấu hình.');
  const prepared = [];
  for (const file of files) {
    if (file.size > maxImageSize) throw new HttpError(413, 'Mỗi ảnh tối đa 5 MB.');
    try {
      if (!allowedSignature(file.buffer)) throw new Error('Invalid signature');
      const input = sharp(file.buffer, { limitInputPixels: 24000000 });
      const info = await input.metadata();
      if (!['jpeg','png','webp'].includes(info.format) || info.pages > 1) throw new Error('Invalid image');
      const buffer = await input.rotate().resize({ width:1920,height:1920,fit:'inside',withoutEnlargement:true })
        .webp({ quality:83 }).toBuffer();
      const label = slugify(file.originalname.replace(/\.[^.]*$/,'')).slice(0,48) || 'anh';
      const publicId = 'givana/' + randomBytes(16).toString('hex') + '-' + label;
      prepared.push({ publicId, buffer });
    } catch {
      throw new HttpError(422, 'Chỉ nhận ảnh JPG, PNG hoặc WebP hợp lệ, tối đa 24 megapixel.');
    }
  }
  const attempted = [];
  const uploaded = [];
  try {
    for (const {publicId,buffer} of prepared) {
      attempted.push(publicId);
      const result = await storage.upload(buffer,publicId);
      const image = cloudinaryImage(result?.secure_url);
      if (!image || image.cloudName!==storage.cloudName ||
          image.publicId!==publicId || result.public_id!==publicId) throw new Error('Invalid Cloudinary response');
      uploaded.push({path:result.secure_url,public_id:publicId});
    }
  } catch {
    await cleanup(storage,attempted);
    throw new HttpError(502,'Tải ảnh lên Cloudinary thất bại. Vui lòng thử lại.');
  }
  try {
    return await model.transaction(async db => {
      const results = [];
      for (const asset of uploaded) {
        const id = await model.add('media',asset,db);
        results.push({id,...asset,label:mediaLabel(asset)});
      }
      return results;
    });
  } catch (error) {
    try {
      const persisted = await model.rows(
        'SELECT public_id FROM media WHERE public_id IN ('+attempted.map(()=>'?').join(',')+')',attempted
      );
      const keep = new Set(persisted.map(asset=>asset.public_id));
      await cleanup(storage,attempted.filter(publicId=>!keep.has(publicId)));
    } catch {
      console.error('Cloudinary: chưa xác định được trạng thái giao dịch media.');
    }
    throw error;
  }
}
