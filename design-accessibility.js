/* Keep existing navigation buttons and routes. Expose the selected page to screen readers. */
(() => {
  'use strict';
  const navs = [...document.querySelectorAll('.rail-nav, .bottom-nav')];
  if (!navs.length || !('MutationObserver' in window)) return;
  const sync = nav => {
    for (const button of nav.querySelectorAll('button[data-tab]')) {
      if (button.classList.contains('active')) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    }
  };
  for (const nav of navs) {
    sync(nav);
    const observer = new MutationObserver(changes => {
      if (changes.some(change => change.attributeName === 'class')) sync(nav);
    });
    observer.observe(nav, {subtree: true, attributes: true, attributeFilter: ['class']});
  }
  // The account label is icon-only at phone widths; keep the actual status
  // available to assistive technology even when the visible text is concealed.
  const account = document.getElementById('accountBtn');
  if (account) {
    const syncAccount = () => {
      const visibleStatus = (account.textContent || '').trim().replace(/\s+/g, ' ').slice(0,80);
      account.setAttribute('aria-label', visibleStatus
        ? 'Google account and sync: ' + visibleStatus
        : 'Google account and sync status');
    };
    const accountObserver = new MutationObserver(syncAccount);
    accountObserver.observe(account, {
      childList: true, subtree: true, characterData: true,
      attributes: true, attributeFilter: ['data-state']
    });
    syncAccount();
  }
})();

// A laptop can have a mouse, a pen and a touchscreen at once, so a media query cannot say which one is in use.
// <html data-input="touch"> can: from a touch until the mouse or pen moves again. The stylesheets read it for :hover.
// The mouse events that a browser makes up after a tap have no pointer event, so they do not count.
(() => {
  const root = document.documentElement;
  const note = event => {
    const touch = event.pointerType === 'touch';
    if (touch === (root.dataset.input === 'touch')) return;
    if (touch) root.dataset.input = 'touch';
    else delete root.dataset.input;
  };
  for (const name of ['pointerdown','pointermove']) document.addEventListener(name, note, {passive:true,capture:true});
})();

// Some touch browsers defer :active until pointerup. Never prevent native
// scrolling or capture the pointer. A pan cancels feedback immediately.
(() => {
  let pressed;
  function release() {
    pressed?.removeAttribute('data-touch-press');
    pressed = null;
  }
  document.addEventListener('pointerdown', event => {
    if (event.pointerType !== 'touch' || !event.isPrimary) return;
    release();
    pressed = event.target.closest('button:enabled,a[href],summary,[role=button],.desk-add-book');
    if (pressed && !pressed.matches('[aria-disabled=true]')) pressed.setAttribute('data-touch-press', '');
  }, {passive:true});
  for (const name of ['pointerup','pointercancel','lostpointercapture']) {
    document.addEventListener(name, event => {
      if (event.pointerType === 'touch' && event.isPrimary) release();
    }, {passive:true,capture:true});
  }
  window.addEventListener('blur',release);
})();

// Actions own the result. A missing result means cancellation, navigation or
// a stale request. Never infer a successful write from a fulfilled promise.
(() => {
  const active = new WeakMap();
  const clearFeedback = new WeakMap();
  const status = document.createElement('div');
  status.className = 'action-announcement';
  status.setAttribute('role','status');
  status.setAttribute('aria-atomic','true');
  document.body.append(status);
  document.addEventListener('click', event => {
    if (active.has(event.target.closest('button'))) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  }, true);
  window.PsychDeskFeedback = button => {
    if (!button || active.has(button)) return;
    const label = button.getAttribute('aria-label') || button.textContent.trim();
    const announce = message => { status.textContent = label + '. ' + message; };
    clearTimeout(clearFeedback.get(button));
    const request = {busy:button.getAttribute('aria-busy'),disabled:button.getAttribute('aria-disabled')};
    active.set(button,request);
    button.dataset.feedback = 'loading';
    button.setAttribute('aria-busy','true');
    button.setAttribute('aria-disabled','true');
    announce('Working…');
    return result => {
      if (active.get(button) !== request) return;
      active.delete(button);
      // Restore the caller's previous accessibility state, rather than
      // accidentally enabling a control unavailable for another reason.
      if(button.getAttribute('aria-busy')==='true'){
        if(request.busy===null)button.removeAttribute('aria-busy');
        else button.setAttribute('aria-busy',request.busy);
      }
      if(button.getAttribute('aria-disabled')==='true'){
        if(request.disabled===null)button.removeAttribute('aria-disabled');
        else button.setAttribute('aria-disabled',request.disabled);
      }
      if (!result) {
        delete button.dataset.feedback;
        return;
      }
      button.dataset.feedback = result;
      announce(result === 'success' ? 'Completed.' : 'Failed.');
      // Clear only the transient confirmation. Retry is available immediately.
      clearFeedback.set(button, setTimeout(() => {
        if (!active.has(button) && button.dataset.feedback === result) delete button.dataset.feedback;
      }, 1400));
    };
  };
})();
