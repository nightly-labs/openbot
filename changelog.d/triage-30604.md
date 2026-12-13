### Fixed

- Gemini agents do their background work, such as the memory and skill review and the finish check, on
  Gemini 3.8 Flash when the agent uses a model that costs more. This uses less of your Google plan. With
  OpenBot memory off, the background review still looks for skills; to stop it, set Server Settings >
  Skill learning to Off.
