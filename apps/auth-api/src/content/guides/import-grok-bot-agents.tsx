import { ArticleImage } from "../../components/content/ArticleMedia";
import addMigrator from "./media/import-grok-bot-agents/add-migrator.png";
import exportInstructions from "./media/import-grok-bot-agents/export-instructions.png";
import importSource from "./media/import-grok-bot-agents/import-source.png";

export function ImportGrokBotAgents() {
  return (
    <>
      <p>
        You can copy your Grok Bot agents into OpenBot with a ZIP file. An export agent prepares the file in Grok Bot.
        Then OpenBot shows you what it found so you can choose which agents and channels to import.
      </p>

      <p>
        The export can include instructions, avatars, skills, scheduled routines, memories and selected workspace files.
        Group chats can become channels with their members and shared instructions. The export can save selected facts
        from conversations as memories. The original messages stay in Grok Bot.
      </p>

      <h2>1. Open Import on the destination server</h2>

      <p>
        In the OpenBot desktop app, select the computer or server where you want the copied agents to live. Open{" "}
        <strong>Server settings → Import → Grok Bot</strong>. You can also select the finished ZIP in the browser or
        mobile app if the connected server supports import.
      </p>
      <ArticleImage
        src={importSource}
        alt="OpenBot Import settings showing Grok Bot as an import source."
        width={1184}
        height={737}
        caption="Choose Grok Bot as the import source in OpenBot."
      />

      <h2>2. Add the export agent in Grok Bot</h2>

      <p>
        Leave <strong>Install the agent</strong> selected and choose <strong>Open the export agent</strong>. On the{" "}
        <strong>Migrator by OpenBot</strong> page, choose <strong>Add to Grok Bot</strong>. In the app, select{" "}
        <strong>Add Bot</strong> if Grok Bot shows that button.
      </p>
      <ArticleImage
        src={addMigrator}
        alt="Migrator by OpenBot in Grok Bot, with the Add Bot button."
        width={880}
        height={962}
        caption="Add Migrator by OpenBot to Grok Bot."
      />

      <h3>Set up the export agent yourself</h3>

      <p>
        If you prefer to set it up yourself, choose <strong>Set it up yourself</strong> in OpenBot. Copy or save the
        supplied <code>SKILL.md</code> and add it as a skill to a new Grok Bot agent used for this export. The export
        leaves out the export agent and its skill.
      </p>

      <h2>3. Request and save the ZIP</h2>

      <p>Send this message to the export agent in Grok Bot.</p>

      <blockquote>
        <p>Export my agents for OpenBot</p>
      </blockquote>
      <ArticleImage
        src={exportInstructions}
        alt="OpenBot instructions for adding the Grok Bot export agent, requesting an export and choosing the ZIP file."
        width={1184}
        height={1127}
        caption="Use the export message shown in OpenBot, then return with the completed ZIP file."
      />

      <p>
        Choose the agents and group chats you want and decide whether to include workspace files. The export skill
        instructs the agent to exclude passwords, API keys and other secrets. Use the export summary to check what the
        agent included and what it could not read.
      </p>

      <p>
        In <strong>Downloads</strong>, look for the completed ZIP whose name starts with <code>openbot-export-</code>.
        Keep it zipped so you can select the file in OpenBot. If you see a temporary <code>.zip.part</code> file, wait
        for the export to finish.
      </p>

      <h2>4. Review the agents and channels before importing</h2>

      <p>
        Return to <strong>Server settings → Import → Grok Bot</strong> and select <strong>Choose export file</strong>.
        OpenBot shows counts for skills, routines, memories and files. Select the agents you want. To import a channel,
        select the channel and at least one of its members.
      </p>

      <p>
        Check <strong>Some items will not move</strong> if it appears, then select the import button with your selected
        counts. If an agent already has the same name, <strong>Import duplicates</strong> adds a separate copy with its
        own chats, files and memories.
      </p>

      <h2>5. Check the imported setup</h2>

      <p>
        In <strong>Import finished</strong>, open an imported agent and review its instructions, memories and skills.
        Included workspace files are in the <code>imported/</code> folder inside its workspace. If the export agent
        shortened long instructions, check <code>imported/INSTRUCTIONS.md</code> for the full text.
      </p>

      <p>
        Choose a provider and model in OpenBot and connect the provider if it needs sign-in. Your Grok Bot sign-in and
        subscription stay with the original service.
      </p>

      <p>
        Review which routines are enabled and confirm their times and time zones. Tasks that start from an event, such
        as an incoming email or webhook, need to be set up again in OpenBot. Check the export summary and{" "}
        <code>imported/EVENT-TASKS.md</code> if the export included that file.
      </p>

      <p>
        Give the copied agent one small task. For example, ask it to open one imported file and tell you which skills,
        sign-ins or services it needs to continue its work.
      </p>

      <h2>If the import does not work</h2>

      <p>
        If you cannot find <strong>Import</strong>, check that the destination server is online and up to date. If
        OpenBot rejects the ZIP, ask the export agent to rebuild it with the OpenBot export skill.
      </p>

      <p>
        If a server import fails because the export is too large, try fewer agents or leave workspace files out. If some
        agents already imported, check <strong>Not imported</strong> and the warnings, then select the missing agents
        when you retry.
      </p>
    </>
  );
}
