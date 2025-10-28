import DriveSyncClient from '@/components/DriveSyncClient';

export const metadata = {
  title: 'Drive Senkronizasyonu | C4 Vitamin Bar',
  description:
    'Google Drive üzerindeki QR görsellerini public klasörüyle eşitlemek için görev paneli.',
};

export default function DriveQrImagesJobPage() {
  return (
    <main className="flex min-h-screen w-full flex-col items-center bg-[#111] px-4 py-12 text-white">
      <DriveSyncClient />
    </main>
  );
}
