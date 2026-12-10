import { Link } from "@tanstack/solid-router";

export function AIAgentTutorial() {
  return (
    <>
      <p>
        Your team needs to choose where to track documentation work. GitHub and GitLab both have issues, but you need to
        know how each handles templates, labels and access for your team. In this AI agent tutorial, you’ll set up one
        OpenBot agent to check the official docs and save a short comparison you can review before you decide.
      </p>

      <h2>1. Create your research agent</h2>

      <p>
        In the OpenBot desktop app, open <strong>Settings → Providers</strong> and connect a provider. Follow its
        sign-in steps and select <strong>Download</strong> if OpenBot needs to install its tool. Then select{" "}
        <strong>+ → New agent</strong> in the sidebar. Name it <strong>Researcher</strong> and choose a connected
        provider and model from the model menu in its chat.
      </p>

      <p>
        Open <strong>Agent settings → Instructions</strong> and paste these instructions.
      </p>

      <blockquote>
        <p>
          Research public documentation. Record each finding with the URL that supports it and the date you checked it.
          Mark any detail you can’t verify. Save your work in your workspace and bring it back to me for review.
        </p>
      </blockquote>

      <h2>2. Check what the agent can do</h2>

      <p>
        In <strong>Agent settings → Permissions → Access</strong>, choose <strong>Workspace only</strong> if your
        provider and operating system support it. With this setting, the agent can write in its workspace, the Shared
        folder, temporary folders and any extra folders you’ve allowed. It can still read files it can reach and use the
        network. If the option is unavailable and you want those write limits, choose a provider that supports it on
        your computer. For this exercise, use public docs and leave unrelated apps disconnected.
      </p>

      <p>
        Give the agent one official docs link and ask it to open the page and save a sentence about it as{" "}
        <code>source-check.md</code> in its workspace, then link the file in its reply. Open the saved file and check
        that the sentence matches the page. If the agent can’t access the page, give it the relevant excerpt to work
        from and ask it to label the excerpt as supplied material.
      </p>

      <h2>3. Ask a question the agent can answer</h2>

      <p>Give Researcher a brief, two sources and the files you want back. You can start with this prompt.</p>

      <blockquote>
        <p>
          Compare GitHub Issues and GitLab Issues for a five-person documentation team. Check how we could standardize
          new issues with templates, organize them with labels and control who can use the tracker. Start with the two
          official docs links I’ve provided. Save <code>evidence.md</code> and <code>report.md</code> in a{" "}
          <code>docs-tracker</code> folder in your workspace. In the evidence file, record the product, the finding, the
          source URL and the date you checked it. Mark gaps as unverified. In the report, explain which option fits our
          needs and why.
        </p>
      </blockquote>

      <p>
        For this example, start with the{" "}
        <a href="https://docs.github.com/en/issues/tracking-your-work-with-issues">GitHub Issues docs</a> and the{" "}
        <a href="https://docs.gitlab.com/user/project/issues/">GitLab Issues docs</a>. If a feature depends on a plan or
        a user role, ask the agent to record that condition alongside the finding.
      </p>

      <h2>4. Check the evidence before you use the report</h2>

      <p>
        Open <code>evidence.md</code> and follow the links for the two or three facts that could change your decision.
        Check that the page supports the finding and that any plan or role matches your setup. If you find a mismatch,
        ask Researcher to fix that row and update the conclusion in <code>report.md</code>.
      </p>

      <p>
        When you return to the comparison later, give the same agent the file paths and tell it what to revisit. For
        example, “Read <code>docs-tracker/evidence.md</code> and <code>docs-tracker/report.md</code> first. Recheck only
        the access controls and keep the other comparison criteria.” You can make that request in a new thread with the
        same agent and still refer to the saved files.
      </p>

      <p>
        For a walkthrough of agent settings, see{" "}
        <Link to="/guides/$slug" params={{ slug: "openbot-101" }}>
          How to Use OpenBot
        </Link>
        .
      </p>
    </>
  );
}
