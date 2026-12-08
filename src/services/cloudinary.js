import { v2 as cloudinary } from 'cloudinary';

export function createCloudinaryStorage({cloudName,apiKey,apiSecret} = {}) {
  if (!cloudName || !apiKey || !apiSecret) return null;
  if (!/^[a-zA-Z0-9_-]+$/.test(cloudName)) throw new Error('CLOUDINARY_CLOUD_NAME không hợp lệ.');
  const options = {
    cloud_name:cloudName, api_key:apiKey, api_secret:apiSecret,
    secure:true, resource_type:'image', type:'upload', timeout:15000
  };
  return {
    cloudName,
    upload(buffer, publicId) {
      return new Promise((resolve,reject)=>{
        const stream = cloudinary.uploader.upload_stream(
          {...options, public_id:publicId, overwrite:false, format:'webp'},
          (error,result)=>error ? reject(error) : resolve(result)
        );
        stream.on('error',reject);
        stream.end(buffer);
      });
    },
    async remove(publicId) {
      const {result} = await cloudinary.uploader.destroy(publicId,options);
      if (result!=='ok' && result!=='not found') throw new Error('Cloudinary cleanup rejected.');
    }
  };
}
