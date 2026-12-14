import { HttpError, notFound, pageNumber, rowId } from '../../utils/http.js';
import { cloudinaryImage, foldVietnamese, mediaLabel, stringValue } from '../../utils/text.js';
import { formToken } from '../../middlewares/security.js';
import { contactDateLimits, contactFields, contactFieldModes, contactFormKey, contactLabelMax, contactOrderMax, contactPlaceholderMax,
  contactStatus, isEmail, readContactForm, validateContactEdit, validateContactForm } from '../../validators/contact.js';
import { resources, settingFields, validateFields, validateGallery, datetimeDisplay } from '../../validators/resources.js';
import { hashPassword, verifyPassword } from '../../services/password.js';
import { uploadImages } from '../../services/uploads.js';
import { cleanHtml } from '../../services/html.js';

const limit = 20;

function resourceFor(req) {
  const key = req.params.resource;
  if (!Object.hasOwn(resources,key)) throw notFound();
  if (key === 'users' && req.admin.role !== 'admin') throw new HttpError(403,'Chỉ quản trị viên có quyền quản lý tài khoản.');
  return { key, resource:resources[key] };
}

function dbMessage(error) {
  switch (error.code) {
    case 'ER_DUP_ENTRY': return 'Đường dẫn, SKU hoặc email đã được sử dụng.';
    case 'ER_NO_REFERENCED_ROW_2': return 'Danh mục hoặc thương hiệu đã chọn không còn tồn tại.';
    case 'ER_ROW_IS_REFERENCED_2': return 'Mục này đang được sử dụng. Hãy gỡ các liên kết trước.';
    default: return null;
  }
}

function queryState(req, statuses, fields) {
  const page = pageNumber(req.query.page);
  const search = stringValue(req.query.q).slice(0,100);
  const status = Object.hasOwn(statuses,req.query.status) ? req.query.status : '';
  const pageLink = n => req.baseUrl + req.path + '?' + new URLSearchParams({q:search,status,page:n});
  return {page, search, status, statuses, pageLink, fields, limit, offset:(page-1)*limit};
}

export function adminController(model, config, mediaStorage) {
  async function allMediaRegistered(fields, values, gallery = []) {
    const paths = gallery.map(image=>image.image_path);
    for (const field of fields) {
      if (!values[field.name]) continue;
      if (field.type==='media') paths.push(values[field.name]);
      if (field.type==='rich') cleanHtml(values[field.name], path=>paths.push(path));
    }
    const uploads = [...new Set(paths.filter(path=>path.startsWith('/uploads/') || cloudinaryImage(path)))];
    if (!uploads.length) return true;
    const records = await model.rows('SELECT path FROM media WHERE path IN (' +
      uploads.map(()=>'?').join(',') + ')',uploads);
    const registered = new Set(records.map(asset=>asset.path));
    return uploads.every(path=>registered.has(path));
  }
  function view(req,res,template,data) {
    const flash = req.session.flash || null;
    if (req.session.flash) delete req.session.flash;
    res.render('admin/' + template,{ csrf:formToken(req), flash, ...data });
  }

  async function authenticate(req,res,next) {
    const session = req.session.admin;
    const admin = session && await model.userById(session.id);
    if (admin && admin.password_hash.slice(-24) === session.stamp) {
      req.admin = { id:admin.id,name:admin.name,role:admin.role };
      res.locals.admin = req.admin;
      return next();
    }
    if (session) delete req.session.admin;
    res.redirect(303,'/admin/login');
  }

  function adminOnly(req,res,next) {
    if (req.admin.role !== 'admin') throw new HttpError(403,'Nội dung dành cho quản trị viên.');
    next();
  }

  function login(req,res) {
    if (req.session.admin) return res.redirect(303,'/admin');
    view(req,res,'login',{title:'Đăng nhập quản trị',email:'',errors:{}});
  }

  async function loginSubmit(req,res) {
    const email = stringValue(req.body.email).toLowerCase();
    const password = typeof req.body.password === 'string' ? req.body.password : '';
    const user = isEmail(email) ? await model.userByEmail(email) : undefined;
    const accepted = await verifyPassword(password,user?.password_hash);
    if (!accepted || user.status !== 'active') {
      return view(req,res.status(401),'login',{title:'Đăng nhập quản trị',email,
        errors:{general:'Email hoặc mật khẩu không hợp lệ.'}});
    }
    await new Promise((resolve,reject)=>req.session.regenerate(error=>error?reject(error):resolve()));
    req.session.admin = {id:user.id,stamp:user.password_hash.slice(-24)};
    await new Promise((resolve,reject)=>req.session.save(error=>error?reject(error):resolve()));
    res.redirect(303,'/admin');
  }

  async function logout(req,res) {
    await new Promise((resolve,reject)=>req.session.destroy(error=>error?reject(error):resolve()));
    res.clearCookie('givana.sid',{path:'/',httpOnly:true,sameSite:'lax',secure:config.production});
    res.redirect(303,'/admin/login');
  }

  async function dashboard(req,res) {
    view(req,res,'dashboard',{title:'Tổng quan', ...await model.dashboard()});
  }

  async function listing(req,res) {
    const {key,resource} = resourceFor(req);
    const statuses = resource.fields.find(field=>field.name==='status').choices;
    const state = queryState(req,statuses,[resource.titleField,...(key==='users'?['email']:key==='products'?['sku']:[])]);
    const result = await model.list(resource.table,state);
    view(req,res,'listing',{title:resource.label,key,resource,...state,...result,pages:Math.ceil(result.total/limit)});
  }

  async function fieldView(req,res,{ key, resource, id, values, errors = {}, gallery = [] }) {
    const options = await model.lookup(resource.fields.flatMap(field =>
      field.type === 'media' ? ['media'] : field.type === 'relation' ? [field.options] : []).concat(key==='products'?['media']:[]));
    if (id && key==='categories') options.categories = options.categories.filter(item=>item.value!==id);
    values = { ...values };
    for (const field of resource.fields.filter(field=>field.type==='rich')) {
      values[field.name] = cleanHtml(values[field.name] || '');
    }
    view(req,res,'form',{title:(id?'Sửa ':'Thêm ') + resource.label.toLowerCase(),
      action:'/admin/' + key + (id?'/' + id:''), key, resource, id, options, values, errors, gallery });
  }

  async function editor(req,res) {
    const { key,resource } = resourceFor(req);
    const id = req.params.id ? rowId(req.params.id) : null;
    const values = id ? await model.get(resource.table,id) : {};
    if (key==='posts') values.published_at = datetimeDisplay(values.published_at);
    const gallery = id && key==='products' ? await model.gallery(id) : [];
    return fieldView(req,res,{key,resource,id,values,gallery});
  }

  async function save(req,res) {
    const { key,resource } = resourceFor(req);
    const id = req.params.id ? rowId(req.params.id) : null;
    const existing = id ? await model.get(resource.table,id) : null;
    const { values, raw, errors } = validateFields(resource.fields,req.body,{creating:!id,titleField:resource.titleField});
    let gallery = [];
    if (key==='products') {
      try { gallery = validateGallery(req.body.gallery); } catch (error) { errors.gallery = error.message; }
    }
    if (Object.keys(errors).length) return fieldView(req,res.status(422),{key,resource,id,values:raw,errors,gallery});
    if (key==='products') values.name_search = foldVietnamese(values.name) || values.name;
    if (key==='users') {
      if (values.password) values.password_hash = await hashPassword(values.password);
      delete values.password;
    }
    if (key==='posts') {
      if (!id) values.author_id = req.admin.id;
      if (!values.published_at && values.status==='published') {
        values.published_at= new Date().toISOString().slice(0,19).replace('T',' ');
      }
    }
    if (!await allMediaRegistered(resource.fields,values,gallery)) {
      return fieldView(req,res.status(422),{key,resource,id,values:raw,gallery,errors:{general:'Chọn ảnh từ thư viện Givana.'}});
    }
    try {
      const itemId = await model.transaction(async db=>{
        if (key==='categories' && !await model.guardParent(id,values.parent_id,db)) {
          throw new HttpError(422,'Danh mục cha không hợp lệ hoặc tạo vòng lặp.');
        }
        if (key==='users' && !await model.guardAdmin(existing,values,db)) {
          throw new HttpError(422,'Cần giữ ít nhất một quản trị viên đang hoạt động.');
        }
        if (id) await model.update(resource.table,id,values,db);
        const savedId = id ?? await model.add(resource.table,values,db);
        if (key==='products') await model.setGallery(savedId,gallery,db);
        return savedId;
      });
      req.session.flash = { type:'success',text:'Đã lưu thay đổi.' };
      res.redirect(303,'/admin/' + key + '/' + itemId + '/edit');
    } catch (error) {
      const message = dbMessage(error) || (error.status===422 ? error.message : null);
      if (!message) throw error;
      return fieldView(req,res.status(422),{key,resource,id,values:raw,gallery,errors:{general:message}});
    }
  }

  async function remove(req,res) {
    const { key,resource } = resourceFor(req);
    if (key==='users') throw new HttpError(405,'Dùng chức năng khóa tài khoản.');
    try {
      await model.remove(resource.table,rowId(req.params.id));
      req.session.flash = { type:'success',text:'Đã xóa mục.' };
    } catch (error) {
      const message = dbMessage(error);
      if (!message) throw error;
      req.session.flash = { type:'danger',text:message };
    }
    res.redirect(303,'/admin/' + key);
  }

  async function contacts(req,res) {
    const state = queryState(req,contactStatus,['full_name','email','phone']);
    const result = await model.list('contacts',state);
    view(req,res,'contacts',{title:'Liên hệ',...state,...result,pages:Math.ceil(result.total/limit)});
  }

  async function contact(req,res,override) {
    const item = await model.get('contacts',rowId(req.params.id));
    const values = {...item,created_at:datetimeDisplay(item.created_at,true),...override?.raw};
    view(req,res,'contact',{title:'Chi tiết liên hệ',item,values,errors:override?.errors ?? {},
      contactDateLimits,contactFields,contactStatus});
  }

  async function contactSave(req,res) {
    const id = rowId(req.params.id);
    const result = validateContactEdit(req.body);
    if (Object.keys(result.errors).length) return contact(req,res.status(422),result);
    await model.update('contacts',id,result.values);
    req.session.flash = { type:'success',text:'Đã cập nhật liên hệ.' };
    res.redirect(303,'/admin/contacts/' + id);
  }

  async function contactForm(req,res,override) {
    const values = override?.values ?? readContactForm((await model.settingValues())[contactFormKey]);
    view(req,res,'contact-form',{title:'Cấu hình biểu mẫu liên hệ',values,errors:override?.errors ?? {},
      contactFields,contactFieldModes,contactLabelMax,contactPlaceholderMax,contactOrderMax});
  }

  async function contactFormSave(req,res) {
    const result = validateContactForm(req.body);
    if (Object.keys(result.errors).length) return contactForm(req,res.status(422),result);
    await model.saveSettings({[contactFormKey]:JSON.stringify(result.values)});
    req.session.flash = { type:'success',text:'Đã cập nhật biểu mẫu liên hệ.' };
    res.redirect(303,'/admin/contacts/form');
  }

  async function settings(req,res,override) {
    const values = { ...(override?.values || await model.settingValues()) };
    for (const field of settingFields.filter(field=>field.type==='rich')) {
      values[field.name] = cleanHtml(values[field.name] || '');
    }
    view(req,res,'form',{title:'Cấu hình website',action:'/admin/settings',key:'settings',
      resource:{fields:settingFields}, options:await model.lookup(['media']), id:null,
      values, errors:override?.errors || {}, gallery:[]});
  }

  async function settingsSave(req,res) {
    const result = validateFields(settingFields,req.body);
    if (Object.keys(result.errors).length) return settings(req,res.status(422),{values:result.raw,errors:result.errors});
    if (!await allMediaRegistered(settingFields,result.values)) {
      return settings(req,res.status(422),{values:result.raw,errors:{general:'Chọn ảnh từ thư viện Givana.'}});
    }
    await model.saveSettings(result.values);
    req.session.flash = { type:'success',text:'Đã cập nhật cấu hình.' };
    res.redirect(303,'/admin/settings');
  }

  async function media(req,res) {
    const state = queryState(req,{},['public_id','path']);
    const result = await model.list('media',state);
    view(req,res,'media',{title:'Thư viện ảnh',...state,...result,mediaLabel,pages:Math.ceil(result.total/limit)});
  }

  async function upload(req,res) {
    const json = req.headers.accept?.includes('application/json');
    try {
      const files = await uploadImages(model,req.files,mediaStorage);
      if (json) return res.status(201).json({files});
      req.session.flash = {type:'success',text:`Đã tải lên ${files.length} ảnh.`};
    } catch (error) {
      if (!error.status) throw error;
      if (json) return res.status(error.status).json({error:error.message});
      req.session.flash = {type:'danger',text:error.message};
    }
    res.redirect(303,'/admin/media');
  }

  return { authenticate,adminOnly,login,loginSubmit,logout,dashboard,listing,editor,save,remove,
    contacts,contact,contactSave,contactForm,contactFormSave,settings,settingsSave,media,upload };
}
