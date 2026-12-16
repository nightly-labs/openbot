import { Link } from "@tanstack/solid-router";

export function WhatsAppAIAgent() {
  return (
    <>
      <p>
        OpenBot can link a WhatsApp number to the computer or server that runs your agents. You then send a task from
        WhatsApp on your phone, and an agent answers in the same chat. You can also let selected contacts and groups
        give work to your agents, and send the results of routines to a WhatsApp chat.
      </p>
      <p>
        The messages go directly between OpenBot and WhatsApp. No OpenBot service sees them. The AI provider of the
        agent gets the messages that it needs for the task.
      </p>

      <h2>Before you start: personal number or a separate number</h2>
      <p>
        OpenBot links to WhatsApp as a linked device, as WhatsApp Web does. WhatsApp does not officially support this
        kind of client, and it can block numbers that it sees as automated. A number that you use only for OpenBot is
        safer than your personal number.
      </p>
      <p>When you link a number, you choose its kind:</p>
      <ul>
        <li>
          <strong>My personal number.</strong> Only your “Message yourself” chat and the contacts and groups that you
          allow reach OpenBot. Other people get no reply, and your normal chats stay as they are.
        </li>
        <li>
          <strong>A number only for OpenBot.</strong> Your “Message yourself” chat and the people that you allow reach
          OpenBot. When an unknown person writes, OpenBot replies with a code. The person gives you the code, and you
          approve them in OpenBot.
        </li>
      </ul>

      <h2>Link WhatsApp to OpenBot</h2>
      <ol>
        <li>
          In OpenBot, open <strong>Marketplace</strong>, then <strong>Apps</strong>, then <strong>WhatsApp</strong>, and
          select <strong>Link WhatsApp</strong>.
        </li>
        <li>Select the kind of number.</li>
        <li>
          Select how to link: <strong>QR code</strong> or <strong>Pairing code</strong>.
        </li>
        <li>
          For a QR code, open WhatsApp on your phone, tap <strong>Settings</strong>, then{" "}
          <strong>Linked devices</strong>, then <strong>Link a device</strong>, and point the phone at the code. The
          code changes about every 20 seconds.
        </li>
        <li>
          For a pairing code, type the phone number with its country code, such as +44 7700 900123, and select{" "}
          <strong>Get code</strong>. In WhatsApp, open <strong>Linked devices</strong>, tap{" "}
          <strong>Link a device</strong>, then <strong>Link with phone number instead</strong>, and type the code.
        </li>
        <li>
          Add the <strong>WhatsApp Orchestrator</strong>. This new agent answers the messages from all your linked
          numbers.
        </li>
      </ol>
      <p>
        If the link fails, the code may have expired, or WhatsApp refused the link. Wait a few minutes, then try again.
      </p>

      <h2>How the WhatsApp Orchestrator answers</h2>
      <p>
        The WhatsApp Orchestrator answers short messages itself. It gives other work to the right agent of your team,
        for example a research agent or a coding agent, and then answers in WhatsApp with the result.
      </p>
      <p>
        While the agent works, OpenBot reacts with 👀 to the message, and with ✅ when the answer is ready. In your
        “Message yourself” chat and on a number only for OpenBot, a “Working on it…” message shows and changes to the
        answer. You can turn off the reactions and this message in the WhatsApp settings.
      </p>
      <p>
        Files go both ways. Send a photo or a document with your task, and an agent can attach files to its answer. When
        an agent needs your approval for an action, reply 1 to approve or 2 to deny.
      </p>

      <h2>Let contacts and groups give work to your agents</h2>
      <p>
        Open the WhatsApp page of the number. In <strong>Who can write</strong>, select <strong>Add contact</strong> or{" "}
        <strong>Add group</strong>. Type a contact's number with its country code. A contact or group that you add can
        give work to your agents.
      </p>
      <p>
        In a group, the agents answer only when someone mentions the linked number or replies to one of its messages. To
        let your agents read a chat but never write in it, set the contact or group to <strong>Read only</strong>.
        OpenBot then saves the messages of that chat, with their authors and files, so that your agents can read them.
        It sends no replies, no reactions and no “Working on it…” messages there.
      </p>

      <h2>Send routine results to WhatsApp</h2>
      <p>
        A routine is a task that an agent runs on a schedule, for example a news summary every morning. Open the
        routine, and select a WhatsApp chat or group in <strong>Send answers to</strong>. If WhatsApp does not confirm a
        message, the routine history shows <strong>May be incomplete</strong> with <strong>Send again</strong>.
      </p>

      <h2>WhatsApp on a hosted or joined server</h2>
      <p>
        WhatsApp also works when your agents run on a server, such as an{" "}
        <Link to="/guides/$slug" params={{ slug: "openbot-hosted-servers" }}>
          OpenBot hosted server
        </Link>{" "}
        or your own VPS. An owner or an admin links the number from their own computer or from the web app. The server
        makes the QR code or the pairing code, and your screen shows it. The server then answers in WhatsApp while your
        computer is off.
      </p>

      <h2>When WhatsApp needs attention</h2>
      <p>
        When OpenBot cannot reach WhatsApp on a number, the number shows <strong>Needs attention</strong> in
        Marketplace. Select <strong>Reconnect</strong>. If WhatsApp removed OpenBot from the linked devices, select{" "}
        <strong>Link again</strong>. Use <strong>Pause</strong> to stop the answers for a time, and{" "}
        <strong>Disconnect</strong> to remove the number.
      </p>
      <p>OpenBot can also answer in Slack, Discord and Telegram. The same team of agents works in each app.</p>
    </>
  );
}
