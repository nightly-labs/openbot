import { NOTIFICATION_SCOPES, type NotificationScope } from "@openbot/contracts/ipc";
import { router, useLocalSearchParams } from "expo-router";
import { NotificationExceptionEditor } from "@/features/push-notifications/components/notification-exception-editor";
import { SettingsContent } from "@/features/settings/components/settings-content";

function isScope(value: string | undefined): value is NotificationScope {
  return NOTIFICATION_SCOPES.some((scope) => scope === value);
}

export function NotificationExceptionScreen() {
  const { serverId, scope, id } = useLocalSearchParams<{ serverId?: string; scope?: string; id?: string }>();
  if (!serverId || !id || !isScope(scope)) return <SettingsContent />;
  return (
    <NotificationExceptionEditor
      serverId={serverId}
      scope={scope}
      id={id}
      onRemoved={() => {
        if (router.canGoBack()) router.back();
      }}
    />
  );
}
