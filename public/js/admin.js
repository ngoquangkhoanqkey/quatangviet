const sidebarButton=document.querySelector('[data-lte-toggle="sidebar"]');
if (sidebarButton) {
  const smallScreen=window.matchMedia('(max-width: 991.98px)');
  const syncSidebar=()=>{
    const open=smallScreen.matches ? document.body.classList.contains('sidebar-open')
      : !document.body.classList.contains('sidebar-collapse');
    sidebarButton.setAttribute('aria-expanded',String(open));
  };
  new MutationObserver(syncSidebar).observe(document.body,{attributes:true,attributeFilter:['class']});
  smallScreen.addEventListener('change',syncSidebar);
  syncSidebar();
  document.addEventListener('keydown',event=>{
    if (event.key==='Escape'&&smallScreen.matches&&document.body.classList.contains('sidebar-open')) {
      document.querySelector('.sidebar-overlay')?.click();
      sidebarButton.focus();
    }
  });
}
const passwordToggle=document.querySelector('[data-password-toggle]');
if (passwordToggle) {
  const password=document.getElementById(passwordToggle.getAttribute('aria-controls'));
  const icon=passwordToggle.querySelector('i');
  passwordToggle.hidden=false;
  passwordToggle.addEventListener('click',()=>{
    const visible=password.type==='password';
    password.type=visible?'text':'password';
    passwordToggle.setAttribute('aria-pressed',String(visible));
    passwordToggle.setAttribute('aria-label',visible?'Ẩn mật khẩu':'Hiện mật khẩu');
    icon.classList.toggle('bi-eye',!visible);
    icon.classList.toggle('bi-eye-slash',visible);
  });
}
for (const form of document.querySelectorAll('form[data-confirm]')) {
  form.addEventListener('submit',event=>{
    if (!window.confirm(form.dataset.confirm)) event.preventDefault();
  });
}
const editorForm=document.querySelector('[data-editor-form]');
if (editorForm) {
  const csrf=editorForm.querySelector('[name=_csrf]').value;
  const status=editorForm.querySelector('[data-upload-status]');
  const galleryValue=editorForm.querySelector('[data-gallery-value]');
  const editors=[];
  for (const group of editorForm.querySelectorAll('[data-optional-color]')) {
    const text=group.querySelector('[type=text]');
    const picker=group.querySelector('[type=color]');
    picker.hidden=false;
    picker.addEventListener('input',()=>{ text.value=picker.value; });
    text.addEventListener('input',()=>{
      if (!text.value) picker.value=picker.dataset.defaultColor;
      else if (text.validity.valid) picker.value=text.value;
    });
  }
  function chooseFiles(multiple=false) {
    return new Promise(resolve=>{
      const input=document.createElement('input');
      input.type='file';
      input.accept='image/jpeg,image/png,image/webp';
      input.multiple=multiple;
      input.addEventListener('change',()=>resolve([...input.files]),{once:true});
      input.addEventListener('cancel',()=>resolve([]),{once:true});
      input.click();
    });
  }
  let uploadInProgress=false;
  async function chooseAndUpload(multiple=false) {
    if (uploadInProgress) return [];
    const files=await chooseFiles(multiple);
    if (!files.length) return [];
    if (files.length>6 || files.some(file=>file.size>5*1024*1024)) {
      status.textContent='Chọn tối đa 6 ảnh, mỗi ảnh không quá 5 MB.';
      return [];
    }
    const data=new FormData();
    data.append('_csrf',csrf);
    for (const file of files) data.append('images',file);
    uploadInProgress=true;
    status.textContent='Đang tải ảnh…';
    try {
      const response=await fetch('/admin/media/upload',{method:'POST',body:data,headers:{Accept:'application/json'}});
      const result=await response.json();
      if (!response.ok) throw new Error(result.error||'Tải ảnh thất bại.');
      for (const file of result.files) {
        for (const select of editorForm.querySelectorAll('select[data-media-select]')) {
          select.add(new Option(file.label,file.path));
        }
        const template=editorForm.querySelector('[data-gallery-row]');
        template?.content.querySelector('select').add(new Option(file.label,file.path));
      }
      status.textContent='Đã tải ảnh lên.';
      return result.files;
    } catch (error) {
      status.textContent=error instanceof SyntaxError?'Phiên hoặc kết nối đã hết hạn. Hãy tải lại trang.':error.message;
      return [];
    } finally {
      uploadInProgress=false;
    }
  }
  function addGalleryRow(item={}) {
    const container=editorForm.querySelector('[data-gallery-rows]');
    if (container.childElementCount>=12) {
      status.textContent='Gallery tối đa 12 ảnh.';
      return;
    }
    const node=editorForm.querySelector('[data-gallery-row]').content.cloneNode(true);
    const row=node.querySelector('[data-image-row]');
    const select=row.querySelector('[data-gallery-path]');
    if (item.image_path && ![...select.options].some(option=>option.value===item.image_path)) {
      select.add(new Option(item.image_path,item.image_path));
    }
    select.value=item.image_path||'';
    row.querySelector('[data-gallery-alt]').value=item.alt_text||'';
    row.querySelector('[data-gallery-sort]').value=item.sort_order??(container.childElementCount+1)*10;
    row.querySelector('[data-gallery-remove]').addEventListener('click',()=>row.remove());
    container.append(node);
  }
  for (const button of editorForm.querySelectorAll('[data-upload-for]')) {
    button.addEventListener('click',async()=>{
      const [file]=await chooseAndUpload();
      if (file) document.getElementById(button.dataset.uploadFor).value=file.path;
    });
  }
  if (galleryValue) {
    for (const image of JSON.parse(galleryValue.value||'[]')) addGalleryRow(image);
    editorForm.querySelector('[data-gallery-add]').addEventListener('click',()=>addGalleryRow());
    editorForm.querySelector('[data-gallery-upload]').addEventListener('click',async()=>{
      for (const file of await chooseAndUpload(true)) addGalleryRow({image_path:file.path});
    });
  }
  if (window.Quill) for (const input of editorForm.querySelectorAll('textarea[data-rich]')) {
    const mount=document.createElement('div');
    input.after(mount);
    const quill=new window.Quill(mount,{theme:'snow',modules:{toolbar:[
      [{header:[2,3,4,false]}],['bold','italic','underline'],[{list:'ordered'},{list:'bullet'}],['link','image','clean']
    ]}});
    quill.root.setAttribute('aria-labelledby',input.id+'-label');
    const label=editorForm.querySelector('label[for="'+input.id+'"]');
    if (label) label.id=input.id+'-label';
    quill.setContents(quill.clipboard.convert({html:input.value}));
    quill.getModule('toolbar').addHandler('image',async()=>{
      const range=quill.getSelection(true);
      const [file]=await chooseAndUpload();
      if (file) quill.insertEmbed(range?.index??Math.max(0,quill.getLength()-1),'image',file.path,'user');
    });
    input.hidden=true;
    editors.push({input,quill});
  }
  editorForm.addEventListener('submit',event=>{
    if (uploadInProgress) {
      event.preventDefault();
      status.textContent='Đợi tải ảnh hoàn tất trước khi lưu.';
      return;
    }
    for (const {input,quill} of editors) input.value=quill.root.innerHTML;
    if (galleryValue) galleryValue.value=JSON.stringify([...editorForm.querySelectorAll('[data-image-row]')]
      .map(row=>({
        image_path:row.querySelector('[data-gallery-path]').value,
        alt_text:row.querySelector('[data-gallery-alt]').value,
        sort_order:Number(row.querySelector('[data-gallery-sort]').value)
      })).filter(item=>item.image_path));
  });
}
