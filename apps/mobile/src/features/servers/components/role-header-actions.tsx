import { Stack, useNavigation } from "expo-router";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { Pressable, View } from "react-native";
import { useCSSVariable, useUniwind } from "uniwind";
import { AndroidBarIcon } from "@/features/workflows/components/workflow-header-actions";
import { type MenuAction, MenuView } from "@/shared/components/menu-view";
import { haptics } from "@/shared/lib/haptics";
import { isAndroid } from "@/shared/lib/platform";
import { useText } from "@/shared/lib/text";
import { EllipsisVertical, Plus } from "@/shared/ui/icons";

export interface RoleHeaderMenu {
  roleName: string;
  onRename: () => void;
  onDelete: () => void;
}

export function RoleHeaderActions({
  canAdd,
  disabled,
  menu,
  onAdd,
}: {
  canAdd: boolean;
  disabled: boolean;
  menu: RoleHeaderMenu | null;
  onAdd: () => void;
}) {
  const { t } = useText();
  const { theme } = useUniwind();
  const foreground = String(useCSSVariable("--openbot-text-primary"));
  const addLabel = t("mobile.server.roles.addAgents");
  const menuLabel = menu ? t("mobile.server.roles.actions", { role: menu.roleName }) : "";
  const renameLabel = t("mobile.server.roles.rename");
  const deleteLabel = t("mobile.server.roles.delete");
  const addOff = disabled || !canAdd;
  const hasMenu = menu !== null;
  const navigation = useNavigation();
  useEffect(() => {
    if (!isAndroid) return;
    return () => navigation.setOptions({ headerRight: undefined });
  }, [navigation]);
  const latest = useRef({ onAdd, menu });
  useLayoutEffect(() => {
    latest.current = { onAdd, menu };
  });
  const add = () => {
    if (addOff) return;
    void haptics.impact("light");
    latest.current.onAdd();
  };
  const actions = useMemo<MenuAction[]>(
    () => [
      { id: "rename", title: renameLabel, image: "pencil", attributes: { disabled } },
      { id: "delete", title: deleteLabel, image: "trash", attributes: { destructive: true, disabled } },
    ],
    [deleteLabel, disabled, renameLabel],
  );
  const androidOptions = useMemo(
    () => ({
      headerRight: () => (
        <View className="flex-row items-center">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={addLabel}
            accessibilityState={{ disabled: addOff }}
            disabled={addOff}
            android_ripple={{ borderless: true, radius: 20 }}
            style={{ opacity: addOff ? 0.38 : 1 }}
            onPress={() => {
              void haptics.impact("light");
              latest.current.onAdd();
            }}
          >
            <AndroidBarIcon>
              <Plus color={foreground} size={22} />
            </AndroidBarIcon>
          </Pressable>
          {hasMenu ? (
            <MenuView
              colorScheme={theme === "dark" ? "dark" : "light"}
              actions={actions}
              onPressAction={({ nativeEvent }) => {
                if (nativeEvent.event === "rename") latest.current.menu?.onRename();
                if (nativeEvent.event === "delete") latest.current.menu?.onDelete();
              }}
            >
              <View accessible accessibilityRole="button" accessibilityLabel={menuLabel}>
                <AndroidBarIcon>
                  <EllipsisVertical color={foreground} size={22} />
                </AndroidBarIcon>
              </View>
            </MenuView>
          ) : null}
        </View>
      ),
    }),
    [actions, addLabel, addOff, foreground, hasMenu, menuLabel, theme],
  );
  if (isAndroid) return <Stack.Screen options={androidOptions} />;
  return (
    <Stack.Toolbar placement="right">
      <Stack.Toolbar.Button icon="plus" accessibilityLabel={addLabel} disabled={addOff} onPress={add} />
      {menu ? (
        <Stack.Toolbar.Menu icon="ellipsis" accessibilityLabel={menuLabel} disabled={disabled}>
          <Stack.Toolbar.MenuAction icon="pencil" onPress={menu.onRename}>
            {renameLabel}
          </Stack.Toolbar.MenuAction>
          <Stack.Toolbar.MenuAction icon="trash" destructive onPress={menu.onDelete}>
            {deleteLabel}
          </Stack.Toolbar.MenuAction>
        </Stack.Toolbar.Menu>
      ) : null}
    </Stack.Toolbar>
  );
}
