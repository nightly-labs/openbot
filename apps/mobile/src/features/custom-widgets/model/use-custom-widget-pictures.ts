import type { CustomWidget } from "@openbot/contracts/custom-widgets";
import { useQueries } from "@tanstack/react-query";
import { File } from "expo-file-system";
import { useCallback, useMemo } from "react";
import { useQueryScope } from "@/features/auth/context/mobile-session-context";
import { customWidgetPictureName } from "@/features/widgets/model/custom-widget-pictures";
import { widgetKit } from "@/features/widgets/widget-kit";
import { useMobileWorkspaceActions } from "@/features/workspace/context/workspace-store";
import { queryKeys } from "@/features/workspace/model/query-keys";

const NO_PICTURES: readonly never[] = [];

function pictureData(results: readonly { data?: string }[]): string[] {
  return results.map((result) => result.data ?? "");
}

export function useCustomWidgetPictures(serverId: string | undefined, widget: CustomWidget): (key: string) => string {
  const queryScope = useQueryScope();
  const { loadCustomWidgetPicture } = useMobileWorkspaceActions();
  const dir = widgetKit()?.dir ?? "";
  const pictures = widget.body.layout === "design" ? (widget.body.design.pictures ?? NO_PICTURES) : NO_PICTURES;
  const saved = useMemo(
    () =>
      new Map(
        pictures.map((info) => {
          const file = dir ? new File(dir, customWidgetPictureName(info)) : null;
          return [info.key, file?.exists ? file.uri : ""];
        }),
      ),
    [dir, pictures],
  );
  const loaded = useQueries({
    queries: pictures.map((info) => ({
      queryKey: queryKeys.customWidgetPicture(queryScope, serverId ?? "", widget.id, info.hash),
      queryFn: async () => {
        const picture = await loadCustomWidgetPicture(serverId ?? "", widget.id, info.key);
        return `data:${picture.type};base64,${picture.data}`;
      },
      enabled: Boolean(serverId) && !saved.get(info.key),
      staleTime: Number.POSITIVE_INFINITY,
      retry: false,
    })),
    combine: pictureData,
  });
  const byKey = useMemo(
    () => new Map(pictures.map((info, index) => [info.key, saved.get(info.key) || loaded[index] || ""])),
    [pictures, saved, loaded],
  );
  return useCallback((key: string) => byKey.get(key) ?? "", [byKey]);
}
