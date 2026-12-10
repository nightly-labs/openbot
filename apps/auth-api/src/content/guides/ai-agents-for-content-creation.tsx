import { Link } from "@tanstack/solid-router";

export function AIAgentsForContentCreation() {
  return (
    <>
      <p>
        Say you’re writing a short guide for new teammates on when to start a new thread in OpenBot. You need someone to
        check what the app actually keeps, someone to explain it in plain English and someone to catch any claims the
        sources don’t support. Here’s how to use three AI agents for content creation and keep their work in one OpenBot
        channel.
      </p>

      <h2>1. Set up three agents on the same OpenBot server</h2>

      <p>
        In the desktop app, select the computer or server where the agents will work together. Open its{" "}
        <strong>Providers</strong> settings and connect the providers there. In the sidebar, use{" "}
        <strong>+ → New agent</strong> to create each agent. Select its provider and model from the model menu in its
        chat and give it one job in <strong>Agent settings → Instructions</strong>.
      </p>

      <table>
        <thead>
          <tr>
            <th>Agent name</th>
            <th>Provider</th>
            <th>Job</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Researcher</td>
            <td>ChatGPT, which runs Codex in OpenBot</td>
            <td>Check the sources and save findings with links and checked dates.</td>
          </tr>
          <tr>
            <td>Writer</td>
            <td>Claude, which runs Claude Code</td>
            <td>Draft the article from the brief and checked evidence.</td>
          </tr>
          <tr>
            <td>Reviewer</td>
            <td>Grok, which runs xAI’s Grok Build</td>
            <td>Compare the draft with the sources and save specific corrections.</td>
          </tr>
        </tbody>
      </table>

      <p>
        For help with the reviewer’s account or CLI, see{" "}
        <Link to="/providers/$slug" params={{ slug: "grok" }}>
          how to connect Grok Build in OpenBot
        </Link>
        . You can try the same setup with the providers you already have. The three roles stay the same.
      </p>

      <h2>2. Create a channel and a shared project folder</h2>

      <p>
        In the sidebar, select <strong>+ → New channel</strong>. Name it <strong>Content Desk</strong>, select the three
        agents under <strong>Add agents</strong>, then choose <strong>Create</strong>. If you want Researcher to
        coordinate later assignments, open <strong>Channel settings → Members</strong> and look for the crown next to
        Researcher. If another agent is the <strong>Channel lead</strong>, select Researcher’s crown button,{" "}
        <strong>Make channel lead</strong>. A lead needs a request that says what it should assign and what you want
        back.
      </p>

      <p>
        Ask Researcher to make a subfolder called <code>content-desk</code> in OpenBot’s shared folder and save your
        task there as <code>brief.md</code>. For this example, ask for a short how-to for someone who’s used OpenBot
        once, with one example of when to start a new thread. Ask Researcher to reply with the full path to the project
        folder on the computer or server running the agents. Paste that path into each message below so all three agents
        open the same files. Keep decisions in the brief or in the channel so the next agent can find them.
      </p>

      <h2>3. Run a first handoff in the channel</h2>

      <p>
        Start each message by typing <strong>@</strong> and selecting the agent. Wait for its result before moving to
        the next step.
      </p>

      <ol>
        <li>
          <strong>@Researcher</strong> — “Use <code>content-desk/brief.md</code> to check when to start a new thread in
          OpenBot and what files the same agent can use afterward. Start with OpenBot 101 and the workspace vs. chat
          history guide. Save the findings and source links to <code>content-desk/evidence.md</code>. Flag anything the
          sources don’t establish.”
        </li>
        <li>
          <strong>@Writer</strong> — “Read <code>content-desk/brief.md</code> and <code>content-desk/evidence.md</code>.
          Write a short guide for a teammate who’s used OpenBot once. Give them one example of a task that deserves its
          own thread. Save the draft to <code>content-desk/draft.md</code>.”
        </li>
        <li>
          <strong>@Reviewer</strong> — “Read the brief, evidence and draft in <code>content-desk</code>. Compare the
          draft with the linked sources. List any unsupported claims or steps a beginner can’t follow in{" "}
          <code>content-desk/review.md</code>.”
        </li>
      </ol>

      <p>
        Ask Writer to make the fixes you accept. Writer is the only agent editing <code>draft.md</code>, so you can
        review one version at the end.
      </p>

      <h2>4. Let the lead run the same sequence next time</h2>

      <p>
        Once you’ve tried the handoff yourself, ask Researcher to run it for a new brief. Say which files Writer should
        use, when to bring in Reviewer and when to pause for your approval. The work comes back to the channel so you
        can see who took each task and what they returned.
      </p>

      <p>
        OpenBot passes messages between the agents. Each agent runs its own turn through the provider you configured for
        it, using that provider’s sign-in or API key. To share the research with another agent, point it to the saved
        evidence file in the request.
      </p>

      <p>
        You can use <Link to="/providers">OpenBot’s provider guides</Link> for account setup and{" "}
        <Link to="/guides/$slug" params={{ slug: "ai-agent-workflows" }}>
          the AI agent workflows guide
        </Link>{" "}
        for more jobs to try with the same team.
      </p>
    </>
  );
}
