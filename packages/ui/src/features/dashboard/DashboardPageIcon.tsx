import { DASHBOARD_PAGE_ICONS, type DashboardPageIcon, isDashboardPageIcon } from "@openbot/contracts/ipc";
import { ChevronRight, DropdownMenu, LayoutDashboard } from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import { Dynamic } from "@solidjs/web";
import { For } from "solid-js";
import { CHANNEL_ICONS } from "../channels/channel-icons";

const DEFAULT_ICON = "default";

export function DashboardPageGlyph(props: { icon: DashboardPageIcon | undefined; class?: string | undefined }) {
  const glyph = () => (props.icon === undefined ? LayoutDashboard : CHANNEL_ICONS[props.icon].component);
  return <Dynamic component={glyph()} class={props.class ?? ""} aria-hidden="true" />;
}

export function DashboardPageIconMenu(props: {
  icon: DashboardPageIcon | undefined;
  onChange: (icon: DashboardPageIcon | null) => void;
}) {
  const { t } = useText();
  const choose = (value: string) => {
    const icon = isDashboardPageIcon(value) ? value : null;
    if (icon !== (props.icon ?? null)) props.onChange(icon);
  };
  return (
    <DropdownMenu.Sub>
      <DropdownMenu.SubTrigger>
        <DashboardPageGlyph icon={props.icon} class="size-4" />
        <span>{t("dashboard.doc.icon")}</span>
        <ChevronRight class="ui-menu-trailing size-4" aria-hidden="true" />
      </DropdownMenu.SubTrigger>
      <DropdownMenu.Portal>
        <DropdownMenu.SubContent class="ui-action-menu" data-menu-layout="grid" aria-label={t("dashboard.doc.icon")}>
          <DropdownMenu.RadioGroup class="dashboard-icon-grid" value={props.icon ?? DEFAULT_ICON} onChange={choose}>
            <DropdownMenu.RadioItem
              value={DEFAULT_ICON}
              closeOnSelect
              aria-label={t("dashboard.doc.iconDefault")}
              title={t("dashboard.doc.iconDefault")}
            >
              <LayoutDashboard aria-hidden="true" />
            </DropdownMenu.RadioItem>
            <For each={DASHBOARD_PAGE_ICONS}>
              {(name) => (
                <DropdownMenu.RadioItem
                  value={name}
                  closeOnSelect
                  aria-label={t(CHANNEL_ICONS[name].label)}
                  title={t(CHANNEL_ICONS[name].label)}
                >
                  <DashboardPageGlyph icon={name} />
                </DropdownMenu.RadioItem>
              )}
            </For>
          </DropdownMenu.RadioGroup>
        </DropdownMenu.SubContent>
      </DropdownMenu.Portal>
    </DropdownMenu.Sub>
  );
}
