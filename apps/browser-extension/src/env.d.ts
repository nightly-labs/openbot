interface ImportMetaEnv {
  readonly VITE_OPENBOT_API_URL: string;
  readonly VITE_OPENBOT_WEB_URL: string;
  readonly VITE_OPENBOT_X_RULES_URL: string;
  readonly VITE_OPENBOT_ANALYTICS_URL: string;
}

declare const __OPENBOT_X_NOTES__: boolean;

declare var openbotRefs: Map<string, WeakRef<Element>> | undefined;
declare var openbotOverlayHost: HTMLElement | undefined;
declare var openbotControlQueue: string[] | undefined;
declare var openbotControlWake: (() => void) | undefined;
declare var openbotControlListening: boolean | undefined;
declare var openbotAgentPress: { x: number; y: number; until: number } | undefined;
declare var openbotTyping: { node: WeakRef<Element>; before: string } | undefined;
