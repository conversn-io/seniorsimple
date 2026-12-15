import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Script from "next/script";
import "./globals.css";
import ConditionalHeader from "../components/navigation/ConditionalHeader";
import ConditionalFooter from "../components/ConditionalFooter";
import { LayoutProvider } from "../contexts/FooterContext";
import { MetaPixelInitializer } from "../components/tracking/MetaPixelInitializer";
import { TrackerBoot } from "@/lib/callready-tracker/TrackerBoot";
import JsonLd from "@/components/publisher/JsonLd";
import { organizationJsonLd, websiteJsonLd } from "@/lib/publisher/schema";
// TrustedForm removed from global layout - loaded per-page when forms exist
// import { TrustedForm } from "../components/tracking/TrustedForm";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "SeniorSimple - Retirement Rescue™ Made Simple",
    template: "%s | SeniorSimple"
  },
  description: "Free retirement planning help for seniors. Get expert guidance on annuities, taxes, estate planning, reverse mortgages, and more. Simple tools and resources for people 55+.",
  keywords: ["retirement planning", "seniors", "annuities", "estate planning", "reverse mortgage", "medicare", "tax planning", "financial planning"],
  authors: [{ name: "SeniorSimple Team" }],
  creator: "SeniorSimple",
  publisher: "SeniorSimple",
  icons: {
    icon: [
      { url: '/images/logos/senior-simple-logo-circle-mark-favicon.png', sizes: '32x32', type: 'image/png' },
      { url: '/favicon.png', sizes: '32x32', type: 'image/png' },
      { url: '/favicon.ico', sizes: '32x32', type: 'image/x-icon' }
    ],
    shortcut: '/images/logos/senior-simple-logo-circle-mark-favicon.png',
    apple: '/images/logos/senior-simple-logo-circle-mark-favicon.png',
  },
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
  metadataBase: new URL('https://www.seniorsimple.org'),
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: 'https://www.seniorsimple.org',
    siteName: 'SeniorSimple',
    title: 'SeniorSimple - Retirement Rescue™ Made Simple',
    description: 'Free retirement planning help for seniors. Get expert guidance on annuities, taxes, estate planning, reverse mortgages, and more.',
    images: [
      {
        url: '/images/webp/hero/couple-share-coffee-meeting-home-couch.webp',
        width: 1200,
        height: 630,
        alt: 'Senior couple planning retirement at home',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    site: '@SeniorSimple',
    creator: '@SeniorSimple',
    title: 'SeniorSimple - Retirement Rescue™ Made Simple',
    description: 'Free retirement planning help for seniors. Get expert guidance on annuities, taxes, estate planning, reverse mortgages, and more.',
    images: ['/images/webp/hero/couple-share-coffee-meeting-home-couch.webp'],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  verification: {
    google: 'your-google-verification-code', // Replace with actual verification code
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* Microsoft Clarity. On /fe/* paid landers (WO-1880) the tag file loads
            after window load so it stays out of first paint; the clarity() queue
            is set up immediately either way, so no calls are lost. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(c,l,a,r,i,t,y){
                c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
                var go=function(){t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i+"?ref=bwt";
                y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);};
                if(/^\\/fe(\\/|$)/.test(c.location.pathname)){
                  if(l.readyState==="complete"){setTimeout(go,0)}else{c.addEventListener("load",function(){setTimeout(go,0)})}
                }else{go()}
            })(window, document, "clarity", "script", "xf8pa63j0o");`,
          }}
        />
        {/* Favicon links for better browser compatibility */}
        <link rel="icon" type="image/png" sizes="32x32" href="/images/logos/senior-simple-logo-circle-mark-favicon.png" />
        <link rel="icon" type="image/png" sizes="32x32" href="/favicon.png" />
        <link rel="icon" type="image/x-icon" href="/favicon.ico" />
        <link rel="apple-touch-icon" sizes="180x180" href="/images/logos/senior-simple-logo-circle-mark-favicon.png" />
        
        {/* Critical scripts only - analytics deferred to afterInteractive */}
        {/* WO-1507 chassis: sitewide Organization + WebSite JSON-LD (audit D1) */}
        <JsonLd data={[organizationJsonLd(), websiteJsonLd()]} />
      </head>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        {/* Deferred Analytics Scripts - Load after page is interactive */}
        {process.env.NEXT_PUBLIC_GA4_MEASUREMENT_ID_SENIORSIMPLE && (
          <>
            <Script
              id="ga4-init"
              strategy="afterInteractive"
              dangerouslySetInnerHTML={{
                __html: `
                  window.dataLayer = window.dataLayer || [];
                  function gtag(){dataLayer.push(arguments);}
                  gtag('js', new Date());
                  gtag('config', '${process.env.NEXT_PUBLIC_GA4_MEASUREMENT_ID_SENIORSIMPLE}');
                `
              }}
            />
            <Script
              id="ga4-loader"
              strategy="afterInteractive"
              src={`https://www.googletagmanager.com/gtag/js?id=${process.env.NEXT_PUBLIC_GA4_MEASUREMENT_ID_SENIORSIMPLE}`}
            />
          </>
        )}
        
        {/* Meta Pixel Script Loader - Loads fbq function */}
        <Script
          id="meta-pixel-loader"
          strategy="afterInteractive"
          dangerouslySetInnerHTML={{
            __html: `
              !function(f,b,e,v,n,t,s)
              {if(f.fbq)return;n=f.fbq=function(){n.callMethod?
              n.callMethod.apply(n,arguments):n.queue.push(arguments)};
              if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
              n.queue=[];t=b.createElement(e);t.async=!0;
              t.src=v;s=b.getElementsByTagName(e)[0];
              s.parentNode.insertBefore(t,s)}(window, document,'script',
              'https://connect.facebook.net/en_US/fbevents.js');
            `
          }}
        />
        
        {/* Noscript fallbacks for both pixels */}
        <noscript>
          <img height="1" width="1" style={{display:'none'}} 
               src="https://www.facebook.com/tr?id=24221789587508633&ev=PageView&noscript=1" />
          <img height="1" width="1" style={{display:'none'}} 
               src="https://www.facebook.com/tr?id=1963989871164856&ev=PageView&noscript=1" />
        </noscript>
        
        {/* Client-side pixel initializer - handles route-based initialization */}
        <MetaPixelInitializer />
        
        {/* MGID Sensor — client-side pixel for MGID pageview + attribution.
            CID 984642. Loads mgsensor.js which auto-tracks the pageview event. */}
        <Script
          id="mgid-sensor-base"
          strategy="afterInteractive"
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                var d = document, w = window;
                w.MgSensorData = w.MgSensorData || [];
                w.MgSensorData.push({ cid: 984642, project: "a.mgid.com" });
                var l = "a.mgid.com";
                var n = d.getElementsByTagName("script")[0];
                var s = d.createElement("script");
                s.type = "text/javascript";
                s.async = true;
                var dt = !Date.now ? new Date().valueOf() : Date.now();
                s.src = "https://" + l + "/mgsensor.js?d=" + dt;
                n.parentNode.insertBefore(s, n);
              })();
            `
          }}
        />

        {/* Taboola / Realize base pixel — loads _tfa global for use by AdvertorialCta
            and any other client-side event pushes. Account 2006370. */}
        <Script
          id="taboola-tfa-base"
          strategy="afterInteractive"
          dangerouslySetInnerHTML={{
            __html: `
              (function () {
                var go = function () {
                  !function (t, f, a, x) {
                    if (!document.getElementById(x)) {
                      t.async = 1; t.src = a; t.id = x;
                      f.parentNode.insertBefore(t, f);
                    }
                  }(document.createElement("script"),
                    document.getElementsByTagName("script")[0],
                    "//cdn.taboola.com/libtrc/unip/2006370/tfa.js",
                    "tb_tfa_script");
                };
                // WO-1880: /fe/* paid landers load tfa.js after window load; _tfa queues meanwhile.
                if (/^\\/fe(\\/|$)/.test(window.location.pathname)) {
                  if (document.readyState === "complete") { setTimeout(go, 0); }
                  else { window.addEventListener("load", function () { setTimeout(go, 0); }); }
                } else { go(); }
              })();
              window._tfa = window._tfa || [];
              window._tfa.push({notify: 'event', name: 'page_view', id: 2006370});
            `
          }}
        />

        {/* PageTest.ai - Lazy Load */}
        <Script
          id="pagetest-init"
          strategy="lazyOnload"
          dangerouslySetInnerHTML={{
            __html: `window.ptaiParams = { team: 'iEnn6B' };`
          }}
        />
        <Script
          id="pagetest-loader"
          strategy="lazyOnload"
          src="https://app.pagetest.ai/build/snippet/ptai.js?v=1.0.5"
        />
        
        {/* Consolidata Analytics - Lazy Load */}
        <div id="consolidata-hm-script-loader" consolidata-hm-23-data-name="1241781759524463-3923"></div>
        <Script
          id="consolidata-loader"
          strategy="lazyOnload"
          src="https://ms1.consolidata.ai/analytics/script-loader/1241781759524463-3923"
        />
        
        {/* Visitoredge - Lazy Load */}
        <Script
          id="visitoredge-loader"
          strategy="lazyOnload"
          src="https://api.visitoredge.com/api/website/run-cookie-script"
        />
        
        {/* ContentSquare Analytics - Lazy Load */}
        <Script
          id="contentsquare-loader"
          strategy="lazyOnload"
          src="https://t.contentsquare.net/uxa/d494cfb6027da.js"
        />
        
        {/* LeadID Tracking - Deferred */}
        <Script
          id="LeadiDscript"
          strategy="afterInteractive"
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                var s = document.createElement('script');
                s.id = 'LeadiDscript_campaign';
                s.type = 'text/javascript';
                s.async = true;
                s.src = '//create.lidstatic.com/campaign/70649a2a-2d75-9934-b3c7-c2dc8d4efaa9.js?snippet_version=2';
                var LeadiDscript = document.getElementById('LeadiDscript');
                if (LeadiDscript && LeadiDscript.parentNode) {
                  LeadiDscript.parentNode.insertBefore(s, LeadiDscript);
                }
              })();
            `
          }}
        />
        <noscript>
          <img 
            src="//create.leadid.com/noscript.gif?lac=0D21F4C3-03E6-60BE-6B6C-E5A390EB0ADF&lck=70649a2a-2d75-9934-b3c7-c2dc8d4efaa9&snippet_version=2" 
            alt="" 
            style={{display: 'none'}}
          />
        </noscript>
        
        {/* TrustedForm REMOVED from global layout - must load AFTER form exists
            See useTrustedForm hook for proper implementation */}
        <LayoutProvider>
          <ConditionalHeader />
          <main>{children}</main>
          <ConditionalFooter />
        </LayoutProvider>

        {/* CallReady in-house tracker + network landing beacons (NewsBreak view_content, etc.) */}
        <TrackerBoot brand="seniorsimple" />
      </body>
    </html>
  );
}