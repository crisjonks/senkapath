// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyDvLOxeSWyjOtriti417GAkEFyM3vShmCo",
  authDomain: "senkapath.firebaseapp.com",
  projectId: "senkapath",
  storageBucket: "senkapath.firebasestorage.app",
  messagingSenderId: "789266105380",
  appId: "1:789266105380:web:be205ae686992766c644b1",
  measurementId: "G-1W0SML4J41"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);
