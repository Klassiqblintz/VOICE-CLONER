import { Navbar } from "@/components/navbar";
import { createClient } from "@/lib/supabase/server";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <>
      <Navbar userEmail={user?.email ?? undefined} />
      <div className="flex flex-1 flex-col">{children}</div>
    </>
  );
}