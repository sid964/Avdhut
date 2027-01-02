/* Which files of the repository a visitor receives: not the documents, tests, tools and server code in the same folder. */
'use strict';
module.exports=name=>/\.(?:js|css|html|json|svg|png|webp|woff2|txt|mesh|webmanifest)$/.test(name)&&!/^(?:docs|tests|scripts|functions|automation\/scripts|browser-audit-artifacts|\.[^/]+)\//.test(name)&&!['versions.lock.json','styles.order.json','firebase.json'].includes(name);
