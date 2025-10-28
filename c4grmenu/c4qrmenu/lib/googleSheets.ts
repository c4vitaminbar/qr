import { promises as fs } from 'node:fs';
import path from 'node:path';
import { google, sheets_v4 } from 'googleapis';

const SCOPES = ['https://www.googleapis.com/auth/spreadsheets.readonly'];

let sheetsClientPromise: Promise<sheets_v4.Sheets> | null = null;

function normalizeNewlines(value: string): string {
  return value.replace(/\\n/g, '\n');
}

async function loadCredentials(): Promise<{
  client_email: string;
  private_key: string;
}> {
  const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  const privateKey = process.env.GOOGLE_SERVICE_ACCOUNT_KEY;

  if (email && privateKey) {
    return {
      client_email: email,
      private_key: normalizeNewlines(privateKey),
    };
  }

  const credentialsPath =
    process.env.GOOGLE_APPLICATION_CREDENTIALS ??
    path.join(process.cwd(), 'c4vitaminbar-87596ce67b2c.json');

  const fileContent = await fs.readFile(credentialsPath, 'utf-8');
  const parsed = JSON.parse(fileContent);

  if (!parsed.client_email || !parsed.private_key) {
    throw new Error('Invalid Google credentials file.');
  }

  return {
    client_email: parsed.client_email,
    private_key: parsed.private_key,
  };
}

async function createSheetsClient(): Promise<sheets_v4.Sheets> {
  const credentials = await loadCredentials();

  const auth = new google.auth.GoogleAuth({
    credentials,
    scopes: SCOPES,
  });

  return google.sheets({
    version: 'v4',
    auth,
  });
}

export async function getSheetsClient(): Promise<sheets_v4.Sheets> {
  if (!sheetsClientPromise) {
    sheetsClientPromise = createSheetsClient();
  }

  return sheetsClientPromise;
}
