import type { AppTextKey } from "@openbot/i18n";

export const TEXT_STYLE_OPTIONS = {
  textWeight: ["light", "regular", "medium"],
  letterSpacing: ["tight", "regular", "wide"],
  chatTextSize: ["small", "regular", "large", "larger"],
  chatLineSpacing: ["compact", "regular", "relaxed"],
} as const;

export type TextStyleSetting = keyof typeof TEXT_STYLE_OPTIONS;

export type TextStyleOption<Setting extends TextStyleSetting> = (typeof TEXT_STYLE_OPTIONS)[Setting][number];

export type TextStyle = { [Setting in TextStyleSetting]: TextStyleOption<Setting> };

export const TEXT_STYLE_SETTINGS = [
  "textWeight",
  "letterSpacing",
  "chatTextSize",
  "chatLineSpacing",
] as const satisfies readonly TextStyleSetting[];

export const DEFAULT_TEXT_STYLE: TextStyle = {
  textWeight: "regular",
  letterSpacing: "regular",
  chatTextSize: "regular",
  chatLineSpacing: "regular",
};

export function isTextStyleOption<Setting extends TextStyleSetting>(
  setting: Setting,
  value: unknown,
): value is TextStyleOption<Setting> {
  return TEXT_STYLE_OPTIONS[setting].some((option) => option === value);
}

export const TEXT_STYLE_TITLE = {
  textWeight: "settings.textWeight.title",
  letterSpacing: "settings.letterSpacing.title",
  chatTextSize: "settings.chatTextSize.title",
  chatLineSpacing: "settings.chatLineSpacing.title",
} as const satisfies Record<TextStyleSetting, AppTextKey>;

export const TEXT_STYLE_DESCRIPTION = {
  textWeight: "settings.textWeight.description",
  letterSpacing: "settings.letterSpacing.description",
  chatTextSize: "settings.chatTextSize.description",
  chatLineSpacing: "settings.chatLineSpacing.description",
} as const satisfies Record<TextStyleSetting, AppTextKey>;

export const TEXT_STYLE_LABEL = {
  textWeight: {
    light: "settings.textWeight.light",
    regular: "settings.textWeight.regular",
    medium: "settings.textWeight.medium",
  },
  letterSpacing: {
    tight: "settings.letterSpacing.tight",
    regular: "settings.letterSpacing.regular",
    wide: "settings.letterSpacing.wide",
  },
  chatTextSize: {
    small: "settings.chatTextSize.small",
    regular: "settings.chatTextSize.regular",
    large: "settings.chatTextSize.large",
    larger: "settings.chatTextSize.larger",
  },
  chatLineSpacing: {
    compact: "settings.chatLineSpacing.compact",
    regular: "settings.chatLineSpacing.regular",
    relaxed: "settings.chatLineSpacing.relaxed",
  },
} as const satisfies { [Setting in TextStyleSetting]: Record<TextStyleOption<Setting>, AppTextKey> };

export type TextStyleOptionKey = {
  [Setting in TextStyleSetting]: (typeof TEXT_STYLE_LABEL)[Setting][keyof (typeof TEXT_STYLE_LABEL)[Setting]];
}[TextStyleSetting];
