export const WORKFLOW_EMAIL_FILES = ["any", "only"] as const;
export type WorkflowEmailFiles = (typeof WORKFLOW_EMAIL_FILES)[number];

export const WORKFLOW_EMAIL_ACTIONS = ["reply", "send"] as const;
export type WorkflowEmailAction = (typeof WORKFLOW_EMAIL_ACTIONS)[number];

export const WORKFLOW_EMAIL_MODES = ["send", "draft"] as const;
export type WorkflowEmailMode = (typeof WORKFLOW_EMAIL_MODES)[number];

export const WORKFLOW_EMAIL_TRIGGER_MAILBOX = "trigger";

export const WORKFLOW_EMAIL_FORMAT = 5;

export const WORKFLOW_EMAIL_FILTER_LIMIT = 200;
export const WORKFLOW_EMAIL_BODY_LIMIT = 20_000;
