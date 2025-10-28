'use client';

import { useState } from 'react';
import {
  ArrowPathIcon,
  ExclamationTriangleIcon,
  ClockIcon,
  DocumentArrowDownIcon,
} from '@heroicons/react/24/outline';
import type { DriveSyncItem } from '@/lib/driveSync';

type JobState = 'idle' | 'running' | 'success' | 'error';

interface ApiSuccessResponse {
  status: 'success';
  items: DriveSyncItem[];
  warnings: string[];
  menuCategories?: number;
}

interface ApiErrorResponse {
  status: 'error';
  message: string;
}

interface MenuCacheSuccessResponse {
  status: 'success';
  categories: number;
}

const DRIVE_ENDPOINT = '/api/jobs/drive/qrimages';
const MENU_CACHE_ENDPOINT = '/api/jobs/menu/cache';

export default function DriveSyncClient() {
  const [jobState, setJobState] = useState<JobState>('idle');
  const [items, setItems] = useState<DriveSyncItem[]>([]);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [lastRunAt, setLastRunAt] = useState<Date | null>(null);
  const [menuJobState, setMenuJobState] = useState<JobState>('idle');
  const [menuError, setMenuError] = useState<string | null>(null);
  const [menuLastRunAt, setMenuLastRunAt] = useState<Date | null>(null);
  const [menuCategoriesCount, setMenuCategoriesCount] = useState<number | null>(null);

  const isRunning = jobState === 'running';
  const isMenuRunning = menuJobState === 'running';

  const handleRunJob = async () => {
    setJobState('running');
    setError(null);
    setWarnings([]);
    setMenuCategoriesCount(null);
    setMenuJobState('idle');
    setMenuError(null);
    setMenuLastRunAt(null);

    try {
      const response = await fetch(DRIVE_ENDPOINT, {
        method: 'POST',
        cache: 'no-store',
      });

      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as
          | ApiErrorResponse
          | null;
        throw new Error(payload?.message ?? 'Beklenmeyen bir hata oluştu.');
      }

      const data = (await response.json()) as ApiSuccessResponse;
      setItems(data.items ?? []);
      setWarnings(data.warnings ?? []);
      if (typeof data.menuCategories === 'number') {
        setMenuCategoriesCount(data.menuCategories);
        setMenuJobState('success');
        setMenuLastRunAt(new Date());
      }
      setJobState('success');
      setLastRunAt(new Date());
    } catch (err) {
      const message = err instanceof Error ? err.message : 'İş tetiklenemedi.';
      setError(message);
      setJobState('error');
    }
  };

  const handleRefreshMenuCache = async () => {
    setMenuJobState('running');
    setMenuError(null);

    try {
      const response = await fetch(MENU_CACHE_ENDPOINT, {
        method: 'POST',
        cache: 'no-store',
      });

      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as
          | ApiErrorResponse
          | null;
        throw new Error(payload?.message ?? 'Menü verisi güncellenemedi.');
      }

      const data = (await response.json()) as MenuCacheSuccessResponse;
      setMenuCategoriesCount(data.categories ?? null);
      setMenuJobState('success');
      setMenuLastRunAt(new Date());
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Menü verisi güncellenemedi.';
      setMenuError(message);
      setMenuJobState('error');
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-8 rounded-2xl border border-white/10 bg-white/5 p-8 shadow-xl">
      <header className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm uppercase tracking-wide text-primary">Drive Senkronizasyonu</p>
          <h1 className="text-3xl font-semibold">QR Görsellerini Güncelle</h1>
          <p className="mt-2 text-sm text-gray-300">
            Google Drive klasöründeki (ID: <span className="font-mono">1Ji6eO2RMK_YmLVgkenWi4xPjGwA3BbSS</span>){' '}
            dosyaları indirir. Public klasöründe zaten güncel olan içerikler yeniden
            indirilmez.
          </p>
        </div>
        <button
          type="button"
          onClick={handleRunJob}
          disabled={isRunning}
          className="group flex h-16 w-16 flex-shrink-0 items-center justify-center rounded-full border border-primary/40 bg-primary/10 text-primary transition hover:bg-primary/20 disabled:cursor-not-allowed disabled:opacity-60"
          aria-label="Drive senkronizasyonunu çalıştır"
        >
          <ArrowPathIcon
            className={`h-8 w-8 transition-transform ${isRunning ? 'animate-spin' : 'group-hover:rotate-180'}`}
          />
        </button>
      </header>

      <section className="flex flex-wrap items-center gap-4 text-sm text-gray-300">
        <StatusBadge jobState={jobState} />
        {lastRunAt ? (
          <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-black/20 px-3 py-1 font-mono text-xs text-gray-300">
            <ClockIcon className="h-4 w-4 text-primary" />
            {lastRunAt.toLocaleString()}
          </span>
        ) : (
          <span className="text-xs text-gray-500">Henüz çalıştırılmadı.</span>
        )}
      </section>

      {error ? (
        <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-100">
          {error}
        </div>
      ) : null}

      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-primary">Son Senkronizasyon</h2>
        {items.length === 0 && jobState !== 'running' ? (
          <p className="rounded-lg border border-dashed border-white/10 p-6 text-sm text-gray-400">
            Henüz bir senkronizasyon yapılmadı. Drive klasöründeki değişiklikleri görmek
            için yukarıdaki ikon ile işi tetikleyebilirsin.
          </p>
        ) : (
          <ul className="space-y-3">
            {items.map((item) => (
              <li
                key={`${item.action}-${item.relativePath}-${item.modifiedTime}`}
                className="flex items-start justify-between gap-4 rounded-xl border border-white/10 bg-black/30 p-4"
              >
                <div>
                  <span className="font-mono text-sm text-white">
                    /public/drive-assets/{item.relativePath}
                  </span>
                  <p className="text-xs text-gray-400">
                    Güncellenme tarihi: {new Date(item.modifiedTime).toLocaleString()}
                  </p>
                </div>
                <span
                  className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold ${
                    item.action === 'downloaded'
                      ? 'bg-emerald-500/20 text-emerald-200'
                      : 'bg-gray-500/20 text-gray-200'
                  }`}
                >
                  {item.action === 'downloaded' ? 'İndirildi' : 'Atlandı'}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {warnings.length > 0 && (
        <section className="space-y-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-amber-300">
            <ExclamationTriangleIcon className="h-5 w-5" />
            Uyarılar
          </div>
          <ul className="space-y-2 text-sm text-amber-100">
            {warnings.map((warning) => (
              <li
                key={warning}
                className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3"
              >
                {warning}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="space-y-4 rounded-2xl border border-white/10 bg-black/20 p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-sm uppercase tracking-wide text-primary">Menü Verisi</p>
            <h2 className="text-2xl font-semibold">Menü Cache&apos;ini Yenile</h2>
            <p className="mt-2 text-sm text-gray-300">
              <code className="rounded bg-white/5 px-1">data/menu-cache.json</code> dosyasını
              tekrar okuyup belleğe yükler. Dosyayı Drive işleri veya manuel düzenlemeler ile
              güncel tutabilirsin.
            </p>
          </div>
          <button
            type="button"
            onClick={handleRefreshMenuCache}
            disabled={isMenuRunning}
            className="group flex h-16 w-16 flex-shrink-0 items-center justify-center rounded-full border border-primary/40 bg-primary/10 text-primary transition hover:bg-primary/20 disabled:cursor-not-allowed disabled:opacity-60"
            aria-label="Menü verisini yenile"
          >
            <DocumentArrowDownIcon
              className={`h-8 w-8 transition-transform ${
                isMenuRunning ? 'animate-bounce' : 'group-hover:scale-110'
              }`}
            />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-sm text-gray-300">
          <StatusBadge jobState={menuJobState} />
          {menuLastRunAt ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-black/20 px-3 py-1 font-mono text-xs text-gray-300">
              <ClockIcon className="h-4 w-4 text-primary" />
              {menuLastRunAt.toLocaleString()}
            </span>
          ) : (
            <span className="text-xs text-gray-500">Henüz çalıştırılmadı.</span>
          )}
          {menuCategoriesCount !== null ? (
            <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-primary/10 px-3 py-1 text-xs text-primary">
              {menuCategoriesCount} kategori cachelendi
            </span>
          ) : null}
        </div>

        {menuError ? (
          <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-100">
            {menuError}
          </div>
        ) : null}
      </section>
    </div>
  );
}

function StatusBadge({ jobState }: { jobState: JobState }) {
  const baseClasses =
    'inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold';

  switch (jobState) {
    case 'running':
      return (
        <span className={`${baseClasses} bg-blue-500/20 text-blue-100`}>
          Çalışıyor...
        </span>
      );
    case 'success':
      return (
        <span className={`${baseClasses} bg-emerald-500/20 text-emerald-100`}>
          Senkron tamamlandı
        </span>
      );
    case 'error':
      return (
        <span className={`${baseClasses} bg-red-500/20 text-red-100`}>
          Hata oluştu
        </span>
      );
    default:
      return (
        <span className={`${baseClasses} bg-gray-500/20 text-gray-200`}>
          Hazır
        </span>
      );
  }
}
