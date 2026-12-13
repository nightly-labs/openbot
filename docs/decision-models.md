# Decision models

OpenBot can use a decision model for a workflow condition or a typed agent question. A decision
model does not write text. It answers typed questions about a state and returns probabilities.

## Providers

The first provider is **OpenCode Go** with its System One endpoint:

```text
POST https://opencode.ai/inference/go/systemone/v1/systemone
Authorization: Bearer <OpenCode Go key>
```

| Model | ID | Notes |
| --- | --- | --- |
| Jev 1.14 | `jev-1.14` | Default; $0.042 per 1M input tokens |
| Jev 1.13 Free | `jev-1.13-free` | Free for a limited time |
| Gemini Decision 1 | `gemini-decision-1` | Accepts images, audio, video and PDFs |
| GPT 6 Luna Decision | `gpt-6-luna-decision` | Accepts text and images |

The key is the OpenCode Go key. OpenBot uses the key saved in the provider settings first, and
otherwise the credential of the OpenCode CLI sign-in in `~/.local/share/opencode`. The key never
reaches the renderer.

## Questions

A request carries a `state` and one to ten questions:

- `noul`: the probability that a yes/no statement is true, 0 to 1.
- `choice`: one option from a set, with probabilities and confidence. `criteria` is an object of
  option to description.
- `score`: a position on an ordered rubric, with probabilities and confidence. `criteria` is an
  ordered array of level names.

The answer carries a `type`, a `confidence`, and the probabilities. A `score` is fractional, and its
`legend` maps each level index to its name.

## Workflow conditions

A condition can use a decision model:

- `check` is a deterministic expression and takes precedence.
- Without `check`, `decisionModel` selects the model and `rule` is the question.
- The step input is the state.
- For `noul`, the branch is `yes` when the probability is at or above `decisionThreshold`.
- The step record keeps the model, probability, threshold and branch.
- If the decision fails, the step fails by default. A condition can fall back to the text model with
  `decisionFallback`, or the host setting when the condition does not set its own.

## Settings

**Server Settings → Experimental → Decision models**:

- enable decision models;
- choose the provider and model;
- set the default threshold (0.5);
- choose whether a failure stops the step or falls back to the text model;
- test a sample state with a yes/no, choice or score question, and a question and options you edit.

The setting is per host, owner or admin only, and hidden when the host does not advertise
`host-decision-models-v1`.
