import "./globals.css";

export const metadata = {
  title: "Split AI — split expenses by just typing them",
  description:
    "Type 'I paid 1200 for Mia and Ria' and Split AI works out who owes what. Built for Digital Heroes trial task.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
