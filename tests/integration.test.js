import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import test from 'node:test';
import sharp from 'sharp';
import { createApp } from '../src/app.js';
import { createPool } from '../src/config/db.js';
import { readConfig, testDatabaseName } from '../src/config/env.js';
import { hashPassword } from '../src/services/password.js';
import { createMediaFixture } from './media-fixture.js';

const dbName=testDatabaseName();

function client(origin) {
  let cookie='';
  return async (path,{ form,multipart,headers={},method,expected }={})=>{
    const result=await fetch(origin+path,{redirect:'manual',method:method??(form||multipart?'POST':'GET'),
      headers:{...headers,...(cookie?{Cookie:cookie}:{})},body:multipart|| (form?new URLSearchParams(form):undefined)});
    for(const line of result.headers.getSetCookie()) cookie=line.split(';')[0];
    const text=await result.text();
    if(expected!=null) assert.equal(result.status,expected,path+' '+(text.match(/<title>[^<]*/)?.[0]||text.slice(0,200)));
    return {status:result.status,text,location:result.headers.get('location'),headers:result.headers};
  };
}

function csrf(result) {
  const match=result.text.match(/name="_csrf" value="([a-f0-9]{64})"/);
  assert.ok(match,'CSRF field present');
  return match[1];
}

test('admin and storefront persist workflows in the isolated TiDB database',{timeout:180000},async t=>{
  const config=readConfig({...process.env,DB_NAME:dbName});
  const pool=createPool(config);
  const mediaStorage=createMediaFixture();
  const server=createApp(config,pool,{mediaStorage}).listen(0,'127.0.0.1');
  await new Promise(resolve=>server.once('listening',resolve));
  const origin='http://127.0.0.1:'+server.address().port;
  const admin=client(origin), guest=client(origin), editor=client(origin);
  const prefix='qa-'+randomBytes(5).toString('hex');
  const adminEmail=prefix+'@example.test', editorEmail=prefix+'-editor@example.test';
  const password=randomBytes(15).toString('hex');
  const newPassword=randomBytes(15).toString('hex');
  const owned={products:[],posts:[],banners:[],collections:[],videos:[],categories:[],brands:[],post_categories:[],contacts:[],media:[],users:[]};
  let settings;
  let settingsChanged=false;
  t.after(async()=>{
    await new Promise(resolve=>server.close(resolve));
    try {
      if(settingsChanged) {
        for(const [key,value] of Object.entries(settings)) await pool.execute('UPDATE settings SET setting_value=? WHERE setting_key=?',[value,key]);
        for(const row of (await pool.execute('SELECT setting_key FROM settings'))[0]) if(!Object.hasOwn(settings,row.setting_key)) {
          await pool.execute('DELETE FROM settings WHERE setting_key=?',[row.setting_key]);
        }
      }
      for(const [table,ids] of Object.entries(owned)) for(const id of ids.toReversed()) await pool.execute('DELETE FROM '+table+' WHERE id=?',[id]);
    } finally {
      await pool.end();
    }
  });
  const originalSettings=(await pool.query('SELECT setting_key,setting_value FROM settings'))[0];
  settings=Object.fromEntries(originalSettings.map(item=>[item.setting_key,item.setting_value]));
  const database=(await pool.query('SELECT VERSION() AS version,DATABASE() AS name,@@session.time_zone AS timezone'))[0][0];
  assert.equal(database.name,dbName);
  assert.equal(database.timezone,'+00:00');
  assert.match(database.version,/tidb/i);
  t.diagnostic('Engine '+database.version+' | '+database.name);
  const owner=(await pool.execute("INSERT INTO users (name,email,password_hash,role,status) VALUES (?,?,?,'admin','active')",
    ['Kiểm thử Admin',adminEmail,await hashPassword(password)]))[0].insertId;
  owned.users.push(owner);
  let token,category,child,brand,postCategory,product,post,banner,mediaPaths,contactId,editorId;
  const insert=async (res,fields,table=res)=>{
    const result=await admin('/admin/'+res,{form:{_csrf:token,...fields},expected:303});
    const id=Number(result.location.split('/').at(-2));
    assert.ok(id>0);
    owned[table].push(id);
    return id;
  };

  await t.test('public routes, pagination, accent search, readiness, and missing slugs',async()=>{
    for(const path of ['/','/health','/san-pham','/san-pham?page=2','/danh-muc/qua-tang','/san-pham/hop-qua-an-nhien',
      '/thuong-hieu/givana-selection','/bai-viet','/bai-viet/chon-qua-theo-nguoi-nhan','/danh-muc-bai-viet/cam-nang',
      '/gioi-thieu','/lien-he','/chinh-sach-bao-mat','/chinh-sach-doi-tra','/huong-dan-dat-hang','/robots.txt','/sitemap.xml']) {
      await guest(path,{expected:200});
    }
    assert.match((await guest('/tim-kiem?q=hat+dieu',{expected:200})).text,/Hạt điều rang mộc/);
    assert.match((await guest('/tim-kiem?q=GV-001',{expected:200})).text,/Hộp quà An Nhiên/);
    assert.match((await guest('/san-pham?min=20&max=1&sort=invalid',{expected:200})).text,/Khoảng giá chưa hợp lệ/);
    assert.match((await guest('/tim-kiem?q='+encodeURIComponent("QA %_ '"),{expected:200})).text,/Không tìm thấy sản phẩm/);
    for(const path of ['/danh-muc/'+prefix,'/san-pham/'+prefix,'/bai-viet/'+prefix,'/thuong-hieu/'+prefix,'/uploads/.env']) {
      await guest(path,{expected:404});
    }
  });

  await t.test('login failure, CSRF, successful session, private preview protection',async()=>{
    assert.equal((await guest('/admin',{expected:303})).location,'/admin/login');
    await guest('/admin/products/1/preview',{expected:303});
    const login=await admin('/admin/login',{expected:200});
    await admin('/admin/login',{form:{email:adminEmail,password},expected:403});
    await admin('/admin/login',{form:{_csrf:csrf(login),email:adminEmail,password:'incorrect'},expected:401});
    await admin('/admin/login',{form:{_csrf:csrf(login),email:adminEmail,password},expected:303});
    const dashboard=await admin('/admin',{expected:200});
    token=csrf(dashboard);
    assert.match(dashboard.text,/Nội dung cập nhật gần đây/);
    assert.match(dashboard.headers.get('x-robots-tag'),/noindex/);
  });

  await t.test('catalog taxonomy, category cycle and CRUD constraints',async()=>{
    category=await insert('categories',{name:'Danh mục '+prefix,slug:prefix,status:'active',show_on_home:'1'});
    child=await insert('categories',{name:'Danh mục con '+prefix,slug:prefix+'-con',parent_id:category,status:'active'});
    await admin('/admin/categories/'+category,{form:{_csrf:token,name:'Vòng lặp',slug:prefix,parent_id:child,status:'active'},expected:422});
    await admin('/admin/categories/'+child,{form:{_csrf:token,name:'Con đã đổi tên',slug:prefix+'-con',parent_id:category,status:'active'},expected:303});
    const nested=await insert('categories',{name:'Danh mục cấp ba',slug:prefix+'-cap-ba',parent_id:child,status:'active'});
    await insert('categories',{name:'Danh mục cấp bốn',slug:prefix+'-cap-bon',parent_id:nested,status:'active'});
    const nestedLink = 'href="/danh-muc/' + prefix + '-cap-bon"';
    const page = await guest('/',{expected:200});
    assert.ok(page.text.includes(nestedLink),'The menu shows active fourth-level categories');
    await admin('/admin/categories/'+nested,{form:{_csrf:token,name:'Danh mục cấp ba',
      slug:prefix+'-cap-ba',parent_id:child,status:'inactive'},expected:303});
    assert.ok(!(await guest('/',{expected:200})).text.includes(nestedLink),'The menu hides descendants of inactive categories');
    await guest('/danh-muc/'+prefix+'-cap-bon',{expected:404});
    brand=await insert('brands',{name:'Thương hiệu '+prefix,slug:prefix,status:'active'});
    postCategory=await insert('post-categories',{name:'Chuyên mục '+prefix,slug:prefix,status:'active'},'post_categories');
  });

  await t.test('multi-upload through Cloudinary fixture, MIME content and size safeguards',async()=>{
    const png=await sharp({create:{width:32,height:32,channels:3,background:'#67804c'}}).png().toBuffer();
    const data=new FormData();
    data.append('_csrf',token);
    data.append('images',new Blob([png],{type:'image/png'}),'a.png');
    data.append('images',new Blob([png],{type:'image/png'}),'b.png');
    const upload=await admin('/admin/media/upload',{multipart:data,headers:{Accept:'application/json'},expected:201});
    const files=JSON.parse(upload.text).files;
    assert.equal(files.length,2);
    mediaPaths=files.map(f=>f.path);
    owned.media.push(...files.map(f=>f.id));
    for(const {path,public_id} of files) {
      assert.match(path,/^https:\/\/res\.cloudinary\.com\/givana-test\/image\/upload\/v1\/givana\//);
      const [[row]] = await pool.execute('SELECT path,public_id FROM media WHERE path=?',[path]);
      assert.deepEqual(row,{path,public_id});
      assert.equal((await sharp(mediaStorage.assets.get(path)).metadata()).format,'webp');
    }
    const bad=new FormData();
    bad.append('_csrf',token);
    bad.append('images',new Blob(['not a photo'],{type:'image/png'}),'fake.png');
    await admin('/admin/media/upload',{multipart:bad,headers:{Accept:'application/json'},expected:422});
    const large=new FormData();
    large.append('_csrf',token);
    large.append('images',new Blob([Buffer.alloc(5*1024*1024+1)],{type:'image/png'}),'large.png');
    await admin('/admin/media/upload',{multipart:large,headers:{Accept:'application/json'},expected:413});
  });

  await t.test('product draft, preview, publish, price, filters, gallery and hide',async()=>{
    const data={name:'Sản phẩm '+prefix,slug:prefix,sku:prefix,category_id:child,brand_id:brand,price:'120000',
      sale_price:'105000',thumbnail:mediaPaths[0],description:'<p>Chi tiết thử nghiệm.</p>',status:'draft',
      gallery:JSON.stringify([{image_path:mediaPaths[1],alt_text:'Ảnh phụ',sort_order:10}])};
    product=await insert('products',data);
    await admin('/admin/products/'+product,{form:{_csrf:token,...data,
      thumbnail:'https://res.cloudinary.com/foreign/image/upload/v1/givana/unknown.webp'},expected:422});
    await guest('/san-pham/'+prefix,{expected:404});
    assert.match((await admin('/admin/products/'+product+'/preview',{expected:200})).text,/Bản xem trước/);
    for (const change of [{price:'-1'},{sale_price:'120001'},{}]) {
      await admin('/admin/products',{form:{_csrf:token,...data,...change},expected:422});
    }
    await admin('/admin/products/'+product,{form:{_csrf:token,...data,status:'published',is_featured:'1'},expected:303});
    const detail=await guest('/san-pham/'+prefix,{expected:200});
    assert.match(detail.text,/105\.000/);
    assert.match(detail.text,new RegExp(mediaPaths[1]));
    assert.match((await guest('/tim-kiem?q='+prefix,{expected:200})).text,/1 sản phẩm/);
    assert.match((await guest('/danh-muc/'+prefix+'?min=100000&max=110000&brand='+prefix,{expected:200})).text,/1 sản phẩm/);
    await admin('/admin/categories/'+child+'/delete',{form:{_csrf:token},expected:303});
    assert.ok((await pool.execute('SELECT id FROM categories WHERE id=?',[child]))[0].length);
    await admin('/admin/products/'+product,{form:{_csrf:token,...data,status:'hidden'},expected:303});
    await guest('/san-pham/'+prefix,{expected:404});
    await admin('/admin/products/'+product+'/delete',{form:{_csrf:token},expected:303});
    assert.equal((await pool.execute('SELECT id FROM product_images WHERE product_id=?',[product]))[0].length,0);
  });

  await t.test('post publish, update, sanitize, category and delete',async()=>{
    const data={title:'Bài '+prefix,slug:prefix,category_id:postCategory,thumbnail:mediaPaths[0],excerpt:'Tóm tắt',
      content:'<p>Nội dung bài.</p><script type="text/plain">qa-only-marker</script>',status:'draft'};
    post=await insert('posts',data);
    await guest('/bai-viet/'+prefix,{expected:404});
    await admin('/admin/posts/'+post+'/preview',{expected:200});
    await admin('/admin/posts/'+post,{form:{_csrf:token,...data,status:'published',title:'Bài cập nhật '+prefix},expected:303});
    assert.match((await guest('/danh-muc-bai-viet/'+prefix,{expected:200})).text,/Bài cập nhật/);
    const detail=await guest('/bai-viet/'+prefix,{expected:200});
    assert.match(detail.text,/Nội dung bài/);
    assert.doesNotMatch(detail.text,/qa-only-marker/);
    assert.match((await guest('/sitemap.xml',{expected:200})).text,new RegExp('/bai-viet/'+prefix));
    await admin('/admin/posts/'+post+'/delete',{form:{_csrf:token},expected:303});
    await guest('/bai-viet/'+prefix,{expected:404});
  });

  await t.test('banner, collection, video and settings propagate to homepage',async()=>{
    banner=await insert('banners',{title:'Banner '+prefix,image_desktop:mediaPaths[0],image_mobile:mediaPaths[1],
      link:'/san-pham',position:'hero',sort_order:'0',status:'active'});
    assert.match((await guest('/',{expected:200})).text,new RegExp('Banner '+prefix));
    await admin('/admin/banners/'+banner,{form:{_csrf:token,title:'Banner sửa '+prefix,
      image_desktop:mediaPaths[1],position:'hero',sort_order:'0',status:'active'},expected:303});
    assert.match((await guest('/',{expected:200})).text,new RegExp('Banner sửa '+prefix));
    await insert('collections',{title:'Collection '+prefix,image:mediaPaths[0],link:'/san-pham',status:'active'});
    await insert('videos',{title:'Video '+prefix,youtube_url:'https://youtu.be/123456789ab',thumbnail:mediaPaths[0],status:'active'});
    await admin('/admin/videos',{form:{_csrf:token,title:'Invalid',youtube_url:'https://example.test/watch?v=123456789ab'},expected:422});
    settingsChanged=true;
    await admin('/admin/settings',{form:{_csrf:token,...settings,logo:mediaPaths[0],about:'<p>Giới thiệu cập nhật '+prefix+'</p>'},expected:303});
    assert.match((await guest('/gioi-thieu',{expected:200})).text,new RegExp('Giới thiệu cập nhật '+prefix));
    const home=(await guest('/',{expected:200})).text;
    for(const fragment of [mediaPaths[0],'Collection '+prefix,'data-video="123456789ab"']) assert.ok(home.includes(fragment));
    await admin('/admin/banners/'+banner+'/delete',{form:{_csrf:token},expected:303});
    assert.doesNotMatch((await guest('/',{expected:200})).text,new RegExp('Banner sửa '+prefix));
  });

  await t.test('contact invalid, honeypot, successful persistence and status',async()=>{
    const contactToken=csrf(await guest('/lien-he',{expected:200}));
    const form={_csrf:contactToken,full_name:'Khách '+prefix,email:prefix+'-lead@example.test',phone:'0901234567',message:'Nhu cầu tư vấn.'};
    await guest('/lien-he',{form:{...form,email:'invalid'},expected:422});
    await guest('/lien-he',{form:{...form,website:'trap'},expected:303});
    assert.equal((await pool.execute('SELECT id FROM contacts WHERE email=?',[form.email]))[0].length,0);
    const response=await guest('/lien-he',{form,expected:303});
    assert.equal(response.location,'/lien-he?sent=1');
    contactId=(await pool.execute('SELECT id FROM contacts WHERE email=?',[form.email]))[0][0].id;
    owned.contacts.push(contactId);
    assert.match((await admin('/admin/contacts?q='+form.email,{expected:200})).text,new RegExp(prefix));
    await admin('/admin/contacts/'+contactId,{form:{_csrf:token,status:'resolved'},expected:303});
    assert.equal((await pool.execute('SELECT status FROM contacts WHERE id=?',[contactId]))[0][0].status,'resolved');
  });

  await t.test('editor access, account protection, password change, lock, logout',async()=>{
    editorId=await insert('users',{name:'Biên tập '+prefix,email:editorEmail,password,role:'editor',status:'active'});
    const editToken=csrf(await editor('/admin/login',{expected:200}));
    await editor('/admin/login',{form:{_csrf:editToken,email:editorEmail,password},expected:303});
    const editSession=csrf(await editor('/admin',{expected:200}));
    await editor('/admin/products',{expected:200});
    for(const path of ['/admin/users','/admin/settings','/admin/contacts']) await editor(path,{expected:403});
    await editor('/admin/users',{form:{_csrf:editSession,name:'No'},expected:403});
    const adminCount=(await pool.query("SELECT COUNT(*) AS total FROM users WHERE role='admin' AND status='active'"))[0][0].total;
    if(adminCount===1) {
      await admin('/admin/users/'+owner,{form:{_csrf:token,name:'QA',email:adminEmail,role:'editor',status:'active'},expected:422});
    }
    await admin('/admin/users/'+editorId,{form:{_csrf:token,name:'QA editor',email:editorEmail,password:newPassword,role:'editor',status:'active'},expected:303});
    await editor('/admin/products',{expected:303});
    const secondToken=csrf(await editor('/admin/login',{expected:200}));
    await editor('/admin/login',{form:{_csrf:secondToken,email:editorEmail,password},expected:401});
    await editor('/admin/login',{form:{_csrf:secondToken,email:editorEmail,password:newPassword},expected:303});
    await admin('/admin/users/'+editorId,{form:{_csrf:token,name:'QA editor',email:editorEmail,role:'editor',status:'locked'},expected:303});
    await editor('/admin/products',{expected:303});
    await admin('/admin/logout',{expected:404});
    await admin('/admin/logout',{form:{_csrf:token},expected:303});
    await admin('/admin',{expected:303});
  });
});
