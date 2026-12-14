import { z } from 'zod';
import { datetimeDisplay, stringValue } from '../utils/text.js';

export const isEmail = email => z.email().max(254).safeParse(email).success;

export const contactStatus = { new:'Mới', processing:'Đang xử lý', resolved:'Đã xử lý' };
export const contactFields = [
  { name:'company_name', label:'Tên công ty', type:'text', autocomplete:'organization', max:120, mode:'optional' },
  { name:'full_name', label:'Họ và tên', type:'text', autocomplete:'name', min:2, max:120, mode:'required' },
  { name:'phone', label:'Điện thoại', type:'tel', autocomplete:'tel', min:7, max:32, mode:'required' },
  { name:'email', label:'Email', type:'email', autocomplete:'email', max:254, mode:'required' },
  { name:'message', label:'Nội dung', type:'textarea', autocomplete:'off', min:5, max:4000, mode:'required' }
];

export const contactFormKey = 'contact_form';
export const contactFieldModes = { hidden:'Ẩn', optional:'Không bắt buộc', required:'Bắt buộc' };
export const contactLabelMax = 80;
export const contactPlaceholderMax = 160;
export const contactOrderMax = 99;

const fieldSettings = z.object({
  label:z.string().min(1,'Nhập nhãn hiển thị.').max(contactLabelMax,`Nhãn tối đa ${contactLabelMax} ký tự.`),
  placeholder:z.string().max(contactPlaceholderMax,`Gợi ý tối đa ${contactPlaceholderMax} ký tự.`),
  mode:z.enum(Object.keys(contactFieldModes),'Chọn chế độ hiển thị.'),
  order:z.coerce.number().int().min(1,`Thứ tự phải từ 1 đến ${contactOrderMax}.`).max(contactOrderMax,`Thứ tự phải từ 1 đến ${contactOrderMax}.`)
});
const formSettings = z.object(Object.fromEntries(contactFields.map(({name}) => [name,fieldSettings])))
  .refine(settings => Object.values(settings).some(field => field.mode !== 'hidden'),{
    path:['general'], message:'Hiển thị ít nhất một trường để khách có thể gửi liên hệ.'
  });
const defaults = Object.fromEntries(contactFields.map(({name,label,mode},index) => [
  name,{label,placeholder:'',mode,order:index+1}
]));

export function readContactForm(saved) {
  if (saved) {
    try {
      const result = formSettings.safeParse(JSON.parse(saved));
      if (result.success) return result.data;
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error;
    }
  }
  return defaults;
}

export function validateContactForm(body) {
  const raw = Object.fromEntries(contactFields.map(({name}) => [name,
    Object.fromEntries(Object.keys(fieldSettings.shape).map(key => [key,stringValue(body[`${name}_${key}`])]))
  ]));
  const result = formSettings.safeParse(raw);
  return result.success ? { values:result.data, errors:{} } : {
    values:raw, errors:Object.fromEntries(result.error.issues.map(issue => [issue.path.join('_'),issue.message]))
  };
}

export function visibleContactFields(saved) {
  const settings = readContactForm(saved);
  return contactFields.map(field => ({...field,...settings[field.name]}))
    .filter(field => field.mode !== 'hidden').sort((a,b) => a.order-b.order);
}

const formats = {
  email:z.email('Nhập địa chỉ email hợp lệ.'),
  phone:z.string().regex(/^\+?[0-9 ().-]{7,31}$/, 'Nhập số điện thoại hợp lệ.')
    .refine(value => value.replace(/\D/g, '').length >= 7, 'Nhập số điện thoại hợp lệ.')
};

function validateValues(body, fields) {
  const values = {}, errors = {};
  for (const {name,label,min,max,mode} of fields) {
    const value = values[name] = stringValue(body[name]);
    if (Object.hasOwn(body,name) && typeof body[name] !== 'string') {
      errors[name] = `${label} không hợp lệ.`;
      continue;
    }
    if (!value) {
      if (mode === 'required') errors[name] = `${label} là trường bắt buộc.`;
      continue;
    }
    if (value.length > max) errors[name] = `${label} tối đa ${max} ký tự.`;
    else if (value.length < (min ?? 1)) errors[name] = `${label} cần ít nhất ${min} ký tự.`;
    else if (formats[name]) {
      const result = formats[name].safeParse(value);
      if (!result.success) errors[name] = result.error.issues[0].message;
    }
  }
  return { values, errors };
}

export function validateContact(body, fields = contactFields) {
  const {values,errors} = validateValues(body,fields);
  if (!Object.keys(errors).length && !Object.values(values).some(Boolean)) {
    errors.general = 'Nhập ít nhất một thông tin trước khi gửi yêu cầu.';
  }
  return { values, errors };
}

// Local equivalents of the lower and upper TiDB TIMESTAMP bounds.
export const contactDateLimits = { min:'1970-01-01T07:00:01', max:'2038-01-19T10:14:07' };

function parseContactDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(value)) return null;
  const local = value.length === 16 ? value + ':00' : value;
  if (local < contactDateLimits.min || local > contactDateLimits.max) return null;
  const date = new Date(local + '+07:00');
  if (!Number.isFinite(date.getTime()) || datetimeDisplay(date,true) !== local) return null;
  return date.toISOString().slice(0,19).replace('T',' ');
}

export function validateContactEdit(body) {
  const fields = contactFields.filter(({name}) => Object.hasOwn(body,name)).map(field => ({...field,mode:'optional'}));
  const {values,errors} = validateValues(body,fields);
  const status = values.status = stringValue(body.status);
  if (!Object.hasOwn(contactStatus,status)) errors.status = 'Trạng thái liên hệ không hợp lệ.';
  const raw = {...values};
  if (Object.hasOwn(body,'created_at')) {
    raw.created_at = stringValue(body.created_at);
    values.created_at = parseContactDate(raw.created_at);
    if (!values.created_at) errors.created_at = 'Nhập ngày giờ gửi hợp lệ, từ năm 1970 đến tháng 1/2038.';
  }
  return { values, raw, errors };
}

export function issuesByField(error) {
  return Object.fromEntries(error.issues.map(issue => [issue.path[0], issue.message]));
}
