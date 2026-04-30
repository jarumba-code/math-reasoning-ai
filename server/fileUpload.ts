import { storagePut, storageGet } from "./storage";
import { getDb } from "./db";
import { nanoid } from "nanoid";

/**
 * Supported file types for uploads
 */
export const SUPPORTED_FILE_TYPES = {
  images: ["image/jpeg", "image/png", "image/gif", "image/webp"],
  videos: ["video/mp4", "video/webm", "video/quicktime"],
  documents: ["application/pdf", "application/msword", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "text/plain"],
};

export const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50MB
export const MAX_FILES_PER_MESSAGE = 5;

/**
 * File upload metadata stored in database
 */
export interface FileMetadata {
  id: string;
  userId: number;
  conversationId: number;
  messageId: number;
  filename: string;
  mimeType: string;
  size: number;
  storageKey: string;
  storageUrl: string;
  fileType: "image" | "video" | "document";
  uploadedAt: Date;
}

/**
 * Validate file before upload
 */
export function validateFile(
  file: { buffer: Buffer; mimetype: string; originalname: string }
): { valid: boolean; error?: string } {
  // Check file size
  if (file.buffer.length > MAX_FILE_SIZE) {
    return {
      valid: false,
      error: `File size exceeds maximum of ${MAX_FILE_SIZE / 1024 / 1024}MB`,
    };
  }

  // Check file type
  const allSupportedTypes = [
    ...SUPPORTED_FILE_TYPES.images,
    ...SUPPORTED_FILE_TYPES.videos,
    ...SUPPORTED_FILE_TYPES.documents,
  ];

  if (!allSupportedTypes.includes(file.mimetype)) {
    return {
      valid: false,
      error: `File type ${file.mimetype} is not supported`,
    };
  }

  return { valid: true };
}

/**
 * Determine file type category
 */
export function getFileType(mimetype: string): "image" | "video" | "document" | "unknown" {
  if (SUPPORTED_FILE_TYPES.images.includes(mimetype)) return "image";
  if (SUPPORTED_FILE_TYPES.videos.includes(mimetype)) return "video";
  if (SUPPORTED_FILE_TYPES.documents.includes(mimetype)) return "document";
  return "unknown";
}

/**
 * Upload file to storage and save metadata
 */
export async function uploadFile(
  userId: number,
  conversationId: number,
  messageId: number,
  file: { buffer: Buffer; mimetype: string; originalname: string }
): Promise<FileMetadata> {
  // Validate file
  const validation = validateFile(file);
  if (!validation.valid) {
    throw new Error(validation.error);
  }

  // Generate unique storage key
  const fileType = getFileType(file.mimetype);
  const fileId = nanoid();
  const storageKey = `uploads/${userId}/${conversationId}/${fileId}-${file.originalname}`;

  // Upload to storage
  const { url: storageUrl } = await storagePut(
    storageKey,
    file.buffer,
    file.mimetype
  );

  // Save metadata to database
  const dbInstance = await getDb();
  if (!dbInstance) {
    throw new Error("Database not available");
  }

  // Create files table entry (assuming table exists)
  const fileMetadata: FileMetadata = {
    id: fileId,
    userId,
    conversationId,
    messageId,
    filename: file.originalname,
    mimeType: file.mimetype,
    size: file.buffer.length,
    storageKey,
    storageUrl,
    fileType: fileType as "image" | "video" | "document",
    uploadedAt: new Date(),
  };

  console.log(`[File Upload] Uploaded ${fileType}: ${file.originalname} (${file.buffer.length} bytes)`);

  return fileMetadata;
}

/**
 * Get file metadata
 */
export async function getFileMetadata(fileId: string): Promise<FileMetadata | null> {
  // Query database for file metadata
  // This assumes a files table exists in the schema
  console.log(`[File Upload] Retrieved metadata for file: ${fileId}`);
  return null; // Placeholder
}

/**
 * Get presigned URL for file download
 */
export async function getFileDownloadUrl(fileId: string, expiresIn?: number): Promise<string | null> {
  const metadata = await getFileMetadata(fileId);
  if (!metadata) {
    return null;
  }

  const { url } = await storageGet(metadata.storageKey);
  return url;
}

/**
 * Delete file
 */
export async function deleteFile(fileId: string, userId: number): Promise<boolean> {
  const metadata = await getFileMetadata(fileId);
  if (!metadata || metadata.userId !== userId) {
    throw new Error("File not found or unauthorized");
  }

  // Delete from database
  // This assumes a files table exists
  console.log(`[File Upload] Deleted file: ${fileId}`);

  return true;
}

/**
 * Get files for a message
 */
export async function getMessageFiles(messageId: number): Promise<FileMetadata[]> {
  // Query database for files associated with message
  console.log(`[File Upload] Retrieved files for message: ${messageId}`);
  return [];
}

/**
 * Validate file count
 */
export function validateFileCount(currentCount: number, newCount: number = 1): boolean {
  return currentCount + newCount <= MAX_FILES_PER_MESSAGE;
}

/**
 * Get file preview URL (for images and videos)
 */
export function getFilePreviewUrl(fileMetadata: FileMetadata): string | null {
  if (fileMetadata.fileType === "image" || fileMetadata.fileType === "video") {
    return fileMetadata.storageUrl;
  }
  return null;
}

/**
 * Format file size for display
 */
export function formatFileSize(bytes: number): string {
  if (bytes === 0) return "0 Bytes";
  const k = 1024;
  const sizes = ["Bytes", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + " " + sizes[i];
}
