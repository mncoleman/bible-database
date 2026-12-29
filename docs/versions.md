# The two versions

- **Simple** is what everyone gets.
- **Teo's version** has more on the screen. Anyone can turn it on in Settings, under Version, and back off again.

Both use the same account, plan, friends and reading log. Switching never changes or loses anything.

The admin can compare them in Settings, under Versions. Every feature there has a number that never changes.

## What to say

| Say | What happens |
| --- | --- |
| **Move 12 to simple** | Simple gets it, and Teo's version loses it. |
| **Copy 12 to simple** | Both have it. |
| **Remove 7 from simple** | Simple loses it. Teo's version isn't touched. |
| **Bring back 39 in Teo's** | A feature in neither version is added to that one. |
| **Make 12 a preference** | Each person gets a switch for it. |
| **Make 12 a preference in Teo's** | The same, but only in that version. |

## What "a preference" means

Each person can turn that feature on or off for themselves. Nobody else sees a change.

- **Where the switch is:** a card on the home page goes in Customize, the button beside the name. Anything else goes in Settings.
- **How it starts:** on where people already have the feature, off where it's new to them. Say "on by default" or "off by default" to choose.
- **Where it's kept:** with the account, so it's the same on every device.

Simple has no Customize button. A preference for its home page adds a switch to Settings instead, so its home page stays simple.

## Making the change

1. Change the feature. Simple's home page is `src/app/today/page.tsx`, and Teo's is `src/components/teo/home.tsx`. Pages they share ask `useTeo()`.
2. For a preference, use what's there before adding anything:
   - A card on Teo's home page: add it to `CARDS` in `src/lib/dashboard.ts`. Customize, the order and hiding then work by themselves.
   - Anything else: add a column to `user_settings` with a default, in a dated file in `db/migrations/` and in `db/schema.sql`. Add it to `UPDATABLE` in `src/app/api/settings/route.ts` and to `src/lib/types.ts`, then a switch to `src/app/settings/page.tsx`. Run the migration before the release.
3. Update the feature's line in `src/lib/versions.ts`. Never give a number to a different feature. A new feature gets the next free one.
4. Check both versions, and that someone who changes nothing sees nothing new.
