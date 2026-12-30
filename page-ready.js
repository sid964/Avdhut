/* firebase-sync.js loads with async, so it can arrive before the deferred scripts it builds on.
   Importing this file makes it wait for them, without making them wait for Google. */
if(!window.PsychDeskCore?.ready)await new Promise(done=>window.addEventListener('DOMContentLoaded',done,{once:true}));
