import { Router } from 'express';
import multer from 'multer';
import { rateLimit } from 'express-rate-limit';
import { csrf } from '../middlewares/security.js';
import { maxImageSize, uploadLimit } from '../services/uploads.js';
import { rowId } from '../utils/http.js';

export function adminRoutes(admin,web,orders) {
  const routes = Router();
  const loginLimit = rateLimit({windowMs:15*60*1000,limit:15,skipSuccessfulRequests:true,
    standardHeaders:'draft-8',legacyHeaders:false,message:'Quá nhiều lần đăng nhập. Vui lòng thử lại sau.'});
  const upload = multer({storage:multer.memoryStorage(),
    limits:{fileSize:maxImageSize,files:uploadLimit,fields:2,parts:uploadLimit+2,fieldSize:256}});
  routes.use((req,res,next)=>{
    res.set({'X-Robots-Tag':'noindex, nofollow','Cache-Control':'no-store'});
    next();
  });
  routes.get('/login',admin.login);
  routes.get('/dang-nhap',(req,res)=>res.redirect(302,'/admin/login'));
  routes.post('/login',loginLimit,csrf,admin.loginSubmit);
  routes.use(admin.authenticate);
  routes.get('/',admin.dashboard);
  routes.post('/logout',csrf,admin.logout);
  routes.get('/settings',admin.adminOnly,admin.settings);
  routes.post('/settings',admin.adminOnly,csrf,admin.settingsSave);
  routes.get('/media',admin.media);
  routes.post('/media/upload',upload.array('images',uploadLimit),csrf,admin.upload);
  routes.get('/contacts',admin.adminOnly,admin.contacts);
  routes.get('/contacts/form',admin.adminOnly,admin.contactForm);
  routes.post('/contacts/form',admin.adminOnly,csrf,admin.contactFormSave);
  routes.get('/contacts/:id',admin.adminOnly,admin.contact);
  routes.post('/contacts/:id',admin.adminOnly,csrf,admin.contactSave);
  routes.get('/orders',admin.adminOnly,orders.listing);
  routes.get('/orders/:id',admin.adminOnly,orders.detail);
  routes.post('/orders/:id/status',admin.adminOnly,csrf,orders.update);
  routes.get('/products/:id/preview',web.common,(req,res)=>{
    rowId(req.params.id);
    return web.showProduct(req,res,true);
  });
  routes.get('/posts/:id/preview',web.common,(req,res)=>{
    rowId(req.params.id);
    return web.showPost(req,res,true);
  });
  routes.get('/:resource',admin.listing);
  routes.get('/:resource/new',admin.editor);
  routes.get('/:resource/:id/edit',admin.editor);
  routes.post('/:resource',csrf,admin.save);
  routes.post('/:resource/:id',csrf,admin.save);
  routes.post('/:resource/:id/delete',csrf,admin.remove);
  return routes;
}
