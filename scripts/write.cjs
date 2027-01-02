/* How a generator hands over a file. With --check nothing is written: a file that would change is named, and the exit code is 1. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),root=path.join(__dirname,'..');
module.exports=(file,text)=>{
 const at=path.join(root,file);
 if(!process.argv.includes('--check'))return fs.writeFileSync(at,text);
 if(fs.existsSync(at)&&fs.readFileSync(at,'utf8')===text)return;
 console.error('Out of date: '+file+'. Run node scripts/'+path.basename(process.argv[1]));process.exitCode=1;
};
