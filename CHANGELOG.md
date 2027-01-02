# Changelog

## 0.11.0 (2027-01-02)

For mirrors with MMM-pages. Without the new parts nothing changes.

- **[Something else on each page](README.md#something-else-on-each-page):** a line in `backgrounds` or `overlays` can have `pages`, such as
  `backgrounds: [{ show: "custom/family.jpg", pages: [2] }]`. Without it, the line is for all pages
- `weather: [1]` follows the weather only on page 1. `true` is still all pages
- `preview.html` can show one page: put `&page=2` after the settings in its address. That is for editors that show the page in a frame
- Fixed: another background came at once, instead of fading in. With a photo, the screen was also too bright for a moment
- Fixed: with `weather` and the provider `openmeteo`, heavy snow could be light in its first hour
- Fixed: parts of the spring, summer and autumn scenes could be missing, such as the moose, or the boathouse above its reflection. Seen on a
  Raspberry Pi 4 with MagicMirror 2.39.0

## 0.10.1 (2027-01-02)

- Fixed: after a fault in the graphics, a large black box could stay in front of all modules until the next border or a restart. Seen once, on a
  Raspberry Pi 4. The layer of the border is now wiped completely for every picture, so a fault like that is gone with the next one

## 0.10.0 (2027-01-01)

Three new things, all off until you add them to the settings. Without them nothing changes. The README has the steps, with complete examples.

- **[Your own photo as the background](README.md#a-photo-as-the-background).** Put the file in a folder `custom` inside the module, which an update leaves alone, and add
  `backgrounds: [{ show: "custom/summer.jpg", from: "07-01", to: "07-31" }]`. Leave out the dates for all year.
  Does it cut off the best part? `position: "right"` (or `"left"`, `"top"`, `"bottom"`) chooses which side stays in sight
- **[Your own pictures and emojis](README.md#pictures-and-emojis-that-move-in-front-of-the-text)** that fall or rise in front of the text, alone or along with another overlay:
  `overlays: [{ show: "own", items: ["🎈", "custom/logo.svg"], move: "rise" }]`
- **[Rain and snow that follow the weather](README.md#rain-and-snow-that-follow-the-weather):** `weather: true`. Rain when it rains outside, light or heavy snow when it snows, both together
  for sleet, and no snow when it is dry. It needs MagicMirror's own weather module with `type: "current"`, and no other account or key. Asked for by
  plainbroke on the forum

Also:

- `preview.html` can show your own pictures too, which stay in your browser, and the weather

## 0.9.0 (2026-12-31)

- New setting `pages`, for MMM-pages: choose the layers for a page, such as only the border, or nothing for a black page:
  `pages: { 4: ["border"], 5: [] }`. Without it nothing changes
- The README has an overview of all special days, backgrounds, borders and overlays
- For developers: `minimatch`, a package of ESLint, is updated for GHSA-p9q2-3w37-w9wr. A mirror doesn't use it

## 0.8.0 (2026-12-30)

- Four new borders for holidays that move: `advent`, `diwali`, `holi` and `lunarnewyear`. They are off until you choose them, for example with
  `holidays: ["advent", "diwali", "holi", "lunar-new-year"]`. Without that, nothing changes, except that the demo of the borders is longer
- A new overlay, `plumblossom`: falling petals and flowers of the plum tree. It comes with Lunar New Year, instead of the snow, and you can use it on your own dates
- Advent comes only on the four Sundays before Christmas, with one more candle each time
- `"advent"`, `"diwali"`, `"holi"` and `"lunar-new-year"` can be used as moving days in your own lines and overlays, such as `from: "diwali-1"`
- `preview.html` can receive all settings at once, as JSON after `#settings=` in its address, and then shows exactly those, without
  the buttons. That is for editors that show the page in a frame

## 0.7.2 (2026-12-27)

Nothing changes on the mirror. There is a [live preview](https://elentophanes.github.io/MMM-Ambience/preview.html) now, to try
the module in your browser. The page `preview.html` has new buttons for the scenes, the light, the overlays and the borders, and a demo.
The README explains better what to do with other modules that draw a border, snow or a background.

## 0.7.1 (2026-12-27)

Nothing changes on the mirror. The module reads the clock the way MagicMirror's guide asks, which makes it easier to test
with another date. The README shows the new overlays, says that the module needs no internet, and explains how to keep your
place out of `config.js`.

## 0.7.0 (2026-12-27)

- Four new overlays: `fireworks`, `confetti`, `hearts` and `raindrops`. They only come when you ask for them
- New setting `overlays`, to choose an overlay on your own dates, if you like only after dark
- `AMBIENCE_OVERLAY_SET` knows the new overlays too

Without the new setting nothing changes on the mirror. New tests that draw every background, overlay, visitor and border on a pretend canvas,
a quick performance check that also looks for memory leaks, and [TESTING.md](TESTING.md) about what is tested and what isn't.
The README credits the sources of the maple leaf and the British flag, and has new speed measurements.

## 0.6.2 (2026-12-26)

- Fixed: a message with more than about 25 days in `minutes` ended at once. This was so for the scene, the background, the
  overlay and the border.
- Fixed: `amount: null` in `AMBIENCE_OVERLAY_SET` counted as 0, so nothing fell. Now it counts as left out.

New tests for the schedules of the backgrounds and overlays, the messages, the choice of the
quality, and the sleigh.

## 0.6.1 (2026-12-24)

Nothing changes on the mirror. New file `config.schema.json`, which describes the settings for editors and other programs,
with a test that compares it with the module.

## 0.6.0 (2026-12-24)

- New setting `quality`, with a light version for a computer without graphics acceleration, such as a Raspberry Pi with
  MagicMirror's default settings. It needs about a quarter of the processor time. `"auto"`, the default, finds out which one fits
- The speed meter shows which quality is used
- README: newer speed measurements, and credits

## 0.5.1 (2026-12-23)

Nothing changes on the mirror. This version follows the rules of MagicMirror's module check: sections for installing,
configuring and updating in the README, a picture, this changelog, ESLint and Dependabot.

## 0.5.0 (2026-12-23)

- Three new scenes: spring, summer and autumn, each with a day, a dusk and a night
- New overlays: falling petals and leaves
- Backgrounds and overlays have their own dates, and their own messages: `AMBIENCE_BACKGROUND_SET` and `AMBIENCE_OVERLAY_SET`
- In front of these scenes the fireflies wait for the dusk

## 0.4.0 (2026-12-23)

- New scene: winter, a frozen lake with a day, a dusk and a night
- New setting `light`

## 0.3.1 (2026-12-23)

- The starry night stays in the sky of a scene, without a moon of its own

## 0.3.0 (2026-12-23)

- A sleigh crosses the sky on 24 and 25 December
- New setting `visitorMinutes`

## 0.2.1 (2026-12-23)

- The borders and the Christmas scene follow the calendar

## 0.1.1 (2026-12-23)

- No drawn moon. The README tells how to turn on graphics acceleration

## 0.1.0 (2026-12-23)

First version, with the Christmas scene.
