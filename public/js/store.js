const menu=document.querySelector('[data-menu-toggle]');
const nav=document.querySelector('#site-navigation');
const dropdown=document.querySelector('.nav-dropdown');
function closeMenu(restore=false) {
  if (menu) menu.setAttribute('aria-expanded','false');
  if (nav) delete nav.dataset.open;
  if (dropdown) dropdown.open=false;
  if (restore) menu?.focus();
}
menu?.addEventListener('click',()=>{
  const open=menu.getAttribute('aria-expanded')==='true';
  if (open) return closeMenu();
  nav.dataset.open='true';
  menu.setAttribute('aria-expanded','true');
});
document.addEventListener('keydown',event=>{
  if (event.key!=='Escape') return;
  if (menu?.getAttribute('aria-expanded')==='true') closeMenu(true);
  else if (dropdown?.open) { dropdown.open=false; dropdown.querySelector('summary').focus(); }
});
document.addEventListener('click',event=>{
  if (dropdown?.open && !dropdown.contains(event.target) && !menu?.contains(event.target)) dropdown.open=false;
});
const hero=document.querySelector('[data-hero]');
if (hero && window.Swiper && hero.querySelectorAll('.swiper-slide').length>1) {
  const reduce=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const controls=hero.querySelector('[data-hero-pause]');
  const slider=new window.Swiper(hero,{
    loop:true,speed:reduce?0:550,autoplay:{delay:6500,disableOnInteraction:false,enabled:!reduce},
    navigation:{nextEl:hero.querySelector('[data-hero-next]'),prevEl:hero.querySelector('[data-hero-prev]')},
    pagination:{el:hero.querySelector('.hero-dots'),clickable:true,bulletElement:'button'},
    keyboard:{enabled:true,onlyInViewport:true},
    a11y:{prevSlideMessage:'Slide trước',nextSlideMessage:'Slide sau',paginationBulletMessage:'Đến slide {{index}}'}
  });
  function toggleLabel() {
    const running=slider.autoplay.running;
    controls.setAttribute('aria-label',running?'Tạm dừng tự động chuyển':'Chạy tự động');
    controls.querySelector('i').className=running?'bi bi-pause-fill':'bi bi-play-fill';
  }
  controls.addEventListener('click',()=>{
    if (slider.autoplay.running) slider.autoplay.stop();
    else slider.autoplay.start();
    toggleLabel();
  });
  toggleLabel();
}
const productMotion=window.matchMedia('(prefers-reduced-motion: no-preference)');
if (productMotion.matches && 'IntersectionObserver' in window) {
  const observer=new IntersectionObserver(entries=>{
    for (const {isIntersecting,target} of entries) {
      if (!isIntersecting) continue;
      observer.unobserve(target);
      target.classList.add('product-card-enter');
    }
  },{threshold:.08});
  for (const card of document.querySelectorAll('.product-card')) {
    if (card.getBoundingClientRect().top>=window.innerHeight) observer.observe(card);
  }
}

for (const gallery of document.querySelectorAll('[data-gallery]')) {
  const zoom=gallery.querySelector('[data-zoom]');
  const dialog=gallery.querySelector('[data-image-dialog]');
  let main=gallery.querySelector('[data-main-image]');
  let selected=gallery.querySelector('[data-thumb][aria-pressed=true]');
  let outgoing;
  let selection=0;
  for (const thumb of gallery.querySelectorAll('[data-thumb]')) thumb.addEventListener('click',async()=>{
    const request=++selection;
    if (thumb===selected) {
      zoom.removeAttribute('aria-busy');
      return;
    }

    zoom.setAttribute('aria-busy','true');
    const next=main.cloneNode(false);
    next.src=thumb.dataset.thumb;
    next.alt=thumb.dataset.alt;
    const ready=await next.decode().then(()=>true,()=>false);
    if (request!==selection) return;
    zoom.removeAttribute('aria-busy');
    if (!ready) return;

    outgoing?.remove();
    const previous=main;
    previous.replaceWith(next);
    main=next;
    selected?.setAttribute('aria-pressed','false');
    thumb.setAttribute('aria-pressed','true');
    selected=thumb;

    if (productMotion.matches && previous.naturalWidth) {
      previous.classList.add('gallery-outgoing-image');
      previous.removeAttribute('data-main-image');
      previous.setAttribute('aria-hidden','true');
      main.after(previous);
      outgoing=previous;
      const fade=previous.animate({opacity:[1,0]},{duration:220,easing:'ease-out',fill:'forwards'});
      fade.onfinish=()=>{
        previous.remove();
        if (outgoing===previous) outgoing=null;
      };
    }
  });
  zoom.addEventListener('click',()=>{
    const image=dialog.querySelector('img');
    image.src=main.src;
    image.alt=main.alt;
    dialog.showModal();
  });
}
for (const button of document.querySelectorAll('[data-video]')) button.addEventListener('click',()=>{
  const iframe=document.createElement('iframe');
  iframe.title=button.getAttribute('aria-label');
  iframe.allow='autoplay; encrypted-media; picture-in-picture';
  iframe.allowFullscreen=true;
  iframe.src='https://www.youtube-nocookie.com/embed/'+button.dataset.video+'?autoplay=1';
  button.replaceWith(iframe);
  iframe.focus();
});
