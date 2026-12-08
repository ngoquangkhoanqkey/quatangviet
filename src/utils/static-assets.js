import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

export function createStaticAssetUrl(directory, production) {
  const urls = new Map();
  return function staticAssetUrl(path) {
    if (!production) return path;
    if (urls.has(path)) return urls.get(path);
    const file = new URL('.' + path, directory);
    if (!file.href.startsWith(directory.href)) return path;
    try {
      const revision = createHash('sha256').update(readFileSync(file)).digest('hex').slice(0,16);
      const url = path + '?v=' + revision;
      urls.set(path,url);
      return url;
    } catch (error) {
      if (error.code === 'ENOENT') return path;
      throw error;
    }
  };
}
