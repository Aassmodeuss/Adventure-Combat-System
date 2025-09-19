We are going to create an action plan for intigrating ACS mechanics into MagicCards. This will be a high level rewrite of ACS, we want the overall mechanics not necessarilly the exact methods currently used in ACS as they may not be compatible with MagicCards so only use ACS as a reference for mechanic goals.

Key mechanics to create.

Player skills and progression:
-Create a skills framework that tracks player skills in things like engineering, combat, ranged combat, first aid etc. with improvement over time as the player uses appropriate skills.
-Use that information to guide the model to make it's own determination of difficlty level of the intended action and success, failure or partial success within the narritive without using traditional RPG style numbers and level based success/failure.

Spellcasting:
-Create a system for tracking a player's skill and progression various schools or types of magic and magic cost/concequences, (keep this mechanic easily modified to accound for different magic systems in different story worlds).
-Detect when the player character is casting a spell and prompt the model with a description of the intended spell's effects and the player character's proficiency with the relevent spell or magic class so the model can determine results within the narritive.

Inventory mechanics:
-Detect when a player picks up an item and add it to a player inventory story card.
-Prompt the model when we determine the player is trying to pick up an item, let the model determine if the player is actually trying to pick up an item (not "taking cover", dialoguing, or taking an action that may otherwise trigger an item pickup regex,), then determine success/failure of attempt and return a tag in output that we then pick up and use to add to inventory.
-Detect and remove consumable or dropped items from the player inventory.

- Track the contents of the player's inventory and prompt when necessary so the model doesn't forget the player's inventory.
  -Track currently equipped weapons and armor.

Combat mechanics:

- Create a weapon, armor, and shield system that tracks relative damage and armor levels as well as player skill so the model can determine success/failure of combat actions and damage taken.
  -Track weapon stats, select fire modes, ammunition consumption and weapon condition via unique weapon story cards
  -Track armor stats and current condition of armor via unique armor story cards
  -Track shield stats and current condition of shield via unique shield story card. Shields can be technology or magic based and should be tracked seperatly. Magic shields drain first and strength is determined by spell power and player skill, spell ends when magic shields is depleted.
  -Technological shields have a fixed strength, regenerate over time and can be repaired. Technological shields block damage until depleted, any excess damage is then applied to armor and player. Shield emitters can be damaged and destroyed.
- Damage and armor degradation should be tracked and prompt the model when armor or weapons are damaged or destroyed.
- Damage and armor levels should be prompted and tracked in a relative way so the model can determine success/failure of combat actions and damage taken reflecting how real world armor has class levels. We want to inform the model of the relative effectiveness of armor and weapons without using traditional RPG style damage/resistance numbers and level based success/failure.
  -Track health and injuries, including location and severity of injuries. Track healing and repair items and relevant skills to determine healing success/failure.
  -We are not training HP or durability numbers, we want to prompt the model so that it flags injuries/damage and healing/repair attempts that we can then track.
  -Use or create new mechanics within the MagicCards system to create and track unique story cards for weapons, armor, shields, injuries, healing items, repair items etc.

Worldbuilding mechanics:
-Create a system for tracking factions, reputation and relationships with NPCs and factions.
-Create a system that maintains consistant technology equipment, tactics, and behavior for members of factions.

More to come as we progress.
