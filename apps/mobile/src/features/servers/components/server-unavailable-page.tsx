import { ServerUnavailableView } from "@/features/servers/components/server-unavailable-view";
import { type ServerAccessRole, useServerUnavailableCause } from "@/features/servers/model/server-unavailable-cause";
import { SettingsContent, SettingsNote } from "@/features/settings/components/settings-content";
import type { ServerChecks } from "@/features/workspace/model/workspace-types";
import type { UnavailableCause } from "@/shared/components/states/state-views";
import { useText } from "@/shared/lib/text";

const permitsAll = () => true;

type CauseSource =
  | { cause: UnavailableCause | null; permits?: never; needed?: never }
  | { cause?: never; permits: (checks: ServerChecks) => unknown; needed?: ServerAccessRole };

export function ServerUnavailablePage({
  serverId,
  cause,
  permits,
  needed,
  title,
  message,
  messages,
}: CauseSource & {
  serverId: string;
  title?: string;
  message?: string;
  messages?: Partial<Record<UnavailableCause, string>>;
}) {
  const { t } = useText();
  const computed = useServerUnavailableCause(serverId, permits ?? permitsAll, needed);
  const shown = permits ? computed : (cause ?? null);
  return (
    <SettingsContent>
      {shown ? (
        <ServerUnavailableView serverId={serverId} cause={shown} title={title} message={messages?.[shown] ?? message} />
      ) : (
        <SettingsNote>{t("mobile.server.unavailable")}</SettingsNote>
      )}
    </SettingsContent>
  );
}
