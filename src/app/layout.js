export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <div align="right">
          <a href="https://github.com/c1pherwick/books" target="_blank" rel="noopener">
            Contribute on GitHub
          </a>
        </div>
        {children}
      </body>
    </html>
  );
}
