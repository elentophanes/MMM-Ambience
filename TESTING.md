# What is tested, and what isn't

## Tested before every release

| What | How |
|---|---|
| Your own pictures: which files are allowed, one that is missing or late, and letting go of what isn't needed | `node --run test`, with made-up pictures |
| Rain and snow that follow the weather: the names of the weather module, no news, and wrong news | `node --run test`, with made-up messages |
| Calendar, schedules, messages, settings, wrong input | `node --run test` |
| Every background, overlay, visitor and border can be drawn, in three screen sizes and both qualities | `node --run test`, on a pretend canvas |
| No internet, no storage, no text used as page code | `node --run test`: `test-promises.js` searches the code for it |
| Drawing hasn't become much slower, and memory stays low | `perf_check.json` has the limits, for the author's own tool on a PC |
| Nothing stays in memory | The same tool: over 500 changes of scene, overlay and border, as in 45 minutes or more on a mirror, played fast. It compares the memory in use before and after |
| Code style and common mistakes | `node --run lint` |
| Passwords, personal data and risky code in the repository | the author's release check |

These run on a pretend page. The memory of the browser on a Raspberry Pi is not measured.

## Only checked by eye

- Whether the pictures look right: `preview.html`, and a real display.
- Real files in `custom`, such as a large photo: in a browser. The tests can't open them.
- The speed on a Raspberry Pi: the setting `speedMeter`. The check on the PC can't see how long a browser needs to paint.

## Left out, and why

| What | Why |
|---|---|
| Attacks from the internet | The module opens no connection, has no server part and asks for no password. |
| Harmful messages from other modules | MagicMirror lets every module run any code, so a harmful one doesn't need this module. Wrong values are tested. |
| Weaknesses in packages | The mirror needs none. ESLint, for developers, is followed by Dependabot. |
| Privacy rules, such as the GDPR | Nothing is collected, stored or sent. `lat` and `lon` are only used to calculate the sun and to choose the seasons of the northern or southern hemisphere. They stay in MagicMirror's configuration, and so do the days in `trainDays` and `holidays`, which can be birthdays. Your own photos stay in the folder `custom`. The module only opens files there, never from another computer, and Git ignores them. Anyone who can open the page of the mirror can open them too: the README says so. |
| Many users or much data | There is one page on one screen. Screens larger than 1920 x 1080 are not tested. |

## Known gaps

- **Flashing:** the guideline is at most three flashes a second (WCAG 2.3.1). For the fireworks overlay a test counts the
  bursts, but not the sparks that twinkle at the end. The border with fireworks and the twinkling lights are not measured.
  If someone who sees the mirror is sensitive to flashing light, leave them out.
- **`pages`:** the tests only send the message of MMM-pages. Together with that module it was tried by hand, on one mirror.
- **`display: "mirror"`:** never seen on a real mirror, only on a display and in the preview.
