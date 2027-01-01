import { Manrope } from "next/font/google";
import "@/styles/globals.css";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import BottomNav from "@/components/layout/BottomNav";
import AppProviders from "@/components/layout/AppProviders";
import CategoriesProvider from "@/components/providers/CategoriesProvider";
import { getContent } from "@/services/server/content";
import { getCategoriesResult } from "@/services/server/catalog";

const manrope = Manrope({ subsets: ["latin"], variable: "--font-manrope", display: "swap" });

export async function generateMetadata() {
  const { site } = (await getContent()).data;
  return { title: { default: `${site.name} | ${site.tagline}`, template: `%s | ${site.name}` }, description: site.tagline };
}

export const viewport = { themeColor: "#073b25" };

export default async function RootLayout({ children }) {
  const [categories, content] = await Promise.all([getCategoriesResult(), getContent()]);
  const { site } = content.data;
  return (
    <html lang="en" className={`${manrope.variable} antialiased`} data-scroll-behavior="smooth">
      <body className="flex min-h-dvh flex-col">
        <CategoriesProvider initial={categories}>
          <Header site={site} />
          <main id="main" className="flex-1">{children}</main>
          <Footer site={site} />
        </CategoriesProvider>
        <BottomNav />
        <AppProviders />
      </body>
    </html>
  );
}
