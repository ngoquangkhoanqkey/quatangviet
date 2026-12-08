import { copyFile, mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

const paths = {
 'bootstrap.min.css':'bootstrap/dist/css/bootstrap.min.css',
 'bootstrap.bundle.min.js':'bootstrap/dist/js/bootstrap.bundle.min.js',
 'bootstrap-icons/bootstrap-icons.min.css':'bootstrap-icons/font/bootstrap-icons.min.css',
 'bootstrap-icons/fonts/bootstrap-icons.woff':'bootstrap-icons/font/fonts/bootstrap-icons.woff',
 'bootstrap-icons/fonts/bootstrap-icons.woff2':'bootstrap-icons/font/fonts/bootstrap-icons.woff2',
 'bootstrap-icons/flower1.svg':'bootstrap-icons/icons/flower1.svg',
 'adminlte.min.css':'admin-lte/dist/css/adminlte.min.css',
 'adminlte.min.js':'admin-lte/dist/js/adminlte.min.js',
 'swiper.min.css':'swiper/swiper-bundle.min.css',
 'swiper.min.js':'swiper/swiper-bundle.min.js',
 'quill.min.js':'quill/dist/quill.js',
 'quill.snow.css':'quill/dist/quill.snow.css'
};
await Promise.all(Object.entries(paths).map(async ([target,from])=>{
  const dest = resolve('public/vendor',target);
  await mkdir(dirname(dest),{recursive:true});
  await copyFile(resolve('node_modules',from),dest);
}));
