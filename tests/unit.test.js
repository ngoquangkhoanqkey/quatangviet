import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import sharp from 'sharp';
import { createApp } from '../src/app.js';
import { readConfig, readDatabaseConfig } from '../src/config/env.js';
import { connectionLimit } from '../src/config/db.js';
import { cleanHtml } from '../src/services/html.js';
import { hashPassword,verifyPassword } from '../src/services/password.js';
import { validateFields,resources,validateGallery,datetimeDisplay } from '../src/validators/resources.js';
import { validateContact } from '../src/validators/contact.js';
import { assetUrl,cloudinaryImage,slugify,webHref,youtubeId } from '../src/utils/text.js';
import { uploadImages } from '../src/services/uploads.js';
import { paginationSql } from '../src/utils/sql.js';
import { createMediaFixture } from './media-fixture.js';

const testEnv={DB_HOST:'example.test',DB_USER:'fixture',DB_PASSWORD:'fixture',DB_NAME:'givana_test'};

test('TiDB config verifies TLS identity and excludes system databases',()=>{
  const config=readDatabaseConfig(testEnv);
  assert.equal(config.port,4000);
  assert.deepEqual(config.ssl,{minVersion:'TLSv1.2',rejectUnauthorized:true,verifyIdentity:true});
  assert.equal(connectionLimit,5);
  assert.throws(()=>readDatabaseConfig({...testEnv,DB_NAME:'sys'}),/DB_NAME/);
  assert.throws(()=>readDatabaseConfig({...testEnv,DB_HOST:'192.0.2.1'}),/DB_HOST/);
});

test('Render uses its public HTTPS origin when APP_URL is unset',()=>{
  const render={...testEnv,NODE_ENV:'production',RENDER:'true',
    RENDER_EXTERNAL_URL:'https://givana-test.onrender.com',PORT:'10000'};
  const config=readConfig(render);
  assert.equal(config.origin,render.RENDER_EXTERNAL_URL);
  assert.equal(config.port,10000);
  assert.equal(config.host,'0.0.0.0');
  assert.equal(config.trustProxy,1);
  assert.equal(readConfig({...render,APP_URL:'  '}).origin,render.RENDER_EXTERNAL_URL);
  const shop={...render,RENDER_EXTERNAL_URL:'https://quatangviet.onrender.com'};
  assert.equal(readConfig(shop).origin,'https://quatangbal.vn');
  assert.equal(readConfig({...shop,APP_URL:shop.RENDER_EXTERNAL_URL}).origin,'https://quatangbal.vn');
  const custom=readConfig({...render,APP_URL:'https://givana.example',HOST:'127.0.0.1',TRUST_PROXY:'0'});
  assert.equal(custom.origin,'https://givana.example');
  assert.equal(custom.host,'127.0.0.1');
  assert.equal(custom.trustProxy,0);
  assert.throws(()=>readConfig({...render,APP_URL:'http://127.0.0.1:3000'}),/HTTPS/);
  assert.throws(()=>readConfig({...render,RENDER:'false'}),/HTTPS/);
});

test('TiDB pagination only interpolates validated integers',()=>{
  assert.equal(paginationSql(12,24),' LIMIT 12 OFFSET 24');
  assert.throws(()=>paginationSql('12',0),TypeError);
  assert.throws(()=>paginationSql(12,-1),TypeError);
});

test('Vietnamese slug and link policies',()=>{
  assert.equal(slugify('  Đặc sản & Quà Tết  '),'dac-san-qua-tet');
  assert.equal(webHref('/san-pham?q=tra'),true);
  assert.equal(webHref('//example.test'),false);
  assert.equal(webHref('javascript:void(0)'),false);
  assert.equal(assetUrl('/uploads/../private'),' /images/placeholder.svg'.trim());
  const cloudUrl='https://res.cloudinary.com/givana-test/image/upload/v21/givana/photo.webp';
  assert.deepEqual(cloudinaryImage(cloudUrl),{cloudName:'givana-test',publicId:'givana/photo'});
  assert.equal(assetUrl(cloudUrl),cloudUrl);
  assert.equal(cloudinaryImage(cloudUrl.replace('res.cloudinary.com','res.cloudinary.com.example.test')),null);
  assert.equal(youtubeId('https://youtu.be/123456789ab'),'123456789ab');
  assert.equal(youtubeId('https://example.test/watch?v=123456789ab'),'');
});

test('rich text allows page content and removes active or foreign markup',()=>{
  const result=cleanHtml('<h2>Mẫu</h2><script type="text/plain">example</script><img src="https://example.test/img.jpg"><p style="x">Trà</p><a href="javascript:void(0)">Link</a>');
  assert.match(result,/<h2>Mẫu<\/h2>/);
  assert.match(result,/<p>Trà<\/p>/);
  assert.doesNotMatch(result,/<script|example\.test|style=|javascript:/);
});

test('product validation handles contact pricing, sale and empty rich text',()=>{
  const fields=resources.products.fields;
  const base={name:'Hạt điều',category_id:'1',sku:'GV-QA',description:'<p>Đã mô tả.</p>',status:'draft'};
  assert.equal(validateFields(fields,base,{titleField:'name'}).values.price,null);
  assert.equal(validateFields(fields,base,{titleField:'name'}).values.slug,'hat-dieu');
  assert.ok(validateFields(fields,{...base,price:'10',sale_price:'11'},{titleField:'name'}).errors.sale_price);
  assert.ok(validateFields(fields,{...base,price:'-10'},{titleField:'name'}).errors.price);
  assert.ok(validateFields(fields,{...base,description:'<p><br></p>'},{titleField:'name'}).errors.description);
  assert.throws(()=>validateGallery('[{"image_path":"/unsafe","alt_text":"","sort_order":1}]'));
});

test('form validation and Vietnam publish time',()=>{
  assert.deepEqual(validateContact({full_name:'Người gửi',phone:'0901234567',email:'demo@example.test',message:'Tư vấn quà'}).errors,{});
  assert.ok(validateContact({full_name:'A',phone:'.... ....',email:'abc',message:'x'}).errors.phone);
  const result=validateFields(resources.posts.fields,{
    title:'Bài viết',category_id:'1',content:'<p>Fixtured text.</p>',published_at:'2026-12-08T09:10'
  },{titleField:'title'});
  assert.deepEqual(result.errors,{});
  assert.equal(result.values.published_at,'2026-12-08 02:10:00');
  assert.equal(datetimeDisplay(result.values.published_at),'2026-12-08T09:10');
});

test('bcrypt creates distinct hashes and rejects wrong passwords',async()=>{
  const generated='unit-fixture-' + process.pid;
  const hash=await hashPassword(generated);
  assert.notEqual(await hashPassword(generated),hash);
  assert.equal(await verifyPassword(generated,hash),true);
  assert.equal(await verifyPassword(generated+'x',hash),false);
});

test('upload transcodes to WebP and stores only Cloudinary identifiers',async()=>{
  const storage=createMediaFixture();
  const local=await sharp({create:{width:2,height:2,channels:3,background:'#224433'}}).png().toBuffer();
  const image={originalname:'Ảnh thử.png',buffer:local,size:local.length};
  const records=[];
  const model={
    transaction:task=>task({}),
    add:async(table,values)=>{
      assert.equal(table,'media');
      records.push(values);
      return 1;
    }
  };
  const [file]=await uploadImages(model,[image],storage);
  assert.deepEqual(records,[{path:file.path,public_id:file.public_id}]);
  assert.equal((await sharp(storage.assets.get(file.path)).metadata()).format,'webp');
  assert.equal(file.label,'anh-thu');
  await assert.rejects(uploadImages(model,[image],null),{status:503});
  await assert.rejects(uploadImages({
    transaction:async()=>{throw new Error('commit failed');},
    rows:async()=>[]
  },[image],storage),/commit failed/);
  assert.deepEqual([...storage.assets.keys()],[file.path]);
});

test('unreachable SQL renders 503 readiness and generic 500 storefront',async t=>{
  const reject=async()=>{throw Object.assign(new Error('private internal detail'),{code:'ECONNREFUSED'});};
  const config=readConfig({...testEnv,SESSION_SECRET:'unit-session-key-for-local-verification-only',NODE_ENV:'development'});
  const server=createApp(config,{ query:reject,execute:reject }).listen(0,'127.0.0.1');
  await new Promise(resolve=>server.once('listening',resolve));
  t.after(()=>new Promise(resolve=>server.close(resolve)));
  const url='http://127.0.0.1:'+server.address().port;
  const health=await fetch(url+'/health');
  assert.equal(health.status,503);
  assert.deepEqual(await health.json(),{status:'unavailable'});
  const page=await fetch(url+'/');
  assert.equal(page.status,500);
  assert.doesNotMatch(await page.text(),/private internal detail|ECONNREFUSED/);
});

test('production pages serve CSS and JS under content-versioned URLs',async t=>{
  const config=readConfig({...testEnv,SESSION_SECRET:'unit-session-key-for-local-verification-only',
    NODE_ENV:'production',APP_URL:'https://givana.example',TRUST_PROXY:'1'});
  const pool={execute:async()=>[[]]};
  const server=createApp(config,pool,{mediaStorage:null}).listen(0,'127.0.0.1');
  await new Promise(resolve=>server.once('listening',resolve));
  t.after(()=>new Promise(resolve=>server.close(resolve)));
  const origin='http://127.0.0.1:'+server.address().port;
  const login=await fetch(origin+'/admin/login',{headers:{'X-Forwarded-Proto':'https'}});
  assert.equal(login.status,200);
  assert.match(login.headers.get('cache-control'),/no-store/);
  const adminHtml=await login.text();
  const about=await fetch(origin+'/gioi-thieu');
  assert.equal(about.status,200);
  const publicHtml=await about.text();
  const assets=[
    [adminHtml,'href','/css/admin.css'],[adminHtml,'src','/js/admin.js'],
    [publicHtml,'href','/css/base.css'],[publicHtml,'src','/js/store.js']
  ];
  for (const [html,attribute,path] of assets) {
    const expected=await readFile(new URL('../public'+path,import.meta.url));
    const revision=createHash('sha256').update(expected).digest('hex').slice(0,16);
    const url=path+'?v='+revision;
    assert.ok(html.includes(attribute+'="'+url+'"'));
    assert.ok(!html.includes(attribute+'="'+path+'"'));
    const file=await fetch(origin+url);
    assert.equal(file.status,200);
    assert.deepEqual(Buffer.from(await file.arrayBuffer()),expected);
  }
});
