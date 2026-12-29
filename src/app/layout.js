export const metadata = {
  title: "Books",
  description: "Tech books and papers, free to read and download.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <p align="right">
          <a href="https://github.com/bishnuneup4ne/books" target="_blank" rel="noopener">
            Contribute on GitHub
          </a>
        </p>
        {children}
      </body>
    </html>
  );
}
