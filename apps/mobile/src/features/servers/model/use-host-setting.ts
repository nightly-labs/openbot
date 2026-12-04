import { type QueryKey, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { haptics } from "@/shared/lib/haptics";
import { useText } from "@/shared/lib/text";

export function useHostSetting<T>(key: QueryKey, load: () => Promise<T>, loadFailed: string, saveFailed: string) {
  const { errorMessage } = useText();
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: key, retry: false, staleTime: 0, gcTime: 0, queryFn: load });
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  function save(operation: () => Promise<T>, failed = saveFailed) {
    if (saving) return;
    void haptics.selection();
    setSaving(true);
    setSaveError(null);
    operation()
      .then(async (saved) => {
        await queryClient.cancelQueries({ queryKey: key, exact: true });
        queryClient.setQueryData(key, saved);
        void haptics.notification("success");
      })
      .catch((cause: unknown) => {
        void haptics.notification("error");
        setSaveError(errorMessage(cause, failed));
      })
      .finally(() => setSaving(false));
  }

  const error = saveError ?? (query.isError ? errorMessage(query.error, loadFailed) : null);
  return { value: query.data, saving, error, save };
}
