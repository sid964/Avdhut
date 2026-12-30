/* A tiny truthful Drive status chip, kept independent of the Firebase sync badge. */
(()=>{'use strict';
const $=s=>document.querySelector(s);
const cloud=()=>window.PsychDeskCloud,auth=()=>window.PsychDeskFirebase;
let busy=false;
function update(){
 const node=$('#driveStatusChip');if(!node)return;
 const signed=Boolean(auth()?.getUserId?.()),connected=signed&&Boolean(cloud()?.isConnected?.());
 const state=!signed?'signed-out':connected?'ready':busy?'connecting':'reconnect';
 if(node.dataset.state===state&&node.dataset.checking===String(busy))return;
 node.dataset.state=state;node.dataset.checking=String(busy);
 const label=!signed?'Sign in for Drive':connected?'Drive connected':busy?'Checking Drive…':'Drive reconnect';
 const text=connected?'Connected':busy?'Connecting…':signed?'Not connected':'Drive';
 // The spoken name starts with the words on the button.
 node.title=label;node.setAttribute('aria-label',label.toLowerCase().includes(text.toLowerCase())?label:text+': '+label);
 node.innerHTML='<svg class="pd-icon" aria-hidden="true"><use href="#i-drive"/></svg><span class="drive-status-dot" aria-hidden="true"></span><span class="drive-chip-label">'+text+'</span>';
}
async function click(){
 if(busy)return;
 if(!auth()?.getUserId?.()){if(auth())auth().openAccount?.();else $('#accountBtn')?.click();return;}
 if(cloud()?.isConnected?.()){cloud()?.openSettings?.();return;}
 const finish=window.PsychDeskFeedback?.($('#driveStatusChip'));
 busy=true;update();
 try{
  await cloud()?.connectDrive?.();
  await cloud()?.verifyDriveConnection?.();
  if(cloud()?.isConnected?.())finish?.('success');
  window.PsychDeskCore?.toast?.('Google Drive is connected.');
 }catch(error){
  finish?.('error');
  window.PsychDeskCore?.toast?.(String(error?.message||error).slice(0,130));
 }finally{finish?.();busy=false;update();}
}
document.addEventListener('click',event=>{if(event.target.closest('#driveStatusChip')){event.preventDefault();void click();}});
window.addEventListener('psychdesk:drive-connected',update);
window.addEventListener('psychdesk:drive-disconnected',update);
window.addEventListener('psychdesk:account-ready',update);
window.addEventListener('psychdesk:login-complete',update);
window.addEventListener('psychdesk:session-reset',update);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')update()});
// Local status only; no network polling or repeated animation recreation.
setInterval(()=>{if(!document.hidden)update();},1000);
update();
window.PsychDeskDriveIndicator={update};
})();