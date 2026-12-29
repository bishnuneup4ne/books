export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <div align="right">
          <a href="https://github.com/bishnuneup4ne/books" target="_blank" rel="noopener">
            Contribute on GitHub
          </a>
        </div>
        {children}
      </body>
    </html>
  );
}
