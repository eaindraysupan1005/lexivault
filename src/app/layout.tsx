import type { Metadata } from "next";
import { Bricolage_Grotesque, Literata } from "next/font/google";
import { siteUrl } from "@/lib/jsonld";
import "./globals.css";

const bricolage = Bricolage_Grotesque({ variable: "--font-bricolage", subsets: ["latin"] });
const literata = Literata({ variable: "--font-literata", subsets: ["latin"] });

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: "LexiVault — Learn IELTS vocabulary you can actually use", template: "%s | LexiVault" },
  description:
    "Unlock IELTS Speaking vocabulary by using it: sort it, pair it with a collocation and synonyms, and write your own sentence.",
  openGraph: { siteName: "LexiVault", type: "website" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${bricolage.variable} ${literata.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
