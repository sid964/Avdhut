/* Joins the stylesheets in `styles.order.json` into app.css, the one file the page loads.
   Edit the source files, then run: node scripts/build-styles.cjs
   `--check` reports whether app.css is up to date (used by tests/style-system.test.cjs). */
const fs=require('fs'),path=require('path'),crypto=require('crypto'),root=path.join(__dirname,'..');
const order=JSON.parse(fs.readFileSync(path.join(root,'styles.order.json'),'utf8'));
// A finger leaves ":hover" on whatever it touched last. On a laptop with a touchscreen "@media(hover:hover)" is true as
// well, so every :hover waits for a mouse or a pen (data-input, see design-accessibility.js). Its weight stays the same.
const pointed=css=>css.replace(/(?<!hover):hover(?![\w-])/g,':hover:where(html:not([data-input=touch]) *)');
// Comments and spare whitespace only. Strings and data URLs are left alone.
function squeeze(css){
 return css.split(/("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|\/\*[\s\S]*?\*\/)/).map((part,i)=>i%2?(part.startsWith('/*')?'':part):pointed(part.replace(/\s+/g,' ').replace(/ ?([{};,]) ?/g,'$1').replace(/;}/g,'}'))).join('').trim();
}
const out='/* Built by scripts/build-styles.cjs from styles.order.json. Edit the source files, not this one. */\n'+order.map(file=>{
 const dir=path.posix.dirname(file);
 const css=fs.readFileSync(path.join(root,file),'utf8').replace(/url\((['"]?)(?!data:|https?:|#)([^'")]+)\1\)/g,(m,q,u)=>'url("./'+path.posix.normalize(path.posix.join(dir,u))+'")');
 return squeeze(css);
}).join('\n')+'\n';
const target=path.join(root,'app.css'),html=path.join(root,'index.html'),stamp=crypto.createHash('sha256').update(out).digest('hex').slice(0,10);
if(process.argv.includes('--check')){
 const ok=fs.existsSync(target)&&fs.readFileSync(target,'utf8')===out&&fs.readFileSync(html,'utf8').includes('app.css?v='+stamp);
 console.log(ok?'app.css is up to date':'app.css is out of date: run node scripts/build-styles.cjs');process.exit(ok?0:1);
}
fs.writeFileSync(target,out);
fs.writeFileSync(html,fs.readFileSync(html,'utf8').replace(/app\.css\?v=\w*/g,'app.css?v='+stamp));
console.log('app.css',order.length,'files',Math.round(out.length/1024)+' KB',stamp);
