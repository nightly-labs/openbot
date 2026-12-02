import { AgentStepList } from "@openbot/ui/features/conversation/AgentSteps";
import { render, screen } from "@solidjs/testing-library";
import { describe, expect, it } from "vitest";

const reasoning =
  "The gear geometry here depends on the module and the pressure angle, so I check the centre distance first. " +
  "That fixes the pitch diameters, and only then can the tooth load be split across the planet gears.";

describe("AgentStepList while a turn streams", () => {
  it("shows the newest reasoning text once, without a shimmer copy of the whole paragraph", () => {
    render(() => <AgentStepList steps={[{ id: "a", kind: "thinking", text: reasoning }]} live />);

    expect(screen.getAllByText(reasoning)).toHaveLength(1);
  });

  it("keeps showing the reasoning text once after the turn is over", () => {
    render(() => <AgentStepList steps={[{ id: "a", kind: "thinking", text: reasoning }]} live={false} />);

    expect(screen.getAllByText(reasoning)).toHaveLength(1);
  });
});
