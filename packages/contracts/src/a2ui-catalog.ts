import {
  BASIC_FUNCTIONS,
  basicCatalog,
  Catalog,
  type ComponentApi,
  MessageProcessor,
  STRICT_VALIDATION,
} from "@a2ui/web_core/v1_0";
import type { DynamicRecord } from "./runtime-values";

export const A2UI_COMPONENTS = [
  "Text",
  "Row",
  "Column",
  "List",
  "Card",
  "Divider",
  "Button",
  "TextField",
  "CheckBox",
  "ChoicePicker",
] as const;

const components: ComponentApi[] = A2UI_COMPONENTS.flatMap((name) => basicCatalog.components.get(name) ?? []);

// openUrl calls window.open from the app's own page, so a card must not have it.
export const a2uiCatalog = new Catalog<ComponentApi>(
  basicCatalog.id,
  "1.0",
  components,
  BASIC_FUNCTIONS.filter(({ name }) => name !== "openUrl"),
);

export function a2uiErrors(messages: readonly DynamicRecord[]): string[] {
  const processor = new MessageProcessor<ComponentApi>([a2uiCatalog], undefined, {
    validationConfig: STRICT_VALIDATION,
  });
  try {
    const errors = processor.processMessagesWithErrors(messages).map((error) => JSON.stringify(error));
    if (errors.length > 0) return errors;
    const surfaces = [...processor.getSurfaces().values()];
    if (surfaces.length !== 1) return [`A card has one surface, and these messages make ${surfaces.length}.`];
    return surfaces[0]?.componentsModel.get("root") ? [] : ['The surface has no component with the id "root".'];
  } finally {
    processor.dispose();
  }
}
