// Firebase SDK is loaded only on /admin, or on public pages for a browser
// where an admin has signed in before (see main.js). Visitors never load it.
import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js';
import {
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js';

const firebaseConfig = {
  apiKey: 'AIzaSyCnEPQ2bmG3a0shwDorWLjUisg7Rps514w',
  authDomain: 'knitting-shop-7526c.firebaseapp.com',
  projectId: 'knitting-shop-7526c',
  storageBucket: 'knitting-shop-7526c.firebasestorage.app',
  messagingSenderId: '662937937541',
  appId: '1:662937937541:web:9ce242512a2fbb066e2bec',
  measurementId: 'G-G5QSS2TZDF',
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);

export {
  app,
  auth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  firebaseSignOut as signOut,
};
