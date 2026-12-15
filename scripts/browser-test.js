import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';
import sharp from 'sharp';
import { createApp } from '../src/app.js';
import { readConfig, testDatabaseName } from '../src/config/env.js';
import { createPool } from '../src/config/db.js';
import { hashPassword } from '../src/services/password.js';
import { createMediaFixture } from '../tests/media-fixture.js';

const testDb=testDatabaseName();
const config=readConfig({...process.env,DB_NAME:testDb});
const pool=createPool(config);
const prefix='browser-'+randomBytes(5).toString('hex');
const email=prefix+'@example.test';
const password=randomBytes(18).toString('hex');
const mediaStorage=createMediaFixture();
const server=createApp(config,pool,{mediaStorage}).listen(0,'127.0.0.1');
await new Promise(resolve=>server.once('listening',resolve));
const origin='http://127.0.0.1:'+server.address().port;
const output='screenshots';
await mkdir(output,{recursive:true});
const failures=[];
const links=new Set();
const stamp=path=>origin+path;
let browser,adminId;
let productId,orderCode;
const sizes=[[1920,1080],[1440,900],[1280,800],[1024,768],[768,1024],[390,844],[360,800]];
const paths=['/','/san-pham','/danh-muc/qua-tang','/san-pham/hop-qua-an-nhien','/bai-viet',
  '/bai-viet/chon-qua-theo-nguoi-nhan','/tim-kiem?q=tra','/gioi-thieu','/lien-he'];
const record=(key,error)=>failures.push(key+' '+error);
function watch(page,key) {
  page.on('pageerror',error=>record(key,error.message));
  page.on('console',message=>{if(message.type()==='error') record(key,message.text());});
  page.on('response',response=>{if(response.status()>=400) record(key,response.status()+' '+response.url());});
}
async function open(page,path) {
  const response=await page.goto(stamp(path),{waitUntil:'load',timeout:30000});
  assert.equal(response?.status(),200,path);
}
async function layout(page,width) {
  const measure=await page.evaluate(async()=>{
    const imgs=[...document.querySelectorAll('img[src]')];
    for(const img of imgs) if(img.loading==='lazy') img.loading='eager';
    await Promise.race([Promise.allSettled(imgs.map(img=>img.decode())),new Promise(resolve=>setTimeout(resolve,7000))]);
    await document.fonts.ready;
    return {inner:innerWidth,document:document.documentElement.scrollWidth,
      broken:imgs.filter(img=>!img.naturalWidth).map(img=>img.getAttribute('src')),
      headings:document.querySelectorAll('h1').length,
      links:[...document.querySelectorAll('a[href^="/"]')].map(link=>link.getAttribute('href'))};
  });
  assert.equal(measure.inner,width,'viewport width');
  assert.ok(measure.document<=width,'horizontal overflow '+JSON.stringify(measure));
  assert.deepEqual(measure.broken,[],'broken image');
  assert.equal(measure.headings,1,'one main heading');
  for(const link of measure.links) {
    if(!link.startsWith('/admin') && link!=='/thanh-toan' && !link.startsWith('/dat-hang/')) links.add(link);
  }
}
async function viewport([width,height]) {
  const label=width+'x'+height;
  const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,isMobile:width<=600,hasTouch:width<=768,
    locale:'vi-VN',timezoneId:'Asia/Ho_Chi_Minh',reducedMotion:'reduce'});
  const page=await context.newPage();
  watch(page,label);
  try {
    for(const path of paths) {
      await open(page,path);
      await layout(page,width);
      if (path==='/bai-viet') {
        const card=page.locator('.article-card').first();
        const title=await card.getByRole('heading',{level:3}).innerText();
        assert.equal(await card.getByRole('link').count(),1);
        assert.equal(await card.getByRole('link',{name:title,exact:true}).count(),1);
      }
      if(path==='/') {
        const name=width===1440?'final-desktop.png':width===390?'final-mobile.png':'givana-home-'+label+'.png';
        const scrollHeight=await page.evaluate(()=>document.documentElement.scrollHeight);
        await page.screenshot({path:join(output,name),fullPage:true,clip:{x:0,y:0,width,height:scrollHeight}});
        const hero=page.locator('[data-hero]');
        if(await hero.count()) {
          const current=await hero.evaluate(el=>el.swiper.realIndex);
          await page.getByRole('button',{name:'Slide sau'}).click();
          assert.notEqual(await hero.evaluate(el=>el.swiper.realIndex),current);
          await page.getByRole('button',{name:'Slide trước'}).click();
          assert.equal(await hero.evaluate(el=>el.swiper.realIndex),current);
          await page.getByRole('button',{name:'Chạy tự động'}).click();
          await page.getByRole('button',{name:'Tạm dừng tự động chuyển'}).click();
        }
        if(width<=860) {
          await page.getByRole('button',{name:'Mở menu'}).click();
          await page.locator('.nav-dropdown summary').click();
          await page.getByRole('link',{name:'Hộp quà tuyển chọn'}).first().waitFor({state:'visible'});
          await page.keyboard.press('Escape');
          assert.equal(await page.getByRole('button',{name:'Mở menu'}).getAttribute('aria-expanded'),'false');
          assert.equal(await page.evaluate(()=>document.activeElement.getAttribute('data-menu-toggle')),'');
        } else {
          await page.locator('.nav-dropdown summary').focus();
          await page.keyboard.press('Enter');
          assert.equal(await page.locator('.nav-dropdown').getAttribute('open'),'');
          await page.keyboard.press('Escape');
          assert.equal(await page.locator('.nav-dropdown').getAttribute('open'),null);
        }
      }
      if(path==='/san-pham/hop-qua-an-nhien') {
        const thumbnails=page.locator('[data-thumb]');
        assert.ok(await thumbnails.count()>1);
        const selectedImage=await thumbnails.nth(1).getAttribute('data-thumb');
        await thumbnails.nth(1).click();
        await page.waitForFunction(src=>document.querySelector('[data-main-image]')?.getAttribute('src')===src,selectedImage);
        assert.equal(await thumbnails.nth(1).getAttribute('aria-pressed'),'true');
        assert.equal(await page.locator('.gallery-outgoing-image').count(),0);
        await page.getByRole('button',{name:'Phóng to ảnh sản phẩm'}).click();
        assert.equal(await page.locator('dialog').evaluate(el=>el.open),true);
        assert.equal(await page.locator('dialog img').getAttribute('src'),new URL(selectedImage,origin).href);
        await page.keyboard.press('Escape');
      }
    }
    console.log('PASS storefront',label,paths.length+' routes');
  } catch(error) { record(label,error.message); }
  finally { await context.close(); }
}

try {
  browser=await chromium.launch({channel:process.env.GIVANA_BROWSER_CHANNEL || undefined,args:['--disable-quic']});
  const [result]=await pool.execute("INSERT INTO users (name,email,password_hash,role,status) VALUES (?,?,?,'admin','active')",
    ['Kiểm thử Givana',email,await hashPassword(password)]);
  adminId=result.insertId;
  const db=(await pool.query('SELECT VERSION() AS version,DATABASE() AS name'))[0][0];
  console.log('Test database',db.name,db.version,'browser',browser.version());
  await Promise.all([sizes.filter((_,i)=>i%2===0),sizes.filter((_,i)=>i%2===1)]
    .map(async list=>{for(const size of list) await viewport(size);}));

  const context=await browser.newContext({viewport:{width:1440,height:900},locale:'vi-VN'});
  await context.route(mediaStorage.origin+'/**',async route=>{
    const body=mediaStorage.assets.get(route.request().url());
    if (body) await route.fulfill({contentType:'image/webp',body});
    else await route.fulfill({status:404});
  });
  const page=await context.newPage();
  watch(page,'Admin');
  await open(page,'/admin/login');
  await page.getByLabel('Email').fill(email);
  await page.locator('input[name=password]').fill(password);
  await page.getByRole('button',{name:'Đăng nhập'}).click();
  await page.waitForURL('**/admin');
  assert.match(await page.title(),/Tổng quan/);
  await page.screenshot({path:join(output,'final-admin.png'),fullPage:true});
  for(const path of ['/admin/products','/admin/categories','/admin/brands','/admin/posts','/admin/post-categories',
    '/admin/banners','/admin/collections','/admin/videos','/admin/media','/admin/settings','/admin/contacts','/admin/users','/admin/orders']) {
    await open(page,path);
    await layout(page,1440);
  }
  const shopper=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,locale:'vi-VN'});
  try {
    const shop=await shopper.newPage();
    watch(shop,'Checkout');
    await open(shop,'/san-pham/hop-qua-an-nhien');
    await shop.getByLabel('Số lượng',{exact:true}).fill('2');
    await shop.locator('.product-summary').getByRole('button',{name:'Thêm vào giỏ'}).click();
    await shop.waitForURL('**/gio-hang?state=added');
    await layout(shop,390);
    await shop.getByRole('link',{name:'Tiến hành thanh toán'}).click();
    await shop.waitForURL('**/thanh-toan');
    await layout(shop,390);
    await shop.getByLabel('Họ và tên').fill('Khách '+prefix);
    await shop.getByLabel('Điện thoại').fill('0901234567');
    await shop.getByLabel('Địa chỉ giao hàng').fill('123 Đường thử nghiệm, Thành phố Hồ Chí Minh');
    await shop.getByRole('button',{name:'Xác nhận đặt hàng'}).click();
    await shop.waitForURL('**/dat-hang/GV-*');
    orderCode=new URL(shop.url()).pathname.split('/').at(-1);
    await layout(shop,390);
    await shop.getByRole('heading',{name:'Đã đặt hàng'}).waitFor();
    await open(page,'/admin/orders?q='+orderCode);
    await page.getByRole('link',{name:orderCode,exact:true}).click();
    await page.waitForURL('**/admin/orders/*');
    await page.getByRole('heading',{name:'Sản phẩm đã đặt'}).waitFor();
    await page.getByRole('link',{name:'Hộp quà An Nhiên',exact:true}).waitFor();
    await layout(page,1440);
    console.log('PASS mobile cart, COD checkout and desktop Admin order detail');
  } finally {
    await shopper.close();
  }
  await open(page,'/admin/products/new');
  await page.getByLabel('Tên sản phẩm').fill('Kiểm thử '+prefix);
  await page.getByLabel('Mã SKU').fill(prefix);
  await page.locator('#field-category_id').selectOption({label:'Quà tặng'});
  await page.getByLabel('Giá (VND)').fill('150000');
  await page.locator('.ql-editor').first().fill('Mô tả từ Quill.');
  const png=await sharp({create:{width:60,height:60,channels:3,background:'#677e51'}}).png().toBuffer();
  const fileChooser=page.waitForEvent('filechooser');
  await page.getByRole('button',{name:'Tải ảnh',exact:true}).first().click();
  await (await fileChooser).setFiles({name:prefix+'.png',mimeType:'image/png',buffer:png});
  await page.getByText('Đã tải ảnh lên.',{exact:true}).waitFor();
  const uploaded=await page.locator('#field-thumbnail').inputValue();
  const [[media]]=await pool.execute('SELECT public_id FROM media WHERE path=?',[uploaded]);
  assert.ok(media?.public_id.startsWith('givana/'));
  await page.locator('#field-status').selectOption('published');
  await page.getByRole('button',{name:'Lưu thay đổi'}).click();
  await page.waitForURL('**/admin/products/*/edit');
  productId=Number(new URL(page.url()).pathname.split('/').at(-2));
  await open(page,'/san-pham/kiem-thu-'+prefix);
  await layout(page,1440);
  assert.match(await page.locator('h1').innerText(),new RegExp(prefix));
  assert.match(await page.locator('.rich').innerText(),/Mô tả từ Quill/);
  await page.setViewportSize({width:390,height:844});
  await open(page,'/admin');
  await layout(page,390);
  await page.getByRole('button',{name:'Mở hoặc đóng menu quản trị'}).click();
  await page.locator('.app-sidebar a[href="/admin/products"]').waitFor({state:'visible'});
  await page.keyboard.press('Escape');
  await page.waitForFunction(()=>!document.body.classList.contains('sidebar-open'));
  await page.getByRole('button',{name:'Đăng xuất'}).click();
  await page.waitForURL('**/admin/login');
  console.log('PASS Admin browser, rich text, upload, publish and mobile menu');
  await context.close();

  for(const link of links) {
    const response=await fetch(stamp(link),{redirect:'manual'});
    if(!response.ok) record('link',response.status+' '+link);
    await response.body?.cancel();
  }
  console.log('Checked',links.size,'unique internal links');
} catch(error) {
  record('browser',error.stack||error.message);
} finally {
  await browser?.close();
  await new Promise(resolve=>server.close(resolve));
  try {
    if (orderCode) await pool.execute('DELETE FROM orders WHERE code=?',[orderCode]);
    if (productId) await pool.execute('DELETE FROM products WHERE id=?',[productId]);
    await pool.execute('DELETE FROM products WHERE sku=?',[prefix]);
    for(const path of mediaStorage.assets.keys()) await pool.execute('DELETE FROM media WHERE path=?',[path]);
    if (adminId) await pool.execute('DELETE FROM users WHERE id=?',[adminId]);
  } finally {
    await pool.end();
  }
}
if (failures.length) {
  for (const failure of failures) console.error('FAIL',failure);
  process.exitCode=1;
}
