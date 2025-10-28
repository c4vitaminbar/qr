import { NextResponse } from 'next/server';
import { refreshMenuCache } from '@/lib/menuData';

export async function POST() {
  try {
    const menu = await refreshMenuCache();

    return NextResponse.json(
      {
        status: 'success',
        categories: menu.categories.length,
      },
      { status: 200 },
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Menu cache güncellenemedi.';

    return NextResponse.json(
      {
        status: 'error',
        message,
      },
      { status: 500 },
    );
  }
}
