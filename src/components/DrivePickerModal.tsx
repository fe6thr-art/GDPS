import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  X,
  Folder,
  FolderOpen,
  FolderPlus,
  Clock,
  ChevronLeft,
  ChevronDown,
  Loader2,
  RefreshCw,
  HardDrive,
  Users,
  AlertCircle,
  FileSpreadsheet,
  FileCode,
  FileText,
  FileImage,
  FileAudio,
  FileVideo,
  FileArchive,
  Presentation,
  ClipboardList,
  File,
  Check,
} from 'lucide-react';
import {
  DriveItem,
  SharedDriveItem,
  fetchDriveItems,
  fetchRecentDriveItems,
  fetchSharedDrives,
  createDriveFolder,
  verifyDriveFolderNotTrashed,
  FOLDER_MIME,
} from '../services/googleDriveSheets';
import {
  COLOR_BRAND_YELLOW,
  AUTO_REFRESH_COOLDOWN_MS,
  MIN_BLUR_DURATION_MS,
} from '../constants';

export type { DriveItem };

export interface SelectedDriverResult {
  id: string;
  name: string;
  type: 'folder' | 'file';
  mimeType?: string;
  size?: string;
  path?: string;
  url?: string;
}

export interface DrivePickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  accessToken: string;
  /**
   * 'write' = Save / Upload target selection (allows creating new folders)
   * 'read'  = Load / Read-only selection (hides all folder creation controls)
   */
  operation?: 'read' | 'write';
  /**
   * 'folder' = pick destination folder
   * 'file'   = pick specific file
   */
  mode?: 'folder' | 'file';
  title?: string;
  onSelect?: (result: SelectedDriverResult) => void;
  onSelectFolder?: (folder: { id: string; name: string; url: string }) => void;
  fileFilter?: string | string[];
  currentFolderId?: string;
  /**
   * Custom file type registry for caller apps to provide dedicated icons/labels for their proprietary files.
   * Key can be extension (e.g. '.retzef') or MIME type (e.g. 'application/x-retzef').
   */
  customFileTypes?: Record<string, { icon: React.ReactNode; label?: string }>;
}

/**
 * Sort folders and files alphabetically in Hebrew (folders first, then natural numeric order)
 */
const sortItemsAlphabetically = (items: DriveItem[]): DriveItem[] => {
  return [...items].sort((a, b) => {
    if (a.isFolder && !b.isFolder) return -1;
    if (!a.isFolder && b.isFolder) return 1;
    return a.name.localeCompare(b.name, 'he', { numeric: true, sensitivity: 'base' });
  });
};

export const DrivePickerModal: React.FC<DrivePickerModalProps> = ({
  isOpen,
  onClose,
  accessToken,
  operation = 'write',
  mode = 'folder',
  title,
  onSelect,
  onSelectFolder,
  fileFilter,
  currentFolderId,
  customFileTypes,
}) => {
  const [activeTab, setActiveTab] = useState<'my-drive' | 'recent'>('my-drive');

  // Hierarchical tree state - My Drive
  const [isRootExpanded, setIsRootExpanded] = useState<boolean>(true);
  const [rootItems, setRootItems] = useState<DriveItem[]>([]);
  const [childrenMap, setChildrenMap] = useState<Record<string, DriveItem[]>>({});
  const [expandedFolders, setExpandedFolders] = useState<Record<string, boolean>>({});
  const [loadingFolders, setLoadingFolders] = useState<Record<string, boolean>>({});

  // Shared Drives (אחסון שיתופי)
  const [sharedDrives, setSharedDrives] = useState<SharedDriveItem[]>([]);
  const [isSharedDrivesExpanded, setIsSharedDrivesExpanded] = useState<boolean>(false);

  // Recent items state
  const [recentItems, setRecentItems] = useState<DriveItem[]>([]);

  // Selection
  const [selectedItem, setSelectedItem] = useState<DriveItem>({
    id: currentFolderId || 'root',
    name: 'האחסון שלי',
    mimeType: FOLDER_MIME,
    isFolder: true,
  });

  const [isLoadingRoot, setIsLoadingRoot] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // New folder dialog (only available when operation === 'write')
  const [showNewFolderModal, setShowNewFolderModal] = useState<boolean>(false);
  const [newFolderParent, setNewFolderParent] = useState<{ id: string; name: string }>({
    id: 'root',
    name: 'האחסון שלי',
  });
  const [newFolderName, setNewFolderName] = useState<string>('');
  const [isCreatingFolder, setIsCreatingFolder] = useState<boolean>(false);

  const isWriteMode = operation === 'write';

  // Refs for debouncing/throttling auto-refresh and preventing over-pinging
  const lastRefreshTimeRef = useRef<number>(Date.now());
  const lastBlurTimeRef = useRef<number | null>(null);
  const expandedFoldersRef = useRef<Record<string, boolean>>({});
  expandedFoldersRef.current = expandedFolders;

  // Intelligent refresh: validates selected folder is not trashed, keeps open subfolders expanded!
  const handleRefresh = useCallback(async () => {
    if (!accessToken) return;
    lastRefreshTimeRef.current = Date.now();
    setIsLoadingRoot(true);
    setError(null);
    try {
      // 1. Check if selected folder was moved to trash in Google Drive
      setSelectedItem((prev) => {
        if (prev.id !== 'root' && prev.isFolder) {
          verifyDriveFolderNotTrashed(accessToken, prev.id).then((check) => {
            if (!check.valid) {
              setSelectedItem({
                id: 'root',
                name: 'האחסון שלי',
                mimeType: FOLDER_MIME,
                isFolder: true,
              });
              setNewFolderParent({ id: 'root', name: 'האחסון שלי' });
            }
          });
        }
        return prev;
      });

      // 2. Refresh root items & shared drives
      const [myDriveItems, sharedDriveItems] = await Promise.all([
        fetchDriveItems(accessToken, 'root', mode, fileFilter),
        fetchSharedDrives(accessToken).catch(() => []),
      ]);
      setRootItems(sortItemsAlphabetically(myDriveItems));
      setSharedDrives(sharedDriveItems);

      // 3. For any currently expanded folders: re-fetch children so the tree stays open!
      const activeExpandedIds = Object.keys(expandedFoldersRef.current).filter((id) => expandedFoldersRef.current[id]);
      const nextChildrenMap: Record<string, DriveItem[]> = {};
      const nextExpandedFolders: Record<string, boolean> = {};

      for (const fId of activeExpandedIds) {
        try {
          const check = await verifyDriveFolderNotTrashed(accessToken, fId);
          if (check.valid) {
            const subItems = await fetchDriveItems(accessToken, fId, mode, fileFilter);
            nextChildrenMap[fId] = sortItemsAlphabetically(subItems);
            nextExpandedFolders[fId] = true;
          }
        } catch {
          // Folder no longer exists, leave out
        }
      }

      setChildrenMap(nextChildrenMap);
      setExpandedFolders(nextExpandedFolders);

      // Also refresh recent if on recent tab
      if (activeTab === 'recent') {
        const recent = await fetchRecentDriveItems(accessToken, mode);
        setRecentItems(sortItemsAlphabetically(recent));
      }
    } catch (err: any) {
      setError(err.message || 'שגיאה בריענון מ-Google Drive');
    } finally {
      setIsLoadingRoot(false);
    }
  }, [accessToken, activeTab, mode, fileFilter]);

  // Window focus & blur listener: Only syncs if user genuinely navigated away for >= 5s, throttled to 30s
  useEffect(() => {
    const onWindowBlur = () => {
      lastBlurTimeRef.current = Date.now();
    };

    const onWindowFocus = () => {
      if (!isOpen) return;
      const now = Date.now();
      const blurDuration = lastBlurTimeRef.current ? now - lastBlurTimeRef.current : 0;
      const timeSinceLastRefresh = now - lastRefreshTimeRef.current;

      // Only refresh if user was away for at least MIN_BLUR_DURATION_MS (5s) AND cooldown passed
      if (blurDuration >= MIN_BLUR_DURATION_MS && timeSinceLastRefresh >= AUTO_REFRESH_COOLDOWN_MS) {
        lastRefreshTimeRef.current = now;
        handleRefresh();
      }
    };

    window.addEventListener('blur', onWindowBlur);
    window.addEventListener('focus', onWindowFocus);
    return () => {
      window.removeEventListener('blur', onWindowBlur);
      window.removeEventListener('focus', onWindowFocus);
    };
  }, [isOpen, handleRefresh]);

  // Initial load
  const loadRoot = useCallback(async () => {
    if (!accessToken) return;
    setIsLoadingRoot(true);
    setError(null);
    try {
      if (activeTab === 'my-drive') {
        const [myDriveItems, sharedDriveItems] = await Promise.all([
          fetchDriveItems(accessToken, 'root', mode, fileFilter),
          fetchSharedDrives(accessToken).catch(() => []),
        ]);
        setRootItems(sortItemsAlphabetically(myDriveItems));
        setSharedDrives(sharedDriveItems);
      } else {
        const recent = await fetchRecentDriveItems(accessToken, mode);
        setRecentItems(sortItemsAlphabetically(recent));
      }
    } catch (err: any) {
      setError(err.message || 'שגיאה בטעינה מ-Google Drive');
    } finally {
      setIsLoadingRoot(false);
    }
  }, [accessToken, activeTab, mode, fileFilter]);

  useEffect(() => {
    if (isOpen) {
      loadRoot();
    }
  }, [isOpen, loadRoot]);

  // Load sub-items for a folder on demand (Lazy Loading for tree)
  const loadFolderChildren = async (folderId: string) => {
    if (childrenMap[folderId]) {
      setExpandedFolders((prev) => ({ ...prev, [folderId]: true }));
      return;
    }

    setLoadingFolders((prev) => ({ ...prev, [folderId]: true }));
    try {
      const items = await fetchDriveItems(accessToken, folderId, mode, fileFilter);
      const sorted = sortItemsAlphabetically(items);
      setChildrenMap((prev) => ({ ...prev, [folderId]: sorted }));
      setExpandedFolders((prev) => ({ ...prev, [folderId]: true }));
    } catch (err: any) {
      setError(`שגיאה בטעינת תת-תיקיות: ${err.message}`);
    } finally {
      setLoadingFolders((prev) => ({ ...prev, [folderId]: false }));
    }
  };

  // Toggle expand/collapse of a node
  const toggleFolderExpand = (folderId: string) => {
    if (expandedFolders[folderId]) {
      setExpandedFolders((prev) => ({ ...prev, [folderId]: false }));
    } else {
      loadFolderChildren(folderId);
    }
  };

  // Create new folder inside the specified parent (only available when isWriteMode)
  const handleCreateFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isWriteMode) return;
    const trimmed = newFolderName.trim();
    if (!trimmed) return;

    setIsCreatingFolder(true);
    setError(null);
    try {
      const created = await createDriveFolder(accessToken, trimmed, newFolderParent.id);
      setNewFolderName('');
      setShowNewFolderModal(false);

      if (newFolderParent.id === 'root') {
        setRootItems((prev) => sortItemsAlphabetically([...prev, created]));
      } else {
        const existing = childrenMap[newFolderParent.id] || [];
        setChildrenMap((prev) => ({
          ...prev,
          [newFolderParent.id]: sortItemsAlphabetically([...existing, created]),
        }));
        setExpandedFolders((prev) => ({ ...prev, [newFolderParent.id]: true }));
      }

      setSelectedItem(created);
    } catch (err: any) {
      setError(err.message || 'שגיאה ביצירת התיקייה');
    } finally {
      setIsCreatingFolder(false);
    }
  };

  // Confirm final selection
  const handleConfirmSelection = (itemToConfirm?: DriveItem) => {
    const target = itemToConfirm || selectedItem;

    if (mode === 'file' && target.isFolder) {
      toggleFolderExpand(target.id);
      return;
    }

    const url = target.isFolder
      ? target.id === 'root'
        ? 'https://drive.google.com/drive/my-drive'
        : `https://drive.google.com/drive/folders/${target.id}`
      : `https://drive.google.com/file/d/${target.id}/view`;

    if (onSelectFolder && target.isFolder) {
      onSelectFolder({ id: target.id, name: target.name, url });
    }

    if (onSelect) {
      onSelect({
        id: target.id,
        name: target.name,
        type: target.isFolder ? 'folder' : 'file',
        mimeType: target.mimeType,
        size: target.size,
        path: target.name,
        url,
      });
    }

    onClose();
  };

  // Comprehensive icon symbolizer with support for custom file types
  const getItemIcon = (item: DriveItem, isSelected: boolean) => {
    if (item.isFolder) {
      const isExpanded = !!expandedFolders[item.id];
      if (isExpanded) {
        return <FolderOpen className={`w-4 h-4 text-[#F7EB33] ${isSelected ? 'fill-[#F7EB33]' : ''}`} />;
      }
      return <Folder className={`w-4 h-4 text-[#F7EB33] ${isSelected ? 'fill-[#F7EB33]' : ''}`} />;
    }

    // 1. Check caller app's custom file types registry
    if (customFileTypes) {
      const ext = item.name.includes('.') ? `.${item.name.split('.').pop()?.toLowerCase()}` : '';
      if (ext && customFileTypes[ext]) {
        return customFileTypes[ext].icon;
      }
      if (item.mimeType && customFileTypes[item.mimeType]) {
        return customFileTypes[item.mimeType].icon;
      }
    }

    const mime = (item.mimeType || '').toLowerCase();
    const name = (item.name || '').toLowerCase();

    // 2. Google Sheets & Excel
    if (mime.includes('spreadsheet') || name.endsWith('.xlsx') || name.endsWith('.xls') || name.endsWith('.csv')) {
      return <FileSpreadsheet className="w-4 h-4 text-[#22C55E]" />;
    }

    // 3. Google Docs & Word
    if (
      mime.includes('document') ||
      name.endsWith('.docx') ||
      name.endsWith('.doc') ||
      name.endsWith('.gdoc') ||
      name.endsWith('.odt')
    ) {
      return <FileText className="w-4 h-4 text-[#4285F4]" />;
    }

    // 4. Google Slides & PowerPoint
    if (
      mime.includes('presentation') ||
      name.endsWith('.pptx') ||
      name.endsWith('.ppt') ||
      name.endsWith('.gslides')
    ) {
      return <Presentation className="w-4 h-4 text-[#F59E0B]" />;
    }

    // 5. Google Forms
    if (mime.includes('form') || name.endsWith('.gform')) {
      return <ClipboardList className="w-4 h-4 text-[#8B5CF6]" />;
    }

    // 6. PDF Files
    if (mime.includes('pdf') || name.endsWith('.pdf')) {
      return <FileText className="w-4 h-4 text-[#EF4444]" />;
    }

    // 7. Code, Config & Structured Data
    if (
      mime.includes('json') ||
      mime.includes('javascript') ||
      mime.includes('typescript') ||
      mime.includes('xml') ||
      mime.includes('yaml') ||
      name.endsWith('.json') ||
      name.endsWith('.ts') ||
      name.endsWith('.tsx') ||
      name.endsWith('.js') ||
      name.endsWith('.py') ||
      name.endsWith('.html') ||
      name.endsWith('.css') ||
      name.endsWith('.yaml') ||
      name.endsWith('.yml')
    ) {
      return <FileCode className="w-4 h-4 text-[#3B82F6]" />;
    }

    // 8. Images
    if (
      mime.startsWith('image/') ||
      name.endsWith('.png') ||
      name.endsWith('.jpg') ||
      name.endsWith('.jpeg') ||
      name.endsWith('.svg') ||
      name.endsWith('.webp') ||
      name.endsWith('.gif')
    ) {
      return <FileImage className="w-4 h-4 text-[#06B6D4]" />;
    }

    // 9. Audio
    if (
      mime.startsWith('audio/') ||
      name.endsWith('.mp3') ||
      name.endsWith('.wav') ||
      name.endsWith('.ogg') ||
      name.endsWith('.m4a')
    ) {
      return <FileAudio className="w-4 h-4 text-[#EC4899]" />;
    }

    // 10. Video
    if (
      mime.startsWith('video/') ||
      name.endsWith('.mp4') ||
      name.endsWith('.mov') ||
      name.endsWith('.mkv') ||
      name.endsWith('.webm')
    ) {
      return <FileVideo className="w-4 h-4 text-[#A855F7]" />;
    }

    // 11. Compressed Archives
    if (
      mime.includes('zip') ||
      mime.includes('compressed') ||
      mime.includes('tar') ||
      name.endsWith('.zip') ||
      name.endsWith('.rar') ||
      name.endsWith('.7z') ||
      name.endsWith('.tar.gz')
    ) {
      return <FileArchive className="w-4 h-4 text-[#D97706]" />;
    }

    // 12. Plain Text
    if (mime.includes('text') || name.endsWith('.txt') || name.endsWith('.md')) {
      return <FileText className="w-4 h-4 text-zinc-300" />;
    }

    return <File className="w-4 h-4 text-zinc-400" />;
  };

  if (!isOpen) return null;

  // Recursive Tree Node Renderer (The Golden Standard)
  const renderTreeNode = (item: DriveItem, level: number = 1) => {
    const isExpanded = !!expandedFolders[item.id];
    const isSelected = selectedItem.id === item.id;
    const isLoadingChildren = !!loadingFolders[item.id];
    const children = childrenMap[item.id] || [];

    return (
      <div key={item.id} className="select-none">
        {/* Row: Pure black/transparent background, no light-grey strip */}
        <div
          onClick={() => setSelectedItem(item)}
          onDoubleClick={() => {
            if (item.isFolder) {
              toggleFolderExpand(item.id);
            } else {
              handleConfirmSelection(item);
            }
          }}
          className={`flex items-center justify-between gap-2 py-2 px-3 rounded-xl transition-colors cursor-pointer group bg-transparent ${
            isSelected
              ? 'text-white'
              : 'text-zinc-300 hover:text-white hover:bg-white/5'
          }`}
          style={{ paddingRight: `${level * 22 + 10}px` }}
        >
          <div className="flex items-center gap-2 min-w-0 flex-1">
            {/* Expand / Collapse Chevron with 30% Expanded Sensitivity Zone */}
            {item.isFolder ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  toggleFolderExpand(item.id);
                }}
                className="relative p-1 rounded-lg hover:bg-zinc-700/60 text-zinc-400 hover:text-white transition-colors shrink-0 group/chevron cursor-pointer"
                title={isExpanded ? 'קפל תיקייה' : 'הרחב תת-תיקיות'}
              >
                {/* 30% hit area expansion: invisible zone that triggers hover on the button */}
                <span className="absolute -inset-1.5 pointer-events-auto" />
                {isLoadingChildren ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#F7EB33] relative z-10" />
                ) : isExpanded ? (
                  <ChevronDown className="w-3.5 h-3.5 relative z-10" />
                ) : (
                  <ChevronLeft className="w-3.5 h-3.5 relative z-10" />
                )}
              </button>
            ) : (
              <div className="w-5.5 shrink-0" />
            )}

            {/* Icon */}
            <div className="shrink-0">{getItemIcon(item, isSelected)}</div>

            {/* Name */}
            <span
              className={`text-xs sm:text-sm truncate ${
                isSelected ? 'font-bold text-white' : 'font-medium'
              }`}
              title={item.name}
            >
              {item.name}
            </span>

            {/* Selected checkmark indicator for files: placed right next to the filename */}
            {!item.isFolder && isSelected && (
              <div
                className="w-4.5 h-4.5 rounded-full flex items-center justify-center text-black shrink-0 mr-1"
                style={{ backgroundColor: COLOR_BRAND_YELLOW }}
              >
                <Check className="w-3 h-3 text-black stroke-[3]" />
              </div>
            )}

            {/* File size if applicable */}
            {!item.isFolder && item.size && (
              <span className="text-[11px] text-zinc-500 font-mono mr-2 shrink-0">
                ({item.size})
              </span>
            )}

            {/* Touch-Friendly Add New Folder: Appears ONLY when operation is 'write' */}
            {isWriteMode && isSelected && item.isFolder && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setNewFolderParent({ id: item.id, name: item.name });
                  setShowNewFolderModal(true);
                }}
                className="mr-4 flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-[#18181B] hover:bg-[#3F3F46] border border-zinc-700 text-zinc-300 hover:text-white transition-colors shrink-0"
                title="צור תת-תיקייה חדשה בתוך תיקייה זו"
              >
                <FolderPlus className="w-3.5 h-3.5 text-zinc-400" />
                <span className="text-[11px] text-white font-medium">+ תיקייה חדשה</span>
              </button>
            )}
          </div>
        </div>

        {/* Recursive Children (subfolders and files): Clean empty display without useless text */}
        {item.isFolder && isExpanded && children.length > 0 && (
          <div className="mt-0.5 space-y-0.5 relative">
            <div
              className="absolute top-0 bottom-0 w-px bg-zinc-800 pointer-events-none"
              style={{ right: `${level * 22 + 18}px` }}
            />
            {children.map((child) => renderTreeNode(child, level + 1))}
          </div>
        )}
      </div>
    );
  };

  const defaultTitle = mode === 'folder'
    ? (isWriteMode ? 'בחירת תיקיית יעד לשמירה ב-Google Drive' : 'בחירת תיקייה מ-Google Drive')
    : 'בחירת קובץ מ-Google Drive';

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-60 bg-black/85 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 md:p-6 overflow-y-auto"
    >
      <div
        id="drive-picker-modal-container"
        className="bg-[#0A0A0C] border border-[#27272A] rounded-2xl w-full max-w-[95vw] sm:max-w-2xl md:max-w-3xl lg:max-w-4xl h-[86vh] max-h-[780px] flex flex-col text-right text-white shadow-2xl my-auto"
      >
        {/* Compact Header */}
        <div className="flex items-center justify-between border-b border-[#27272A] px-4 py-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <FolderOpen className="w-5 h-5 text-[#F7EB33]" />
            <h2 className="text-base font-bold text-white">
              {title || defaultTitle}
            </h2>
          </div>
          <button
            onClick={onClose}
            className="text-zinc-400 hover:text-white p-1.5 rounded-xl hover:bg-[#27272A] transition-colors"
            aria-label="סגור"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* View Toggle Tabs */}
        <div className="px-4 sm:px-6 py-2.5 border-b border-[#27272A] flex items-center justify-between gap-3 shrink-0 bg-[#000000]/40">
          <div className="flex items-center gap-2 bg-[#18181B] p-1 rounded-xl border border-[#27272A]">
            <button
              onClick={() => {
                setActiveTab('my-drive');
              }}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-all ${
                activeTab === 'my-drive'
                  ? 'bg-[#27272A] text-[#F7EB33] shadow-xs'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <HardDrive className="w-4 h-4" />
              <span>האחסון שלי</span>
            </button>

            <button
              onClick={() => {
                setActiveTab('recent');
              }}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-all ${
                activeTab === 'recent'
                  ? 'bg-[#27272A] text-[#F7EB33] shadow-xs'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Clock className="w-4 h-4" />
              <span>בשימוש לאחרונה</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            {/* Create folder button only in write operation */}
            {isWriteMode && activeTab === 'my-drive' && (
              <button
                onClick={() => {
                  setNewFolderParent({ id: selectedItem.id, name: selectedItem.name });
                  setShowNewFolderModal(true);
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs sm:text-sm font-semibold text-zinc-300 hover:text-white bg-[#27272A] hover:bg-[#3F3F46] rounded-xl border border-zinc-700 transition-colors"
                title="צור תיקייה חדשה במיקום הנבחר"
              >
                <FolderPlus className="w-4 h-4 text-zinc-400" />
                <span className="hidden sm:inline">+ תיקייה חדשה</span>
              </button>
            )}

            <button
              onClick={handleRefresh}
              disabled={isLoadingRoot}
              className="p-1.5 text-zinc-400 hover:text-white hover:bg-[#27272A] rounded-xl transition-colors disabled:opacity-50 cursor-pointer"
              title="רענן רשימה"
            >
              <RefreshCw className={`w-4 h-4 ${isLoadingRoot ? 'animate-spin text-[#F7EB33]' : ''}`} />
            </button>
          </div>
        </div>

        {/* Error notification */}
        {error && (
          <div className="m-4 p-3 bg-rose-950/40 border border-rose-800 text-rose-200 rounded-xl text-xs sm:text-sm flex items-start gap-2 shrink-0">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-400 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {/* Main Content Area: Hierarchical Tree or Recent List */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 custom-scrollbar space-y-1">
          {isLoadingRoot ? (
            <div className="h-full flex flex-col items-center justify-center gap-3 text-zinc-400 py-16">
              <Loader2 className="w-8 h-8 animate-spin text-[#F7EB33]" />
              <span className="text-sm">טוען מ-Google Drive...</span>
            </div>
          ) : activeTab === 'my-drive' ? (
            <div className="space-y-1">
              {/* ROOT NODE: "האחסון שלי" */}
              <div
                onClick={() =>
                  setSelectedItem({
                    id: 'root',
                    name: 'האחסון שלי',
                    mimeType: FOLDER_MIME,
                    isFolder: true,
                  })
                }
                onDoubleClick={() => {
                  if (mode === 'folder') {
                    handleConfirmSelection({
                      id: 'root',
                      name: 'האחסון שלי',
                      mimeType: FOLDER_MIME,
                      isFolder: true,
                    });
                  } else {
                    setIsRootExpanded(!isRootExpanded);
                  }
                }}
                className={`flex items-center justify-between gap-2 py-2 px-3 rounded-xl transition-colors cursor-pointer group bg-transparent ${
                  selectedItem.id === 'root'
                    ? 'text-white'
                    : 'text-zinc-300 hover:text-white hover:bg-white/5'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setIsRootExpanded(!isRootExpanded);
                    }}
                    className="relative p-1 rounded-lg hover:bg-zinc-700/60 text-zinc-400 hover:text-white transition-colors shrink-0 group/chevron cursor-pointer"
                    title={isRootExpanded ? 'קפל תיקייה ראשית' : 'הרחב תיקייה ראשית'}
                  >
                    <span className="absolute -inset-1.5 pointer-events-auto" />
                    {isRootExpanded ? (
                      <ChevronDown className="w-3.5 h-3.5 relative z-10" />
                    ) : (
                      <ChevronLeft className="w-3.5 h-3.5 relative z-10" />
                    )}
                  </button>

                  <HardDrive className={`w-4 h-4 shrink-0 text-[#F7EB33] ${selectedItem.id === 'root' ? 'fill-[#F7EB33]' : ''}`} />

                  <span
                    className={`text-xs sm:text-sm truncate ${
                      selectedItem.id === 'root' ? 'font-bold text-white' : 'font-medium'
                    }`}
                  >
                    האחסון שלי (ראשי)
                  </span>

                  {/* Add folder only in write mode */}
                  {isWriteMode && selectedItem.id === 'root' && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setNewFolderParent({ id: 'root', name: 'האחסון שלי' });
                        setShowNewFolderModal(true);
                      }}
                      className="mr-4 flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-[#18181B] hover:bg-[#3F3F46] border border-zinc-700 text-zinc-300 hover:text-white transition-colors shrink-0"
                      title="צור תיקייה חדשה בבסיס האחסון"
                    >
                      <FolderPlus className="w-3.5 h-3.5 text-zinc-400" />
                      <span className="text-[11px] text-white font-medium">+ תיקייה חדשה</span>
                    </button>
                  )}
                </div>
              </div>

              {/* ROOT'S DIRECT CHILDREN */}
              {isRootExpanded && (
                <div className="space-y-0.5 mt-0.5 relative pr-1">
                  <div className="absolute top-0 bottom-0 right-4 w-px bg-zinc-800 pointer-events-none" />
                  {rootItems.map((item) => renderTreeNode(item, 1))}
                </div>
              )}

              {/* SHARED DRIVES NODE (אחסון שיתופי) */}
              {sharedDrives.length > 0 && (
                <div className="pt-2">
                  <div
                    onClick={() => setIsSharedDrivesExpanded(!isSharedDrivesExpanded)}
                    className="flex items-center justify-between gap-2 py-2 px-3 rounded-xl transition-colors cursor-pointer bg-transparent text-zinc-300 hover:text-white hover:bg-white/5"
                  >
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setIsSharedDrivesExpanded(!isSharedDrivesExpanded);
                        }}
                        className="relative p-1 rounded-lg hover:bg-zinc-700/60 text-zinc-400 hover:text-white transition-colors shrink-0 group/chevron cursor-pointer"
                      >
                        <span className="absolute -inset-1.5 pointer-events-auto" />
                        {isSharedDrivesExpanded ? (
                          <ChevronDown className="w-3.5 h-3.5 relative z-10" />
                        ) : (
                          <ChevronLeft className="w-3.5 h-3.5 relative z-10" />
                        )}
                      </button>

                      <Users className="w-4 h-4 shrink-0 text-[#F7EB33]" />

                      <span className="text-xs sm:text-sm font-bold truncate text-white">
                        כוננים משותפים (אחסון שיתופי)
                      </span>
                    </div>
                  </div>

                  {isSharedDrivesExpanded && (
                    <div className="space-y-0.5 mt-0.5 relative pr-1">
                      <div className="absolute top-0 bottom-0 right-4 w-px bg-zinc-800 pointer-events-none" />
                      {sharedDrives.map((drive) => {
                        const isExpanded = !!expandedFolders[drive.id];
                        const isSelected = selectedItem.id === drive.id;
                        const children = childrenMap[drive.id] || [];
                        const isLoadingChildren = !!loadingFolders[drive.id];

                        const driveAsItem: DriveItem = {
                          id: drive.id,
                          name: drive.name,
                          mimeType: FOLDER_MIME,
                          isFolder: true,
                        };

                        return (
                          <div key={drive.id} className="select-none">
                            <div
                              onClick={() => setSelectedItem(driveAsItem)}
                              onDoubleClick={() => {
                                if (mode === 'folder') {
                                  handleConfirmSelection(driveAsItem);
                                } else {
                                  toggleFolderExpand(drive.id);
                                }
                              }}
                              className={`flex items-center justify-between gap-2 py-2 px-3 rounded-xl transition-colors cursor-pointer bg-transparent ${
                                isSelected
                                  ? 'text-white'
                                  : 'text-zinc-300 hover:text-white hover:bg-white/5'
                              }`}
                              style={{ paddingRight: '32px' }}
                            >
                              <div className="flex items-center gap-2 min-w-0 flex-1">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    toggleFolderExpand(drive.id);
                                  }}
                                  className="relative p-1 rounded-lg hover:bg-zinc-700/60 text-zinc-400 hover:text-white transition-colors shrink-0 group/chevron cursor-pointer"
                                >
                                  <span className="absolute -inset-1.5 pointer-events-auto" />
                                  {isLoadingChildren ? (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#F7EB33] relative z-10" />
                                  ) : isExpanded ? (
                                    <ChevronDown className="w-3.5 h-3.5 relative z-10" />
                                  ) : (
                                    <ChevronLeft className="w-3.5 h-3.5 relative z-10" />
                                  )}
                                </button>

                                <Users className={`w-4 h-4 shrink-0 text-[#F7EB33] ${isSelected ? 'fill-[#F7EB33]' : ''}`} />

                                <span className={`text-xs sm:text-sm truncate ${isSelected ? 'font-bold text-white' : 'font-medium'}`}>
                                  {drive.name}
                                </span>

                                {isWriteMode && isSelected && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setNewFolderParent({ id: drive.id, name: drive.name });
                                      setShowNewFolderModal(true);
                                    }}
                                    className="mr-4 flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-[#18181B] hover:bg-[#3F3F46] border border-zinc-700 text-zinc-300 hover:text-white transition-colors shrink-0"
                                  >
                                    <FolderPlus className="w-3.5 h-3.5 text-zinc-400" />
                                    <span className="text-[11px] text-white font-medium">+ תיקייה חדשה</span>
                                  </button>
                                )}
                              </div>
                            </div>

                            {isExpanded && children.length > 0 && (
                              <div className="space-y-0.5 mt-0.5 relative pr-1">
                                {children.map((child) => renderTreeNode(child, 2))}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            /* RECENT ITEMS LIST */
            <div className="space-y-1">
              {recentItems.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center gap-3 text-zinc-400 py-16 text-center">
                  <Clock className="w-8 h-8 text-zinc-600" />
                  <span className="text-sm">לא נמצאו פריטים שהיו בשימוש לאחרונה</span>
                </div>
              ) : (
                recentItems.map((item) => {
                  const isSelected = selectedItem.id === item.id;

                  return (
                    <div
                      key={item.id}
                      onClick={() => setSelectedItem(item)}
                      onDoubleClick={() => handleConfirmSelection(item)}
                      className={`flex items-center justify-between gap-3 py-2 px-3 rounded-xl transition-colors cursor-pointer bg-transparent ${
                        isSelected
                          ? 'text-white'
                          : 'text-zinc-300 hover:text-white hover:bg-white/5'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        {getItemIcon(item, isSelected)}
                        <span className={`text-xs sm:text-sm truncate ${isSelected ? 'font-bold text-white' : 'font-medium'}`}>
                          {item.name}
                        </span>

                        {!item.isFolder && isSelected && (
                          <div
                            className="w-4.5 h-4.5 rounded-full flex items-center justify-center text-black shrink-0 mr-1"
                            style={{ backgroundColor: COLOR_BRAND_YELLOW }}
                          >
                            <Check className="w-3 h-3 text-black stroke-[3]" />
                          </div>
                        )}

                        {isWriteMode && isSelected && item.isFolder && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setNewFolderParent({ id: item.id, name: item.name });
                              setShowNewFolderModal(true);
                            }}
                            className="mr-4 flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-[#18181B] hover:bg-[#3F3F46] border border-zinc-700 text-zinc-300 hover:text-white transition-colors shrink-0"
                          >
                            <FolderPlus className="w-3.5 h-3.5 text-zinc-400" />
                            <span className="text-[11px] text-white font-medium">+ תיקייה חדשה</span>
                          </button>
                        )}
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        {item.modifiedTime && (
                          <span className="text-[11px] text-zinc-500 font-mono">
                            {new Date(item.modifiedTime).toLocaleDateString('he-IL')}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>

        {/* Modal: Create New Folder Dialog (only when isWriteMode) */}
        {isWriteMode && showNewFolderModal && (
          <div className="fixed inset-0 z-70 bg-black/80 flex items-center justify-center p-4">
            <div className="bg-[#18181B] border border-[#27272A] rounded-2xl w-full max-w-md p-5 space-y-4 text-right shadow-2xl">
              <div className="flex items-center gap-2 text-white">
                <FolderPlus className="w-5 h-5 text-zinc-300" />
                <h3 className="font-bold text-base">יצירת תיקייה חדשה ב-Google Drive</h3>
              </div>

              <p className="text-xs text-zinc-400">
                התיקייה תיווצר בתוך: <span className="text-[#F7EB33] font-semibold">{newFolderParent.name}</span>
              </p>

              <form onSubmit={handleCreateFolder} className="space-y-4">
                <input
                  type="text"
                  value={newFolderName}
                  onChange={(e) => setNewFolderName(e.target.value)}
                  placeholder="הזן שם עבור התיקייה החדשה..."
                  className="w-full px-4 py-2.5 text-xs sm:text-sm text-white bg-[#000000] border border-[#27272A] rounded-xl focus:outline-none focus:border-[#F7EB33]"
                  autoFocus
                />

                <div className="flex items-center justify-end gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowNewFolderModal(false);
                      setNewFolderName('');
                    }}
                    className="px-4 py-2 text-xs font-semibold text-zinc-400 hover:text-white bg-[#27272A] rounded-xl"
                  >
                    בטל
                  </button>

                  <button
                    type="submit"
                    disabled={isCreatingFolder || !newFolderName.trim()}
                    className="px-5 py-2 text-xs font-bold text-black rounded-xl transition-all hover:opacity-90 disabled:opacity-50"
                    style={{ backgroundColor: COLOR_BRAND_YELLOW }}
                  >
                    {isCreatingFolder ? 'יוצר תיקייה...' : 'צור תיקייה'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Footer with Selected Folder/File & Action */}
        <div className="border-t border-[#27272A] p-4 sm:p-5 bg-[#000000]/50 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-xs sm:text-sm text-zinc-400 shrink-0">
              {mode === 'folder' ? 'תיקיית יעד נבחרת:' : 'פריט נבחר:'}
            </span>
            <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-[#F7EB33] truncate bg-[#18181B] px-3.5 py-1.5 rounded-xl border border-[#27272A]">
              {selectedItem.isFolder ? (
                <FolderOpen className="w-4 h-4 text-[#F7EB33] fill-[#F7EB33] shrink-0" />
              ) : (
                <File className="w-4 h-4 text-[#3B82F6] shrink-0" />
              )}
              <span className="truncate">{selectedItem.name}</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={onClose}
              className="w-full sm:w-auto px-4 py-2.5 text-xs sm:text-sm font-semibold text-zinc-400 hover:text-white bg-[#27272A] hover:bg-[#3F3F46] rounded-xl transition-colors"
            >
              בטל
            </button>

            <button
              onClick={() => handleConfirmSelection()}
              disabled={mode === 'file' && selectedItem.isFolder}
              className="w-full sm:w-auto flex items-center justify-center gap-2 px-6 py-2.5 text-xs sm:text-sm font-bold text-black rounded-xl transition-all hover:opacity-90 shadow-md disabled:opacity-40"
              style={{ backgroundColor: COLOR_BRAND_YELLOW }}
            >
              <span>
                {mode === 'folder'
                  ? `בחר בתיקיית "${selectedItem.name}"`
                  : selectedItem.isFolder
                  ? 'בחר קובץ מתוך הרשימה'
                  : `בחר בקובץ "${selectedItem.name}"`}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DrivePickerModal;
