### Fixed

- A channel no longer stops all new requests when the lead agent does not confirm a message that you added to its running task. Before, the request stopped with "The provider has not confirmed the correction", and each new message in the channel waited with "finishes another task first" until you clicked Continue or restarted OpenBot. Now the lead takes new messages when its turn ends. The stopped request still waits for you to continue or reassign it, with a clearer text.
