'use strict';

/* ---------- 1. SETTINGS ---------- */
// The photos Manjiri can change. To add another photo slot later, add one line here
// AND add its key to the "check (key in (...))" line in supabase-setup.sql.
// shape: 'arch' = the rounded-top shape on the home page, 'rect' = a plain rectangle.
const SLOTS = [
  { key: 'home_photo',  shape: 'arch', title: 'Home page photo',  hint: 'Shown in the big arch on the home page. A cut-out photo of you works best.' },
  { key: 'about_photo', shape: 'rect', title: 'About page photo', hint: 'Shown inside the red polaroid frame on the About page.' }
];
const BUCKET = 'site-images';   // the storage folder created in supabase-setup.sql
const MAX_INPUT_MB = 10;        // biggest photo she may pick
const OUT_W = 1000;             // saved photos are at most 1000 pixels wide (and 1250 tall, a 4:5 shape)

const $ = id => document.getElementById(id);

/* ---------- 2. CONNECT TO SUPABASE ---------- */
const cfg = window.SITE_CONFIG;
const notReady = !window.supabase || !cfg || cfg.SUPABASE_URL.includes('YOUR-PROJECT');
let sb = null;                  // "sb" is our connection to Supabase
if (!notReady) sb = supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);

let rows = {};                  // the saved photos, looked up by key: rows['home_photo'] = {url, alt, path}
let croppers = {};              // the crop tool of each card, looked up by key

/* ---------- 3. SMALL HELPERS ---------- */
// Show exactly one of the three screens.
function showView(name) {
  ['login', 'reset', 'dash'].forEach(v => { $('view-' + v).hidden = v !== name; });
  $('logout').hidden = name !== 'dash';
}

// Timeout wrapper so a hanging Supabase request never leaves the Save button stuck.
function withTimeout(promise, ms, msg) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error(msg || 'Timed out')), ms))
  ]);
}

let toastTimer;
function toast(message, isError) {
  const t = $('toast');
  t.textContent = message;          // textContent (not innerHTML) so text can never run as code
  t.className = isError ? 'err' : '';
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, 5000);
}

// While you are setting things up, messages also show the technical reason in [brackets].
// Set this to false before you give the site to Manjiri.
const DEBUG = true;

// Turn a technical error into a sentence that says what to fix.
function friendly(e) {
  const raw = String((e && (e.message || e.error_description)) || e || '');
  const m = raw.toLowerCase();
  let text;
  if (m.includes('does not exist') || m.includes('schema cache') || m.includes('could not find the table')) text = 'The database table is missing. Run supabase-setup.sql in Supabase > SQL Editor.';
  else if (m.includes('bucket not found')) text = 'The photo folder is missing. Run supabase-setup.sql in Supabase > SQL Editor.';
  else if (m.includes('invalid api key') || m.includes('invalid jwt') || m.includes('apikey')) text = 'The Supabase key in config.js is wrong.';
  else if (m.includes('row-level security') || m.includes('not allowed') || m.includes('policy')) text = 'This account is not allowed to change the site. Check the email in supabase-setup.sql.';
  else if (m.includes('mime')) text = 'Please use a JPG, PNG or WebP photo.';
  else if (m.includes('too large') || m.includes('payload') || m.includes('exceeded')) text = 'That photo is too big.';
  else if (m.includes('failed to fetch') || m.includes('network')) text = 'Cannot reach Supabase. Check your internet and the URL in config.js.';
  else text = 'Something went wrong. Please try again.';
  return DEBUG ? text + ' [' + raw + ']' : text;
}

/* ---------- 4. THE CROP TOOL ----------
   On the website every photo sits in a 4:5 frame (4 wide, 5 tall). The frame on this page has the
   same shape, so what Manjiri sees here is what visitors will see.
   She can do two things: DRAG the photo to move it, and ZOOM with the slider.

   The tool keeps three numbers:
     zoom   1 = the photo just fills the frame, 2 = zoomed in twice as far
     ox, oy how far she has dragged the photo from the centre, in pixels
   "cover" means the photo is never smaller than the frame, so there are no empty edges. */
function makeCropper(frame, img) {
  const st = { zoom: 1, ox: 0, oy: 0 };
  const nw = img.naturalWidth, nh = img.naturalHeight;   // the photo's real size
  const ac = new AbortController();                      // lets us remove all listeners in one go

  // Work out where the photo sits inside the frame right now.
  function geometry() {
    const W = frame.clientWidth, H = frame.clientHeight;
    const s = Math.max(W / nw, H / nh) * st.zoom;        // scale: real pixels -> screen pixels
    const dw = nw * s, dh = nh * s;                      // photo size on screen
    const maxX = (dw - W) / 2, maxY = (dh - H) / 2;      // how far it may be dragged before an edge shows
    st.ox = Math.min(Math.max(st.ox, -maxX), maxX);
    st.oy = Math.min(Math.max(st.oy, -maxY), maxY);
    return { W, H, s, dw, dh, left: (W - dw) / 2 + st.ox, top: (H - dh) / 2 + st.oy };
  }

  function draw() {                                      // move and resize the <img> to match the numbers
    const g = geometry();
    img.style.width = g.dw + 'px';  img.style.height = g.dh + 'px';
    img.style.left = g.left + 'px'; img.style.top = g.top + 'px';
  }

  function setZoom(z) {
    const old = st.zoom;
    st.zoom = z;
    st.ox *= z / old;  st.oy *= z / old;                 // keep the same spot of the photo in the middle
    draw();
  }

  function reset() { st.zoom = 1; st.ox = 0; st.oy = 0; draw(); }

  // Dragging with a mouse or a finger (pointer events cover both).
  let last = null;
  frame.addEventListener('pointerdown', e => {
    last = { x: e.clientX, y: e.clientY };
    frame.setPointerCapture(e.pointerId);
    frame.classList.add('dragging');
  }, { signal: ac.signal });
  frame.addEventListener('pointermove', e => {
    if (!last) return;
    st.ox += e.clientX - last.x;  st.oy += e.clientY - last.y;
    last = { x: e.clientX, y: e.clientY };
    draw();
  }, { signal: ac.signal });
  const stop = () => { last = null; frame.classList.remove('dragging'); };
  frame.addEventListener('pointerup', stop, { signal: ac.signal });
  frame.addEventListener('pointercancel', stop, { signal: ac.signal });

  // Arrow keys also move the photo, for people who don't use a mouse.
  frame.addEventListener('keydown', e => {
    const moves = { ArrowLeft: [-12, 0], ArrowRight: [12, 0], ArrowUp: [0, -12], ArrowDown: [0, 12] };
    if (!moves[e.key]) return;
    e.preventDefault();
    st.ox += moves[e.key][0];  st.oy += moves[e.key][1];
    draw();
  }, { signal: ac.signal });

  // Cut out exactly the part she sees and save it as a small WebP file.
  function toBlob() {
    const g = geometry();
    // Which rectangle of the ORIGINAL photo is inside the frame?
    const sx = -g.left / g.s, sy = -g.top / g.s, sw = g.W / g.s, sh = g.H / g.s;
    const outW = Math.min(OUT_W, Math.round(sw));        // never enlarge beyond the real pixels
    const outH = Math.round(outW * g.H / g.W);
    const canvas = document.createElement('canvas');
    canvas.width = outW;  canvas.height = outH;
    canvas.getContext('2d').drawImage(img, sx, sy, sw, sh, 0, 0, outW, outH);
    return new Promise((resolve, reject) => {
      canvas.toBlob(b => b ? resolve(b) : reject(new Error('Could not process the image')), 'image/webp', 0.85);
    });
  }

  draw();
  return { draw, setZoom, reset, toBlob, destroy: () => ac.abort() };
}

window.addEventListener('resize', () => Object.values(croppers).forEach(c => c.draw()));

/* ---------- 5. LOGIN, LOGOUT, PASSWORD ---------- */
$('login-form').addEventListener('submit', async e => {
  e.preventDefault();
  if (notReady) return;
  const btn = $('login-btn'), msg = $('login-msg');
  msg.textContent = ''; msg.className = 'msg';
  btn.disabled = true;
  const { error } = await sb.auth.signInWithPassword({
    email: $('email').value.trim(),
    password: $('password').value
  });
  btn.disabled = false;
  // One vague message on purpose, so nobody can discover which emails exist.
  if (error) msg.textContent = 'Wrong email or password.';
});

$('forgot').addEventListener('click', async () => {
  const msg = $('login-msg');
  const email = $('email').value.trim();
  if (!email) { msg.className = 'msg'; msg.textContent = 'Type your email above first, then press "Forgot password?".'; return; }
  await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
  msg.className = 'msg ok';
  msg.textContent = 'If that email has an account, a reset link is on its way.';
});

$('reset-form').addEventListener('submit', async e => {
  e.preventDefault();
  const msg = $('reset-msg'), pass = $('newpass').value;
  if (pass.length < 10) { msg.textContent = 'Please use at least 10 characters.'; return; }
  const { error } = await sb.auth.updateUser({ password: pass });
  if (error) { msg.textContent = 'Could not save the password. Please try again.'; return; }
  toast('Password changed.');
  $('newpass').value = '';
  enterDashboard();
});

$('logout').addEventListener('click', () => sb.auth.signOut());

/* ---------- 6. DASHBOARD ---------- */
async function loadRows() {
  const { data, error } = await sb.from('site_images').select('key,url,alt,path');
  if (error) throw error;
  rows = {};
  data.forEach(r => { rows[r.key] = r; });
}

async function enterDashboard() {
  showView('dash');
  try { await loadRows(); } catch (e) { console.error('Could not load photos:', e); toast(friendly(e), true); }
  renderCards();
  try { await loadProjects(); } catch (e) { console.error('Could not load projects:', e); toast(friendly(e), true); }
  renderProjects();
  try { await loadSettings(); } catch (e) { console.error('Could not load settings:', e); toast(friendly(e), true); }
  renderSettings();
  try { await loadClients(); } catch (e) { console.error('Could not load clients:', e); toast(friendly(e), true); }
  renderClients();
}

// Build elements with plain DOM calls (safe, no HTML strings).
function el(tag, props, children) {
  const n = document.createElement(tag);
  Object.assign(n, props || {});
  (children || []).forEach(c => n.append(c));
  return n;
}

// Every card has exactly the same parts in the same order, so the cards always line up.
function renderCards() {
  const box = $('cards');
  Object.values(croppers).forEach(c => c.destroy());
  croppers = {};
  box.replaceChildren();

  SLOTS.forEach(slot => {
    const saved = rows[slot.key];
    const ctl = { crop: null };            // ctl.crop exists only after she picks a new photo

    // The frame: shows the saved photo, or the crop tool once she picks a new one.
    const preview = el('div', { className: 'preview ' + slot.shape });
    preview.replaceChildren(saved
      ? el('img', { src: saved.url, alt: saved.alt })
      : el('span', { className: 'ph-text', textContent: 'No photo yet. The website shows its default.' }));

    const file = el('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp', id: 'file-' + slot.key });
    const zoom = el('input', { type: 'range', id: 'zoom-' + slot.key, min: '1', max: '3', step: '0.01', value: '1', disabled: true });
    const resetBtn = el('button', { className: 'btn small line', type: 'button', textContent: 'Reset', disabled: true });
    const alt = el('input', { type: 'text', id: 'alt-' + slot.key, maxLength: 160, value: saved ? saved.alt : '', placeholder: 'e.g. Manjiri smiling with a laptop' });

    // When she picks a photo: check it, then open it in the crop tool.
    file.addEventListener('change', () => {
      const f = file.files[0];
      if (!f) return;
      if (!/^image\/(jpeg|png|webp)$/.test(f.type)) { toast('Please use a JPG, PNG or WebP photo.', true); file.value = ''; return; }
      if (f.size > MAX_INPUT_MB * 1024 * 1024) { toast('That photo is bigger than ' + MAX_INPUT_MB + ' MB.', true); file.value = ''; return; }

      const img = el('img', { className: 'crop-img', alt: 'Photo being adjusted', draggable: false });
      img.onload = () => {
        if (ctl.crop) ctl.crop.destroy();
        preview.className = 'preview cropping ' + slot.shape;
        preview.tabIndex = 0;
        preview.setAttribute('aria-label', 'Photo frame. Drag the photo or use the arrow keys to move it.');
        preview.replaceChildren(img);
        ctl.crop = croppers[slot.key] = makeCropper(preview, img);
        zoom.value = '1';  zoom.disabled = false;  resetBtn.disabled = false;
      };
      img.onerror = () => { toast('That photo could not be opened. Please try another.', true); file.value = ''; };
      img.src = URL.createObjectURL(f);
    });
    zoom.addEventListener('input', () => { if (ctl.crop) ctl.crop.setZoom(+zoom.value); });
    resetBtn.addEventListener('click', () => { if (ctl.crop) { ctl.crop.reset(); zoom.value = '1'; } });

    const saveBtn = el('button', { className: 'btn blue', type: 'button', textContent: 'Save' });
    saveBtn.addEventListener('click', () => saveSlot(slot, ctl, alt, saveBtn));

    const buttons = [saveBtn];
    if (saved) {
      const rm = el('button', { className: 'btn danger', type: 'button', textContent: 'Remove photo' });
      let armed = false;                       // two-step delete: first click arms, second click deletes
      rm.addEventListener('click', () => {
        if (!armed) {
          armed = true; rm.textContent = 'Click again to confirm';
          setTimeout(() => { armed = false; rm.textContent = 'Remove photo'; }, 4000);
          return;
        }
        removeSlot(slot, rm);
      });
      buttons.push(rm);
    }

    box.append(el('article', { className: 'card' }, [
      el('h2', { textContent: slot.title }),
      el('p', { className: 'hint', textContent: slot.hint }),
      preview,
      el('label', { htmlFor: 'file-' + slot.key }, ['Choose a new photo', file]),
      el('div', { className: 'zoom-row' }, [
        el('label', { htmlFor: 'zoom-' + slot.key }, ['Zoom (and drag the photo to move it)', zoom]),
        resetBtn
      ]),
      el('label', { htmlFor: 'alt-' + slot.key }, ['Describe the photo (for screen readers and Google)', alt]),
      el('div', { className: 'row' }, buttons)
    ]));
  });
}

// SAVE: cut out the framed part -> upload file -> save its address in the table -> delete the old file.
async function saveSlot(slot, ctl, altInput, btn) {
  const alt = altInput.value.trim();
  const old = rows[slot.key];

  if (!ctl.crop && !old) { toast('Please choose a photo first.', true); return; }
  if (!alt) { toast('Please describe the photo in a few words.', true); return; }

  btn.disabled = true; btn.textContent = 'Saving...';
  try {
    let url = old && old.url, path = old && old.path;

    if (ctl.crop) {
      const blob = await ctl.crop.toBlob();
      const newPath = slot.key + '-' + Date.now() + '.webp';   // a new name each time, so browsers never show a stale photo
      const up = await sb.storage.from(BUCKET).upload(newPath, blob, { contentType: 'image/webp', cacheControl: '3600' });
      if (up.error) throw up.error;
      url = sb.storage.from(BUCKET).getPublicUrl(newPath).data.publicUrl;
      path = newPath;
    }

    // upsert = "insert it, or update it if the key already exists"
    const { error } = await sb.from('site_images').upsert({
      key: slot.key, url, alt, path, updated_at: new Date().toISOString()
    });
    if (error) throw error;

    // Only after the new photo is safely saved do we delete the old file.
    if (ctl.crop && old && old.path && old.path !== path) {
      const { error: remErr } = await withTimeout(sb.storage.from(BUCKET).remove([old.path]), 10000, 'Old photo deletion timed out');
      if (remErr) throw remErr;
    }

    toast('Saved. Your website now shows the new photo.');
    await loadRows();
    renderCards();
  } catch (e) {
    console.error(e);
    toast(friendly(e), true);
    btn.disabled = false; btn.textContent = 'Save';
  }
}

async function removeSlot(slot, btn) {
  const old = rows[slot.key];
  if (!old) return;
  btn.disabled = true;
  try {
    const { error } = await sb.from('site_images').delete().eq('key', slot.key);
    if (error) throw error;
    if (old.path) {
      const { error: remErr } = await withTimeout(sb.storage.from(BUCKET).remove([old.path]), 10000, 'Old photo deletion timed out');
      if (remErr) throw remErr;
    }
    toast('Photo removed. The website shows its default again.');
    await loadRows();
    renderCards();
  } catch (e) {
    console.error(e);
    toast(friendly(e), true);
    btn.disabled = false;
  }
}

/* ---------- 6b. PROJECTS (admin version 2) ---------- */
let projects = [];        // the saved project rows, looked up by id
let editingId = null;     // id of the project being edited; null = add new
let projCropper = null;   // the crop tool for the project cover (if any)
let projCoverPath = null; // storage path of the cover being replaced (to delete after save)

// Fetch all projects from the database.
async function loadProjects() {
  const { data, error } = await sb
    .from('projects')
    .select('*')
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: false });
  if (error) throw error;
  projects = data || [];
}

// Build the project list cards.
function renderProjects() {
  const box = $('projects-list');
  box.replaceChildren();

  if (projects.length === 0) {
    box.append(el('p', { className: 'muted', textContent: 'No projects yet. Press "+ Add project" to create one.' }));
    return;
  }

  projects.forEach(p => {
    const excerpt = p.challenge || p.did || 'No description yet.';
    const cover = el('div', { className: 'cover' }, [
      p.cover_url
        ? el('img', { src: p.cover_url, alt: p.cover_alt || 'Project cover', loading: 'lazy' })
        : el('div', { className: 'empty', textContent: 'No cover image' })
    ]);
    if (p.featured) cover.append(el('span', { className: 'feat-badge', textContent: 'FEATURED' }));

    const card = el('article', { className: 'proj-card', 'data-id': p.id }, [
      cover,
      el('div', { className: 'body' }, [
        el('h3', { className: 'title', textContent: p.title }),
        el('span', { className: 'cat', textContent: p.category }),
        el('p', { className: 'excerpt', textContent: excerpt })
      ])
    ]);
    card.style.cursor = 'pointer';
    card.addEventListener('click', () => openEditor(p));
    box.append(card);
  });
}

// Open the editor for an existing project (p) or for a new one (p = null).
function openEditor(p) {
  editingId = p ? p.id : null;
  projCropper = null;
  projCoverPath = p ? p.cover_path : null;

  $('editor-title').textContent = p ? 'Edit project' : 'New project';
  $('proj-delete').hidden = !p;
  $('project-form').reset();

  $('proj-title').value = p ? p.title : '';
  $('proj-category').value = p ? p.category : '';
  $('proj-challenge').value = p ? p.challenge : '';
  $('proj-did').value = p ? p.did : '';
  $('proj-result-num').value = p ? p.result_num : '';
  $('proj-result-text').value = p ? p.result_text : '';
  $('proj-reel').value = p ? p.reel_link : '';
  $('proj-featured').checked = p ? !!p.featured : false;
  $('proj-cover-alt').value = p ? p.cover_alt : '';

  const preview = $('proj-cover-preview');
  const controls = $('proj-cover-controls');
  preview.replaceChildren();
  controls.hidden = true;

  if (p && p.cover_url) {
    preview.append(el('img', { src: p.cover_url, alt: p.cover_alt || 'Project cover' }));
  } else {
    preview.append(el('span', { className: 'empty', textContent: 'No cover image yet' }));
  }

  $('projects-list').hidden = true;
  $('project-editor').hidden = false;
  $('proj-title').focus();
}

function hideEditor() {
  if (projCropper) { projCropper.destroy(); projCropper = null; }
  $('project-editor').hidden = true;
  $('projects-list').hidden = false;
  loadProjects().then(renderProjects).catch(e => console.error('[ADMIN] reload failed', e));
}

// Open the crop tool for a newly chosen cover file.
function openProjCoverCropper(file) {
  const img = el('img', { className: 'crop-img', alt: 'Cover being adjusted', draggable: false });
  img.onload = () => {
    if (projCropper) projCropper.destroy();
    const preview = $('proj-cover-preview');
    preview.className = 'preview rect cropping';
    preview.tabIndex = 0;
    preview.setAttribute('aria-label', 'Cover frame. Drag the photo or use the arrow keys to move it.');
    preview.replaceChildren(img);
    projCropper = makeCropper(preview, img);
    $('proj-cover-controls').hidden = false;
    $('proj-zoom').value = '1'; $('proj-zoom').disabled = false;
    $('proj-reset').disabled = false;
  };
  img.onerror = () => { toast('That photo could not be opened. Please try another.', true); $('proj-cover').value = ''; };
  img.src = URL.createObjectURL(file);
}

// SAVE project: crop + upload cover -> insert/update row -> delete old cover file.
// A finally block guarantees the Save button always resets, even if something hangs.
async function saveProject() {
  const title = $('proj-title').value.trim();
  if (!title) { toast('Please give the project a name.', true); $('proj-title').focus(); return; }

  const btn = $('proj-save');
  btn.disabled = true; btn.textContent = 'Saving...';

  if (!sb) { toast('Supabase is not connected. Check config.js.', true); btn.disabled = false; btn.textContent = 'Save project'; return; }

  try {
    console.log('[ADMIN] saveProject: starting, editingId=', editingId);
    let coverUrl = null, coverAlt = $('proj-cover-alt').value.trim(), coverPath = projCoverPath;
    const old = projects.find(p => p.id === editingId);

    // If she adjusted a new cover, cut it out and upload it.
    if (projCropper) {
      console.log('[ADMIN] saveProject: cropping new cover');
      const blob = await projCropper.toBlob();
      const newPath = 'project-covers-' + (editingId || Date.now()) + '-' + Date.now() + '.webp';
      const up = await withTimeout(sb.storage.from(BUCKET).upload(newPath, blob, { contentType: 'image/webp', cacheControl: '3600' }), 10000, 'Cover upload timed out');
      if (up.error) throw up.error;
      coverUrl = sb.storage.from(BUCKET).getPublicUrl(newPath).data.publicUrl;
      coverPath = newPath;
      console.log('[ADMIN] saveProject: cover uploaded, url=', coverUrl);
    } else if (old) {
      coverUrl = old.cover_url;
      coverAlt = old.cover_alt;
    }

    const row = {
      title,
      category: $('proj-category').value.trim() || 'Brand',
      challenge: $('proj-challenge').value.trim(),
      did: $('proj-did').value.trim(),
      result_num: $('proj-result-num').value.trim(),
      result_text: $('proj-result-text').value.trim(),
      reel_link: $('proj-reel').value.trim(),
      cover_url: coverUrl || '',
      cover_alt: coverAlt,
      cover_path: coverPath,
      featured: $('proj-featured').checked,
      sort_order: projects.length + 1,
      updated_at: new Date().toISOString()
    };

    console.log('[ADMIN] saveProject: saving to database, editingId=', editingId);
    let error;
    if (editingId) {
      row.id = editingId;
      const r = await withTimeout(sb.from('projects').upsert(row), 10000, 'Database save timed out');
      error = r.error;
    } else {
      const r = await withTimeout(sb.from('projects').insert(row), 10000, 'Database insert timed out');
      error = r.error;
    }
    if (error) throw error;

    // Only after the new project is saved do we delete the old cover file.
    if (projCropper && old && old.cover_path && old.cover_path !== coverPath) {
      const { error: remErr } = await withTimeout(sb.storage.from(BUCKET).remove([old.cover_path]), 10000, 'Old cover deletion timed out');
      if (remErr) throw remErr;
      console.log('[ADMIN] saveProject: old cover file deleted from storage');
    }

    toast('Project saved.');
    console.log('[ADMIN] saveProject: done');
    hideEditor();
  } catch (e) {
    console.error('[ADMIN] saveProject error:', e);
    toast(friendly(e), true);
  } finally {
    btn.disabled = false;
    btn.textContent = 'Save project';
  }
}

async function deleteProject(id, coverPath) {
  if (!sb) { toast('Supabase is not connected. Check config.js.', true); return; }
  if (!id) return;
  try {
    console.log('[ADMIN] deleteProject: deleting id=', id);
    const { error } = await withTimeout(sb.from('projects').delete().eq('id', id), 10000, 'Delete timed out');
    if (error) throw error;
    if (coverPath) {
      const { error: remErr } = await withTimeout(sb.storage.from(BUCKET).remove([coverPath]), 10000, 'Cover deletion timed out');
      if (remErr) throw remErr;
      console.log('[ADMIN] deleteProject: cover file deleted from storage');
    }
    toast('Project deleted.');
    console.log('[ADMIN] deleteProject: done');
    await withTimeout(loadProjects(), 10000, 'Reload timed out');
    renderProjects();
    hideEditor();   // return to the admin page / project list
  } catch (e) {
    console.error('[ADMIN] deleteProject error:', e);
    toast(friendly(e), true);
  }
}

/* ---------- 6c. CONTACT DETAILS (email, whatsapp, social links) ---------- */
const SETTING_KEYS = ['contact_email', 'whatsapp_number', 'instagram_link', 'linkedin_link', 'clients_page', 'featured_work'];
let settings = {};   // key -> {value, label}

// Fetch contact details from the database.
async function loadSettings() {
  const { data, error } = await sb
    .from('site_settings')
    .select('key,value,label');
  if (error) throw error;
  settings = {};
  (data || []).forEach(r => { settings[r.key] = r; });
}

// Fill the input boxes with saved values.
function renderSettings() {
  const map = {
    'contact_email': 'set-email',
    'whatsapp_number': 'set-whatsapp',
    'instagram_link': 'set-instagram',
    'linkedin_link': 'set-linkedin'
  };
  Object.entries(map).forEach(([key, id]) => {
    const input = $(id);
    if (input && settings[key]) input.value = settings[key].value || '';
  });

  // Page visibility toggle buttons — update visual state from database
  applyTogglesFromSettings();
}

// Apply saved toggle state from database to the buttons.
function applyTogglesFromSettings() {
  const toggles = {
    'page-clients-visible': 'clients_page',
    'page-featured-visible': 'featured_work'
  };
  Object.entries(toggles).forEach(([id, key]) => {
    const btn = $(id);
    if (!btn) return;
    const on = settings[key] ? settings[key].value === 'true' : true;
    btn.textContent = on ? 'On' : 'Off';
    btn.className = 'toggle ' + (on ? 'on' : 'off');
  });
}

// Toggle a page visibility button on click — switches On/Off immediately.
function makeToggle(id, key) {
  const btn = $(id);
  if (!btn) return;
  btn.addEventListener('click', () => {
    const isOn = btn.classList.contains('on');
    const next = !isOn;
    btn.textContent = next ? 'On' : 'Off';
    btn.className = 'toggle ' + (next ? 'on' : 'off');
  });
}
makeToggle('page-clients-visible', 'clients_page');
makeToggle('page-featured-visible', 'featured_work');

// Save all contact details at once.
async function saveSettings() {
  const btn = $('set-save');
  btn.disabled = true; btn.textContent = 'Saving...';

  try {
    function toggleOn(id) {
      const b = $(id);
      return b ? b.classList.contains('on') : true;
    }

    const rows = [
      { key: 'contact_email', value: $('set-email').value.trim(), label: 'Email address' },
      { key: 'whatsapp_number', value: $('set-whatsapp').value.trim(), label: 'WhatsApp number' },
      { key: 'instagram_link', value: $('set-instagram').value.trim(), label: 'Instagram link' },
      { key: 'linkedin_link', value: $('set-linkedin').value.trim(), label: 'LinkedIn link' },
      { key: 'clients_page', value: toggleOn('page-clients-visible') ? 'true' : 'false', label: 'Clients page visibility' },
      { key: 'featured_work', value: toggleOn('page-featured-visible') ? 'true' : 'false', label: 'Featured work visibility' }
    ];

    for (const row of rows) {
      const { error } = await withTimeout(
        sb.from('site_settings').upsert({ ...row, updated_at: new Date().toISOString() }),
        10000, 'Save contact details timed out'
      );
      if (error) throw error;
    }

    toast('Contact details saved.');
    await loadSettings();
    applyTogglesFromSettings();
  } catch (e) {
    console.error('[ADMIN] saveSettings error:', e);
    toast(friendly(e), true);
  } finally {
    btn.disabled = false;
    btn.textContent = 'Save contact details';
  }
}

/* ---------- 7. START ---------- */
if (notReady) {
  showView('login');
  $('login-msg').textContent = 'Setup needed: put your Supabase URL and key in config.js.';
} else {
  // Runs once on load and again whenever she logs in or out.
  sb.auth.onAuthStateChange((event, session) => {
    // setTimeout avoids a known Supabase deadlock when calling it from inside this callback.
    setTimeout(() => {
      if (event === 'PASSWORD_RECOVERY') showView('reset');
      else if (session) enterDashboard();
      else showView('login');
    }, 0);
  });

  // Project editor wiring
  $('add-project').addEventListener('click', () => openEditor(null));
  $('back-to-projects').addEventListener('click', hideEditor);
  $('proj-cancel').addEventListener('click', hideEditor);
  $('proj-cover').addEventListener('change', e => { const f = e.target.files[0]; if (f) openProjCoverCropper(f); });
  $('proj-zoom').addEventListener('input', () => { if (projCropper) projCropper.setZoom(+$('proj-zoom').value); });
  $('proj-reset').addEventListener('click', () => { if (projCropper) { projCropper.reset(); $('proj-zoom').value = '1'; } });
  $('proj-save').addEventListener('click', saveProject);
  $('proj-delete').addEventListener('click', () => {
    if (!editingId) return;
    const old = projects.find(p => p.id === editingId);
    deleteProject(editingId, old ? old.cover_path : null);
  });

  $('set-save').addEventListener('click', saveSettings);

  // Clients wiring
  $('add-client').addEventListener('click', async () => {
    const { data, error } = await withTimeout(sb.from('clients').insert({
      name: 'New client', logo_url: '', website_link: '', sort_order: clients.length + 1
    }), 10000, 'Add client timed out');
    if (error) { toast(friendly(error), true); return; }
    toast('New client added. Fill in the details below.');
    await loadClients();
    renderClients();
  });
}

/* ---------- 6d. CLIENTS (each client gets its own row) ---------- */
let clients = [];          // saved client rows

// Fetch all clients from the database.
async function loadClients() {
  const { data, error } = await sb
    .from('clients')
    .select('*')
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: false });
  if (error) throw error;
  clients = data || [];
}

// Build the client list - each client is its own editable row.
function renderClients() {
  const box = $('clients-list');
  box.replaceChildren();

  if (clients.length === 0) {
    box.append(el('p', { className: 'muted', textContent: 'No clients yet. Press "+ Add client" to create one.' }));
    return;
  }

  clients.forEach(c => {
    const card = el('article', { className: 'proj-card', 'data-id': c.id }, [
      el('div', { className: 'cover' }, [
        c.logo_url
          ? el('img', { src: c.logo_url, alt: c.name, loading: 'lazy' })
          : el('div', { className: 'empty', textContent: 'No logo' })
      ]),
      el('div', { className: 'body' }, [
        el('div', { className: 'row' }, [
          el('label', { style: 'flex:1' }, ['Name', el('input', { id: 'client-name-' + c.id, type: 'text', value: c.name })]),
          el('label', { style: 'flex:1' }, ['Website', el('input', { id: 'client-web-' + c.id, type: 'url', value: c.website_link })]),
        ]),
        el('label', { style: 'display:block;margin-top:10px' }, ['Logo', el('input', { id: 'client-logo-' + c.id, type: 'file', accept: 'image/jpeg,image/png,image/webp' })]),
        el('div', { id: 'client-logo-preview-' + c.id, className: 'preview rect', style: 'margin-top:8px;aspect-ratio:4/3' }),
        el('label', { style: 'display:flex;align-items:center;gap:8px;margin-top:10px;cursor:pointer' }, [
          el('input', { id: 'client-visible-' + c.id, type: 'checkbox', checked: c.visible !== false }),
          el('span', { textContent: c.visible !== false ? 'Show on website' : 'Hide on website' })
        ]),
        el('div', { className: 'actions', style: 'margin-top:14px' }, [
          el('button', { className: 'btn blue', type: 'button', textContent: 'Save' }),
          el('button', { className: 'btn danger', type: 'button', textContent: 'Remove' })
        ])
      ])
    ]);

    const nameInput = card.querySelector('#client-name-' + c.id);
    const webInput = card.querySelector('#client-web-' + c.id);
    const logoInput = card.querySelector('#client-logo-' + c.id);
    const preview = card.querySelector('#client-logo-preview-' + c.id);
    const saveBtn = card.querySelector('.btn.blue');
    const removeBtn = card.querySelector('.btn.danger');

    let localCropper = null;

    logoInput.addEventListener('change', e => {
      const f = e.target.files[0];
      if (!f) return;
      const img = el('img', { className: 'crop-img', alt: 'Logo being adjusted', draggable: false });
      img.onload = () => {
        if (localCropper) localCropper.destroy();
        preview.className = 'preview rect cropping';
        preview.replaceChildren(img);
        localCropper = makeCropper(preview, img);
      };
      img.src = URL.createObjectURL(f);
    });

    const visibleInput = card.querySelector('#client-visible-' + c.id);

    saveBtn.addEventListener('click', async () => {
      saveBtn.disabled = true; saveBtn.textContent = 'Saving...';
      try {
        let logoUrl = c.logo_url;
        let path = c.cover_path;

        if (localCropper) {
          const blob = await localCropper.toBlob();
          const newPath = 'client-logos-' + c.id + '-' + Date.now() + '.webp';
          const up = await withTimeout(sb.storage.from(BUCKET).upload(newPath, blob, { contentType: 'image/webp', cacheControl: '3600' }), 10000, 'Logo upload timed out');
          if (up.error) throw up.error;
          logoUrl = sb.storage.from(BUCKET).getPublicUrl(newPath).data.publicUrl;
          path = newPath;
        }

        const { error } = await withTimeout(sb.from('clients').upsert({
          id: c.id,
          name: nameInput.value.trim() || c.name,
          logo_url: logoUrl,
          website_link: webInput.value.trim() || '',
          visible: visibleInput.checked,
          cover_path: path,
          sort_order: c.sort_order,
          updated_at: new Date().toISOString()
        }), 10000, 'Save client timed out');
        if (error) throw error;

        if (localCropper && c.cover_path && c.cover_path !== path) {
          const { error: remErr } = await withTimeout(sb.storage.from(BUCKET).remove([c.cover_path]), 10000, 'Old logo deletion timed out');
          if (remErr) throw remErr;
        }

        toast('Client saved.');
        await loadClients();
        renderClients();
      } catch (e) {
        console.error(e);
        toast(friendly(e), true);
        saveBtn.disabled = false; saveBtn.textContent = 'Save';
      }
    });

    removeBtn.addEventListener('click', async () => {
      if (!confirm('Remove this client?')) return;
      removeBtn.disabled = true;
      try {
        const { error } = await withTimeout(sb.from('clients').delete().eq('id', c.id), 10000, 'Remove client timed out');
        if (error) throw error;
        if (c.cover_path) {
          const { error: remErr } = await withTimeout(sb.storage.from(BUCKET).remove([c.cover_path]), 10000, 'Logo deletion timed out');
          if (remErr) throw remErr;
        }
        toast('Client removed.');
        await loadClients();
        renderClients();
      } catch (e) {
        console.error(e);
        toast(friendly(e), true);
        removeBtn.disabled = false;
      }
    });

    box.append(card);
  });
}