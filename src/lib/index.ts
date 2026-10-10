/**
 * Public exports for external web applications
 */

// Primary Folder Picker Modal (Tree hierarchy, My Drive, Shared Drives, Inline folder creation, Hebrew alphabetical sorting)
export { DriveFolderPickerModal } from '../components/DriveFolderPickerModal';
export type { DriveFolderPickerModalProps } from '../components/DriveFolderPickerModal';

// Unified Picker Modal (supports both 'folder' and 'file' modes)
export { DrivePickerModal } from '../components/DrivePickerModal';
export type {
  DrivePickerModalProps,
  SelectedDriverResult,
  DriveItem,
} from '../components/DrivePickerModal';

// Google Drive & Sheets services and item models
export {
  fetchDriveItems,
  fetchRecentDriveItems,
  fetchDriveFolders,
  fetchRecentDriveFolders,
  fetchSharedDrives,
  createDriveFolder,
  verifyDriveFolderNotTrashed,
} from '../services/googleDriveSheets';
export type {
  DriveFolderItem,
  SharedDriveItem,
} from '../services/googleDriveSheets';

// Authentication service
export {
  signInWithGoogle,
  logoutGoogle,
  subscribeToAuth,
} from '../services/googleAuth';
export type {
  AuthState,
  AuthUser,
} from '../services/googleAuth';

// Design tokens and color palette
export * from '../constants';
