/**
 * Google Authentication Service with Firebase Auth & Workspace Integration
 */

import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  signInWithPopup,
  GoogleAuthProvider,
  onAuthStateChanged,
  signOut,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

export interface AuthUser {
  displayName?: string | null;
  email?: string | null;
  photoURL?: string | null;
  uid?: string;
}

export interface AuthState {
  user: AuthUser | null;
  accessToken: string | null;
  isLoading: boolean;
}

type AuthSubscriber = (state: AuthState) => void;

// Initialize Firebase
const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);

// Provider with Google Drive scopes
const provider = new GoogleAuthProvider();
provider.addScope('https://www.googleapis.com/auth/drive.readonly');
provider.addScope('https://www.googleapis.com/auth/drive.file');
provider.setCustomParameters({
  prompt: 'select_account',
});

// In-memory cache for token (as required by security guidelines)
let cachedAccessToken: string | null = null;

let currentAuthState: AuthState = {
  user: null,
  accessToken: null,
  isLoading: true,
};

const subscribers = new Set<AuthSubscriber>();

function notifySubscribers() {
  subscribers.forEach((cb) => {
    try {
      cb({ ...currentAuthState });
    } catch (e) {
      console.error('Auth subscriber error:', e);
    }
  });
}

// Listen to Firebase Auth state changes
onAuthStateChanged(auth, async (firebaseUser) => {
  if (firebaseUser) {
    const user: AuthUser = {
      displayName: firebaseUser.displayName,
      email: firebaseUser.email,
      photoURL: firebaseUser.photoURL,
      uid: firebaseUser.uid,
    };
    currentAuthState = {
      user,
      accessToken: cachedAccessToken,
      isLoading: false,
    };
  } else {
    cachedAccessToken = null;
    currentAuthState = {
      user: null,
      accessToken: null,
      isLoading: false,
    };
  }
  notifySubscribers();
});

export function subscribeToAuth(callback: AuthSubscriber): () => void {
  subscribers.add(callback);
  callback({ ...currentAuthState });
  return () => {
    subscribers.delete(callback);
  };
}

/**
 * Sign in with Google (via official Firebase Auth popup)
 * Also includes an option to use a Demo/Mock account if desired for quick UI testing.
 */
export async function signInWithGoogle(): Promise<{ user: AuthUser; accessToken: string }> {
  // If already signed in with a token, return it
  if (currentAuthState.user && currentAuthState.accessToken) {
    return {
      user: currentAuthState.user,
      accessToken: currentAuthState.accessToken,
    };
  }

  return new Promise((resolve, reject) => {
    const modalId = 'google-auth-login-dialog';
    const existing = document.getElementById(modalId);
    if (existing) {
      existing.remove();
    }

    const overlay = document.createElement('div');
    overlay.id = modalId;
    overlay.dir = 'rtl';
    overlay.className = 'fixed inset-0 z-70 flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm';

    overlay.innerHTML = `
      <div class="w-full max-w-md p-6 rounded-2xl border text-white shadow-2xl flex flex-col gap-4 text-right"
           style="background-color: #18181B; border-color: #27272A; font-family: system-ui, sans-serif;">
        <div class="flex items-center justify-between border-b pb-3" style="border-color: #27272A;">
          <h2 class="text-base font-bold text-white">התחברות לחשבון Google</h2>
          <button id="auth-dialog-close" class="text-zinc-400 hover:text-white text-lg px-2">✕</button>
        </div>

        <p class="text-xs text-zinc-300 leading-relaxed">
          בחר כיצד להתחבר לצורך בדיקת הרכיב ב-Test Bench:
        </p>

        <!-- Option 1: Official Google Sign-In Popup (Real Drive Access) -->
        <button id="auth-btn-real-google" class="w-full p-4 rounded-xl border flex items-center justify-between transition-all hover:border-[#3B82F6] hover:bg-white/5 group"
                style="background-color: #27272A; border-color: #3B82F6;">
          <div class="text-right">
            <div class="text-sm font-bold text-white group-hover:text-[#3B82F6]">התחבר עם חשבון Google האמיתי שלך</div>
            <div class="text-[11px] text-zinc-400 mt-0.5">פתיחת חלון התחברות רשמי של Google לגישה חיה ל-Google Drive</div>
          </div>
          <div class="w-8 h-8 rounded-full bg-white flex items-center justify-center shrink-0">
            <svg version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" class="w-5 h-5">
              <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"></path>
              <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"></path>
              <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"></path>
              <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"></path>
            </svg>
          </div>
        </button>

        <!-- Option 2: Mock Demo Account -->
        <button id="auth-btn-demo" class="w-full p-3.5 rounded-xl border flex items-center justify-between hover:border-[#F7EB33] transition-colors group"
                style="background-color: #27272A; border-color: #3F3F46;">
          <div class="text-right">
            <div class="text-sm font-semibold text-white group-hover:text-[#F7EB33]">חשבון בדיקה מדומה (Mock Demo)</div>
            <div class="text-[11px] text-zinc-400">בדיקה עם נתוני הדגמה ללא צורך בהתחברות לחשבון אמיתי</div>
          </div>
          <span class="text-xs px-2.5 py-1 rounded-full font-bold text-black" style="background-color: #F7EB33;">הדגמה</span>
        </button>
      </div>
    `;

    document.body.appendChild(overlay);

    const cleanup = () => {
      overlay.remove();
    };

    const closeBtn = overlay.querySelector('#auth-dialog-close');
    closeBtn?.addEventListener('click', () => {
      cleanup();
      reject(new Error('ההתחברות בוטלה'));
    });

    // Real Google Sign-In
    const realGoogleBtn = overlay.querySelector('#auth-btn-real-google');
    realGoogleBtn?.addEventListener('click', async () => {
      try {
        realGoogleBtn.setAttribute('disabled', 'true');
        realGoogleBtn.classList.add('opacity-50');

        const result = await signInWithPopup(auth, provider);
        const credential = GoogleAuthProvider.credentialFromResult(result);
        if (!credential?.accessToken) {
          throw new Error('לא התקבל Access Token מ-Google');
        }

        cachedAccessToken = credential.accessToken;
        const user: AuthUser = {
          displayName: result.user.displayName,
          email: result.user.email,
          photoURL: result.user.photoURL,
          uid: result.user.uid,
        };

        currentAuthState = {
          user,
          accessToken: cachedAccessToken,
          isLoading: false,
        };
        notifySubscribers();

        cleanup();
        resolve({ user, accessToken: cachedAccessToken });
      } catch (err: any) {
        realGoogleBtn.removeAttribute('disabled');
        realGoogleBtn.classList.remove('opacity-50');
        alert(`שגיאת התחברות: ${err.message || err}`);
      }
    });

    // Demo Account
    const demoBtn = overlay.querySelector('#auth-btn-demo');
    demoBtn?.addEventListener('click', () => {
      cleanup();
      const mockUser: AuthUser = {
        displayName: 'ישראל ישראלי (דמו)',
        email: 'test.user@example.com',
        photoURL: null,
        uid: 'demo-user-123',
      };
      const mockToken = 'mock-test-bench-token-valid';
      cachedAccessToken = mockToken;
      currentAuthState = { user: mockUser, accessToken: mockToken, isLoading: false };
      notifySubscribers();
      resolve({ user: mockUser, accessToken: mockToken });
    });
  });
}

/**
 * Log out from Google session
 */
export async function logoutGoogle(): Promise<void> {
  await signOut(auth);
  cachedAccessToken = null;
  currentAuthState = { user: null, accessToken: null, isLoading: false };
  notifySubscribers();
}
