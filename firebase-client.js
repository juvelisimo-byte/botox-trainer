import {getApps,getApp,initializeApp} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js';
import {getAuth} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js';
import {getFirestore} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js';
const config={apiKey:'AIzaSyAopWPOHBDh9cfMUu_XtFaizPMusXpGfoE',authDomain:'botox-trainer-yuval.firebaseapp.com',projectId:'botox-trainer-yuval',storageBucket:'botox-trainer-yuval.firebasestorage.app',messagingSenderId:'225465426563',appId:'1:225465426563:web:4c892a6b57db383cb831b6'};
const app=getApps().length?getApp():initializeApp(config);
export const auth=getAuth(app),db=getFirestore(app);
export const TAB_UID='botox_private_tab_uid_v1';
export const LOCAL_UID='botox_cloud_active_uid_v1';
