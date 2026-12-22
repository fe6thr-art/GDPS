# GDPS - Google Drive Picking Services

A standalone, reusable Google Drive folder browser and file picker component built for React and TypeScript applications.

## Key Features
- **Single Unified Tree Mechanism**: Identical look and feel for both saving (folders) and loading (files).
- **Golden-Standard Dark Theme**: Deep black (`#000000`) background, charcoal panels (`#18181B`), and brand yellow accents (`#F7EB33`). Pure black selection rows with yellow-filled folder contour.
- **RTL Hebrew Support**: Native right-to-left layout, Hebrew alphabetical sorting, and localized labels.
- **Save Mode (`operation="write", mode="folder"`)**: Allows inline creation of subfolders and selection of target folders.
- **Load Mode (`operation="read", mode="file"`)**: Strictly read-only navigation (all folder creation tools hidden) with multi-format file symbolization (Sheets, Docs, Slides, PDFs, Code, Media, Archives) and custom extension support.
- **Intelligent Focus Re-sync**: Automatically re-verifies trashed folders and refreshes on window focus without over-pinging.

---

## Installation in Other Projects

In your caller application's `package.json`, add `gdps` to `"dependencies"`:

```json
"dependencies": {
  "gdps": "git+https://github.com/fe6thr-art/GDPS.git"
}
```

Then run:
```bash
npm install
```

### Tailwind CSS v4 Setup
Because GDPS ships TypeScript/TSX source files inside `node_modules`, Tailwind CSS v4 needs to be told to scan it. In your caller app's global CSS (e.g., `src/index.css`), add this line right after `@import "tailwindcss";`:

```css
@import "tailwindcss";
@source "../node_modules/gdps/src";
```

---

## Usage Examples

### 1. Save Mode (Target Folder Selection & Creation)

```tsx
import React, { useState } from 'react';
import { DrivePickerModal, SelectedDriverResult } from 'gdps';

export const SaveToDriveButton: React.FC<{ accessToken: string }> = ({ accessToken }) => {
  const [isOpen, setIsOpen] = useState(false);

  const handleFolderSelected = (result: SelectedDriverResult) => {
    console.log('Target folder selected:', result.id, result.name, result.url);
    setIsOpen(false);
  };

  return (
    <>
      <button onClick={() => setIsOpen(true)}>
        בחר תיקיית יעד לשמירה
      </button>

      <DrivePickerModal
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        accessToken={accessToken}
        operation="write"
        mode="folder"
        title="בחירת תיקיית יעד לשמירה"
        onSelect={handleFolderSelected}
      />
    </>
  );
};
```

---

### 2. Load Mode (File Selection)

```tsx
import React, { useState } from 'react';
import { DrivePickerModal, SelectedDriverResult } from 'gdps';

export const LoadFromDriveButton: React.FC<{ accessToken: string }> = ({ accessToken }) => {
  const [isOpen, setIsOpen] = useState(false);

  const handleFileSelected = (result: SelectedDriverResult) => {
    console.log('File picked:', result.id, result.name, result.mimeType, result.size);
    setIsOpen(false);
  };

  return (
    <>
      <button onClick={() => setIsOpen(true)}>
        טען קובץ מ-Google Drive
      </button>

      <DrivePickerModal
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        accessToken={accessToken}
        operation="read"
        mode="file"
        title="בחירת קובץ מ-Google Drive"
        onSelect={handleFileSelected}
      />
    </>
  );
};
```

---

## Component Properties (`DrivePickerModalProps`)

| Prop | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `isOpen` | `boolean` | **Required** | Controls visibility of the modal dialog. |
| `onClose` | `() => void` | **Required** | Callback invoked when the user cancels or closes the modal. |
| `accessToken` | `string` | **Required** | Google OAuth access token with Drive read/write permissions. |
| `operation` | `'write' \| 'read'` | `'write'` | `'write'` allows inline folder creation. `'read'` is strictly read-only. |
| `mode` | `'folder' \| 'file'` | `'folder'` | `'folder'` selects a destination folder. `'file'` selects a specific file. |
| `title` | `string` | Automatic | Header title displayed in the modal. |
| `onSelect` | `(result: SelectedDriverResult) => void` | Optional | Primary selection callback returning item ID, name, mimeType, and path. |
| `fileFilter` | `string \| string[]` | Optional | Restricts displayed files by mimeType or extension. |
| `customFileTypes` | `Record<string, { icon: ReactNode, label?: string }>` | Optional | Custom icon/label mappings for proprietary file formats. |

---

## Ready-to-use Prompt for Other AI Agents

When importing into another project, you can pass this instruction to your AI assistant:

```text
Please integrate the GDPS Google Drive picker library into our application:

1. In package.json, add to "dependencies":
   "gdps": "git+https://github.com/fe6thr-art/GDPS.git"
   Then run npm install.

2. In src/index.css, add this line right after @import "tailwindcss"; so Tailwind v4 scans the imported GDPS modal styles:
   @source "../node_modules/gdps/src";

3. Replace any local Drive picker components by importing directly from 'gdps':
   import { DrivePickerModal, SelectedDriverResult } from 'gdps';
   Pass our app's real Google OAuth accessToken to it, using operation="write" and mode="folder" for saving, and operation="read" and mode="file" for loading.

4. Remove any obsolete local picker files to keep the project clean.
```
