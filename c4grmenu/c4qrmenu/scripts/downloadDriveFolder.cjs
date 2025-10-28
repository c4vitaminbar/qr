/* eslint-disable @typescript-eslint/no-require-imports */

const path = require('node:path');
const fs = require('node:fs');
const fsPromises = require('node:fs/promises');
const { google } = require('googleapis');

const DEFAULT_DRIVE_FOLDER_ID = '1Ji6eO2RMK_YmLVgkenWi4xPjGwA3BbSS';
const DRIVE_FOLDER_ID = process.env.DRIVE_FOLDER_ID || DEFAULT_DRIVE_FOLDER_ID;
const GOOGLE_APPLICATION_CREDENTIALS =
  process.env.GOOGLE_APPLICATION_CREDENTIALS ||
  path.resolve(process.cwd(), 'c4vitaminbar-87596ce67b2c.json');
const OUTPUT_DIR =
  process.env.DRIVE_OUTPUT_DIR ||
  path.resolve(process.cwd(), 'public', 'drive-assets');

const TIME_SLOP_MS = 2000; // tolerate small drift between Drive and local files

async function main() {
  if (!DRIVE_FOLDER_ID) {
    throw new Error('DRIVE_FOLDER_ID must be provided via env or hard-coded value.');
  }

  await fsPromises.mkdir(OUTPUT_DIR, { recursive: true });

  const auth = new google.auth.GoogleAuth({
    keyFile: GOOGLE_APPLICATION_CREDENTIALS,
    scopes: ['https://www.googleapis.com/auth/drive.readonly'],
  });

  const drive = google.drive({ version: 'v3', auth });

  console.log(
    `Syncing Drive folder ${DRIVE_FOLDER_ID} into ${path.relative(
      process.cwd(),
      OUTPUT_DIR,
    )}`,
  );

  await syncFolder(drive, DRIVE_FOLDER_ID, OUTPUT_DIR);

  console.log('Drive sync completed.');
}

/**
 * Recursively synchronises a Google Drive folder to a local directory.
 * Files are skipped when the local copy is newer or already in sync.
 * @param {import('googleapis').drive_v3.Drive} drive
 * @param {string} folderId
 * @param {string} localDir
 */
async function syncFolder(drive, folderId, localDir) {
  await fsPromises.mkdir(localDir, { recursive: true });

  let pageToken;
  do {
    const { data } = await drive.files.list({
      q: `'${folderId}' in parents and trashed = false`,
      fields: 'nextPageToken, files(id, name, mimeType, modifiedTime)',
      pageSize: 1000,
      orderBy: 'modifiedTime desc',
      pageToken,
      supportsAllDrives: true,
      includeItemsFromAllDrives: true,
    });

    const files = data.files || [];
    for (const file of files) {
      if (!file.id || !file.name) {
        continue;
      }

      const targetPath = path.join(localDir, file.name);

      if (file.mimeType === 'application/vnd.google-apps.folder') {
        await syncFolder(drive, file.id, targetPath);
        continue;
      }

      if (isUnsupportedGoogleDoc(file.mimeType)) {
        console.warn(`Skipping Google Workspace file (not downloadable): ${targetPath}`);
        continue;
      }

      const remoteModified = file.modifiedTime
        ? new Date(file.modifiedTime)
        : new Date();

      const shouldSkip = await localIsUpToDate(targetPath, remoteModified);
      if (shouldSkip) {
        console.log(`Up-to-date: ${path.relative(process.cwd(), targetPath)}`);
        continue;
      }

      await downloadFile(drive, file.id, targetPath);

      await touchFile(targetPath, remoteModified);

      console.log(`Downloaded: ${path.relative(process.cwd(), targetPath)}`);
    }

    pageToken = data.nextPageToken || undefined;
  } while (pageToken);
}

/**
 * Downloads a Drive file.
 * @param {import('googleapis').drive_v3.Drive} drive
 * @param {string} fileId
 * @param {string} targetPath
 */
async function downloadFile(drive, fileId, targetPath) {
  await fsPromises.mkdir(path.dirname(targetPath), { recursive: true });

  const response = await drive.files.get(
    { fileId, alt: 'media', supportsAllDrives: true },
    { responseType: 'stream' },
  );

  await new Promise((resolve, reject) => {
    const writeStream = fs.createWriteStream(targetPath);
    response.data
      .on('error', reject)
      .pipe(writeStream)
      .on('error', reject)
      .on('finish', resolve);
  });
}

/**
 * Returns true when a local file is newer than or equal to the remote version.
 * @param {string} localPath
 * @param {Date} remoteModified
 */
async function localIsUpToDate(localPath, remoteModified) {
  try {
    const stats = await fsPromises.stat(localPath);

    const localModified = stats.mtime;
    return (
      Math.abs(localModified.getTime() - remoteModified.getTime()) <= TIME_SLOP_MS ||
      localModified >= remoteModified
    );
  } catch (error) {
    if (error && error.code === 'ENOENT') {
      return false;
    }

    throw error;
  }
}

/**
 * Aligns the local file's timestamps with the remote modified time.
 * @param {string} localPath
 * @param {Date} remoteModified
 */
async function touchFile(localPath, remoteModified) {
  const atime = new Date();
  const mtime = remoteModified;
  await fsPromises.utimes(localPath, atime, mtime);
}

function isUnsupportedGoogleDoc(mimeType) {
  if (!mimeType) {
    return false;
  }

  return (
    mimeType.startsWith('application/vnd.google-apps') &&
    mimeType !== 'application/vnd.google-apps.folder'
  );
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
