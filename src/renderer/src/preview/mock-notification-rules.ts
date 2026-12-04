import {
  DEFAULT_NOTIFICATION_AWAY_SECONDS,
  LOCAL_SERVER_ID,
  NOTIFICATION_KINDS,
  NOTIFICATION_SERVER_SCOPE_ID,
  type NotificationException,
  type NotificationRules,
  parseRemoveNotificationExceptionInput,
  parseSetNotificationDefaultsInput,
  parseSetNotificationExceptionInput,
} from "@openbot/contracts/ipc";
import {
  notificationException,
  putNotificationException,
  removeNotificationException,
} from "@openbot/team-client/notification-rules";
import { clone } from "./mock-support";

const SAVED_AT = Date.UTC(2026, 10, 28, 9, 30);
const HOUR_MS = 60 * 60_000;

export function createMockNotificationRules(options: {
  agentIds: (serverId: string) => readonly string[];
  channelIds: () => readonly string[];
}) {
  const rulesByServer = new Map<string, NotificationRules>();

  function seeded(serverId: string): NotificationRules {
    if (serverId !== LOCAL_SERVER_ID)
      return {
        saved: false,
        defaults: {
          kinds: [...NOTIFICATION_KINDS],
          phoneOnlyWhenAway: true,
          awayAfterSeconds: DEFAULT_NOTIFICATION_AWAY_SECONDS,
          updatedAt: 0,
        },
        exceptions: [],
      };
    const [first, second] = options.agentIds(serverId);
    const exceptions: NotificationException[] = [
      {
        ...notificationException("server", NOTIFICATION_SERVER_SCOPE_ID, "needs-me"),
        mute: { until: Date.now() + HOUR_MS },
      },
    ];
    if (first)
      exceptions.push({
        ...notificationException("agent", first, "custom", ["input", "approval", "reply"]),
        devices: { computer: false, phone: true },
      });
    if (second) exceptions.push(notificationException("agent", second, "nothing"));
    const [channel] = options.channelIds();
    if (channel) exceptions.push(notificationException("channel", channel, "custom", ["workflow", "channel"]));
    return {
      saved: true,
      defaults: {
        kinds: NOTIFICATION_KINDS.filter((kind) => kind !== "thread"),
        phoneOnlyWhenAway: true,
        awayAfterSeconds: 120,
        updatedAt: SAVED_AT,
      },
      exceptions,
    };
  }

  function rulesOf(serverId: string | undefined): NotificationRules {
    const key = serverId ?? LOCAL_SERVER_ID;
    const rules = rulesByServer.get(key) ?? seeded(key);
    rulesByServer.set(key, rules);
    return rules;
  }

  function save(serverId: string | undefined, rules: NotificationRules): NotificationRules {
    rulesByServer.set(serverId ?? LOCAL_SERVER_ID, rules);
    return clone(rules);
  }

  return {
    getNotificationRules: async (serverId?: string) => clone(rulesOf(serverId)),
    setNotificationDefaults: async (input: unknown, serverId?: string) => {
      const { defaults } = parseSetNotificationDefaultsInput(input);
      return save(serverId, { ...rulesOf(serverId), saved: true, defaults });
    },
    setNotificationException: async (input: unknown, serverId?: string) => {
      const { exception } = parseSetNotificationExceptionInput(input);
      return save(serverId, putNotificationException(rulesOf(serverId), exception));
    },
    removeNotificationException: async (input: unknown, serverId?: string) => {
      const { scope, id } = parseRemoveNotificationExceptionInput(input);
      return save(serverId, removeNotificationException(rulesOf(serverId), scope, id));
    },
  };
}
