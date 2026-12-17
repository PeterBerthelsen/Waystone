window.runs={
  "runner": {
    "brief": "Build me a 3D endless runner about a raccoon crossing snowy peaks with three stages and 65 metres.",
    "model": "Qwen4-35B-A3B-oQ3e-mtp",
    "controls": [
      "Use ← → to change lanes and Space to jump.",
      "Press Space or tap to jump over crates."
    ],
    "difference": "The direct game treats the three stages as zones along a single 65 m course. Waystone makes each stage a separate 65 m run.",
    "title": "Raccoon Summit",
    "system": "You are an expert web game developer. Build the complete playable game requested by the user as one self-contained offline HTML file. Use inline HTML, CSS and JavaScript, no remote files, dependencies or APIs. Use browser-native rendering of your choice. Make it attractive and fun with polished art, clear controls, a restart option, keyboard or mouse and touch support. Fit the viewport, including phone screens. Return the complete HTML document only. Keep it compact enough to finish in 6000 tokens.",
    "follow": "Your response was truncated mid-file. Continue from exactly the final character through </html>. Return ONLY the missing text that should be appended to complete the playable game. No markdown fences or explanations, no repeated code.",
    "checks": [
      "genre",
      "view",
      "stages",
      "solo",
      "theme",
      "avatar",
      "distance"
    ]
  },
  "match3": {
    "brief": "Make a lagoon-themed match-three game with five colors and three stages. Give me 24 moves to score 900 points.",
    "model": "Qwen4-35B-A3B-oQ3e-mtp",
    "controls": [
      "Swap neighboring tiles to reach 900 points.",
      "Swap gems, trigger cascades or use a hint."
    ],
    "difference": "The direct game uses a single move budget and advances at 300 and 600 points. Waystone sets a 900-point goal and 24 moves for each stage.",
    "title": "Lagoon Match",
    "system": "You are an expert web game developer. Build the complete playable game requested by the user as one self-contained offline HTML file. Use inline HTML, CSS and JavaScript, no remote files, dependencies or APIs. Use browser-native rendering of your choice. Make it attractive and fun with polished art, clear controls, a restart option, keyboard or mouse and touch support. Fit the viewport, including phone screens. Return the complete HTML document only. Keep it compact enough to finish in 6000 tokens.",
    "checks": [
      "genre",
      "view",
      "stages",
      "solo",
      "theme",
      "colors",
      "moves",
      "target"
    ]
  },
  "race": {
    "brief": "Make a 3D kart racing game with an ember theme. Give me three stages with two laps each.",
    "model": "Qwen4-35B-A3B-oQ3e-mtp",
    "controls": [
      "Use the arrows to drive and Space to brake.",
      "Steer through the gates or tap one to aim."
    ],
    "difference": "The direct game races against other karts. Waystone uses timed checkpoint laps. Its built-in recipe supplied the design after both model calls returned unusable fields.",
    "title": "Sunset Circuit",
    "system": "You are an expert web game developer. Build the complete playable game requested by the user as one self-contained offline HTML file. Use inline HTML, CSS and JavaScript, no remote files, dependencies or APIs. Use browser-native rendering of your choice. Make it attractive and fun with polished art, clear controls, a restart option, keyboard or mouse and touch support. Fit the viewport, including phone screens. Return the complete HTML document only. Keep it compact enough to finish in 6000 tokens.",
    "follow": "Your response was truncated mid-file. Continue from exactly the final character through </html>. Return ONLY the missing text that should be appended to complete the playable game. No markdown fences or explanations, no repeated code.",
    "repair": "The minimap covers the whole screen. The variable viewDist is out of scope in gameLoop. The camera is facing the wrong way because of the sign of camAngle when projecting the kart. Return minimal exact string replacements to fix these issues. Output only JSON {\"edits\":[{\"from\":\"exact substring to replace once\",\"to\":\"replacement\"}]}. Do not repeat the whole file.",
    "checks": [
      "genre",
      "view",
      "stages",
      "solo",
      "theme",
      "laps"
    ]
  }
};
