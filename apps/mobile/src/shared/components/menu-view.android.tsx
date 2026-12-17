import type { MenuAction, MenuComponentProps, MenuComponentRef } from "@expo/ui/community/menu";
import { Menu, type MenuTriggerRef, Separator, SubMenu, Typography } from "heroui-native";
import {
  Fragment,
  type Ref,
  type RefObject,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import { BackHandler, Pressable, StyleSheet, useWindowDimensions, View, type ViewInstance } from "react-native";
import { ScrollView } from "react-native-gesture-handler";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useCSSVariable } from "uniwind";
import {
  Archive,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ArrowUpToLine,
  Bell,
  BellOff,
  Calendar,
  ChartColumn,
  Check,
  Circle,
  CircleCheck,
  CirclePlus,
  CircleStop,
  ClipboardPaste,
  Code,
  Copy,
  CopyPlus,
  Crosshair,
  Download,
  Ellipsis,
  Eye,
  EyeOff,
  File,
  FileText,
  Folder,
  FolderPlus,
  Gauge,
  GitBranch,
  Globe,
  Hash,
  Image,
  Images,
  Info,
  LayoutGrid,
  Link,
  List,
  ListChecks,
  LogOut,
  MailBadge,
  MailOpen,
  MessageCircleQuestionMark,
  MessagesSquare,
  Minimize2,
  Monitor,
  MousePointerClick,
  type OpenBotIcon,
  Pause,
  Pencil,
  Pin,
  PinOff,
  Play,
  Plus,
  RotateCw,
  ScanText,
  Settings,
  Share,
  Star,
  StarOff,
  Sun,
  SwitchCamera,
  TextWrap,
  Trash2,
  TriangleAlert,
  Users,
  X,
  Zap,
  ZapOff,
} from "@/shared/ui/icons";

export type { MenuAction, MenuComponentRef } from "@expo/ui/community/menu";

const ICONS: Partial<Record<string, OpenBotIcon>> = {
  archivebox: Archive,
  "arrow.clockwise": RotateCw,
  bolt: Zap,
  "bolt.slash": ZapOff,
  "camera.rotate": SwitchCamera,
  "doc.viewfinder": ScanText,
  "sun.max": Sun,
  "arrow.down": ArrowDown,
  "arrow.triangle.branch": GitBranch,
  "arrow.up": ArrowUp,
  "arrow.up.arrow.down": ArrowUpDown,
  "arrow.up.to.line": ArrowUpToLine,
  bell: Bell,
  "bell.slash": BellOff,
  "bubble.left.and.bubble.right": MessagesSquare,
  calendar: Calendar,
  "chart.bar": ChartColumn,
  "chart.bar.xaxis": ChartColumn,
  "display.2": Monitor,
  speedometer: Gauge,
  "arrow.down.right.and.arrow.up.left": Minimize2,
  checkmark: Check,
  "checkmark.circle": CircleCheck,
  "circle.fill": Circle,
  "circlebadge.fill": Circle,
  checklist: ListChecks,
  "chevron.left.forwardslash.chevron.right": Code,
  "cursorarrow.motionlines": MousePointerClick,
  doc: File,
  "doc.on.clipboard": ClipboardPaste,
  "doc.on.doc": Copy,
  "doc.text": FileText,
  ellipsis: Ellipsis,
  "exclamationmark.triangle": TriangleAlert,
  "envelope.badge": MailBadge,
  "envelope.open": MailOpen,
  eye: Eye,
  "eye.slash": EyeOff,
  folder: Folder,
  "folder.badge.plus": FolderPlus,
  globe: Globe,
  gearshape: Settings,
  "info.circle": Info,
  link: Link,
  "list.bullet": List,
  number: Hash,
  "person.2": Users,
  photo: Image,
  "photo.on.rectangle": Images,
  pin: Pin,
  "pin.slash": PinOff,
  pencil: Pencil,
  pause: Pause,
  play: Play,
  plus: Plus,
  "plus.circle": CirclePlus,
  "plus.square.on.square": CopyPlus,
  "questionmark.bubble": MessageCircleQuestionMark,
  "rectangle.portrait.and.arrow.right": LogOut,
  "square.and.arrow.down": Download,
  "square.and.arrow.up": Share,
  "square.and.arrow.up.on.square": Share,
  scope: Crosshair,
  "square.grid.2x2": LayoutGrid,
  star: Star,
  "star.slash": StarOff,
  "stop.circle": CircleStop,
  "text.word.spacing": TextWrap,
  trash: Trash2,
  xmark: X,
};

type MenuColors = { text: string; muted: string; danger: string; separator: string; pressed: string };

type ItemProps = {
  action: MenuAction;
  colors: MenuColors;
  onPressAction: MenuComponentProps["onPressAction"];
};

function actionId(action: MenuAction): string {
  return action.id ?? action.title;
}

function visible(actions: MenuAction[]): MenuAction[] {
  return actions.filter((action) => !action.attributes?.hidden);
}

function groups(actions: MenuAction[]): MenuAction[][] {
  const result: MenuAction[][] = [];
  let loose: MenuAction[] = [];
  for (const action of visible(actions)) {
    if (!action.displayInline || !action.subactions) {
      loose.push(action);
      continue;
    }
    if (loose.length) result.push(loose);
    loose = [];
    result.push(visible(action.subactions));
  }
  if (loose.length) result.push(loose);
  return result.filter((group) => group.length > 0);
}

function MenuItem({ action, colors, onPressAction }: ItemProps) {
  const { subactions, state, attributes, title, titleColor, image, imageColor } = action;
  const color = attributes?.destructive ? colors.danger : colors.text;
  const Icon = typeof image === "string" ? ICONS[image] : undefined;
  const iconColor = imageColor ? String(imageColor) : color;
  const fill = typeof image === "string" && image.endsWith(".fill") ? iconColor : "none";
  const icon = Icon ? <Icon size={18} color={iconColor} fill={fill} /> : null;
  if (subactions?.length) {
    return (
      <SubMenu isDisabled={attributes?.disabled}>
        <SubMenu.Trigger textValue={title}>
          {icon}
          <Typography.Paragraph className="flex-1" weight="normal" numberOfLines={1} style={{ color }}>
            {title}
          </Typography.Paragraph>
          <SubMenu.TriggerIndicator iconProps={{ color: colors.muted }} />
        </SubMenu.Trigger>
        <SubMenu.Content>
          {visible(subactions).map((sub) => (
            <MenuItem key={actionId(sub)} action={sub} colors={colors} onPressAction={onPressAction} />
          ))}
        </SubMenu.Content>
      </SubMenu>
    );
  }
  return (
    <Menu.Item
      variant={attributes?.destructive ? "danger" : "default"}
      isDisabled={attributes?.disabled}
      isSelected={state === "on"}
      animation={{ backgroundColor: { value: colors.pressed } }}
      onPress={() => onPressAction?.({ nativeEvent: { event: actionId(action) } })}
    >
      {icon}
      <Menu.ItemTitle style={{ color: titleColor ?? color }}>{title}</Menu.ItemTitle>
      {state ? <Menu.ItemIndicator iconProps={{ color: colors.text }} /> : null}
    </Menu.Item>
  );
}

export function MenuView({
  ref,
  title,
  actions,
  onPressAction,
  onOpenMenu,
  onCloseMenu,
  shouldOpenOnLongPress,
  style,
  children,
  testID,
}: MenuComponentProps & { ref?: Ref<MenuComponentRef> }) {
  const anchor = useRef<ViewInstance>(null);
  const menu = useRef<MenuComponentRef>(null);
  const [mounted, setMounted] = useState(false);
  const pendingOpen = useRef(false);
  const open = useCallback(() => {
    if (menu.current) {
      menu.current.show();
      return;
    }
    pendingOpen.current = true;
    setMounted(true);
  }, []);
  useImperativeHandle(ref, () => ({ show: open }), [open]);
  const takePendingOpen = useCallback(() => {
    const pending = pendingOpen.current;
    pendingOpen.current = false;
    return pending;
  }, []);

  return (
    <View style={style} testID={testID}>
      <Pressable
        ref={anchor}
        onPress={shouldOpenOnLongPress ? undefined : open}
        onLongPress={shouldOpenOnLongPress ? open : undefined}
        android_disableSound
        focusable={false}
        accessible={false}
      >
        {children}
        {mounted ? (
          <OpenedMenu
            ref={menu}
            anchor={anchor}
            title={title}
            actions={actions}
            onPressAction={onPressAction}
            onOpenMenu={onOpenMenu}
            onCloseMenu={onCloseMenu}
            takePendingOpen={takePendingOpen}
          />
        ) : null}
      </Pressable>
    </View>
  );
}

type OpenedMenuProps = Pick<
  MenuComponentProps,
  "title" | "actions" | "onPressAction" | "onOpenMenu" | "onCloseMenu"
> & {
  ref: Ref<MenuComponentRef>;
  anchor: RefObject<ViewInstance | null>;
  takePendingOpen: () => boolean;
};

function OpenedMenu({
  ref,
  anchor,
  title,
  actions,
  onPressAction,
  onOpenMenu,
  onCloseMenu,
  takePendingOpen,
}: OpenedMenuProps) {
  const tokens = useCSSVariable([
    "--openbot-text-primary",
    "--openbot-text-muted",
    "--openbot-danger-text",
    "--openbot-text-dim",
    "--openbot-bg-control-active",
  ]);
  const colors: MenuColors = {
    text: String(tokens[0]),
    muted: String(tokens[1]),
    danger: String(tokens[2]),
    separator: String(tokens[3]),
    pressed: String(tokens[4]),
  };
  const { height } = useWindowDimensions();
  const safeArea = useSafeAreaInsets();
  const trigger = useRef<MenuTriggerRef>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [room, setRoom] = useState<{ placement: "top" | "bottom"; height: number } | null>(null);
  const openRef = useRef(false);

  const onOpenChange = useCallback(
    (next: boolean) => {
      if (openRef.current === next) return;
      openRef.current = next;
      setIsOpen(next);
      if (next) onOpenMenu?.();
      else onCloseMenu?.();
    },
    [onOpenMenu, onCloseMenu],
  );

  const open = useCallback(() => {
    const view = anchor.current;
    if (!view) {
      trigger.current?.open();
      return;
    }
    view.measureInWindow((_x, y, _width, buttonHeight) => {
      const above = y - safeArea.top - 12;
      const below = height - y - buttonHeight - safeArea.bottom - 12;
      setRoom(above > below ? { placement: "top", height: above } : { placement: "bottom", height: below });
      trigger.current?.open();
    });
  }, [anchor, height, safeArea.top, safeArea.bottom]);
  useImperativeHandle(ref, () => ({ show: open }), [open]);

  useEffect(() => {
    if (!isOpen) return;
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      onOpenChange(false);
      return true;
    });
    return () => subscription.remove();
  }, [isOpen, onOpenChange]);

  const menuGroups = groups(actions);
  const items = menuGroups.map((group, index) => (
    <Fragment key={group.map(actionId).join("|")}>
      {index > 0 ? (
        <Separator className="mx-3 my-2" thickness={1} style={{ backgroundColor: colors.separator, opacity: 0.5 }} />
      ) : null}
      {group.map((action) => (
        <MenuItem key={actionId(action)} action={action} colors={colors} onPressAction={onPressAction} />
      ))}
    </Fragment>
  ));
  const scrolls = !menuGroups.flat().some((action) => action.subactions?.length);

  return (
    <Menu isOpen={isOpen} onOpenChange={onOpenChange} pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Menu.Trigger
        ref={trigger}
        isDisabled
        accessible={false}
        aria-disabled={false}
        style={StyleSheet.absoluteFill}
        onLayout={() => {
          if (takePendingOpen()) open();
        }}
      />
      <Menu.Portal>
        <Menu.Overlay />
        <Menu.Content
          presentation="popover"
          placement={room?.placement ?? "bottom"}
          align="start"
          className="w-64"
          style={scrolls ? { maxHeight: room?.height ?? height - safeArea.top - safeArea.bottom - 24 } : undefined}
        >
          {title ? (
            <Menu.Label className="mb-2" numberOfLines={3} style={{ color: colors.muted }}>
              {title}
            </Menu.Label>
          ) : null}
          {scrolls ? <ScrollView>{items}</ScrollView> : items}
        </Menu.Content>
      </Menu.Portal>
    </Menu>
  );
}
