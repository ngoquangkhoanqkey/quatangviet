export function createMediaFixture() {
  const assets = new Map();
  const cloudName = 'givana-test';
  const origin = 'https://res.cloudinary.com/'+cloudName;
  return {
    cloudName, origin, assets,
    async upload(buffer,publicId) {
      const url = origin + '/image/upload/v1/' + publicId + '.webp';
      assets.set(url,buffer);
      return {secure_url:url,public_id:publicId};
    },
    async remove(publicId) {
      assets.delete(origin + '/image/upload/v1/' + publicId + '.webp');
    }
  };
}
