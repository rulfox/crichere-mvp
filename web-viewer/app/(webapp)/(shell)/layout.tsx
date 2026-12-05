import { ShellNav } from "@/components/app/ShellNav";

/**
 * Tab screens (Leagues, My Leagues, My Profile): sidebar from 1024px, 88px rail from 600px, the
 * app's bottom bar below 600px (W2 "Responsive page shells"; WEB-PARITY §9).
 */
export default function ShellLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="shell" style={{ flex: 1 }}>
      <ShellNav />
      <main className="content" id="main">
        {children}
      </main>
    </div>
  );
}
