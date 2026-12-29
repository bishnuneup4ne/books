import "./globals.css";
import { BASE, REPO } from "@/lib/config";

export const metadata = {
  title: "Books — Tech Library",
  description:
    "A growing library of tech books and papers across every sector: security, systems, AI, programming, networking, and more.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <header className="site-header">
          <div className="inner">
            <a className="logo" href={`${BASE}/`}>
              Books<span>.</span>
            </a>
            <nav>
              <a href={`${BASE}/`}>Home</a>
              <a href={`${BASE}/#categories`}>Categories</a>
              <a href={`${BASE}/files`}>Browse files</a>
              <a href={`${BASE}/upload`}>Upload</a>
              <a href={REPO} target="_blank" rel="noopener">
                GitHub
              </a>
            </nav>
          </div>
        </header>
        <main className="wrap">{children}</main>
        <footer className="site-footer">
          <div className="inner">
            <span>Books — a tech library by Bishnu Neupane.</span>
            <span className="right">
              <a href={REPO} target="_blank" rel="noopener">
                Contribute on GitHub
              </a>
            </span>
          </div>
        </footer>
      </body>
    </html>
  );
}
