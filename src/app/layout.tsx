import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import './globals.css';
import { Toaster } from "@/components/ui/toaster";
import { cn } from '@/lib/utils';
import { AuthProvider } from '@/components/auth/AuthProvider';
import { ThemeProvider } from '@/components/theme/ThemeProvider';
import { themeInitScript } from '@/lib/theme';

// Fonts are self-hosted (SIL Open Font License, see ./fonts) so builds never depend on
// reaching Google Fonts.
const fontSans = localFont({
  src: './fonts/InstrumentSans-Variable.woff2',
  variable: '--font-sans',
  weight: '400 700',
  style: 'normal',
  display: 'swap',
  declarations: [{ prop: 'font-stretch', value: '75% 100%' }],
});

const fontSerif = localFont({
  src: [
    { path: './fonts/Newsreader-Variable.woff2', weight: '200 800', style: 'normal' },
    { path: './fonts/Newsreader-Italic-Variable.woff2', weight: '200 800', style: 'italic' },
  ],
  variable: '--font-serif',
  display: 'swap',
  adjustFontFallback: 'Times New Roman',
  preload: false,
});

export const metadata: Metadata = {
  title: 'DocAsk',
  description: 'Upload a PDF, ask questions about it, and see the page every answer came from.',
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#F4F5F7' },
    { media: '(prefers-color-scheme: dark)', color: '#10141C' },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body
        className={cn(
          "min-h-screen bg-background font-sans antialiased",
          fontSans.variable,
          fontSerif.variable
        )}
      >
        <ThemeProvider>
          <AuthProvider>
            {children}
            <Toaster />
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
