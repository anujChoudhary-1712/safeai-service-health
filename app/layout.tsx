import "./style.css";
export const metadata = { title: "Service health · SafeAI" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      {/* Browser extensions can add shortcut attributes before hydration. */}
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
