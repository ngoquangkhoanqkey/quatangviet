import { fileURLToPath } from 'node:url';
import express from 'express';
import session from 'express-session';
import helmet from 'helmet';
import { storefront } from './models/storefront.js';
import { adminModel } from './models/admin.js';
import { orderModel } from './models/orders.js';
import { storeController } from './controllers/web/store.js';
import { checkoutController } from './controllers/web/checkout.js';
import { adminController } from './controllers/admin/manage.js';
import { orderAdminController } from './controllers/admin/orders.js';
import { webRoutes } from './routes/web.js';
import { adminRoutes } from './routes/admin.js';
import { MySqlSessionStore } from './services/session-store.js';
import { assetUrl, formatDate, formatMoney, youtubeId, webHref } from './utils/text.js';
import { notFound } from './utils/http.js';
import { createCloudinaryStorage } from './services/cloudinary.js';
import { cartCount } from './services/cart.js';
import { createStaticAssetUrl } from './utils/static-assets.js';
import { isGoogleVerification, searchImage, searchTitle } from './services/seo.js';

const root = new URL('../',import.meta.url);
const publicRoot = new URL('public/',root);

export function createApp(config,pool,{ mediaStorage = createCloudinaryStorage(config.cloudinary) } = {}) {
  if (config.sessionSecret.length < 32) throw new Error('SESSION_SECRET cần ít nhất 32 ký tự.');
  const app = express();
  const store = new MySqlSessionStore(pool);
  const products = storefront(pool);
  const orders = orderModel(pool);
  const web = storeController(products,config);
  const checkout = checkoutController(products,orders,config.checkoutShippingFee);
  const admin = adminController(adminModel(pool),config,mediaStorage);
  const orderAdmin = orderAdminController(orders);
  app.locals.sessionStore = store;
  app.locals.staticAssetUrl = createStaticAssetUrl(publicRoot,config.production);
  Object.assign(app.locals,{isGoogleVerification,searchImage,searchTitle});
  app.set('views',fileURLToPath(new URL('src/views',root)));
  app.set('view engine','ejs');
  app.set('trust proxy',config.trustProxy);
  app.disable('x-powered-by');
  app.use(helmet({
    strictTransportSecurity: config.production,
    contentSecurityPolicy:{directives:{
      upgradeInsecureRequests:config.production ? [] : null, imgSrc:["'self'","data:",'https://res.cloudinary.com'],
      frameSrc:['https://www.youtube-nocookie.com'], styleSrc:["'self'","'unsafe-inline'"]
    }}
  }));
  app.use(express.static(fileURLToPath(publicRoot),{maxAge:config.production?'1d':0}));
  const uploads=express.static(config.legacyUploadDir,{maxAge:config.production?'30d':0,immutable:config.production,
    index:false,fallthrough:false,dotfiles:'deny'});
  app.use('/uploads',(req,res,next)=>{
    if (!/^\/[a-f0-9]{32}\.webp$/.test(req.path)) return next(notFound());
    uploads(req,res,next);
  });
  app.get('/health',async (req,res)=>{
    try {
      await pool.query('SELECT 1');
      res.json({status:'ok'});
    } catch {
      res.status(503).json({status:'unavailable'});
    }
  });
  app.use(express.urlencoded({extended:false,limit:'900kb',parameterLimit:80}));
  app.use(session({name:'givana.sid',secret:config.sessionSecret,store,resave:false,saveUninitialized:false,
    cookie:{httpOnly:true,sameSite:'lax',secure:config.production,maxAge:28800000}}));
  app.use((req,res,next)=>{
    const path=req.path;
    if (['/','/lien-he'].includes(path)) res.set('Cache-Control','no-store');
    Object.assign(res.locals,{origin:config.origin,path,canonicalPath:path.replace(/\/+$/,'').toLowerCase() || '/',
      site:{},siteName:'Givana',theme:'',categories:[],brands:[],search:'',seoTitle:'',description:'',ogImage:'',ogType:'website',
      noindex:false,followLinks:false,structured:[],crumbs:[],cartCount:cartCount(req.session.cart),cartCsrf:'',
      assetUrl,formatDate,formatMoney,youtubeId,webHref});
    next();
  });
  app.use('/admin',adminRoutes(admin,web,orderAdmin));
  app.use(webRoutes(web,checkout,config));
  app.use((req,res,next)=>next(notFound()));
  app.use((error,req,res,next)=>{
    if (res.headersSent) return next(error);
    const isMulter = error.name==='MulterError';
    const status = isMulter ? (error.code==='LIMIT_FILE_SIZE'?413:422)
      : Number.isInteger(error.status) && error.status>=400 && error.status<600 ? error.status : 500;
    if (status>=500) {
      console.error('Request failed',req.method,req.path,error.code||error.name,
        ...(config.production ? [] : [error.message]));
    }
    const message = isMulter ? 'Chỉ nhận tối đa 6 ảnh mỗi lần, 5 MB mỗi ảnh.'
      : status>=500 ? 'Website đang gặp sự cố. Vui lòng thử lại sau.' : status===404
        ? 'Không tìm thấy nội dung bạn yêu cầu.' : error.expose===false ? 'Yêu cầu không hợp lệ.' : error.message;
    res.set({'Cache-Control':'no-store','X-Robots-Tag':'noindex'});
    if (req.headers.accept?.includes('application/json')) return res.status(status).json({error:message});
    res.status(status).render(status===404?'errors/404':'errors/500',{
      title:'Lỗi ' + status,status,message,noindex:true,siteName:res.locals.siteName || 'Givana'
    });
  });
  return app;
}
