# What is tested, and what isn't

## Tested before every release

| What | How |
|---|---|
| Calendar, schedules, messages, settings, wrong input | `node --run test` |
| Every background, overlay, visitor and border can be drawn, in three screen sizes and both qualities | `node --run test`, on a pretend canvas |
| No internet, no storage, no text used as page code | `node --run test`: `test-promises.js` searches the code for it |
| Drawing hasn't become much slower, and memory stays low | `perf_check.json` has the limits, for the author's own tool on a PC |
| Code style and common mistakes | `node --run lint` |
| Passwords, personal data and risky code in the repository | the author's release check |

For a major version, a change that could affect it, or after three months: the same memory check for 30 minutes.

## Only checked by eye

- Whether the pictures look right: `preview.html`, and a real display.
- The speed on a Raspberry Pi: the setting `speedMeter`. The check on the PC can't see how long a browser needs to paint.

## Left out, and why

| What | Why |
|---|---|
| Attacks from the internet | The module opens no connection, has no server part and asks for no password. |
| Harmful messages from other modules | MagicMirror lets every module run any code, so a harmful one doesn't need this module. Wrong values are tested. |
| Weaknesses in packages | The mirror needs none. ESLint, for developers, is followed by Dependabot. |
| Privacy rules, such as the GDPR | Nothing is collected, stored or sent. `lat` and `lon` stay in the configuration, and are only used to calculate the sun. |
| Many users or much data | There is one page on one screen. Screens larger than 1920 x 1080 are not tested. |

## Known gaps

- **Flashing:** fireworks and twinkling lights are not measured against the guideline of at most three flashes a second
  (WCAG 2.3.1). If someone who sees the mirror is sensitive to flashing light, leave out those borders.
- **`display: "mirror"`:** never seen on a real mirror, only on a display and in the preview.
