export const themeFields = [
  { name:'theme_primary', label:'Màu chính', type:'color', token:'--moss', fallback:'#36472e' },
  { name:'theme_accent', label:'Màu điểm nhấn', type:'color', token:'--gold', fallback:'#e9bf82' },
  { name:'theme_background', label:'Màu nền trang', type:'color', token:'--cream', fallback:'#fbf8f0' },
  { name:'theme_surface', label:'Màu nền thẻ và biểu mẫu', type:'color', token:'--paper', fallback:'#fffdf8' },
  { name:'theme_text', label:'Màu chữ', type:'color', token:'--ink', fallback:'#282c22' },
  { name:'theme_header', label:'Màu nền menu đầu trang', type:'color', token:'--header-bg', fallback:'#fbf8f0' },
  { name:'theme_footer', label:'Màu thanh trên cùng và chân trang', type:'color', token:'--forest', fallback:'#202c1e' }
];

export const isThemeColor = value => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);

export const contactHeadingSize = { min:16, max:120 };

export function contactHeadingStyle(size, color) {
  const pixels = Number(size);
  const styles = [];
  if (Number.isInteger(pixels) && pixels >= contactHeadingSize.min && pixels <= contactHeadingSize.max) {
    styles.push(`font-size:max(1rem,calc(${pixels}px * var(--contact-heading-scale,1)))`);
  }
  if (isThemeColor(color)) styles.push(`color:${color}`);
  return styles.join(';');
}

function luminance(hex) {
  const channels = [1,3,5].map(index => {
    const value = parseInt(hex.slice(index,index+2),16)/255;
    return value <= 0.04045 ? value/12.92 : ((value+0.055)/1.055)**2.4;
  });
  return channels[0]*0.2126 + channels[1]*0.7152 + channels[2]*0.0722;
}

function readableText(background, preferred) {
  const base = luminance(background);
  const text = luminance(preferred);
  const contrast = (Math.max(base,text)+0.05)/(Math.min(base,text)+0.05);
  if (contrast >= 4.5) return preferred;
  return base > 0.179 ? '#000000' : '#ffffff';
}

export function themeStyles(settings) {
  const colors = Object.fromEntries(themeFields.map(({name,token,fallback}) => [
    token,isThemeColor(settings[name]) ? settings[name].toLowerCase() : fallback
  ]));
  const overrides = Object.fromEntries(themeFields.filter(({token,fallback}) => colors[token]!==fallback)
    .map(({token}) => [token,colors[token]]));
  if (!Object.keys(overrides).length) return '';

  const { '--cream':page, '--paper':surface, '--ink':text, '--moss':primary, '--gold':accent, '--forest':footer } = colors;
  const headerBackground = isThemeColor(settings.theme_header) ? colors['--header-bg'] : page;
  if (headerBackground !== page) overrides['--header-bg'] = headerBackground;
  Object.assign(overrides,{
    '--ink':readableText(page,text),
    '--surface-text':readableText(surface,text),
    '--brand-text':readableText(page,primary),
    '--brand-on-surface':readableText(surface,primary),
    '--muted':readableText(page,'#5e6456'),
    '--surface-muted':readableText(surface,'#5e6456'),
    '--header-ink':readableText(headerBackground,text),
    '--on-primary':readableText(primary,'#ffffff'),
    '--collection-text':readableText(primary,page),
    '--on-accent':readableText(accent,'#202c1e'),
    '--on-footer':readableText(footer,'#ffffff'),
    '--footer-text':readableText(footer,'#f8f0dd'),
    '--footer-muted':readableText(footer,'#ddd9ca'),
    '--footer-link':readableText(footer,'#ede5d7'),
    '--utility-text':readableText(footer,'#fff4df')
  });
  if (overrides['--gold'] || overrides['--header-bg'] || overrides['--cream']) {
    overrides['--nav-active'] = readableText(headerBackground,overrides['--gold'] || '#80572e');
  }
  if (overrides['--gold']) overrides['--bronze'] = accent;
  return Object.entries(overrides).map(([key,value])=>key+':'+value).join(';');
}
