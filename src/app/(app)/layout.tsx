import { auth } from "@/lib/auth";
import { AuthenticatedShell } from "@/components/authenticated-shell";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await auth();

  return <AuthenticatedShell userEmail={user?.email}>{children}</AuthenticatedShell>;
}
