
import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged, User } from "firebase/auth";
import { getAnalytics } from "firebase/analytics";

const firebaseConfig = {
  apiKey: "AIzaSyB7Poz1ytDWqj-5dS9nMFZnPI84JKYldfk",
  authDomain: "aurora-ai-studio-x.firebaseapp.com",
  databaseURL: "https://aurora-ai-studio-x-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "aurora-ai-studio-x",
  storageBucket: "aurora-ai-studio-x.firebasestorage.app",
  messagingSenderId: "990744714058",
  appId: "1:990744714058:web:f7a7cec435df51e3acffb3",
  measurementId: "G-3Q7JGP2MZX"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();

// Analytics is optional and might fail in some environments (like iframes)
let analytics = null;
if (typeof window !== 'undefined') {
    try {
        analytics = getAnalytics(app);
    } catch (e) {
        console.warn("Firebase Analytics failed to initialize:", e);
    }
}

export { auth, googleProvider, signInWithPopup, signOut, onAuthStateChanged };
export type { User };
