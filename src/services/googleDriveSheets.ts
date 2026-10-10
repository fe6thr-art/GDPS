/**
 * Google Drive & Sheets Service
 * Supports folder & file browsing, hierarchical children, recent items,
 * shared drives, folder creation, and active trashed-verification.
 */

export interface DriveItem {
  id: string;
  name: string;
  mimeType: string;
  modifiedTime?: string;
  size?: string;
  parentId?: string;
  isFolder: boolean;
}

export type DriveFolderItem = DriveItem;

export interface SharedDriveItem {
  id: string;
  name: string;
}

export const FOLDER_MIME = 'application/vnd.google-apps.folder';
export const SHEETS_MIME = 'application/vnd.google-apps.spreadsheet';
export const DOC_MIME = 'application/vnd.google-apps.document';
export const SLIDES_MIME = 'application/vnd.google-apps.presentation';
export const FORMS_MIME = 'application/vnd.google-apps.form';
export const PDF_MIME = 'application/pdf';
export const JSON_MIME = 'application/json';
export const TEXT_MIME = 'text/plain';

// In-memory mock store for test-bench simulation when no live token is present
let mockItemsStore: DriveItem[] = [
  // Root Folders
  { id: 'folder-finances', name: 'כספים ותקציב 2026', mimeType: FOLDER_MIME, parentId: 'root', modifiedTime: '2026-10-01T12:00:00Z', isFolder: true },
  { id: 'folder-projects', name: 'פרויקטים ומשימות', mimeType: FOLDER_MIME, parentId: 'root', modifiedTime: '2026-10-05T09:30:00Z', isFolder: true },
  { id: 'folder-marketing', name: 'שיווק ומיתוג', mimeType: FOLDER_MIME, parentId: 'root', modifiedTime: '2026-09-20T14:15:00Z', isFolder: true },
  { id: 'folder-classes', name: 'כיתות', mimeType: FOLDER_MIME, parentId: 'root', modifiedTime: '2026-10-06T10:00:00Z', isFolder: true },

  // Root Files
  { id: 'file-doc-spec', name: 'מסמך_אפיון_מערכת_רצף.docx', mimeType: DOC_MIME, parentId: 'root', modifiedTime: '2026-10-08T16:00:00Z', size: '1.4 MB', isFolder: false },
  { id: 'file-sheet-annual', name: 'דוח הכנסות שנתי 2026', mimeType: SHEETS_MIME, parentId: 'root', modifiedTime: '2026-10-07T16:45:00Z', size: '245 KB', isFolder: false },
  { id: 'file-presentation', name: 'מצגת_פרויקט_Q4.pptx', mimeType: SLIDES_MIME, parentId: 'root', modifiedTime: '2026-10-05T11:00:00Z', size: '4.8 MB', isFolder: false },
  { id: 'file-pdf-guide', name: 'מדריך למשתמש ומפרט.pdf', mimeType: PDF_MIME, parentId: 'root', modifiedTime: '2026-10-02T13:10:00Z', size: '820 KB', isFolder: false },
  { id: 'file-config-json', name: 'app-settings.json', mimeType: JSON_MIME, parentId: 'root', modifiedTime: '2026-10-06T11:20:00Z', size: '14 KB', isFolder: false },
  { id: 'file-notes-txt', name: 'הערות_פיתוח_חשובות.txt', mimeType: TEXT_MIME, parentId: 'root', modifiedTime: '2026-10-04T08:00:00Z', size: '3.2 KB', isFolder: false },

  // Inside folder-finances
  { id: 'folder-invoices', name: 'חשבוניות וקבלות Q3', mimeType: FOLDER_MIME, parentId: 'folder-finances', modifiedTime: '2026-10-02T10:00:00Z', isFolder: true },
  { id: 'file-q3-budget', name: 'תקציב Q3 מעודכן', mimeType: SHEETS_MIME, parentId: 'folder-finances', modifiedTime: '2026-10-03T17:10:00Z', size: '1.2 MB', isFolder: false },
  { id: 'file-tax-data', name: 'נתוני מס 2026.json', mimeType: JSON_MIME, parentId: 'folder-finances', modifiedTime: '2026-09-30T15:00:00Z', size: '88 KB', isFolder: false },

  // Inside folder-projects
  { id: 'folder-sprint', name: 'ספרינטים נוכחיים', mimeType: FOLDER_MIME, parentId: 'folder-projects', modifiedTime: '2026-10-08T08:45:00Z', isFolder: true },
  { id: 'file-tasks-tracker', name: 'מעקב משימות ראשי', mimeType: SHEETS_MIME, parentId: 'folder-projects', modifiedTime: '2026-10-07T13:20:00Z', size: '512 KB', isFolder: false },
  { id: 'file-schema-contract', name: 'api-contract.json', mimeType: JSON_MIME, parentId: 'folder-projects', modifiedTime: '2026-10-06T19:30:00Z', size: '32 KB', isFolder: false },
];

let mockSharedDrivesStore: SharedDriveItem[] = [
  { id: 'shared-drive-eng', name: 'צוות הנדסה ופיתוח' },
  { id: 'shared-drive-management', name: 'הנהלה ומשאבי אנוש' },
];

const isMock = (token: string) => !token || token.startsWith('mock-');

/**
 * Fetch items (folders or folders+files) inside a specific parent folder (or 'root')
 */
export async function fetchDriveItems(
  accessToken: string,
  parentFolderId: string = 'root',
  mode: 'folder' | 'file' = 'folder',
  fileFilter?: string | string[]
): Promise<DriveItem[]> {
  if (isMock(accessToken)) {
    let items = mockItemsStore.filter((f) => (f.parentId || 'root') === parentFolderId);
    if (mode === 'folder') {
      items = items.filter((f) => f.isFolder);
    } else if (fileFilter) {
      const filters = Array.isArray(fileFilter) ? fileFilter : [fileFilter];
      items = items.filter((f) => f.isFolder || filters.some((flt) => f.mimeType.includes(flt) || f.name.endsWith(flt)));
    }
    return items;
  }

  // Construct query
  let query = `'${parentFolderId}' in parents and trashed = false`;
  if (mode === 'folder') {
    query += ` and mimeType = '${FOLDER_MIME}'`;
  }

  const url = `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(
    query
  )}&fields=files(id,name,mimeType,modifiedTime,size)&pageSize=100&orderBy=folder,name&supportsAllDrives=true&includeItemsFromAllDrives=true`;

  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData?.error?.message || `שגיאה בטעינת פריטים (${response.status})`);
  }

  const data = await response.json();
  return (data.files || []).map((file: any) => ({
    id: file.id,
    name: file.name,
    mimeType: file.mimeType,
    modifiedTime: file.modifiedTime,
    size: file.size ? `${Math.round(file.size / 1024)} KB` : undefined,
    parentId: parentFolderId,
    isFolder: file.mimeType === FOLDER_MIME,
  }));
}

/**
 * Convenience wrapper for fetching only folders (backwards compatibility)
 */
export async function fetchDriveFolders(accessToken: string, parentFolderId: string = 'root'): Promise<DriveItem[]> {
  return fetchDriveItems(accessToken, parentFolderId, 'folder');
}

/**
 * Fetch recent items (folders or files)
 */
export async function fetchRecentDriveItems(
  accessToken: string,
  mode: 'folder' | 'file' = 'folder'
): Promise<DriveItem[]> {
  if (isMock(accessToken)) {
    const items = mode === 'folder'
      ? mockItemsStore.filter((i) => i.isFolder)
      : mockItemsStore;
    return items.slice(0, 10);
  }

  let query = `trashed = false`;
  if (mode === 'folder') {
    query += ` and mimeType = '${FOLDER_MIME}'`;
  }

  const url = `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(
    query
  )}&fields=files(id,name,mimeType,modifiedTime,size)&pageSize=25&orderBy=viewedByMeTime desc&supportsAllDrives=true&includeItemsFromAllDrives=true`;

  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData?.error?.message || `שגיאה בטעינת פריטים אחרונים (${response.status})`);
  }

  const data = await response.json();
  return (data.files || []).map((file: any) => ({
    id: file.id,
    name: file.name,
    mimeType: file.mimeType,
    modifiedTime: file.modifiedTime,
    size: file.size ? `${Math.round(file.size / 1024)} KB` : undefined,
    isFolder: file.mimeType === FOLDER_MIME,
  }));
}

export async function fetchRecentDriveFolders(accessToken: string): Promise<DriveItem[]> {
  return fetchRecentDriveItems(accessToken, 'folder');
}

/**
 * Fetch shared drives
 */
export async function fetchSharedDrives(accessToken: string): Promise<SharedDriveItem[]> {
  if (isMock(accessToken)) {
    return mockSharedDrivesStore;
  }

  const url = `https://www.googleapis.com/drive/v3/drives?pageSize=50`;
  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!response.ok) {
    return [];
  }

  const data = await response.json();
  return (data.drives || []).map((d: any) => ({
    id: d.id,
    name: d.name,
  }));
}

/**
 * Create a new folder in Google Drive
 */
export async function createDriveFolder(
  accessToken: string,
  name: string,
  parentId: string = 'root'
): Promise<DriveItem> {
  if (isMock(accessToken)) {
    const newFolder: DriveItem = {
      id: `mock-folder-${Date.now()}`,
      name,
      mimeType: FOLDER_MIME,
      parentId,
      modifiedTime: new Date().toISOString(),
      isFolder: true,
    };
    mockItemsStore = [newFolder, ...mockItemsStore];
    return newFolder;
  }

  const body: any = {
    name,
    mimeType: FOLDER_MIME,
  };

  if (parentId && parentId !== 'root') {
    body.parents = [parentId];
  }

  const response = await fetch('https://www.googleapis.com/drive/v3/files?supportsAllDrives=true', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData?.error?.message || 'שגיאה ביצירת תיקייה ב-Google Drive');
  }

  const file = await response.json();
  return {
    id: file.id,
    name: file.name,
    mimeType: file.mimeType,
    modifiedTime: file.modifiedTime || new Date().toISOString(),
    parentId,
    isFolder: true,
  };
}

/**
 * Verify whether a folder exists and is NOT moved to trash
 */
export async function verifyDriveFolderNotTrashed(
  accessToken: string,
  folderId: string
): Promise<{ valid: boolean }> {
  if (folderId === 'root') {
    return { valid: true };
  }

  if (isMock(accessToken)) {
    const found = mockItemsStore.some((f) => f.id === folderId);
    return { valid: found };
  }

  try {
    const url = `https://www.googleapis.com/drive/v3/files/${folderId}?fields=id,trashed&supportsAllDrives=true`;
    const response = await fetch(url, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    if (response.status === 404 || !response.ok) {
      return { valid: false };
    }

    const data = await response.json();
    return { valid: !data.trashed };
  } catch {
    return { valid: false };
  }
}
