import { queryOptions, useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type AuthUser = { id: string; email: string };

export const authUserQuery = queryOptions({
  queryKey: ["auth-user"],
  queryFn: async (): Promise<AuthUser | null> => {
    const { data } = await supabase.auth.getSession();
    const user = data.session?.user;
    return user ? { id: user.id, email: user.email ?? "" } : null;
  },
  staleTime: Infinity,
});

/** The signed-in visitor, or null. Kept fresh by the listener in the root route. */
export function useAuthUser() {
  return useQuery(authUserQuery).data ?? null;
}

/** Only decides which links to show; the database enforces admin access. */
export function useIsAdmin(userId: string | undefined) {
  const query = useQuery({
    queryKey: ["is-admin", userId],
    enabled: Boolean(userId),
    queryFn: async () => {
      const { data, error } = await supabase.rpc("has_role", { _user_id: userId ?? "", _role: "admin" });
      if (error) throw error;
      return data === true;
    },
  });
  return query.data === true;
}
