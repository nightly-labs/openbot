import type { CustomWidget } from "@openbot/contracts/custom-widgets";
import { useEffect, useMemo, useRef, useState } from "react";
import { PixelRatio, Platform } from "react-native";
import { useAppLock } from "@/features/app-lock/model/app-lock";
import { appLockEnabled } from "@/features/app-lock/model/app-lock-storage";
import {
  HEALTH_WIDGET_AUTO_REFRESH_MS,
  healthWidgetRefreshedAt,
  refreshHealthWidget,
} from "@/features/custom-widgets/model/health-widget-refresh";
import { useCustomWidgetServers } from "@/features/custom-widgets/model/use-custom-widgets";
import { supportLog, supportLogValue } from "@/features/support/model/support-log";
import { useMobileWorkspaceActions } from "@/features/workspace/context/workspace-store";
import type { MobileAgent, MobileServer } from "@/features/workspace/model/workspace-types";
import { currentText, type MobileText, useText } from "@/shared/lib/text";
import { useAppForeground } from "@/shared/lib/use-app-foreground";
import {
  customWidgetArtFiles,
  drawCustomWidgetArt,
  keepCustomWidgetArt,
  removeCustomWidgetArt,
} from "./model/custom-widget-art";
import type { CustomWidgetArtSpec } from "./model/custom-widget-art-spec";
import {
  deleteSavedCustomWidgets,
  keepCustomWidgetServers,
  loadSavedCustomWidgets,
  saveServerCustomWidgets,
  useSavedCustomWidgets,
  withHealthValues,
} from "./model/custom-widget-cache";
import { type DesignArtKind, type DesignArtPlan, resolveCustomWidgetDesign } from "./model/custom-widget-design";
import {
  customWidgetPictureFiles,
  customWidgetPictureNames,
  ensureCustomWidgetPicture,
  keepCustomWidgetPictures,
  removeCustomWidgetPictures,
  savedCustomWidgetPicture,
} from "./model/custom-widget-pictures";
import {
  buildCustomWidgetProps,
  type CustomWidgetProps,
  type CustomWidgetServerInput,
  customWidgetOptions,
} from "./model/custom-widget-props";
import { widgetRefreshUrl } from "./model/widget-links";
import type { WidgetKit } from "./widget-kit.types";

const SEND_DELAY_MS = 600;
const ANDROID_ART: ReadonlySet<DesignArtKind> = new Set(["fill", "picture", "icon", "chart", "ring"]);
const IOS_ART: ReadonlySet<DesignArtKind> = new Set(["chart", "ring"]);
const NO_FILES: ReadonlySet<string> = new Set();

function customWidgetFiles(dir: string): ReadonlySet<string> {
  return new Set([...customWidgetPictureFiles(dir), ...customWidgetArtFiles(dir)]);
}

function sendCustomWidget(kit: WidgetKit, props: CustomWidgetProps, text: MobileText): boolean {
  try {
    kit.updateCustom(props);
    kit.configureCustom(customWidgetOptions(props, text.t));
    return true;
  } catch (error) {
    supportLog.add("warn", "app", `Custom widget not updated: ${supportLogValue(error)}`);
    return false;
  }
}

function removeCustomWidgetFiles(dir: string): void {
  removeCustomWidgetPictures(dir);
  removeCustomWidgetArt(dir);
}

export function resetCustomWidget(kit: WidgetKit): void {
  deleteSavedCustomWidgets(kit.dir);
  removeCustomWidgetFiles(kit.dir);
  const text = currentText();
  sendCustomWidget(
    kit,
    buildCustomWidgetProps({
      status: "signedOut",
      servers: [],
      androidChoice: "",
      now: Date.now(),
      text,
      dir: kit.dir,
    }),
    text,
  );
}

interface ServerWidgets {
  serverId: string;
  serverName: string;
  widgets: readonly CustomWidget[];
}

export function CustomWidgetSync({
  kit,
  servers,
  serversReady,
  agents,
}: {
  kit: WidgetKit;
  servers: readonly MobileServer[];
  serversReady: boolean;
  agents: readonly MobileAgent[];
}): null {
  const text = useText();
  const { loadCustomWidgetPicture } = useMobileWorkspaceActions();
  const locked = useAppLock((state) => state.status !== "ready" || appLockEnabled(state.config));
  const foreground = useAppForeground();
  useEffect(() => loadSavedCustomWidgets(kit.dir), [kit.dir]);
  const saved = useSavedCustomWidgets();
  const savedLoaded = saved.loadedFrom === kit.dir;
  const groups = useCustomWidgetServers(!locked);
  const loadedRef = useRef(new Map<string, readonly CustomWidget[]>());
  const [files, setFiles] = useState(() => customWidgetFiles(kit.dir));
  const [drawing, setDrawing] = useState(false);
  const triedArt = useRef(new Set<string>());
  const loaded = useMemo(() => {
    const next = new Map<string, readonly CustomWidget[]>();
    for (const group of groups) if (group.loaded) next.set(group.server.id, group.loaded);
    const before = loadedRef.current;
    const same =
      next.size === before.size && [...next].every(([serverId, widgets]) => before.get(serverId) === widgets);
    if (!same) loadedRef.current = next;
    return loadedRef.current;
  }, [groups]);

  useEffect(() => {
    if (!locked) {
      setFiles(customWidgetFiles(kit.dir));
      return;
    }
    deleteSavedCustomWidgets(kit.dir);
    removeCustomWidgetFiles(kit.dir);
    triedArt.current.clear();
    setFiles(NO_FILES);
  }, [kit.dir, locked]);

  useEffect(() => {
    if (locked || !savedLoaded) return;
    for (const [serverId, widgets] of loaded) saveServerCustomWidgets(kit.dir, serverId, widgets);
  }, [kit.dir, loaded, locked, savedLoaded]);

  useEffect(() => {
    if (locked || !serversReady || !savedLoaded) return;
    keepCustomWidgetServers(kit.dir, new Set(servers.map((server) => server.id)));
  }, [kit.dir, locked, servers, serversReady, savedLoaded]);

  const shown = useMemo<ServerWidgets[]>(
    () =>
      locked
        ? []
        : servers.flatMap((server) => {
            const widgets = (loaded.get(server.id) ?? saved.servers[server.id])?.map((widget) =>
              withHealthValues(server.id, widget, saved.health),
            );
            return widgets ? [{ serverId: server.id, serverName: server.name, widgets }] : [];
          }),
    [locked, servers, loaded, saved],
  );

  useEffect(() => {
    if (locked || !savedLoaded) return;
    let stopped = false;
    const tasks = shown.flatMap(({ serverId, widgets }) =>
      widgets.flatMap((widget) =>
        widget.body.layout === "design"
          ? (widget.body.design.pictures ?? []).map((info) =>
              ensureCustomWidgetPicture(kit.dir, info, () => loadCustomWidgetPicture(serverId, widget.id, info.key)),
            )
          : [],
      ),
    );
    for (const task of tasks)
      void task.then((saved) => {
        if (saved && !stopped) setFiles(customWidgetFiles(kit.dir));
      });
    return () => {
      stopped = true;
    };
  }, [kit.dir, locked, savedLoaded, shown, loadCustomWidgetPicture]);

  const healthTried = useRef(new Map<string, number>());
  useEffect(() => {
    if (locked || !savedLoaded || !foreground) return;
    const now = Date.now();
    for (const { serverId, widgets } of shown)
      for (const widget of widgets) {
        if (widget.refresh?.source !== "health" || !widget.refresh.on) continue;
        const key = `${serverId}/${widget.id}`;
        const at = Math.max(healthWidgetRefreshedAt(serverId, widget.id) ?? 0, healthTried.current.get(key) ?? 0);
        if (now - at < HEALTH_WIDGET_AUTO_REFRESH_MS) continue;
        healthTried.current.set(key, now);
        void refreshHealthWidget(kit.dir, serverId, widget, currentText(), false);
      }
  }, [kit.dir, locked, savedLoaded, foreground, shown]);

  useEffect(() => {
    if (locked || !serversReady || !savedLoaded) return;
    keepCustomWidgetPictures(kit.dir, new Set(shown.flatMap(({ widgets }) => customWidgetPictureNames(widgets))));
  }, [kit.dir, locked, serversReady, savedLoaded, shown]);

  const agentNames = useMemo(
    () => new Map(agents.map((agent) => [`${agent.serverId}/${agent.id}`, agent.name])),
    [agents],
  );
  const built = useMemo(() => {
    const plan: DesignArtPlan = {
      scale: PixelRatio.get(),
      kinds: Platform.OS === "android" ? ANDROID_ART : IOS_ART,
      barArt: Platform.OS === "android",
      exists: (name) => files.has(name),
      requests: new Map<string, CustomWidgetArtSpec>(),
      used: new Set<string>(),
    };
    const android = Platform.OS === "android";
    const now = Date.now();
    const inputs: CustomWidgetServerInput[] = shown.map(({ serverId, serverName, widgets }) => ({
      serverId,
      serverName,
      widgets,
      agentName: (agentId: string) => agentNames.get(`${serverId}/${agentId}`) ?? "",
    }));
    const props = buildCustomWidgetProps({
      status: locked ? "locked" : "ready",
      servers: inputs,
      androidChoice: locked ? "" : saved.androidChoice,
      now,
      text,
      dir: kit.dir,
      design: (serverId, widget, chosen) =>
        widget.body.layout !== "design" || (android && !chosen)
          ? null
          : resolveCustomWidgetDesign({
              design: widget.body.design,
              text,
              now,
              ...(widget.refresh ? { refreshUrl: widgetRefreshUrl(serverId, widget.id) } : {}),
              picture: (key) =>
                widget.body.layout === "design" ? savedCustomWidgetPicture(files, widget.body.design, key) : "",
              art: plan,
            }),
    });
    return { props, requests: plan.requests, used: plan.used };
  }, [locked, shown, saved.androidChoice, agentNames, text, kit.dir, files]);
  const { props } = built;

  useEffect(() => {
    if (locked) return;
    const pending = new Map([...built.requests].filter(([name]) => !triedArt.current.has(name)));
    if (pending.size === 0) {
      if (built.requests.size === 0 && serversReady && savedLoaded) keepCustomWidgetArt(kit.dir, built.used);
      return;
    }
    for (const name of pending.keys()) triedArt.current.add(name);
    setDrawing(true);
    void drawCustomWidgetArt(kit.dir, pending).finally(() => {
      setDrawing(false);
      setFiles(customWidgetFiles(kit.dir));
    });
  }, [built, kit.dir, locked, serversReady, savedLoaded]);

  const sentKey = useRef<string | null>(null);
  const propsRef = useRef(props);
  propsRef.current = props;
  const ready = savedLoaded && (serversReady || locked) && !drawing;
  useEffect(() => {
    if (!ready) return;
    const key = JSON.stringify(props);
    if (key === sentKey.current) return;
    const send = () => {
      if (sendCustomWidget(kit, propsRef.current, text)) sentKey.current = JSON.stringify(propsRef.current);
    };
    if (!foreground) {
      send();
      return;
    }
    const timer = setTimeout(send, SEND_DELAY_MS);
    return () => clearTimeout(timer);
  }, [kit, props, ready, foreground, text]);

  return null;
}
