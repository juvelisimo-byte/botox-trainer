import {auth,TAB_UID} from './firebase-client.js?v=personal1';
import {onAuthStateChanged,signOut} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js';
const expected=sessionStorage.getItem(TAB_UID);
let redirecting=false;
function leave(){if(redirecting)return;redirecting=true;try{sessionStorage.removeItem(TAB_UID)}catch{}document.documentElement.style.visibility='hidden';location.replace('index.html');}
onAuthStateChanged(auth,u=>{if(!u||!u.emailVerified||u.uid!==expected)leave()});
window.addEventListener('pageshow',e=>{if(e.persisted){document.documentElement.style.visibility='hidden';location.reload();}});
const button=document.getElementById('account-guide-logout');
if(button)button.addEventListener('click',async()=>{button.disabled=true;try{await signOut(auth);leave()}catch{button.disabled=false;alert('לא ניתן להתנתק כרגע. נסו שוב.')}});
