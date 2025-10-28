import path from 'node:path';
import fs from 'node:fs';
import fsPromises from 'node:fs/promises';
import { google, drive_v3 } from 'googleapis';

const DEFAULT_DRIVE_FOLDER_ID = '1Ji6eO2RMK_YmLVgkenWi4xPjGwA3BbSS';
const DEFAULT_OUTPUT_DIR = path.resolve(process.cwd(), 'public', 'drive-assets');
const DEFAULT_CREDENTIALS_PATH = path.resolve(
  process.cwd(),
  'c4vitaminbar-87596ce67b2c.json',
);
const DEFAULT_TIME_SLOP_MS = 2000;

export interface DriveSyncOptions {
  driveFolderId?: string;
  outputDir?: string;
  credentialsPath?: string;
  timeSlopMs?: number;
}

export type DriveSyncAction = 'downloaded' | 'skipped';

export interface DriveSyncItem {
  action: DriveSyncAction;
  relativePath: string;
  modifiedTime: string;
}

export interface DriveSyncResult {
  items: DriveSyncItem[];
  warnings: string[];
}

export async function syncDriveFolder(
  options: DriveSyncOptions = {},
): Promise<DriveSyncResult> {
  const driveFolderId =
    options.driveFolderId ?? process.env.DRIVE_FOLDER_ID ?? DEFAULT_DRIVE_FOLDER_ID;

  if (!driveFolderId) {
    throw new Error(
      'Drive folder id is missing. Provide DRIVE_FOLDER_ID env or pass driveFolderId option.',
    );
  }

  const outputDir =
    options.outputDir ?? process.env.DRIVE_OUTPUT_DIR ?? DEFAULT_OUTPUT_DIR;

  const credentialsPath =
    options.credentialsPath ??
    process.env.GOOGLE_APPLICATION_CREDENTIALS ??
    DEFAULT_CREDENTIALS_PATH;

  const timeSlopMs = options.timeSlopMs ?? DEFAULT_TIME_SLOP_MS;

  await fsPromises.mkdir(outputDir, { recursive: true });

  const auth = new google.auth.GoogleAuth({
    keyFile: credentialsPath,
    scopes: ['https://www.googleapis.com/auth/drive.readonly'],
  });

  const drive = google.drive({ version: 'v3', auth });

  const items: DriveSyncItem[] = [];
  const warnings: string[] = [];

  await syncFolderRecursive(drive, {
    folderId: driveFolderId,
    outputDir,
    baseDir: outputDir,
    items,
    warnings,
    timeSlopMs,
  });

  return { items, warnings };
}

interface SyncContext {
  folderId: string;
  outputDir: string;
  baseDir: string;
  items: DriveSyncItem[];
  warnings: string[];
  timeSlopMs: number;
}

async function syncFolderRecursive(
  drive: drive_v3.Drive,
  context: SyncContext,
): Promise<void> {
  await fsPromises.mkdir(context.outputDir, { recursive: true });

  let pageToken: string | undefined;
  do {
    const { data } = await drive.files.list({
      q: `'${context.folderId}' in parents and trashed = false`,
      fields: 'nextPageToken, files(id, name, mimeType, modifiedTime)',
      pageSize: 1000,
      orderBy: 'modifiedTime desc',
      pageToken,
      supportsAllDrives: true,
      includeItemsFromAllDrives: true,
    });

    const files = data.files ?? [];
    for (const file of files) {
      if (!file.id || !file.name) {
        continue;
      }

      const targetPath = path.join(context.outputDir, file.name);
      const relativePath = path.relative(context.baseDir, targetPath);

      if (file.mimeType === 'application/vnd.google-apps.folder') {
        await syncFolderRecursive(drive, {
          ...context,
          folderId: file.id,
          outputDir: targetPath,
        });
        continue;
      }

      if (isUnsupportedGoogleDoc(file.mimeType)) {
        context.warnings.push(
          `Skipped Google Workspace document (export unsupported): ${relativePath}`,
        );
        continue;
      }

      const remoteModified = file.modifiedTime ? new Date(file.modifiedTime) : new Date();

      const shouldSkip = await localIsUpToDate(
        targetPath,
        remoteModified,
        context.timeSlopMs,
      );

      if (shouldSkip) {
        context.items.push({
          action: 'skipped',
          relativePath,
          modifiedTime: remoteModified.toISOString(),
        });
        continue;
      }

      await downloadFile(drive, file.id, targetPath);
      await touchFile(targetPath, remoteModified);

      context.items.push({
        action: 'downloaded',
        relativePath,
        modifiedTime: remoteModified.toISOString(),
      });
    }

    pageToken = data.nextPageToken ?? undefined;
  } while (pageToken);
}

async function downloadFile(drive: drive_v3.Drive, fileId: string, targetPath: string) {
  await fsPromises.mkdir(path.dirname(targetPath), { recursive: true });

  const response = await drive.files.get(
    { fileId, alt: 'media', supportsAllDrives: true },
    { responseType: 'stream' },
  );

  await new Promise<void>((resolve, reject) => {
    const writeStream = fs.createWriteStream(targetPath);
    response.data
      .on('error', reject)
      .pipe(writeStream)
      .on('error', reject)
      .on('finish', resolve);
  });
}

async function localIsUpToDate(
  localPath: string,
  remoteModified: Date,
  timeSlopMs: number,
): Promise<boolean> {
  try {
    const stats = await fsPromises.stat(localPath);
    const localModified = stats.mtime;
    return (
      Math.abs(localModified.getTime() - remoteModified.getTime()) <= timeSlopMs ||
      localModified >= remoteModified
    );
  } catch (error) {
    if (isNodeError(error) && error.code === 'ENOENT') {
      return false;
    }
    throw error;
  }
}

async function touchFile(localPath: string, remoteModified: Date): Promise<void> {
  const atime = new Date();
  await fsPromises.utimes(localPath, atime, remoteModified);
}

function isUnsupportedGoogleDoc(mimeType?: string | null): boolean {
  if (!mimeType) {
    return false;
  }

  return (
    mimeType.startsWith('application/vnd.google-apps') &&
    mimeType !== 'application/vnd.google-apps.folder'
  );
}

function isNodeError(error: unknown): error is NodeJS.ErrnoException {
  return Boolean(error) && typeof error === 'object' && 'code' in (error as object);
}
