import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { csrf } from '../middlewares/security.js';
import { policies } from '../controllers/web/store.js';

export function webRoutes(web,config) {
  const routes = Router();
  const contactLimit = rateLimit({windowMs:15*60*1000,limit:15,standardHeaders:'draft-8',legacyHeaders:false,
    message:'Bạn đã gửi quá nhiều lần. Vui lòng thử lại sau.'});
  routes.get('/robots.txt',(req,res)=>res.type('text/plain').send(
    'User-agent: *\nDisallow: /admin\nDisallow: /tim-kiem\nSitemap: ' + config.origin + '/sitemap.xml\n'));
  routes.get('/sitemap.xml',web.sitemap);
  routes.get('/',web.common,web.home);
  routes.get(['/san-pham','/tim-kiem','/danh-muc/:category','/thuong-hieu/:brand'],web.common,web.catalog);
  routes.get('/san-pham/:slug',web.common,(req,res)=>web.showProduct(req,res));
  routes.get(['/bai-viet','/danh-muc-bai-viet/:category'],web.common,web.articles);
  routes.get('/bai-viet/:slug',web.common,(req,res)=>web.showPost(req,res));
  routes.get(['/gioi-thieu',...Object.keys(policies).map(path=>'/' + path)],web.common,web.pageInfo);
  routes.get('/lien-he',web.common,(req,res)=>web.contact(req,res));
  routes.post('/lien-he',contactLimit,csrf,web.common,web.submitContact);
  return routes;
}
