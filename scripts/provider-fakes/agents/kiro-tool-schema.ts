import { serveFakeAcpAgent } from "../acp-agent";

let count = 0;
serveFakeAcpAgent({
  initialize: (request, peer) =>
    peer.reply(request, { protocolVersion: 1, agentCapabilities: { loadSession: true }, authMethods: [] }),
  "session/new": (request, peer) => {
    count += 1;
    peer.reply(request, { sessionId: `s-${process.pid}-${count}` });
  },
  "session/prompt": (request, peer) =>
    peer.fail(request, {
      code: -32603,
      message: "Internal error",
      data: "Encountered an error in the response stream: tools.34.custom.input_schema: input_schema does not support oneOf, allOf, or anyOf at the top level",
    }),
});
