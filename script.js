/* ---------- 1. DATA: all content lives here, so changing a project = editing one object ---------- */
const BLUE='var(--blue)',RED='var(--red)',CREAM='var(--cream)';
const PROJECTS=[
  {brand:'Chai & Co.',cat:'Reels',bg:BLUE,short:'15 reels for a cafe',problem:'A cafe had great food and a quiet Instagram.',did:'Shot and edited a month of reels on location: menu stories, behind the counter, regulars.',num:'15',res:'reels delivered in one shoot week (sample)'},
  {brand:'Urban Loom',cat:'Brand',bg:RED,short:'Identity and launch for a boutique',problem:'The boutique looked different on every platform.',did:'Set the colours, voice and post templates, then launched the new look across the page.',num:'1 look',res:'across Instagram, WhatsApp and the shop (sample)'},
  {brand:'Sweet Stack',cat:'Product',bg:CREAM,cream:true,short:'Dessert product shoot',problem:'Desserts looked good in person and flat on screen.',did:'Styled and shot close-ups and short clips that make people hungry.',num:'30+',res:'product shots and clips (sample)'},
  {brand:'Fit Orbit',cat:'Collabs',bg:RED,short:'Creator collab for a fitness app',problem:'A new app needed its first users without a big budget.',did:'Matched creators, wrote the brief and ran a 30-day challenge.',num:'6k',res:'installs in launch month (sample)'},
  {brand:'Studio Nine',cat:'Brand',bg:BLUE,short:'Personal brand for an office studio',problem:'The team was good but invisible online.',did:'Built a simple brand kit and a weekly content rhythm the team could keep up.',num:'4x',res:'profile visits in two months (sample)'},
  {brand:'Bloom Skincare',cat:'Reels',bg:CREAM,cream:true,short:'Reels for a skincare label',problem:'Ads were running but nobody remembered the brand.',did:'Made a short-video series with one clear hook per reel.',num:'-35%',res:'cost per sale (sample)'}
];
const SERVICES=[
  {name:'Social Media Marketing',color:BLUE,icon:'S',blurb:'Plan, post and grow on the platforms your customers use.',list:['Content calendar','Community replies','Monthly report']},
  {name:'Content Creation',color:RED,icon:'C',blurb:'Reels, photos and captions that sound like your brand.',list:['Short video','Copywriting','Shoot direction']},
  {name:'Branding & Strategy',color:BLUE,icon:'B',blurb:'A clear identity and a plan for where it goes next.',list:['Brand voice and look','Audience research','Launch roadmap']},
  {name:'SEO',color:RED,icon:'E',blurb:'Get found on Google by people already looking for you.',list:['Site audit','Keyword plan','Content and links']},
  {name:'Paid Advertising',color:BLUE,icon:'A',blurb:'Ads you can measure to the rupee.',list:['Audience setup','Creative testing','Weekly optimisation']}
];
const CLIENTS=['Chai & Co.','Urban Loom','Sweet Stack','Fit Orbit','Studio Nine','Bloom Skincare'];
const QUOTES=[
  {t:'Our page went from quiet to the first thing customers mention.',n:'Founder, Chai & Co.',c:'b'},
  {t:'She gave us a brand we can explain in one line.',n:'Owner, Urban Loom',c:'r'},
  {t:'Clear plan, honest numbers, zero jargon. We kept her.',n:'Marketing lead, Studio Nine',c:'w'}
];

/* ---------- 2. HELPERS: small functions that build HTML from the data ---------- */
const $=s=>document.querySelector(s);
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

function projectCard(p,i){
  // Cover image if we have one, otherwise the coloured block with the brand name.
  const art = p.cover
    ? `<img src="${esc(p.cover)}" alt="${esc(p.alt||'Project cover')}" class="cover-img">`
    : `<div class="art${p.cream?' cream':''}" style="background:${p.bg}"><span class="pill${p.bg===RED?' blue':''}">${esc(p.cat)}</span><b>${esc(p.brand)}</b></div>`;
  const overlay = p.cover
    ? `<div class="cover-overlay"><span class="pill${p.bg===RED?' blue':''}">${esc(p.cat)}</span><b>${esc(p.brand)}</b></div>`
    : '';
  return `<button class="proj" data-i="${i}" type="button">
    <div class="art relative">${art}${overlay}</div>
    <div class="info"><h3>${esc(p.short)}</h3></div></button>`;
}
function serviceCard(s,withBtn){
  return `<div class="svc"><div class="dot" style="background:${s.color}">${s.icon}</div>
    <h3>${esc(s.name)}</h3><p>${esc(s.blurb)}</p>
    ${withBtn?`<ul>${s.list.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>
    <a class="btn blue" href="#contact" data-service="${esc(s.name)}">Ask about this</a>`:''}</div>`;
}
function quoteCard(q){
  return `<div class="quote ${q.c}"><p>“${esc(q.t)}”</p><footer>${esc(q.n)}</footer></div>`;
}

// Home page Featured switch: only projects with featured=true show here (up to 3).
function renderFeatured(){
  const feats=PROJECTS.filter(p=>p.featured).slice(0,3);
  $('#featured').innerHTML=feats.length
    ? feats.map((p,i)=>projectCard(p,i)).join('')
    : '<p class="muted" style="grid-column:1/-1;text-align:center">No featured projects yet. Add one from the admin page and switch it to "Featured".</p>';
}

/* ---------- 2b. MOVING BACKGROUND: each shape is a tiny SVG that drifts using the CSS 'drift' animation ---------- */
const B='#1B3BEA',R='#D81F2B';
const SVGS={
  dot:c=>`<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="${c}"/></svg>`,
  ring:c=>`<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="42" fill="none" stroke="${c}" stroke-width="10"/></svg>`,
  spark:c=>`<svg viewBox="0 0 100 100"><path d="M50 0C54 32 68 46 100 50C68 54 54 68 50 100C46 68 32 54 0 50C32 46 46 32 50 0Z" fill="${c}"/></svg>`,
  squig:c=>`<svg viewBox="0 0 160 40"><path d="M4 20 Q24 -2 44 20 T84 20 T124 20 T156 20" fill="none" stroke="${c}" stroke-width="8" stroke-linecap="round"/></svg>`,
  pill:c=>`<svg viewBox="0 0 120 44"><rect width="120" height="44" rx="22" fill="${c}"/></svg>`,
  clap:c=>`<svg viewBox="0 0 100 90"><rect x="6" y="34" width="88" height="52" rx="8" fill="none" stroke="${c}" stroke-width="8"/><path d="M6 34L94 20L90 4L2 18Z" fill="${c}"/></svg>`
};
/* k=shape, x/y=position in %, s=size in px, o=opacity, d=seconds per drift, dx/dy=how far it moves, r=how much it turns */
const SHAPES=[
  {k:'dot',x:2,y:18,s:130,c:B,o:.11,d:26,dx:28,dy:40,r:0},
  {k:'ring',x:89,y:10,s:80,c:R,o:.22,d:22,dx:-22,dy:32,r:30},
  {k:'spark',x:6,y:64,s:40,c:R,o:.45,d:20,dx:18,dy:-26,r:60},
  {k:'squig',x:82,y:46,s:110,c:B,o:.2,d:27,dx:-26,dy:22,r:-10},
  {k:'spark',x:92,y:82,s:34,c:B,o:.4,d:21,dx:-16,dy:-24,r:-50},
  {k:'pill',x:8,y:90,s:100,c:R,o:.12,d:29,dx:34,dy:-14,r:14}
];
$('#bg').innerHTML=SHAPES.map((p,i)=>`<i style="left:${p.x}%;top:${p.y}%;width:min(${p.s}px,22vw);opacity:${p.o};--d:${p.d}s;--dx:${p.dx}px;--dy:${p.dy}px;--r:${p.r}deg;animation-delay:-${i*2.3}s">${SVGS[p.k](p.c)}</i>`).join('');

/* ---------- 3. RENDER the pages from the data ---------- */
renderFeatured();
$('#svc-preview').innerHTML=SERVICES.slice(0,3).map(s=>serviceCard(s,false)).join('');
$('#home-quotes').innerHTML=QUOTES.map(quoteCard).join('');
$('#svc-all').innerHTML=SERVICES.map(s=>serviceCard(s,true)).join('');
function renderClients(list){
  $('#logos').innerHTML=list.map(c=>{
    const link = c.website_link ? `href="${esc(c.website_link)}" target="_blank" rel="noopener"` : 'href="#contact"';
    const img = c.logo_url
      ? `<img src="${esc(c.logo_url)}" alt="${esc(c.name)}" class="client-logo">`
      : `<span class="client-text">${esc(c.name)}</span>`;
    return `<a class="client-box" ${link}>${img}</a>`;
  }).join('');
}

$('#logos').innerHTML='';
$('#all-quotes').innerHTML=QUOTES.map(quoteCard).join('');
$('#service').innerHTML=SERVICES.map(s=>`<option>${esc(s.name)}</option>`).join('')+'<option>Not sure yet</option>';
/* The moving strip repeats the service names twice so it can loop smoothly */
const names=SERVICES.map(s=>s.name).concat(['Branding','Designing']);
const strip=names.map(n=>`<span>${esc(n)}</span>`).join('');
$('#tick').innerHTML=strip+strip;

/* Portfolio filter chips: "All" plus every category found in the data */
let filter='All';
function drawWork(){
  const cats=['All',...new Set(PROJECTS.map(p=>p.cat))];
  $('#chips').innerHTML=cats.map(c=>`<button class="chip" type="button" data-cat="${esc(c)}" aria-pressed="${c===filter}">${esc(c)}</button>`).join('');
  $('#all-work').innerHTML=PROJECTS.map((p,i)=>({p,i})).filter(o=>filter==='All'||o.p.cat===filter).map(o=>projectCard(o.p,o.i)).join('');
}
drawWork();

/* ---------- 4. ROUTER: shows one page based on the # in the address ---------- */
const PAGES=['home','about','work','services','clients','contact'];
const TITLES={
  home:'Directed Drama — Branding & Social Media Marketing in Pune',
  about:'About Manjiri — Directed Drama',
  work:'Portfolio — Directed Drama',
  services:'Services — Directed Drama',
  clients:'Clients — Directed Drama',
  contact:'Contact — Directed Drama'
};
function route(){
  const h=location.hash.slice(1);
  const id=PAGES.includes(h)?h:'home';
  document.title=TITLES[id]||TITLES.home;
  PAGES.forEach(p=>{$('#p-'+p).hidden=p!==id});
  $('#ticker').hidden=id!=='home';
  document.querySelectorAll('nav a').forEach(a=>a.classList.toggle('on',a.dataset.p===id));
  $('#nav').classList.remove('open');$('#menu').setAttribute('aria-expanded','false');
  closeModal();window.scrollTo(0,0);
}
window.addEventListener('hashchange',route);route();

$('#menu').addEventListener('click',()=>{
  const open=$('#nav').classList.toggle('open');
  $('#menu').setAttribute('aria-expanded',open);
});

/* ---------- 5. CLICKS: one listener on the document handles every card and chip ---------- */
document.addEventListener('click',e=>{
  const card=e.target.closest('.proj');
  if(card){openProject(+card.dataset.i);return}
  const chip=e.target.closest('.chip');
  if(chip){filter=chip.dataset.cat;drawWork();return}
  const svc=e.target.closest('[data-service]');
  if(svc){$('#service').value=svc.dataset.service}
});

/* ---------- 6. PROJECT POPUP ---------- */
function openProject(i){
  const p=PROJECTS[i];
  $('#m-art').style.background=p.bg;
  $('#m-art').style.color=p.cream?'var(--blue)':'var(--white)';
  $('#m-cat').textContent=p.cat;
  $('#m-title').textContent=p.brand;
  $('#m-problem').textContent=p.problem;
  $('#m-did').textContent=p.did;
  $('#m-num').textContent=p.num;
  $('#m-res').textContent=p.res;

  // Cover image
  const cover=$('#m-cover'); cover.replaceChildren();
  if(p.cover){
    const img=document.createElement('img');
    img.src=p.cover; img.alt=p.alt||'Project cover'; img.loading='lazy';
    cover.append(img);
  }

  // Instagram reel link
  const reelWrap=$('#m-reel-wrap');
  if(p.reel){reelWrap.hidden=false;$('#m-reel').href=p.reel}else{reelWrap.hidden=true;}

  $('#modal').hidden=false;
  $('#m-close').focus();
}
function closeModal(){$('#modal').hidden=true}
$('#m-close').addEventListener('click',closeModal);
$('#m-cta').addEventListener('click',closeModal);
$('#modal').addEventListener('click',e=>{if(e.target.id==='modal')closeModal()});
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeModal()});

/* ---------- 7. CONTACT FORM: checks the fields, then shows a message. Nothing is sent yet. ---------- */
$('#form').addEventListener('submit',async e=>{
  e.preventDefault();
  const name=$('#name').value.trim();
  const email=$('#email').value.trim();
  const service=$('#service').value;
  const msg=$('#msg').value.trim();

  // Check the fields are filled in correctly
  const okEmail=/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  $('#e-name').textContent=name?'':'Please enter your name.';
  $('#e-email').textContent=okEmail?'':'Please enter a valid email, like name@example.com.';
  $('#e-msg').textContent=msg.length>=10?'':'Tell me a little more (at least 10 characters).';
  const sent=$('#sent');
  if(!name||!okEmail||msg.length<10){sent.hidden=true;return;}

  // Show "sending" while the request travels
  sent.hidden=false;
  sent.textContent='Sending…';

  // Build the data to send to Web3Forms
  const formData=new FormData();
  formData.append('access_key','1d035bf5-f85f-4e77-accc-de0382bd2fbf');
  formData.append('name',name);
  formData.append('email',email);
  formData.append('service',service);
  formData.append('message',msg);

  try{
    const r=await fetch('https://api.web3forms.com/submit',{method:'POST',body:formData});
    const res=await r.json();
    if(res.success){
      sent.textContent='Message sent! Manjiri will reply soon.';
      $('#form').reset();
    }else{
      sent.textContent='Failed to send. Please try again.';
    }
  }catch(err){
    sent.textContent='Network error. Please try again.';
  }
});

/* ---------- 8. PHOTOS CHOSEN IN THE ADMIN PAGE ---------- */
// Asks Supabase for the saved photo addresses and swaps them in.
// If anything fails (no setup yet, offline), the page just keeps its placeholders.
async function loadSitePhotos(){
  const c=window.SITE_CONFIG;
  if(!c||c.SUPABASE_URL.includes('YOUR-PROJECT'))return;
  try{
    const r=await fetch(c.SUPABASE_URL+'/rest/v1/site_images?select=key,url,alt',{
      headers:{apikey:c.SUPABASE_ANON_KEY,Authorization:'Bearer '+c.SUPABASE_ANON_KEY}
    });
    if(!r.ok)return;
    const list=await r.json();
    list.forEach(row=>{
      // Safety check: only accept pictures that really come from our own Supabase storage.
      if(typeof row.url!=='string'||!row.url.startsWith(c.SUPABASE_URL+'/storage/'))return;
      const home=row.key==='home_photo', about=row.key==='about_photo';
      const host=home?document.querySelector('.cutout'):about?document.querySelector('.polaroid .slot'):null;
      if(!host)return;
      const img=new Image();
      img.className='site-photo';
      img.alt=row.alt||'';
      img.onload=()=>{                      // swap only once the photo has really loaded
        if(home){const ph=host.querySelector('.ph');if(ph)ph.hidden=true;host.prepend(img)}
        else{host.textContent='';host.append(img)}
      };
      img.src=row.url;
    });
  }catch(e){/* keep the placeholders */}
}

// Load Manjiri's projects from Supabase (falls back to the sample data above if the DB isn't set up).
async function loadSiteProjects(){
  const c=window.SITE_CONFIG;
  if(!c||c.SUPABASE_URL.includes('YOUR-PROJECT'))return;
  try{
    const r=await fetch(c.SUPABASE_URL+'/rest/v1/projects?select=*&order=sort_order.asc,created_at.desc',{
      headers:{apikey:c.SUPABASE_ANON_KEY,Authorization:'Bearer '+c.SUPABASE_ANON_KEY}
    });
    if(!r.ok)return;
    const list=await r.json();
    if(!list||!list.length)return;
    PROJECTS.length=0;
    list.forEach(p=>{
      const cat = p.category || 'Brand';
      let bg = BLUE, cream = false;
      if (cat === 'Brand') { bg = RED; }
      else if (cat === 'Product') { bg = CREAM; cream = true; }
      else if (cat === 'Collabs') { bg = RED; }
      PROJECTS.push({
        brand:p.title, cat:p.category, bg:bg, cream:cream, short:p.challenge, problem:p.challenge,
        did:p.did, num:p.result_num, res:p.result_text, reel:p.reel_link,
        featured:p.featured, cover:p.cover_url||'', alt:p.cover_alt||''
      });
    });
    drawWork();
    renderFeatured();
  }catch(e){/* keep the sample content */}
}

loadSitePhotos();
loadSiteProjects();
loadSiteSettings();
loadSiteClients();

// Fetch client brands from Supabase and render them on the Clients page.
async function loadSiteClients(){
  const c=window.SITE_CONFIG;
  if(!c||c.SUPABASE_URL.includes('YOUR-PROJECT'))return;
  try{
    const r=await fetch(c.SUPABASE_URL+'/rest/v1/clients?select=*&visible=eq.true&order=sort_order.asc,created_at.desc',{
      headers:{apikey:c.SUPABASE_ANON_KEY,Authorization:'Bearer '+c.SUPABASE_ANON_KEY}
    });
    if(!r.ok)return;
    const list=await r.json();
    if(!list||!list.length)return;
    renderClients(list);
  }catch(e){/* keep empty */ }
}

// Whether the Clients page and Featured work section are shown (default: true).
let CLIENTS_PAGE_VISIBLE = true;
let FEATURED_WORK_VISIBLE = true;

// Fetch contact details from Supabase and fill them into the Contact page.
async function loadSiteSettings(){
  const c=window.SITE_CONFIG;
  if(!c||c.SUPABASE_URL.includes('YOUR-PROJECT'))return;
  try{
    const r=await fetch(c.SUPABASE_URL+'/rest/v1/site_settings?select=key,value',{
      headers:{apikey:c.SUPABASE_ANON_KEY,Authorization:'Bearer '+c.SUPABASE_ANON_KEY}
    });
    if(!r.ok)return;
    const list=await r.json();
    if(!list||!list.length)return;
    list.forEach(row=>{
      if(row.key==='clients_page'){
        CLIENTS_PAGE_VISIBLE = row.value !== 'false';
      }
      if(row.key==='featured_work'){
        FEATURED_WORK_VISIBLE = row.value !== 'false';
      }
      if(row.key==='contact_email'){
        const el=document.getElementById('c-email'); if(el) el.textContent=row.value||'';
      }
      if(row.key==='whatsapp_number'){
        const el=document.getElementById('c-whatsapp'); if(el) el.textContent=row.value||'';
      }
      if(row.key==='instagram_link'){
        const el=document.getElementById('c-instagram'); if(el){ el.href=row.value||'https://www.instagram.com/directeddrama'; el.textContent=row.value?'Instagram':'Instagram'; }
      }
      if(row.key==='linkedin_link'){
        const el=document.getElementById('c-linkedin'); if(el){ el.href=row.value||'#contact'; el.textContent=row.value?'LinkedIn':'LinkedIn'; }
      }
    });
    applyClientPageVisibility();
    applyFeaturedWorkVisibility();
  }catch(e){/* keep the sample values */}
}

// Hide/show the Clients page in the nav based on the admin toggle.
function applyClientPageVisibility(){
  const clientsLink = document.querySelector('nav a[data-p="clients"]');
  if(clientsLink){
    clientsLink.hidden = !CLIENTS_PAGE_VISIBLE;
    // If currently on the Clients page and it's now hidden, redirect to Home
    if(!CLIENTS_PAGE_VISIBLE && location.hash.slice(1) === 'clients') location.hash = 'home';
  }
}

// Hide/show the Featured work section on the Home page based on the admin toggle.
function applyFeaturedWorkVisibility(){
  const section = document.getElementById('section-featured');
  if(section){
    section.hidden = !FEATURED_WORK_VISIBLE;
  }
}
