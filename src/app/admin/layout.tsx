import type { Metadata } from "next";
export const metadata: Metadata = {
  title: { absolute: "Mappindo | Panel de administración" },
  icons: { icon: [{ url: "/brand/pin.svg", type: "image/svg+xml" }] },
  robots: { index: false, follow: false, noarchive: true },
};
export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
