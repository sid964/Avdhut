/* Keep legacy study companions in the live PsychDesk shell.
   A single same-origin frame isolates their existing CSS, scripts and storage. */
(() => {
  'use strict';
  const books = Object.freeze({
    'biological-psychology-14e': 'Biological Psychology',
    'psychopathology-9e': 'Psychopathology',
    'singh-research-methods': 'Research Methods',
    'dsm5-2013': 'DSM-5',
    'counseling-psychotherapy-corey-9e': 'Theory and Practice of Counseling and Psychotherapy',
    'abnormal-psychology-butcher': 'Abnormal Psychology',
    'social-psychology-branscombe-baron-14e': 'Social Psychology',
    'cognitive-psychology-sternberg-6e': 'Cognitive Psychology',
    'biopsychology-pinel-11e': 'Biopsychology',
    'psychology-ciccarelli-5e': 'Psychology',
    'icd-11-cddr': 'ICD-11 CDDR',
    'short-textbook-psychiatry-ahuja-7e': 'A Short Textbook of Psychiatry',
    // The books themselves, read from the reader's own files.
    'textbooks': 'Books'
  });
  const root = new URL('./', document.baseURI);
  const main = document.getElementById('main');
  if (!main) return;
  let frame, active, previousFocus, scroll = 0, previousCrumb = '', timer, routePoll, focused = false;
  const own = id => Object.prototype.hasOwnProperty.call(books, id);
  const route = () => {
    const match = /^#companion\/([a-z0-9-]+)(?:\/(.*))?$/.exec(location.hash);
    if (!match || !own(match[1])) return null;
    try { return { id: match[1], anchor: decodeURIComponent(match[2] || '') }; }
    catch { return { id: match[1], anchor: '' }; } // The place in the book is damaged, the book is not.
  };
  const bookURL = (id, anchor = '') => {
    const url = new URL(id + '.html', root);
    url.hash = anchor;
    return url;
  };
  const host = document.createElement('section');
  host.id = 'companionWorkspace';
  host.hidden = true;
  host.setAttribute('aria-label', 'Book reading workspace');
  host.innerHTML = '<header class="companion-toolbar"><button type="button" class="companion-back">Bookshelf</button><h1 tabindex="-1"></h1><button type="button" class="companion-tools-toggle" aria-expanded="false" aria-controls="companionTools">Study tools</button><button type="button" class="companion-focus" aria-pressed="false">Focus mode</button><a class="companion-standalone" target="_blank" rel="noopener">Open separately ↗</a></header><div class="companion-body"><div class="companion-frame-slot"><div class="companion-type" aria-hidden="true" hidden></div><div class="companion-desk" hidden><div class="companion-desk-book desk-original-cover"></div><div class="companion-wait"><span class="companion-progress is-unknown" aria-hidden="true"><i></i></span><p class="companion-status" role="status"></p></div></div><div class="companion-cover" aria-hidden="true" hidden><div class="companion-desk-book desk-original-cover"></div></div></div><aside id="companionTools" class="companion-tools" aria-label="Study tools" hidden><div class="companion-resizer" role="separator" aria-label="Study tools width" aria-orientation="vertical" tabindex="0" aria-valuemin="260" aria-valuemax="480" aria-valuenow="320"></div><div class="companion-tool-content"><button type="button" class="companion-tools-close" aria-label="Close tools">Close</button><h2>Dictionary</h2><label for="companionLookup">Look up a concept</label><input id="companionLookup" type="search" placeholder="Search your bookshelf" autocomplete="off"><div id="companionLookupResults" aria-live="polite"></div><section class="companion-notes"><h2>Sticky notes</h2><form id="companionNoteForm"><label for="companionNote">Capture a thought</label><textarea id="companionNote" rows="4" maxlength="4500" required></textarea><button type="submit">Save note</button><p id="companionNoteStatus" role="status"></p></form><div id="companionRecentNotes"></div></section></div></aside></div>';
  main.after(host);
  const title = host.querySelector('h1');
  const back = host.querySelector('.companion-back');
  const focus = host.querySelector('.companion-focus');
  const standalone = host.querySelector('.companion-standalone');
  const slot = host.querySelector('.companion-frame-slot');
  const status = host.querySelector('.companion-status');
  const desk = host.querySelector('.companion-desk');
  const cover = host.querySelector('.companion-cover');
  const type = host.querySelector('.companion-type');
  const progress = host.querySelector('.companion-progress');
  const motion = () => window.PsychDeskBookMotion;
  const shell = main.closest('.app-shell');
  // The sidebar is full, icons only, or hidden. The choice is remembered on this device.
  const railToggle = document.querySelector('.academic-rail-toggle');
  const railHide = document.querySelector('.rail-hide');
  const railShow = document.querySelector('.rail-show');
  const railState = () => shell.classList.contains('rail-hidden') ? 'hidden' : shell.classList.contains('academic-rail-collapsed') ? 'closed' : 'open';
  let railBefore = railState() === 'closed' ? 'closed' : 'open';
  function paintRail() {
    const state = railState(), slim = state === 'closed';
    if (railToggle) {
      railToggle.setAttribute('aria-expanded', String(!slim));
      railToggle.setAttribute('aria-label', slim ? 'Show names in the sidebar' : 'Show icons only');
      railToggle.title = slim ? 'Show names' : 'Icons only';
      railToggle.querySelector('use')?.setAttribute('href', slim ? '#i-full' : '#i-slim');
    }
    for (const option of document.querySelectorAll('[data-rail]')) option.setAttribute('aria-pressed', String(option.dataset.rail === state));
  }
  // Beside an open book the names give way to the book's own contents. The saved choice is not touched.
  let railLent = false;
  function lendRail(on) {
    if (on ? railState() !== 'open' : !railLent) return;
    railLent = on;
    shell.classList.toggle('academic-rail-collapsed', on);
    paintRail();
  }
  function setRail(state, move = true) {
    if (railState() !== 'hidden') railBefore = railLent ? 'open' : railState();
    railLent = false;
    shell.classList.toggle('academic-rail-collapsed', state === 'closed');
    shell.classList.toggle('rail-hidden', state === 'hidden');
    try { localStorage.setItem('psychdesk-rail', state); } catch {}
    paintRail();
    syncReader();
    if (move) (state === 'hidden' ? railShow : railHide)?.focus({ preventScroll: true });
    if (state === 'hidden') window.PsychDeskCore?.toast?.('Sidebar hidden. Use the button at the top left, or Ctrl+\\, to bring it back.');
  }
  // The page of notes has the window to itself. Ctrl+\ lays the sidebar beside it for a moment.
  let readingPage = false, railPeek = false;
  function setReading(on) {
    if (readingPage === on) return;
    readingPage = on; railPeek = false;
    shell.classList.toggle('companion-reading', on);
  }
  const flipRail = () => readingPage ? shell.classList.toggle('companion-reading', !(railPeek = !railPeek)) : setRail(railState() === 'hidden' ? railBefore : 'hidden', false);
  railToggle?.addEventListener('click', () => { setRail(railState() === 'closed' ? 'open' : 'closed', false); });
  railHide?.addEventListener('click', () => setRail('hidden'));
  railShow?.addEventListener('click', () => setRail(railBefore));
  document.addEventListener('click', event => { const option = event.target.closest?.('[data-rail]'); if (option) setRail(option.dataset.rail, false); });
  document.addEventListener('keydown', event => { if ((event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && event.key === '\\') { event.preventDefault(); flipRail(); } });
  paintRail();
  const toolsToggle = host.querySelector('.companion-tools-toggle');
  const tools = host.querySelector('#companionTools');
  const lookup = host.querySelector('#companionLookup');
  const results = host.querySelector('#companionLookupResults');
  const note = host.querySelector('#companionNote');
  const noteStatus = host.querySelector('#companionNoteStatus');
  const recent = host.querySelector('#companionRecentNotes');
  const resizer = host.querySelector('.companion-resizer');
  const core = () => window.PsychDeskCore;
  const textNode = (tag, text) => { const el = document.createElement(tag); el.textContent = text; return el; };
  let toolsOpen = false, lastSaved = '', ready = false; // ready: the search data has been fetched, which happens on first use
  let width = 320;
  // `slide` is for the reader's own open and close. Focus mode clears the desk at once.
  function setTools(value, slide = false) {
    const wasShown = !tools.hidden && !tools.inert;
    toolsOpen = value;
    const shown = value && !focused;
    if (!slide || !motion()?.panel(tools, shown, wasShown, () => { if (!toolsOpen || focused) tools.hidden = true; tools.inert = false; })) {
      tools.hidden = !shown;
      tools.inert = false;
    }
    toolsToggle.setAttribute('aria-expanded', String(value && !focused));
    if (value && !focused) { renderLookup(); renderNotes(); ready = false; Promise.allSettled(['dictionary', 'lookup'].map(group => window.PsychDeskFeatures?.load(group))).then(() => { ready = true; if (toolsOpen) renderLookup(); }); }
  }
  function renderLookup() {
    results.replaceChildren();
    const q = lookup.value.trim();
    if (q.length < 2) { results.append(textNode('p', 'Search the study notes and dictionary.')); return; }
    if (!ready) { results.append(textNode('p', 'Getting the notes ready to search…')); return; }
    const rows=window.PsychDeskTopics.search(q);
    function group(label,items,render){
      if(!items.length)return;
      const section=document.createElement('section'),heading=textNode('h3',label+' · '+items.length);
      section.append(heading);results.append(section);
      let shown=0;
      function more(){
        section.querySelector('.lookup-more')?.remove();
        for(const item of items.slice(shown,shown+12))section.append(render(item));
        shown+=12;
        if(shown<items.length){
          const b=textNode('button','Show more ('+(items.length-shown)+')');b.type='button';b.className='lookup-more';b.onclick=more;section.append(b);
        }
      }
      more();
    }
    function linkFor([id,part,topic,title]){
      const link=document.createElement('a');
      link.href=window.PsychDeskTopics.href(id,part,topic);
      link.append(textNode('strong',title),textNode('small',books[id]));
      link.onclick=e=>{
        if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
        e.preventDefault();setTools(false);window.PsychDeskTopics.open(id,part,topic);
      };
      return link;
    }
    group('This book',rows.filter(r=>r[0]===active?.id),linkFor);
    const lower=q.toLocaleLowerCase();
    const entries=(window.PsychDeskKnowledge?.findTerms(q,'All',false)||[]).sort((a,b)=>Number(b.term.toLocaleLowerCase()===lower)-Number(a.term.toLocaleLowerCase()===lower)||Number(b.term.toLocaleLowerCase().includes(lower))-Number(a.term.toLocaleLowerCase().includes(lower)));
    group('Dictionary',entries,item=>{
      const section=document.createElement('article');
      section.append(textNode('h3',item.term),textNode('p',item.definition),textNode('small',item.category||'General'));
      return section;
    });
    group('Other books',rows.filter(r=>r[0]!==active?.id),linkFor);
    if(!entries.length&&!rows.length)results.append(textNode('p','No matching entries.'));
  }
  function renderNotes() {
    recent.replaceChildren();
    const rows = (core()?.getData()?.stickies || []).filter(n => !n.part).slice().sort((a,b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''))).slice(0, 4);
    if (!rows.length) recent.append(textNode('p', 'No saved sticky notes yet.'));
    for (const item of rows) {
      const article = document.createElement('article');
      article.append(textNode('h3', item.title || 'Sticky note'), textNode('p', item.rawText || (item.lines || []).join(' ')));
      recent.append(article);
    }
  }
  toolsToggle.addEventListener('click', () => setTools(!toolsOpen, true));
  // On a narrow window the book's own Tools button is inside its Menu, so the panel can always be closed from itself.
  function closeTools() {
    setTools(false, true); syncReader();
    try { const bar = frame.contentDocument; [...bar.querySelectorAll('.pd-tools,.pd-more')].find(button => button.offsetWidth)?.focus({ preventScroll: true }); } catch { /* the book is being replaced */ }
  }
  tools.querySelector('.companion-tools-close').addEventListener('click', closeTools);
  tools.addEventListener('keydown', event => { if (event.key === 'Escape' && !event.defaultPrevented) { event.preventDefault(); closeTools(); } });
  lookup.addEventListener('input', renderLookup);
  host.querySelector('#companionNoteForm').addEventListener('submit', event => {
    event.preventDefault();
    const api = core(), value = note.value.trim();
    if (!api || !value || !active) return;
    const cards = window.PsychDeskStickies?.generate(value, books[active.id], '', 'cream', api.id(), []) || [];
    if (!cards.length) { noteStatus.textContent = 'Note creator unavailable.'; return; }
    const data = api.getData(), before = data.stickies;
    data.stickies = [...(Array.isArray(before) ? before : []), ...cards];
    if (api.save() === false) { data.stickies = before; noteStatus.textContent = 'Unable to save. Your text is still here.'; return; }
    note.value = '';
    noteStatus.textContent = 'Saved to Sticky Notes.';
    renderNotes();
  });
  function resizeTools(value) {
    width = Math.max(260, Math.min(480, value));
    host.style.setProperty('--companion-tools-width', width + 'px');
    resizer.setAttribute('aria-valuenow', String(width));
  }
  resizer.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    const start = event.clientX, initial = width;
    resizer.setPointerCapture(event.pointerId);
    host.classList.add('companion-resizing');
    const move = e => resizeTools(initial + start - e.clientX);
    const finish = () => { host.classList.remove('companion-resizing'); resizer.removeEventListener('pointermove', move); };
    resizer.addEventListener('pointermove', move);
    resizer.addEventListener('lostpointercapture', finish, {once:true});
  });
  resizer.addEventListener('keydown', event => {
    if (!['ArrowLeft','ArrowRight','Home','End'].includes(event.key)) return;
    event.preventDefault();
    resizeTools(event.key === 'Home' ? 260 : event.key === 'End' ? 480 : width + (event.key === 'ArrowLeft' ? 20 : -20));
  });
  function setFocus(value) {
    focused = value;
    shell?.classList.toggle('companion-focused', value);
    focus.setAttribute('aria-pressed', String(value));
    focus.textContent = value ? 'Exit focus' : 'Focus mode';
    toolsToggle.hidden = value;
    setTools(toolsOpen);
  }
  function syncFrameRoute() {
    if (!active || !frame || host.hidden) return;
    try {
      const url = new URL(frame.contentWindow.location.href);
      if (url.origin !== root.origin || url.pathname !== bookURL(active.id).pathname) return;
      standalone.href = new URL('#companion/'+active.id+(url.hash?'/'+encodeURIComponent(url.hash.slice(1)):''),root).href;
      const chapter=frame.contentDocument.querySelector('.reader-title,.reader h1')?.textContent.trim();
      window.pdBookName=chapter?chapter+' · '+books[active.id]:books[active.id];
      core()?.showCountdown();
      const next = '#companion/' + active.id + (url.hash ? '/' + encodeURIComponent(url.hash.slice(1)) : '');
      // Only while the address is still the book's: on the way out it already names the page being returned to.
      if (route() && location.hash !== next) history.replaceState(history.state, '', next);
      active.anchor = url.hash.slice(1);
      if (active.anchor.startsWith('read=')) {
        const heading = frame.contentDocument.querySelector('.reader-title,.reader h1')?.textContent.trim();
        if (heading && frame.contentWindow.PsychDeskPlace?.begun() && heading + active.anchor !== lastSaved) { lastSaved = heading + active.anchor; localStorage.setItem('psychdesk-last-read:'+core().getStorageKey(), JSON.stringify({ id: active.id, anchor: active.anchor.split('&')[0], title: heading })); }
      }
    } catch { /* The standalone link remains available if the frame is inaccessible. */ }
  }
  function watchFrame() {
    if (!frame) return;
    // Some books load a small page first, then replace it with the real one.
    let waiting = false;
    try { waiting = !!frame.contentDocument.querySelector('#loadStatus,body>main#status'); } catch {}
    if (!waiting) loaded();
    try { frame.contentWindow.addEventListener('hashchange', syncFrameRoute); } catch {}
    syncFrameRoute();
  }
  function syncReader() { tellFrame('psychdesk:reader-sync'); }
  // --- Opening ------------------------------------------------------------
  // The closed book waits on the desk until its pages are ready, then opens onto them.
  let opening = null, isLoaded = false, hasBar = false;
  function begin(id, departing) {
    // A chapter of a book opens from the same cover as its notes.
    const art = window.PsychDeskBooks?.cover?.(id === 'textbooks' ? active.anchor.split('/')[0] : id), step = opening = { landed: false, unfolding: false };
    for (const book of host.querySelectorAll('.companion-desk-book')) {
      book.style.cssText = art?.style || '';
      book.innerHTML = art?.html || '';
    }
    type.hidden = !motion()?.compose(type, art?.words);
    desk.hidden = false;
    cover.hidden = true;
    host.classList.remove('has-reader-bar', 'is-unfolding');
    host.classList.add('is-opening');
    const land = () => { desk.classList.remove('is-awaiting'); step.landed = true; unfold(step); };
    desk.classList.add('is-awaiting');
    if (!motion()?.open(departing, desk.querySelector('.companion-desk-book'), host, land)) { motion()?.fade(desk); land(); }
  }
  function unfold(step) {
    if (step !== opening || !step.landed || !isLoaded || step.unfolding) return;
    step.unfolding = true;
    // Two frames: the book paints its first page before the cover moves.
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (step !== opening) return;
      host.classList.add('is-unfolding');
      host.classList.toggle('has-own-bar', hasBar);
      cover.hidden = false;
      if (!motion()?.unfold(frame, desk, cover, type, () => { if (step === opening) settle(); })) settle();
    }));
  }
  function settle() {
    opening = null;
    desk.hidden = cover.hidden = type.hidden = true;
    host.classList.remove('is-opening', 'is-unfolding', 'has-own-bar');
    host.classList.toggle('has-reader-bar', hasBar);
  }
  function loaded() {
    clearTimeout(timer);
    isLoaded = true;
    if (opening) unfold(opening);
    else host.classList.toggle('has-reader-bar', hasBar);
  }
  function setProgress(ratio) {
    if (isLoaded || !(ratio >= 0 && ratio <= 1)) return;
    progress.classList.remove('is-unknown');
    progress.firstElementChild.style.transform = 'scaleX(' + ratio + ')';
    motion()?.ajar(desk, ratio);
    // The words behind the book light up line by line as its chapters arrive.
    [...type.children].forEach((line, i, all) => line.classList.toggle('is-lit', i < Math.round(ratio * all.length)));
  }
  // The book's own header takes over from this one as soon as it has drawn.
  window.PsychDeskCompanion = Object.freeze({
    searchAll: () => window.PsychDeskExtras?.openSearch(), lookup: text => { setFocus(false); lookup.value = text; setTools(true); lookup.focus(); },
    exit: () => exitToShelf(), tools: () => { setTools(!toolsOpen, true); syncReader(); }, focus: () => { setFocus(!focused); syncReader(); },
    rail: flipRail, state: () => ({ tools: toolsOpen, focus: focused, rail: railState() }), progress: setProgress,
    reading: on => setReading(on && !host.hidden),
    // A book that cannot load shows its own message, under this window's header.
    failed: loaded, ready: () => { hasBar = true; loaded(); }
  });
  function createFrame(target) {
    setReading(false);
    if (frame) frame.remove();
    host.classList.remove('has-reader-bar');
    isLoaded = hasBar = false;
    progress.classList.add('is-unknown');
    progress.firstElementChild.removeAttribute('style');
    active = { ...target };
    const src = bookURL(target.id, target.anchor);
    frame = document.createElement('iframe');
    frame.id = 'companionFrame';
    frame.title = books[target.id] + (target.id === 'textbooks' ? '' : ' study companion');
    frame.src = src.href;
    frame.addEventListener('load', watchFrame);
    status.textContent = 'Opening ' + books[target.id] + '…';
    desk.after(frame);
    clearTimeout(timer);
    timer = setTimeout(() => {
      status.textContent = 'Still opening the book. You can also open it separately using the link above.';
    }, 15000);
  }
  // Another chapter or topic of the book that is already open: the book turns to it and is not loaded again.
  function turnTo(anchor) {
    if (!isLoaded || active.id === 'textbooks') return false;
    try { frame.contentWindow.location.replace(bookURL(active.id, anchor).href); active.anchor = anchor; return true; }
    catch { return false; }
  }
  const tellFrame = name => { try { frame?.contentWindow.dispatchEvent(new Event(name)); } catch {} };
  function show(target) {
    const wasHidden = host.hidden;
    const departing = wasHidden ? motion()?.capture(target.id) : null;
    if (wasHidden) {
      previousFocus = document.activeElement;
      scroll = window.scrollY;
      previousCrumb = document.getElementById('railCurrentSection')?.textContent || 'Bookshelf';
    }
    host.hidden = false;
    main.hidden = true;
    if (wasHidden) lendRail(true);
    shell?.classList.add('companion-open');
    title.textContent = books[target.id];
    standalone.href = new URL('#companion/' + target.id + (target.anchor ? '/' + encodeURIComponent(target.anchor) : ''), root).href;
    const turned = frame && active.id === target.id && target.anchor && active.anchor !== target.anchor;
    const fresh = !frame || active.id !== target.id || (turned && !turnTo(target.anchor));
    if (fresh) createFrame(target);
    else {
      // The page of notes has the window to itself again, as it was left: no reflow, so the place holds.
      if (wasHidden) try { setReading(frame.contentDocument.documentElement.classList.contains('pd-reading') && matchMedia('(min-width:900px)').matches); } catch {}
      tellFrame('psychdesk:reader-shown'); syncFrameRoute();
    }
    if (toolsOpen && !focused) { renderLookup(); renderNotes(); }
    if (wasHidden) {
      // A companion may replace its own document after loading its text chunks.
      // Reconcile its URL even when document.open() removes the hash listener.
      clearInterval(routePoll);
      routePoll = setInterval(syncFrameRoute, 250);
      window.scrollTo({ top: 0, behavior: 'instant' });
      title.focus({ preventScroll: true });
    }
    // Navigation is already complete here. The rest only decorates it.
    if (fresh || (wasHidden && (departing || !isLoaded))) begin(target.id, departing);
    else if (wasHidden) motion()?.fade(slot);
    const crumb = document.getElementById('railCurrentSection');
    if (crumb) crumb.textContent = books[target.id];
  }
  function hide() {
    if (host.hidden) return;
    clearInterval(routePoll);
    syncFrameRoute();
    tellFrame('psychdesk:reader-leaving');
    const page = host.getBoundingClientRect(), returning = active?.id;
    // Leaving before the book has opened sends the closed book straight back.
    const closed = opening && !host.classList.contains('is-unfolding') ? motion()?.whereabouts(desk) : null;
    settle();
    motion()?.cancel();
    motion()?.still(frame);
    setFocus(false);
    host.hidden = true;
    window.pdBookName='';core()?.showCountdown();
    main.hidden = false;
    window.dispatchEvent(new Event('psychdesk:reader-returned'));
    shell?.classList.remove('companion-open');
    setReading(false);
    lendRail(false);
    // The page folds away beside the sidebar at the width it returns to, never across its names.
    const edge = Math.max(page.left, document.querySelector('.desktop-rail')?.getBoundingClientRect().right || 0);
    const surface = new DOMRect(edge, page.top, page.right - edge, page.height);
    const crumb = document.getElementById('railCurrentSection');
    if (crumb && active && crumb.textContent === books[active.id]) crumb.textContent = previousCrumb;
    requestAnimationFrame(() => {
      if (!host.hidden) return;
      window.scrollTo({ top: scroll, behavior: 'instant' });
      if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true });
      if (returning) motion()?.close(returning, surface, closed);
    });
  }
  function readRoute() {
    const target = route();
    if (target) show(target);
    else hide();
  }
  function searchTopics(raw){
    const q=String(raw||'').trim().normalize('NFKD').toLowerCase(),rows=window.PsychDeskTopicIndex||[],postings=window.PsychDeskTopicTerms||{};
    if(q.length<2)return [];
    const words=[...new Set(q.match(/[a-z][a-z0-9-]{2,}/g)||[])].filter(w=>Object.hasOwn(postings,w)).slice(0,24);
    const counts=new Map();
    for(const word of words)for(const i of postings[word])counts.set(i,(counts.get(i)||0)+1);
    return rows.map((row,i)=>{
      const title=row[3].toLowerCase(),hits=counts.get(i)||0;
      const full=title===q?1000:title.startsWith(q)?600:title.includes(q)?400:0;
      const heading=words.filter(w=>title.includes(w)).length;
      const match=words.length>0&&hits>=Math.max(1,Math.ceil(words.length*.7));
      return {row,score:full+heading*20+(match?hits*4:0),match:full>0||(heading>0&&heading+hits>=Math.max(1,Math.ceil(words.length*.7)))||match};
    }).filter(x=>x.match).sort((a,b)=>b.score-a.score||a.row[3].localeCompare(b.row[3])).map(x=>x.row);
  }
  window.PsychDeskTopics=Object.freeze({
    search:searchTopics,bookName:id=>books[id]||id,
    href(id,part,topic=''){
      if(!own(id)||![part,topic].every(v=>/^[\w.-]*$/.test(v)))return '';
      return '#companion/'+id+'/'+encodeURIComponent('read='+part+(topic?'&topic='+topic:''));
    },
    open(id,part,topic){
      const href=this.href(id,part,topic);
      if(href)navigate(id,decodeURIComponent(href.split('/').pop()));
      return Boolean(href);
    }
  });
  function navigate(id, anchor) {
    const next = '#companion/' + id + (anchor ? '/' + encodeURIComponent(anchor) : '');
    if (location.hash !== next) history.pushState(history.state, '', next);
    readRoute();
  }
  function exitToShelf() {
    const current = route();
    if (!current) return;
    // Explicit bookshelf navigation must not walk the iframe's chapter history.
    history.pushState({...history.state,psychdeskViewV1:{kind:'tab',tab:'today'}}, '', '#pd-today');
    hide();
    if (!main.querySelector('.desktop-bookshelf')) { scroll = 0; window.PsychDeskCore?.setTab('today'); } // The Today strip refreshes itself on psychdesk:reader-returned.
  }
  back.addEventListener('click', exitToShelf);
  focus.addEventListener('click', () => setFocus(!focused));
  document.addEventListener('click', event => {
    if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    const exhibit = event.target.closest?.('[data-explore-chapter]');
    if (exhibit) {
      const chapter = exhibit.dataset.exploreChapter, api = core();
      const rows = (window.PsychDeskBiologicalIndex || []).filter(item => item.chapter === chapter);
      const groups = new Map();
      for (const item of rows) {
        if (!groups.has(item.module)) groups.set(item.module, []);
        groups.get(item.module).push(item);
      }
      const escape = api.esc;
      const html = Array.from(groups, ([module,items]) => '<section class="academic-exhibit"><h3>'+escape(module)+'</h3><ul>'+items.map(item=>'<li>'+escape(item.term)+(item.page?' <small>· p. '+escape(String(item.page))+'</small>':'')+'</li>').join('')+'</ul></section>').join('');
      api.openModal(chapter, '<p>Indexed headings · Biological Psychology, 14th edition</p>'+html+'<p><a href="./biological-psychology-14e.html" data-exhibit-open>Open study companion →</a></p>');
      return;
    }
    const link = event.target.closest?.('a[href]');
    if (!link || link.hasAttribute('download') || (link.target && link.target !== '_self')) return;
    const url = new URL(link.href, document.baseURI);
    if (url.origin !== root.origin || !url.pathname.startsWith(root.pathname) || url.search) return;
    const id = url.pathname.slice(root.pathname.length).replace(/\.html$/, '');
    if (!own(id) || url.pathname !== bookURL(id).pathname) return;
    event.preventDefault();
    if (link.hasAttribute('data-exhibit-open')) core()?.closeModal();
    navigate(id, url.hash.slice(1));
  }, true);
  window.addEventListener('hashchange', readRoute);
  window.addEventListener('popstate', readRoute);
  window.addEventListener('psychdesk:tab-changed', event => {
    if (host.hidden) return;
    if (route()) { const tab = event.tab || 'today'; history.pushState({...history.state,psychdeskViewV1:{kind:'tab',tab}}, '', '#pd-' + tab); }
    hide();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && focused && !document.querySelector('#modalRoot .modal')) { setFocus(false); syncReader(); }
  });
  let noteScope = core()?.getStorageKey();
  function refreshAccount() {
    const next = core()?.getStorageKey();
    if (noteScope !== next) {
      noteScope = next;
      if(active&&frame)createFrame(active);
      note.value = '';
      noteStatus.textContent = '';
      lookup.value = '';
    }
    if(active&&frame&&!host.hidden)try{frame.contentWindow.PsychDeskPlace?.refresh();}catch{}
    if (toolsOpen) { renderLookup(); renderNotes(); }
  }
  window.addEventListener('psychdesk:other-tab',refreshAccount);
  window.addEventListener('psychdesk:reader-account', refreshAccount);
  window.addEventListener('psychdesk:data-replaced', refreshAccount);
  window.addEventListener('psychdesk:account-ready', refreshAccount);
  window.addEventListener('psychdesk:changed', () => { if (toolsOpen) renderNotes(); });
  readRoute();
  // No other router settles an address that begins like a book's. A book that is not here leaves the Bookshelf.
  const unknown = !route() && /^#companion\/./.test(location.hash);
  if (unknown) history.replaceState({...history.state,psychdeskViewV1:{kind:'tab',tab:'today'}}, '', '#pd-today');
  if (unknown || route()) core()?.routed?.(); // the Bookshelf waits behind the open book
})();
