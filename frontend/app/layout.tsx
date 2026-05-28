import type { Metadata } from 'next';
import './globals.css';
import { AuthProvider } from '@/components/AuthProvider';
import { Header } from '@/components/Header';

export const metadata: Metadata = {
  title: 'CalorieTrack',
  description: 'Планирование питания и контроль выполнения диеты'
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru">
      <body>
        <AuthProvider>
          <Header />
          <main className="mx-auto max-w-[1500px] px-4 py-8">{children}</main>
        </AuthProvider>
      </body>
    </html>
  );
}
