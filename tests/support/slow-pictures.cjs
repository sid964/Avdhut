/* Makes every page draw slowly, as on GitHub, where there is no graphics card. A test that is only right
   on a fast computer fails here instead of now and then there.
   Usage: node --require ./tests/support/slow-pictures.cjs tests/grid-browser.cjs   (SLOW_MS=80: added to each picture) */
'use strict';
const {chromium}=require('playwright'),ms=Number(process.env.SLOW_MS||80),launch=chromium.launch.bind(chromium);
if(!(ms>0&&ms<=1000)){console.error('SLOW_MS must be between 1 and 1000.');process.exit(2);}
const slow=ms=>{const busy=()=>{const t=performance.now();while(performance.now()-t<ms);requestAnimationFrame(busy);};requestAnimationFrame(busy);};
chromium.launch=async options=>{
 const browser=await launch(options),context=browser.newContext.bind(browser);
 browser.newContext=async options=>{const made=await context(options);await made.addInitScript(slow,ms);return made;};
 browser.newPage=async options=>(await browser.newContext(options)).newPage();
 return browser;
};
