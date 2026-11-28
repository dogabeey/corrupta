# Agentic Guidelines
- Write all documents in English, including patch notes and any documentation created or updated in the future.
- When I say something like "From now on", it means that I want you to remember that instruction for the rest of the conversation. Add it to this document if it is relevant to the project.
- If I say "Forget that", it means that I want you to remove that instruction from your memory and this document.
- Do not use imagegen or any other image generation tool unless I specify.

# Simulation Game Direction

- Treat Corrupta as an HTML5 simulation game. HTML5 and the browser are runtime technologies; they do not define the product as a website or web application.
- Design and implement features using simulation game practices: explicit game state, simulation systems, a game loop, player commands, and game-focused input and rendering. Keep simulation logic independent of presentation and browser APIs where practical.
- Build interfaces around the game world, player decisions, and simulation feedback. Use game HUDs, menus, and contextual panels appropriate to the simulation.
- Avoid website, SaaS, admin dashboard, and development-tool conventions in the game interface, including generic web notifications, onboarding banners, technical status messages, and explanatory cards unrelated to gameplay.
- Show information and feedback only when they help the player understand the simulation or take an action. Keep setup instructions, implementation details, and developer diagnostics in documentation or development tools.
- Apply this direction to future code, interface design, and player-facing copy. Choose patterns because they serve the simulation game, rather than because they are common in web projects.

# Project Development Guidelines
- Try to keep different features in separate files and modules. Avoid creating a single file with many unrelated features.
- SOLID principles should be followed when designing classes and modules. Avoid creating large, monolithic classes that handle many unrelated responsibilities.
    - S: Single Responsibility Principle - A class should have only one reason to change.
    - O: Open/Closed Principle - A class should be open for extension but closed for modification.
    - L: Liskov Substitution Principle - Subtypes must be substitutable for their base types.
    - I: Interface Segregation Principle - Many client-specific interfaces are better than one general-purpose interface.
    - D: Dependency Inversion Principle - Depend on abstractions, not on concretions.
- Do not run tests for small changes that are not expected to break anything. Only run tests when you make a change that could potentially break something, or when you are unsure if your change will break something.
- Only try to run tests you see relevant to the change you made.
- When you discover a test failure, investigate and fix it without asking whether to do so, including pre-existing failures. Fix the underlying issue rather than weakening the test, and rerun the relevant checks.
- If you see something that doesn't fit the current instructions while working on a task, make a note of it and continue with the current task. Then ask me in the end of the task if I want to address it. Test failures are an exception: fix them directly as instructed above.

# Project UI Guidelines

- After making UI-related changes, share one or two screenshots of the resulting interface with the user.
- Keep all Settings buttons consistent in width and height, including toggles, tabs, and action buttons.
- Add every new interface copy to the localization system, even if it is only in English. Do not hardcode any text in the UI.
- Text fields and presentation definitions must store localization keys rather than translated strings. Resolve keys when rendering, provide both English and Turkish translations, and format numbers using the selected language. Keep simulation identifiers independent of the display language.
- Always create png files for the newly created UI, do not rely on *.svg.
- Treat all interface copy as player-facing product text. Do not expose implementation details, developer instructions, internal limits, debug state, or acceptance criteria in the UI.
- Keep labels concise. Show only information the player needs to understand the current choice, action, or game state.
- Do not automatically add subtitles, helper copy, counters, dimensions, technical metadata, parenthetical details, or explanatory text just because a feature has those properties internally.
- Add secondary copy only when it prevents a likely player mistake or communicates essential gameplay information. Otherwise omit it.
- Preserve a minimal, game-like presentation rather than a development-tool or web-dashboard presentation.
- When implementing future UI requests, separate what the user is telling the developer from what the final player actually needs to see.

# Image generation guidelines
- Do not use image generation tools unless I specifically request it. If you need an image, use ASCII art generation to create the file.
- Do not retain `.mjs` files created to generate ASCII artwork. Generate the PNG without creating a script file when possible; otherwise delete the temporary `.mjs` file after generating the artwork.

# Build Versioning Guidelines
- For every new game build, increment the internal build number and update the game version before packaging. Keep the internal build number separate from the Steam-assigned Build ID.
- The version sequence started at `v0.0.1` with internal build `1`; for subsequent builds increment only the patch component (`v0.0.2`, `v0.0.3`, etc.). Keep major and minor at `0.0` unless the user explicitly requests a change. Use the version without the `v` prefix in package metadata where required.
- Keep game version metadata and release packaging consistent. Recording this instruction does not itself authorize creating a build.

# Git Workflow

- Fetch latest changes before starting a new task.
- After completing each change, create a Git commit covering that change before ending the task.
- Push all the commits to the remote repository before starting a new task.
- Keep unrelated changes in separate commits and use clear commit messages describing the resulting behavior.
