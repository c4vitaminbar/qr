import { NextResponse } from 'next/server';
import { syncDriveFolder } from '@/lib/driveSync';
import { refreshMenuCache } from '@/lib/menuData';

export const runtime = 'nodejs';

export async function POST() {
  try {
    const result = await syncDriveFolder();
    const menu = await refreshMenuCache();

    return NextResponse.json({
      status: 'success',
      ...result,
      menuCategories: menu.categories.length,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Unexpected error while syncing Drive.';

    return NextResponse.json(
      {
        status: 'error',
        message,
      },
      { status: 500 },
    );
  }
}

export async function GET() {
  return NextResponse.json({ status: 'ready' });
}
