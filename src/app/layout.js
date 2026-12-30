export const metadata = {
  title: "Books",
  description: "Tech books and papers, free to read and download.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        {children}
      </body>
    </html>
  );
}
