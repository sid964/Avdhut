/* The real `webLink` from app.js, for tests that stand in for the rest of the core. A copy would only test itself. */
const fs=require('node:fs'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../../app.js'),'utf8'),line=source.split('\n').find(text=>text.startsWith('const webLink='));
if(!line)throw Error('app.js no longer defines webLink on one line');
module.exports={webLink:Function('URL',line+'\nreturn webLink;')(URL)};
