import { type QueryKey, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type { SaveFailure } from "@/features/settings/model/save-failure";
import { haptics } from "@/shared/lib/haptics";
import { useText } from "@/shared/lib/text";

export function useHostSetting<T>(key: QueryKey, load: () => Promise<T>, loadFailed: string, saveFailed: string) {
  const { errorMessage } = useText();
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: key, retry: false, staleTime: 0, gcTime: 0, queryFn: load });
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<SaveFailure | null>(null);

  function save(operation: () => Promise<T>, failed = saveFailed) {
    if (saving) return;
    void haptics.selection();
    setSaving(true);
    setFailure(null);
    operation()
      .then(async (saved) => {
        await queryClient.cancelQueries({ queryKey: key, exact: true });
        queryClient.setQueryData(key, saved);
        void haptics.notification("success");
      })
      .catch((cause: unknown) => {
        void haptics.notification("error");
        setFailure({ message: errorMessage(cause, failed), cause });
      })
      .finally(() => setSaving(false));
  }

  return { value: query.data, query, loadFailed, saving, failure, save };
}
