import { Link } from "@tanstack/solid-router";
import { ArticleImage } from "../../components/content/ArticleMedia";
import changePlan from "./media/upgrade-openbot-hosted-server/01-billing-change-plan.png";
import selectPro from "./media/upgrade-openbot-hosted-server/02-select-pro.png";
import upgradeQuote from "./media/upgrade-openbot-hosted-server/03-upgrade-quote.png";
import moveOptions from "./media/upgrade-openbot-hosted-server/04-move-now-or-later.png";
import moveProgress from "./media/upgrade-openbot-hosted-server/05-move-progress.png";
import serverReady from "./media/upgrade-openbot-hosted-server/06-server-ready.png";

export function UpgradeOpenBotHostedServer() {
  return (
    <>
      <p>
        If your team needs more room for files or more capacity for its agents, you can upgrade your existing hosted
        server in OpenBot. The plan changes after payment. If the upgrade needs a bigger machine, OpenBot moves your
        agents, chats and files for you.
      </p>

      <p>Here’s how to go from Standard to Pro. You can follow the same steps to upgrade from Starter.</p>

      <h2>1. Open your server’s plan in Billing</h2>

      <p>
        Sign in as the owner of the hosted server in the OpenBot desktop app or web app. Open{" "}
        <strong>Settings → Billing</strong>. Under <strong>Server plans</strong>, find the server you want to upgrade,
        open its <strong>•••</strong> menu and choose <strong>Change plan</strong>.
      </p>

      <ArticleImage
        src={changePlan}
        alt="The OpenBot Billing page with Change plan visible in the menu for the Office server."
        width={1328}
        height={672}
      />

      <h2>2. Choose the higher plan</h2>

      <p>
        Your existing plan is marked <strong>Current plan</strong>. Choose <strong>Upgrade to Pro</strong>. The plans
        are shown in your subscription’s currency and billing interval. If you’re still deciding, see{" "}
        <Link to="/guides/$slug" params={{ slug: "openbot-hosted-servers" }}>
          OpenBot Hosted Servers: Plans, Pricing, and How They Work
        </Link>
        .
      </p>

      <ArticleImage
        src={selectPro}
        alt="The OpenBot plan picker with Standard marked as the current plan and an Upgrade to Pro button."
        width={1568}
        height={824}
      />

      <h2>3. Check what’s due today</h2>

      <p>
        OpenBot shows the cost of the new plan for the rest of the period, a credit for the unused time on your current
        plan and any applicable tax. Check <strong>Due today</strong> and the amount shown from your next renewal date.
        When you’re ready, select <strong>Pay … and upgrade</strong>.
      </p>

      <ArticleImage
        src={upgradeQuote}
        alt="The upgrade quote showing the prorated Pro charge, credit for unused Standard time, and the total due today."
        width={968}
        height={932}
        caption="Example amounts from the OpenBot preview. You’ll see your own amount before you confirm."
      />

      <h2>4. Choose when to move</h2>

      <p>
        If the upgrade needs a bigger machine, OpenBot offers <strong>Move now</strong> and <strong>Later</strong>.
        Choose <strong>Move now</strong> to request the move without waiting for the server to become idle. Choose{" "}
        <strong>Later</strong> to keep working and let the move wait for an idle window and a machine to become
        available. The server is temporarily offline while its data is moved.
      </p>

      <ArticleImage
        src={moveOptions}
        alt="OpenBot confirms the Pro upgrade and offers Move now or Later."
        width={968}
        height={572}
      />

      <p>
        While the move runs, OpenBot shows whether it’s waiting, saving your data or copying it to the new machine. You
        can close the dialog and check progress later through the server’s <strong>•••</strong> menu in Billing. Select{" "}
        <strong>Show the move</strong> when it’s available.
      </p>

      <ArticleImage
        src={moveProgress}
        alt="The server move dialog showing the data transfer in progress."
        width={968}
        height={644}
      />

      <p>
        The move is complete when OpenBot says that your server runs on the new machine. You can reopen it and pick up
        with your existing agents, chats and files.
      </p>

      <ArticleImage
        src={serverReady}
        alt="OpenBot confirms the Office server is running on the Pro machine with its existing data."
        width={968}
        height={644}
      />

      <h2>You can also switch to a smaller plan</h2>

      <p>
        Open <strong>Change plan</strong> again and select <strong>Switch to</strong> on the smaller plan. Review the
        renewal date and confirm with <strong>Switch on …</strong>. You keep your current plan until that date, and the
        switch has no charge today. If you change your mind before renewal, reopen <strong>Change plan</strong> and
        select <strong>Keep</strong> on your current plan.
      </p>
    </>
  );
}
