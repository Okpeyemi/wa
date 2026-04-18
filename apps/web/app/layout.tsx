import type { Metadata } from 'next';
import { ClerkProvider } from '@clerk/nextjs';
import { frFR } from '@clerk/localizations';
import './globals.css';

export const metadata: Metadata = {
  title: 'WA Commerce — Trouvez vos boutiques au Bénin',
  description: 'Découvrez et commandez auprès des meilleurs vendeurs WhatsApp au Bénin.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <ClerkProvider localization={frFR}>
      <html lang="fr">
        <body>{children}</body>
      </html>
    </ClerkProvider>
  );
}
