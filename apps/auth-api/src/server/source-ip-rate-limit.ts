import { Effect } from "effect";
import type { WorkerBindings } from "./types";

export type SourceIpAllowance = (key: string) => Effect.Effect<boolean>;

export const SOURCE_IP_RETRY_AFTER_SECONDS = 60;

export const allowEverySourceIp: SourceIpAllowance = () => Effect.succeed(true);

export function sourceIpAllowance(limiter: RateLimit | undefined): SourceIpAllowance {
  if (!limiter) return allowEverySourceIp;
  return (key) =>
    Effect.tryPromise(() => limiter.limit({ key })).pipe(
      Effect.map((outcome) => outcome.success),
      Effect.orElseSucceed(() => true),
    );
}

export interface SourceIpAllowances {
  signIn: SourceIpAllowance;
  ticket: SourceIpAllowance;
  contact: SourceIpAllowance;
}

export function sourceIpAllowances(
  bindings: Pick<WorkerBindings, "AUTH_IP_RATE_LIMITER" | "AUTH_TICKET_IP_RATE_LIMITER" | "CONTACT_IP_RATE_LIMITER">,
): SourceIpAllowances {
  return {
    signIn: sourceIpAllowance(bindings.AUTH_IP_RATE_LIMITER),
    ticket: sourceIpAllowance(bindings.AUTH_TICKET_IP_RATE_LIMITER),
    contact: sourceIpAllowance(bindings.CONTACT_IP_RATE_LIMITER),
  };
}
