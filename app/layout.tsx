import './globals.css';

export const metadata = {
  title: 'JusCall Auto-Blaster',
  description: 'Automated calling system for JusCall Global',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="antialiased bg-gray-950 text-white">
        {children}
      </body>
    </html>
  );
}
