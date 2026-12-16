export function NearIntentsPayments() {
  return (
    <>
      <p>NEAR Intents now powers crypto payments for OpenBot agents.</p>

      <p>
        Say you ask your agent to pull a report from a data service. It finds the export you need, and the service asks
        for a supported crypto payment. Your agent brings the request into your OpenBot chat. The payment card shows the
        amount, the site asking for payment and what it’s for. You can approve or reject it there.
      </p>

      <p>
        You choose which agents can use the wallet, how much they can spend each day and which payments they can make
        automatically.
      </p>

      <h2>Set up and fund your wallet</h2>

      <p>
        Open the OpenBot desktop app on the computer that will run your agents. In <strong>Server settings</strong>,
        select <strong>Vault</strong>, then <strong>Crypto</strong>. The wallet is available for this computer. To set
        it up on a server that you usually join remotely, open the desktop app on that server.
      </p>

      <p>
        Sign in to OpenBot and follow the prompts to create a passkey. You’ll use it to sign wallet actions. Check the
        backup status before adding funds. If the passkey is stored only on one device, losing that device can mean
        losing access to the wallet.
      </p>

      <p>
        Select <strong>Add funds</strong> and choose the coin and network you’ll use for the deposit. The default is
        USDC on NEAR. OpenBot shows the deposit address, a QR code and the minimum deposit for that coin and network.
        Send only the coin shown, on the selected network.
      </p>

      <h2>Approve a payment in chat</h2>

      <p>
        Give your agent a task in OpenBot chat that needs a payment on a site or service it can pay. When the agent asks
        for approval, review the site, amount and reason on the card. Choose <strong>Approve</strong> or{" "}
        <strong>Reject</strong>. If OpenBot asks for your passkey, sign in the browser to confirm.
      </p>

      <p>
        The card updates as the payment is processed and stays in the conversation. When it shows <strong>Paid</strong>,
        you can open the transaction if a link is available.
      </p>

      <h2>Set limits for your agents</h2>

      <p>
        The default daily budget is <strong>$25 USD for the whole wallet</strong>. You can set a different amount during
        setup or change it in Vault. By default, all agents can request payments, including agents you create later. Use{" "}
        <strong>Agents that can pay</strong> on the wallet page to limit access to specific agents.
      </p>

      <p>
        If you regularly pay the same service, select <strong>Always allow</strong> on its payment card and set a daily
        limit. The rule applies to the site and payment recipient. A matching payment can go through automatically if it
        fits both the rule’s daily limit and the wallet’s daily budget. OpenBot still shows a card in chat. You can
        review your rules under <strong>Pay without asking</strong> and pause wallet spending with the{" "}
        <strong>Payments</strong> switch.
      </p>

      <p>The NEAR Intents Agent API is in beta on mainnet. Payments use real funds.</p>

      <p>
        <a href="/changelog#v0-79-0">OpenBot changelog</a> ·{" "}
        <a href="https://docs.agentsonintents.com/integration/agent-api/overview">NEAR Intents Agent API</a>
      </p>
    </>
  );
}
