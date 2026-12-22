import type { Metadata } from 'next';
import { Analytics } from '@vercel/analytics/next';
import './globals.css';
import { AppProvider } from '@/components/AppProvider';
import { ThemeProvider } from '@/components/ThemeProvider';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://tripnest.in';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'TripNest — Discover. Plan. Explore. | India Travel Planner',
    template: '%s | TripNest',
  },
  description:
    'Discover 32 curated destinations and hidden gems across West Bengal, Sikkim, Odisha, Meghalaya, Assam, Uttar Pradesh, and Uttarakhand. Plan day-wise itineraries, routes, and indicative budgets.',
  openGraph: {
    title: 'TripNest — Discover. Plan. Explore.',
    description:
      'Curated travel guides, day-wise itineraries, transport route comparisons, and indicative budgets across East & North India.',
    type: 'website',
    siteName: 'TripNest',
    images: [{ url: '/images/hero-eastern-india.jpg', width: 1200, height: 675, alt: 'TripNest Travel Guides' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'TripNest — Discover. Plan. Explore.',
    description:
      'Curated travel guides, day-wise itineraries, and indicative budgets across East & North India.',
    images: ['/images/hero-eastern-india.jpg'],
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var t=localStorage.getItem('tripnest_theme_v1')||'light';var d=t==='dark'||(t==='system'&&window.matchMedia('(prefers-color-scheme: dark)').matches);if(d){document.documentElement.classList.add('dark');document.documentElement.style.colorScheme='dark';}}catch(e){}`,
          }}
        />
      </head>
      <body className="flex min-h-screen flex-col">
        <ThemeProvider>
          <AppProvider>
            <Navbar />
            <main className="flex-1">{children}</main>
            <Footer />
          </AppProvider>
        </ThemeProvider>
        <Analytics />
      </body>
    </html>
  );
}
