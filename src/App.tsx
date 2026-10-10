import React, { useState, useEffect } from 'react';
import {
  FolderOpen,
  LogIn,
  LogOut,
  CheckCircle2,
  HardDrive,
  FileText,
} from 'lucide-react';
import {
  signInWithGoogle,
  logoutGoogle,
  subscribeToAuth,
  AuthState,
} from './services/googleAuth';
import {
  DrivePickerModal,
  SelectedDriverResult,
} from './components/DrivePickerModal';
import {
  COLOR_BG,
  COLOR_PANEL,
  COLOR_PANEL_ALT,
  COLOR_BRAND_YELLOW,
  COLOR_ACTION_BLUE,
  COLOR_TEXT_MUTED,
  COLOR_BORDER,
  COLOR_SUCCESS_GREEN,
} from './constants';

export const App: React.FC = () => {
  const [authState, setAuthState] = useState<AuthState>({
    user: null,
    accessToken: null,
    isLoading: true,
  });
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [modalMode, setModalMode] = useState<'folder' | 'file'>('file');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [lastSelected, setLastSelected] = useState<SelectedDriverResult | null>(null);

  useEffect(() => {
    const unsubscribe = subscribeToAuth((state) => {
      setAuthState(state);
    });
    return () => unsubscribe();
  }, []);

  const handleSignIn = async () => {
    try {
      setIsSigningIn(true);
      await signInWithGoogle();
    } catch (err: any) {
      alert(`שגיאת התחברות: ${err.message || err}`);
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleOpenPicker = async (mode: 'folder' | 'file') => {
    if (!authState.accessToken) {
      try {
        setIsSigningIn(true);
        const { accessToken } = await signInWithGoogle();
        if (accessToken) {
          setModalMode(mode);
          setIsModalOpen(true);
        }
      } catch (err: any) {
        alert(`שגיאת התחברות: ${err.message || err}`);
      } finally {
        setIsSigningIn(false);
      }
      return;
    }

    setModalMode(mode);
    setIsModalOpen(true);
  };

  const handleResultSelected = (result: SelectedDriverResult) => {
    setLastSelected(result);
    setIsModalOpen(false);
  };

  return (
    <div
      dir="rtl"
      className="min-h-screen flex flex-col items-center justify-center p-6 text-white"
      style={{ backgroundColor: COLOR_BG }}
    >
      <div
        className="w-full max-w-xl p-8 rounded-2xl border shadow-2xl flex flex-col gap-6"
        style={{
          backgroundColor: COLOR_PANEL,
          borderColor: COLOR_BORDER,
        }}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b pb-4" style={{ borderColor: COLOR_BORDER }}>
          <div className="flex items-center gap-3">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center text-black font-bold"
              style={{ backgroundColor: COLOR_BRAND_YELLOW }}
            >
              <HardDrive size={22} />
            </div>
            <div>
              <h1 className="text-xl font-bold text-white">Google Drive Service Test Bench</h1>
              <p className="text-xs" style={{ color: COLOR_TEXT_MUTED }}>
                סביבת בדיקה עצמאית לרכיב הדפדפן והבחירה מ-Google Drive
              </p>
            </div>
          </div>

          {/* User Auth Status */}
          {authState.user && (
            <button
              onClick={() => logoutGoogle()}
              className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg border hover:bg-white/5 transition-colors"
              style={{ borderColor: COLOR_BORDER, color: COLOR_TEXT_MUTED }}
              title="התנתק מחשבון Google"
            >
              <LogOut size={14} />
              <span>התנתק</span>
            </button>
          )}
        </div>

        {/* User Card / Login Prompt */}
        {authState.user ? (
          <div
            className="flex items-center justify-between p-3.5 rounded-xl border text-sm"
            style={{ backgroundColor: COLOR_PANEL_ALT, borderColor: COLOR_BORDER }}
          >
            <div className="flex items-center gap-3">
              {authState.user.photoURL ? (
                <img
                  src={authState.user.photoURL}
                  alt={authState.user.displayName || 'משתמש'}
                  className="w-8 h-8 rounded-full border"
                  style={{ borderColor: COLOR_BRAND_YELLOW }}
                />
              ) : (
                <div
                  className="w-8 h-8 rounded-full flex items-center justify-center font-bold text-black"
                  style={{ backgroundColor: COLOR_BRAND_YELLOW }}
                >
                  {(authState.user.displayName || 'U')[0]}
                </div>
              )}
              <div className="text-right">
                <div className="font-semibold text-white text-xs">
                  {authState.user.displayName || 'משתמש מחובר'}
                </div>
                <div className="text-[11px]" style={{ color: COLOR_TEXT_MUTED }}>
                  {authState.user.email}
                </div>
              </div>
            </div>
            <span
              className="text-xs px-2.5 py-1 rounded-full font-medium"
              style={{ backgroundColor: `${COLOR_SUCCESS_GREEN}20`, color: COLOR_SUCCESS_GREEN }}
            >
              מחובר ומורשה
            </span>
          </div>
        ) : (
          <div
            className="flex flex-col items-center justify-center p-6 rounded-xl border text-center gap-3"
            style={{ backgroundColor: COLOR_PANEL_ALT, borderColor: COLOR_BORDER }}
          >
            <p className="text-sm" style={{ color: COLOR_TEXT_MUTED }}>
              כדי לבדוק גישה אמיתית ל-Google Drive, יש להתחבר לחשבון Google.
            </p>
            <button
              onClick={handleSignIn}
              disabled={isSigningIn}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-black font-semibold text-sm transition-transform active:scale-95 disabled:opacity-50"
              style={{ backgroundColor: COLOR_BRAND_YELLOW }}
            >
              <LogIn size={18} />
              <span>{isSigningIn ? 'מתחבר ל-Google...' : 'התחבר לחשבון Google'}</span>
            </button>
          </div>
        )}

        {/* The Two Test Buttons */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Button 1: Load / File Mode */}
          <button
            onClick={() => handleOpenPicker('file')}
            className="flex flex-col items-center justify-center gap-3 p-5 rounded-xl border text-center transition-all hover:border-[#3B82F6] hover:shadow-lg active:scale-98 group"
            style={{ backgroundColor: COLOR_PANEL_ALT, borderColor: COLOR_BORDER }}
          >
            <div
              className="w-12 h-12 rounded-xl flex items-center justify-center transition-colors group-hover:scale-110"
              style={{ backgroundColor: `${COLOR_ACTION_BLUE}20`, color: COLOR_ACTION_BLUE }}
            >
              <FileText size={24} />
            </div>
            <div>
              <div className="font-bold text-white text-sm">בדיקת טעינת קובץ</div>
              <div className="text-[11px] mt-0.5" style={{ color: COLOR_TEXT_MUTED }}>
                מצב בחירת קובץ (File Mode)
              </div>
            </div>
          </button>

          {/* Button 2: Save / Folder Mode */}
          <button
            onClick={() => handleOpenPicker('folder')}
            className="flex flex-col items-center justify-center gap-3 p-5 rounded-xl border text-center transition-all hover:border-[#F7EB33] hover:shadow-lg active:scale-98 group"
            style={{ backgroundColor: COLOR_PANEL_ALT, borderColor: COLOR_BORDER }}
          >
            <div
              className="w-12 h-12 rounded-xl flex items-center justify-center transition-colors group-hover:scale-110"
              style={{ backgroundColor: `${COLOR_BRAND_YELLOW}20`, color: COLOR_BRAND_YELLOW }}
            >
              <FolderOpen size={24} />
            </div>
            <div>
              <div className="font-bold text-white text-sm">בדיקת תיקיית יעד לשמירה</div>
              <div className="text-[11px] mt-0.5" style={{ color: COLOR_TEXT_MUTED }}>
                מצב בחירת תיקייה (Folder Mode)
              </div>
            </div>
          </button>
        </div>

        {/* Selected Result Inspection Box */}
        {lastSelected && (
          <div
            className="p-4 rounded-xl border flex flex-col gap-2"
            style={{
              backgroundColor: '#0A0A0C',
              borderColor: COLOR_SUCCESS_GREEN,
            }}
          >
            <div className="flex items-center gap-2 text-xs font-semibold" style={{ color: COLOR_SUCCESS_GREEN }}>
              <CheckCircle2 size={16} />
              <span>תוצאת בחירה אחרונה שהתקבלה מהרכיב:</span>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs pt-1">
              <div>
                <span style={{ color: COLOR_TEXT_MUTED }}>סוג: </span>
                <span className="font-mono text-white">
                  {lastSelected.type === 'folder' ? 'תיקייה (Folder)' : 'קובץ (File)'}
                </span>
              </div>
              <div>
                <span style={{ color: COLOR_TEXT_MUTED }}>שם: </span>
                <span className="font-bold text-white">{lastSelected.name}</span>
              </div>
              <div className="col-span-2 break-all">
                <span style={{ color: COLOR_TEXT_MUTED }}>Drive ID: </span>
                <span className="font-mono text-xs" style={{ color: COLOR_BRAND_YELLOW }}>
                  {lastSelected.id}
                </span>
              </div>
              {lastSelected.mimeType && (
                <div className="col-span-2">
                  <span style={{ color: COLOR_TEXT_MUTED }}>MIME Type: </span>
                  <span className="font-mono text-[11px] text-white">{lastSelected.mimeType}</span>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* The Unified Modal */}
      {isModalOpen && authState.accessToken && (
        <DrivePickerModal
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          accessToken={authState.accessToken}
          mode={modalMode}
          operation={modalMode === 'folder' ? 'write' : 'read'}
          title={modalMode === 'folder' ? 'בחירת תיקיית יעד לשמירה' : 'בחירת קובץ מ-Google Drive'}
          onSelect={handleResultSelected}
        />
      )}
    </div>
  );
};

export default App;
