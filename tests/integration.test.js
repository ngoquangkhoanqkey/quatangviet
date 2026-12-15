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
  const config=readConfig({...process.env,DB_NAME:dbName,CHECKOUT_SHIPPING_FEE_VND:'25000'});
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
  const owned={orders:[],products:[],posts:[],banners:[],collections:[],videos:[],categories:[],brands:[],post_categories:[],contacts:[],media:[],users:[]};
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
    const home = (await guest('/',{expected:200})).text;
    assert.match(home,/"@type":"WebSite"/);
    assert.match(home,/"@type":"Organization"/);
    assert.match(home,/<meta name="description" content="[^"]+"/);
    const second = (await guest('/san-pham?page=2&utm_source=qa',{expected:200})).text;
    assert.ok(second.includes(`<link rel="canonical" href="${config.origin}/san-pham?page=2">`));
    assert.match(second,/<a href="\/san-pham">Trang trước<\/a>/);
    const first = (await guest('/san-pham/?page=1&sort=standard',{expected:200})).text;
    assert.ok(first.includes(`<link rel="canonical" href="${config.origin}/san-pham">`));
    for (const path of ['/san-pham?sort=priceAsc','/san-pham?brand=givana-selection','/tim-kiem?q=tra']) {
      const html=(await guest(path,{expected:200})).text;
      assert.match(html,/name="robots" content="noindex,follow"/);
      assert.doesNotMatch(html,/rel="canonical"/);
    }
    await guest('/san-pham?page=999',{expected:404});
    await guest('/bai-viet?page=999',{expected:404});
    const robots = (await guest('/robots.txt',{expected:200})).text;
    assert.ok(robots.includes(`Sitemap: ${config.origin}/sitemap.xml`));
    assert.doesNotMatch(robots,/Disallow: \/tim-kiem/);
    const sitemap=(await guest('/sitemap.xml',{expected:200})).text;
    assert.ok(sitemap.includes(`<loc>${config.origin}/san-pham/hop-qua-an-nhien</loc>`));
    assert.match(sitemap,/<image:image><image:loc>/);
    assert.doesNotMatch(sitemap,/\/tim-kiem|\/admin|\/gio-hang/);
    assert.match((await guest('/tim-kiem?q=hat+dieu',{expected:200})).text,/Hạt điều rang mộc/);
    assert.match((await guest('/tim-kiem?q=GV-001',{expected:200})).text,/Hộp quà An Nhiên/);
    assert.match((await guest('/san-pham?min=20&max=1&sort=invalid',{expected:200})).text,/Khoảng giá chưa hợp lệ/);
    assert.match((await guest('/tim-kiem?q='+encodeURIComponent("QA %_ '"),{expected:200})).text,/Không tìm thấy sản phẩm/);
    for(const path of ['/danh-muc/'+prefix,'/san-pham/'+prefix,'/bai-viet/'+prefix,'/thuong-hieu/'+prefix,'/uploads/.env']) {
      assert.match((await guest(path,{expected:404})).text,/<h1>Trang không tồn tại<\/h1>/);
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
    assert.ok(detail.text.includes(`<link rel="canonical" href="${config.origin}/san-pham/${prefix}">`));
    assert.match(detail.text,/<meta name="description" content="Chi tiết thử nghiệm\."/);
    assert.match(detail.text,/"offers":\{"@type":"Offer","price":105000,"priceCurrency":"VND"/);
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
    assert.match(detail.text,/"@type":"Article"/);
    assert.match(detail.text,/"dateModified":"\d{4}-\d{2}-\d{2}T/);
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
    const settingsPage=(await admin('/admin/settings',{expected:200})).text;
    assert.match(settingsPage,/name="theme_primary" type="color"/);
    assert.match(settingsPage,/id="settings-contact-headings"/);
    const branding={...settings,_csrf:token,site_name:'BAL & '+prefix,logo:mediaPaths[0],
      utility_text:'Quà doanh nghiệp '+prefix,theme_primary:'#A51E28',theme_footer:'#ffffff',
      home_meta_title:'Giỏ quà doanh nghiệp',site_description:'Danh mục quà tặng theo dịp.',
      google_site_verification:'qa_verify-'+prefix,
      contact_page_title:'',contact_page_size:'',contact_page_color:'',
      contact_intro_title:'',contact_intro_size:'',contact_intro_color:''};
    await admin('/admin/settings',{form:{...branding,about_title:'',
      about:'<p>Givana giới thiệu những lựa chọn quà tặng và hương vị để sẻ chia.</p>'},expected:303});
    const about=(await guest('/gioi-thieu',{expected:200})).text;
    assert.ok(about.includes('<h1>Giới thiệu BAL &amp; '+prefix+'</h1>'));
    assert.ok(about.includes('<p>BAL &amp; '+prefix+' giới thiệu những lựa chọn'));
    assert.ok(about.includes('--moss:#a51e28'));
    assert.ok(about.includes('--on-footer:#000000'));
    const defaultContact=(await guest('/lien-he',{expected:200})).text;
    assert.ok(defaultContact.includes('<h1>Liên hệ BAL &amp; '+prefix+'</h1>'));
    assert.ok(defaultContact.includes('<h2>Tư vấn quà tặng</h2>'));
    const authoredAbout='<p>Giới thiệu cập nhật '+prefix+' với đối tác Givana.</p>';
    const content={...branding,about_title:'Câu chuyện BAL',about:authoredAbout};
    const contactHeadings={contact_page_title:'Kết nối & hỗ trợ',contact_page_size:'72',contact_page_color:'#A51E28',
      contact_intro_title:'Tư vấn <theo yêu cầu>',contact_intro_size:'40',contact_intro_color:'#283E62'};
    await admin('/admin/settings',{form:{...content,...contactHeadings},expected:303});
    await admin('/admin/settings',{form:{...content,...contactHeadings,contact_page_size:'121',contact_intro_color:'blue'},expected:422});
    const customContact=(await guest('/lien-he',{expected:200})).text;
    assert.match(customContact,/<h1 style="font-size:[^"]*72px[^"]*;color:#a51e28">Kết nối &amp; hỗ trợ<\/h1>/);
    assert.match(customContact,/<h2 style="font-size:[^"]*40px[^"]*;color:#283e62">Tư vấn &lt;theo yêu cầu&gt;<\/h2>/);
    await admin('/admin/settings',{form:{...branding,theme_primary:'red; background:white'},expected:422});
    const customAbout=(await guest('/gioi-thieu',{expected:200})).text;
    assert.ok(customAbout.includes('<h1>Câu chuyện BAL</h1>'));
    assert.ok(customAbout.includes(authoredAbout));
    assert.ok(customAbout.includes('--moss:#a51e28'));
    const home=(await guest('/',{expected:200})).text;
    assert.ok(home.includes('<title>Giỏ quà doanh nghiệp | BAL &amp; '+prefix+'</title>'));
    assert.match(home,/name="description" content="Danh mục quà tặng theo dịp\."/);
    assert.ok(home.includes('name="google-site-verification" content="qa_verify-'+prefix+'"'));
    assert.doesNotMatch((await guest('/san-pham',{expected:200})).text,/name="google-site-verification"/);
    assert.doesNotMatch(home,/Kết nối &amp; hỗ trợ|Tư vấn &lt;theo yêu cầu&gt;/);
    for(const fragment of [mediaPaths[0],'Collection '+prefix,'data-video="123456789ab"','Quà doanh nghiệp '+prefix]) {
      assert.ok(home.includes(fragment));
    }
    await admin('/admin/settings',{form:content,expected:303});
    const resetContact=(await guest('/lien-he',{expected:200})).text;
    assert.ok(resetContact.includes('<h1>Liên hệ BAL &amp; '+prefix+'</h1>'));
    assert.ok(resetContact.includes('<h2>Tư vấn quà tặng</h2>'));
    await admin('/admin/banners/'+banner+'/delete',{form:{_csrf:token},expected:303});
    assert.doesNotMatch((await guest('/',{expected:200})).text,new RegExp('Banner sửa '+prefix));
  });

  await t.test('contact validation, honeypot, persistence and Admin editing',async()=>{
    settingsChanged=true;
    await pool.execute('UPDATE settings SET setting_value=? WHERE setting_key=?',['','contact_form']);
    const contactToken=csrf(await guest('/lien-he',{expected:200}));
    const form={_csrf:contactToken,full_name:'Khách '+prefix,email:prefix+'-lead@example.test',phone:'0901234567',message:'Nhu cầu tư vấn.'};
    await guest('/lien-he',{form:{...form,email:'invalid'},expected:422});
    await guest('/lien-he',{form:{...form,website:'trap'},expected:303});
    assert.equal((await pool.execute('SELECT id FROM contacts WHERE email=?',[form.email]))[0].length,0);
    const response=await guest('/lien-he',{form,expected:303});
    assert.equal(response.location,'/lien-he?sent=1');
    contactId=(await pool.execute('SELECT id FROM contacts WHERE email=?',[form.email]))[0][0].id;
    owned.contacts.push(contactId);
    const inbox=(await admin('/admin/contacts?q='+form.email,{expected:200})).text;
    assert.match(inbox,new RegExp(prefix));
    assert.match(inbox,/href="\/admin\/contacts\/form"/);
    const path='/admin/contacts/'+contactId;
    const edit={company_name:'Công ty '+prefix,full_name:'Khách sửa '+prefix,phone:'0909876543',
      email:prefix+'-edited@example.test',message:'Nội dung sửa',created_at:'2026-12-08T09:10:42',status:'processing'};
    const invalid=await admin(path,{form:{_csrf:token,...edit,created_at:'2026-02-30T10:00'},expected:422});
    assert.match(invalid.text,/Nhập ngày giờ gửi hợp lệ/);
    assert.match(invalid.text,/Nội dung sửa/);
    const [[original]]=await pool.execute('SELECT email,status FROM contacts WHERE id=?',[contactId]);
    assert.deepEqual(original,{email:form.email,status:'new'});
    await admin(path,{form:{_csrf:token,...edit},expected:303});
    const [[saved]]=await pool.execute(`SELECT company_name,full_name,phone,email,message,status,
      DATE_FORMAT(created_at,'%Y-%m-%d %H:%i:%s') AS created_at FROM contacts WHERE id=?`,[contactId]);
    assert.deepEqual(saved,{...edit,created_at:'2026-12-08 02:10:42'});
    assert.match((await admin(path,{expected:200})).text,/value="2026-12-08T09:10:42"/);
    await admin(path,{form:{_csrf:token,status:'resolved'},expected:303});
    const [[resolved]]=await pool.execute('SELECT email,status FROM contacts WHERE id=?',[contactId]);
    assert.deepEqual(resolved,{email:edit.email,status:'resolved'});
  });

  await t.test('contact form configuration applies to both pages and public submissions',async()=>{
    const path='/admin/contacts/form';
    assert.match((await admin(path,{expected:200})).text,/Cấu hình biểu mẫu liên hệ/);
    const settingsForm=(fields)=>Object.fromEntries(fields.flatMap(([name,label,mode,order,placeholder=''])=>[
      [name+'_label',label],[name+'_mode',mode],[name+'_order',order],[name+'_placeholder',placeholder]
    ]));
    const fields=[['company_name','Đơn vị & đối tác','required','1','Tên doanh nghiệp của bạn'],
      ['full_name','Họ và tên','hidden','2'],['phone','Điện thoại','hidden','3'],
      ['email','Email nhận phản hồi','optional','4'],['message','Yêu cầu tư vấn','optional','2']];
    const custom=settingsForm(fields);
    await admin(path,{form:custom,expected:403});
    await admin(path,{form:{_csrf:token,...custom},expected:303});
    const hidden=settingsForm(fields.map(([name,label,,order])=>[name,label,'hidden',order]));
    assert.match((await admin(path,{form:{_csrf:token,...hidden},expected:422})).text,/Hiển thị ít nhất một trường/);
    assert.match((await admin(path,{expected:200})).text,/Đơn vị &amp; đối tác/);
    const contactToken=csrf(await guest('/lien-he',{expected:200}));
    for (const url of ['/','/lien-he']) {
      const html=(await guest(url,{expected:200})).text;
      assert.match(html,/Đơn vị &amp; đối tác \*/);
      assert.match(html,/placeholder="Tên doanh nghiệp của bạn"/);
      assert.doesNotMatch(html,/id="contact-(full_name|phone)"/);
      assert.ok(html.indexOf('id="contact-message"') < html.indexOf('id="contact-email"'));
      assert.doesNotMatch(html,/id="contact-(message|email)"[^>]*\brequired\b/);
    }
    assert.match((await guest('/lien-he',{form:{_csrf:contactToken},expected:422})).text,/Đơn vị &amp; đối tác là trường bắt buộc/);
    const company='Đơn vị '+prefix;
    await guest('/lien-he',{form:{_csrf:contactToken,company_name:company,full_name:'Trường đã ẩn',phone:'bad'},expected:303});
    const [[saved]]=await pool.execute('SELECT id,full_name,email,phone,message FROM contacts WHERE company_name=?',[company]);
    assert.ok(saved);
    owned.contacts.push(saved.id);
    assert.deepEqual(saved,{id:saved.id,full_name:'',email:'',phone:'',message:''});
    assert.match((await admin('/admin/contacts',{expected:200})).text,new RegExp('Liên hệ #'+saved.id));
    await admin('/admin/contacts/'+saved.id,{form:{_csrf:token,full_name:'',phone:'',email:'',message:'',status:'resolved'},expected:303});
    assert.match((await admin('/admin/contacts/'+contactId,{expected:200})).text,new RegExp(prefix+'-edited@example.test'));
  });

  await t.test('cart, COD checkout, idempotent TiDB orders and Admin fulfillment',async()=>{
    const shopper=client(origin);
    const fixture=async (suffix,price,sale)=>{
      const sku=prefix+suffix;
      const [result]=await pool.execute("INSERT INTO products (category_id,sku,name,name_search,slug,description,price,sale_price,status) " +
        "VALUES (?,?,?,?,?,'',?,?,'published')",[category,sku,sku,sku,sku,price,sale]);
      owned.products.push(result.insertId);
      return result.insertId;
    };
    const orderProduct=await fixture('-cod',120000,105000);
    const removable=await fixture('-removable',70000,null);
    const contactOnly=await fixture('-contact',null,null);
    await shopper('/thanh-toan',{expected:303});
    const detail=await shopper('/san-pham/'+prefix+'-cod',{expected:200});
    const cartToken=csrf(detail);
    assert.match(detail.text,/Thêm vào giỏ/);
    const contactDetail=await shopper('/san-pham/'+prefix+'-contact',{expected:200});
    assert.ok(!contactDetail.text.includes('id="purchase-quantity"'),'Contact pricing has no purchase form for that product');
    await shopper('/gio-hang/them',{form:{product_id:orderProduct,quantity:'2'},expected:403});
    const change=(action,productId,quantity='1',expected=303)=>shopper('/gio-hang/'+action,
      {form:{_csrf:cartToken,product_id:productId,quantity},expected});
    await change('them',orderProduct,'100',422);
    assert.match((await change('them',contactOnly)).location,/state=unavailable$/);
    await change('them',orderProduct,'2');
    await change('cap-nhat',orderProduct,'3');
    await change('them',removable);
    await pool.execute("UPDATE products SET status='hidden' WHERE id=?",[removable]);
    assert.match((await shopper('/gio-hang',{expected:200})).text,/Vui lòng xóa khỏi giỏ/);
    assert.match((await shopper('/thanh-toan',{expected:303})).location,/state=review$/);
    await change('xoa',removable);

    const readKey=page=>page.text.match(/name="checkout_key" value="([a-f0-9-]+)"/)?.[1];
    const preview=await shopper('/thanh-toan',{expected:200});
    const firstKey=readKey(preview);
    assert.ok(firstKey);
    assert.match(preview.text,/340\.000/);
    const customer={_csrf:cartToken,checkout_key:firstKey,full_name:'Khách '+prefix,phone:'0901234567',
      shipping_address:'123 Đường thử nghiệm, Thành phố Hồ Chí Minh',email:prefix+'-order@example.test',total:'1'};
    await shopper('/thanh-toan',{form:{...customer,phone:'invalid'},expected:422});
    await pool.execute('UPDATE products SET sale_price=? WHERE id=?',[115000,orderProduct]);
    const requote=await shopper('/thanh-toan',{form:customer,expected:409});
    assert.match(requote.text,/Giá hoặc sản phẩm đã thay đổi/);
    const key=readKey(requote);
    assert.ok(key && key!==firstKey);
    const form={...customer,checkout_key:key};
    const place=()=>shopper('/thanh-toan',{form,expected:303});
    const [placed,repeated]=await Promise.all([place(),place()]);
    const [stored]=await pool.execute('SELECT id,subtotal,shipping_fee,total,status,payment_status FROM orders WHERE checkout_key=?',[key]);
    owned.orders.push(...stored.map(order=>order.id));
    assert.equal(stored.length,1);
    const [order]=stored;
    assert.equal(placed.location,repeated.location);
    assert.equal((await place()).location,placed.location);
    assert.deepEqual({ subtotal:Number(order.subtotal),shipping:order.shipping_fee,total:Number(order.total),
      status:order.status,payment:order.payment_status },
    { subtotal:345000,shipping:25000,total:370000,status:'pending',payment:'unpaid' });
    assert.match((await shopper(placed.location,{expected:200})).text,/Đã đặt hàng/);
    await guest(placed.location,{expected:404});
    assert.match((await shopper('/gio-hang',{expected:200})).text,/đang trống/);

    const adminPath='/admin/orders/'+order.id;
    await guest(adminPath,{expected:303});
    assert.match((await admin('/admin/orders?status=pending&q='+encodeURIComponent(prefix),{expected:200})).text,/GV-/);
    assert.match((await admin(adminPath,{expected:200})).text,new RegExp(prefix+'-cod'));
    const setStatus=(from,status,expected)=>admin(adminPath+'/status',{form:{_csrf:token,from,status},expected});
    await setStatus('pending','completed',422);
    await setStatus('pending','confirmed',303);
    await setStatus('pending','cancelled',303);
    assert.match((await admin(adminPath,{expected:200})).text,/Đơn hàng đã được cập nhật/);
    await setStatus('confirmed','shipping',303);
    await setStatus('shipping','completed',303);
    assert.match((await admin(adminPath,{expected:200})).text,/Đã thu tiền/);
    const [[saved]]=await pool.execute('SELECT status,payment_status FROM orders WHERE id=?',[order.id]);
    assert.deepEqual(saved,{status:'completed',payment_status:'paid'});
    await admin('/admin/products/'+orderProduct+'/delete',{form:{_csrf:token},expected:303});
    const [[line]]=await pool.execute('SELECT product_id,sku,unit_price,quantity FROM order_items WHERE order_id=?',[order.id]);
    assert.deepEqual(line,{product_id:null,sku:prefix+'-cod',unit_price:115000,quantity:3});
    assert.match((await admin(adminPath,{expected:200})).text,new RegExp(prefix+'-cod'));
  });

  await t.test('editor access, account protection, password change, lock, logout',async()=>{
    editorId=await insert('users',{name:'Biên tập '+prefix,email:editorEmail,password,role:'editor',status:'active'});
    const editToken=csrf(await editor('/admin/login',{expected:200}));
    await editor('/admin/login',{form:{_csrf:editToken,email:editorEmail,password},expected:303});
    const editSession=csrf(await editor('/admin',{expected:200}));
    await editor('/admin/products',{expected:200});
    for(const path of ['/admin/users','/admin/settings','/admin/contacts','/admin/contacts/form','/admin/orders']) await editor(path,{expected:403});
    await editor('/admin/contacts/form',{form:{_csrf:editSession},expected:403});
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
