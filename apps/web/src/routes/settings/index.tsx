import { useState } from "react";
import { useAuth, useClerk } from "@clerk/clerk-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getMe, updateMe, deleteMe } from "../../api-client/session";

/**
 * Settings destination (07_UX_Principles.md §3.1 item 4). Phase 1
 * scope: basic account settings (display name, §10.1 in
 * 03_Features.md) and account deletion (§10.3) — both fully backed
 * by the Identity module built in this phase. Privacy/visibility
 * toggles are Phase 6 scope (depend on Profile's visibility field).
 */
export function SettingsRoute() {
  const { getToken } = useAuth();
  const { signOut } = useClerk();
  const queryClient = useQueryClient();
  const [displayName, setDisplayName] = useState("");
  const [confirmText, setConfirmText] = useState("");

  const meQuery = useQuery({
    queryKey: ["me"],
    queryFn: async () => getMe((await getToken())!)
  });

  const updateMutation = useMutation({
    mutationFn: async (name: string) => updateMe((await getToken())!, name),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["me"] })
  });

  const deleteMutation = useMutation({
    mutationFn: async () => deleteMe((await getToken())!),
    // Per 07_UX_Principles.md §4.7: deletion is irreversible and
    // cascading — after a confirmed success, sign the user out
    // client-side rather than leaving them on a now-broken session.
    onSuccess: () => signOut()
  });

  return (
    <div>
      <h1>Settings</h1>

      <section>
        <h2>Display name</h2>
        <input
          value={displayName || meQuery.data?.displayName || ""}
          onChange={(e) => setDisplayName(e.target.value)}
        />
        <button
          onClick={() => updateMutation.mutate(displayName)}
          disabled={!displayName || updateMutation.isPending}
        >
          Save
        </button>
      </section>

      <section>
        <h2>Delete account</h2>
        <p>
          This permanently deletes your account and all associated data. This
          cannot be undone.
        </p>
        <input
          placeholder='Type "DELETE" to confirm'
          value={confirmText}
          onChange={(e) => setConfirmText(e.target.value)}
        />
        <button
          onClick={() => deleteMutation.mutate()}
          disabled={confirmText !== "DELETE" || deleteMutation.isPending}
        >
          Delete my account
        </button>
      </section>
    </div>
  );
}
