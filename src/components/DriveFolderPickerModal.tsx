import React from 'react';
import {
  DrivePickerModal,
  DrivePickerModalProps,
} from './DrivePickerModal';

export type DriveFolderPickerModalProps = DrivePickerModalProps;

/**
 * DriveFolderPickerModal is a specialized alias of DrivePickerModal configured for folder selection.
 */
export const DriveFolderPickerModal: React.FC<DrivePickerModalProps> = (props) => {
  return <DrivePickerModal mode="folder" operation="write" {...props} />;
};

export default DriveFolderPickerModal;
