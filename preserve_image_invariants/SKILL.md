# Preserve Image Invariants While Editing

## Lock what must not change

- Write two short lists before the first edit, one for the attributes to change and one for the attributes to keep exactly as they are.

- Name each kept attribute in plain words the user used, such as clothing color, hairstyle, skin tone, pose or background, and keep that list beside the work.

- Name the single change for this version and do not add a second change to the same edit.

- If the user has not said which attributes must stay, ask for the keep list before editing a version you will build on.

## Edit in small checked steps

- Start each new version from the last version the user accepted, not from a version that already broke a kept attribute.

- Generate one change per version and check the result against both lists before you show it as progress.

- Compare the new version with the last accepted version attribute by attribute and name any kept attribute that drifted.

- Keep the last accepted version untouched so you can return to it without rebuilding.

## Switch strategy when edits loop

- After two versions in a row break the same kept attribute, stop editing the same base image and say plainly that this route is looping.

- Regenerate from the locked description instead, carrying the keep list and the single change into the new prompt, and check the same attributes again.

- If regeneration breaks the keep list again, split the work, for example by fixing the kept attributes in one accepted version and tuning the changed attribute in a later step such as a model or composite.

- Tell the user which strategy you switched to and which kept attributes you will check next, instead of repeating the same edit with new wording.

## Present the result honestly

- Show the new version with a short note that names the change you made and each kept attribute you checked.

- Name any kept attribute you could not hold and ask the user whether to accept it, switch strategy or return to the last accepted version.

- Do not claim a version preserves an attribute you did not compare against the last accepted version.

## Available connectors

- Use `muse.connector_search` to find other connectors and `muse.skill_search` to find related skills.

- If nothing here fits, look on the web for a maintained API or MCP server and set it up with [Custom Connectors and MCPs](/opt/muse/skills/custom-connector-setup/SKILL.md), or build a custom connector.

## Alternatives for better results

- Ask the user to mark the keep list on the image itself when words alone keep drifting, then carry those marks into the next edit.

- Offer a split delivery, one version that holds the keep list and one that makes the change, when a single edit keeps trading one against the other.
