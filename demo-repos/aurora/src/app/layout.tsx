import type { ReactNode } from "react";

export const metadata = {
  title: "Aurora — billing",
  description: "Subscription revenue for the Aurora workspace"
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
