import { isDynamicRecord, isString } from "@openbot/contracts/runtime-values";
import * as SecureStore from "expo-secure-store";
import { useEffect, useState } from "react";
import { accountScope } from "@/shared/lib/account-scope";

export type ShareTarget = { serverId: string; agentId: string } | { serverId: string; channelId: string };

export function sameShareTarget(a: ShareTarget | null, b: ShareTarget): boolean {
  if (!a || a.serverId !== b.serverId) return false;
  return "agentId" in a ? "agentId" in b && a.agentId === b.agentId : "channelId" in b && a.channelId === b.channelId;
}

function lastShareTargetKey(apiUrl: string, userId: string): string {
  return `openbot.share-target.v1.${accountScope(apiUrl, userId)}`;
}

async function loadLastShareTarget(apiUrl: string, userId: string): Promise<ShareTarget | null> {
  try {
    const value = JSON.parse((await SecureStore.getItemAsync(lastShareTargetKey(apiUrl, userId))) ?? "null");
    if (!isDynamicRecord(value)) return null;
    const { serverId, agentId, channelId } = value;
    if (!isString(serverId)) return null;
    if (isString(agentId)) return { serverId, agentId };
    return isString(channelId) ? { serverId, channelId } : null;
  } catch {
    return null;
  }
}

export async function saveLastShareTarget(apiUrl: string, userId: string, target: ShareTarget): Promise<void> {
  try {
    await SecureStore.setItemAsync(lastShareTargetKey(apiUrl, userId), JSON.stringify(target));
  } catch {}
}

export function useLastShareTarget(apiUrl: string | undefined, userId: string | undefined): ShareTarget | null {
  const [target, setTarget] = useState<ShareTarget | null>(null);
  useEffect(() => {
    if (!apiUrl || !userId) return;
    let mounted = true;
    void loadLastShareTarget(apiUrl, userId).then((loaded) => {
      if (mounted) setTarget(loaded);
    });
    return () => {
      mounted = false;
    };
  }, [apiUrl, userId]);
  return target;
}
