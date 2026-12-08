import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { csrf } from '../middlewares/security.js';
import { policies } from '../controllers/web/store.js';

export function webRoutes(web,checkout,config) {
  const routes = Router();
  const contactLimit = rateLimit({windowMs:15*60*1000,limit:15,standardHeaders:'draft-8',legacyHeaders:false,
    message:'Bạn đã gửi quá nhiều lần. Vui lòng thử lại sau.'});
  const checkoutLimit = rateLimit({windowMs:15*60*1000,limit:20,standardHeaders:'draft-8',legacyHeaders:false,
    message:'Bạn đã gửi quá nhiều yêu cầu đặt hàng. Vui lòng thử lại sau.'});
  routes.get('/robots.txt',(req,res)=>res.type('text/plain').send(
    'User-agent: *\nDisallow: /admin\nDisallow: /tim-kiem\nDisallow: /gio-hang\nDisallow: /thanh-toan\nDisallow: /dat-hang/\nSitemap: ' + config.origin + '/sitemap.xml\n'));
  routes.get('/sitemap.xml',web.sitemap);
  routes.get('/',web.common,web.home);
  routes.get(['/san-pham','/tim-kiem','/danh-muc/:category','/thuong-hieu/:brand'],web.common,web.catalog);
  routes.get('/san-pham/:slug',web.common,(req,res)=>web.showProduct(req,res));
  routes.get(['/bai-viet','/danh-muc-bai-viet/:category'],web.common,web.articles);
  routes.get('/bai-viet/:slug',web.common,(req,res)=>web.showPost(req,res));
  routes.get(['/gioi-thieu',...Object.keys(policies).map(path=>'/' + path)],web.common,web.pageInfo);
  routes.get('/lien-he',web.common,(req,res)=>web.contact(req,res));
  routes.post('/lien-he',contactLimit,csrf,web.common,web.submitContact);
  routes.get('/gio-hang',web.common,checkout.cart);
  routes.post('/gio-hang/them',csrf,checkout.add);
  routes.post('/gio-hang/cap-nhat',csrf,checkout.update);
  routes.post('/gio-hang/xoa',csrf,checkout.remove);
  routes.get('/thanh-toan',web.common,(req,res)=>checkout.checkout(req,res));
  routes.post('/thanh-toan',checkoutLimit,csrf,web.common,checkout.place);
  routes.get('/dat-hang/:code',web.common,checkout.receipt);
  return routes;
}
