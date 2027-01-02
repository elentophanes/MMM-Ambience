# MMM-Ambience

A module for [MagicMirror²](https://github.com/MagicMirrorOrg/MagicMirror) that draws a scene around your other modules:
a background behind the text, an overlay in front of it, and a border around the screen.

The border changes with the seasons, the holidays and the time of day. The background and the overlay come with a scene.
The module needs no internet connection, no account and no key.

It has a scene for Christmas and one for each season. If the border is all you want, use
[MMM-SeasonalBorders](https://github.com/elentophanes/MMM-SeasonalBorders).

**Christmas:** snowy hills and falling snow. It comes with the Christmas borders of the calendar, from 1 December to 6 January, or 13 January with a
Nordic calendar. It stays when another border takes over for a while, such as the lanterns in the evening.
On 24 and 25 December a sleigh with reindeer crosses the sky every few minutes, behind the text.
In front of a scene, the starry night has no moon of its own, and its stars stay in the sky.

**Winter:** a frozen lake with a red cabin, after Christmas until the end of February (in the
southern hemisphere from June to August), with light snow. At night there are northern lights.

**Spring:** a green valley with a stream and trees in blossom, and falling petals. From March to May.

**Summer:** islands in the sea, with a boathouse and a lighthouse. From June to August.

**Autumn:** a misty forest with a moose, and falling leaves. From September to November.

In the southern hemisphere the seasons come half a year later. Winter, spring, summer and autumn each have a day, a dusk
and a night, and follow the sun. That needs `lat` and `lon`; without them they go by the clock.

In front of these scenes, the border with the fireflies waits for the dusk, and has no moon of its own.

Fireworks, confetti, hearts and raindrops are there too, but only come when you ask for them: with
[your own dates](#your-own-overlays), or with a message from another module. Rain and snow can also [follow the weather](#rain-and-snow-that-follow-the-weather).

You can also use [your own pictures](#your-own-pictures): a photo as the background, and pictures or emojis that fall or rise in front of the text.

There are two versions of every scene:

- `"mirror"`: light on black, with the scene along the bottom, so a mirror keeps reflecting. It has only been seen on a display so far:
  photos behind real mirror glass are welcome as an [issue](https://github.com/elentophanes/MMM-Ambience/issues).
- `"screen"`: the full picture, for a display without a mirror in front of it.

![The five scenes: Christmas, winter, spring, summer and autumn](screenshot.png)

## What is in it

22 special days, 5 backgrounds, 30 borders and 8 overlays:

| Part | Number | Names |
|---|---|---|
| Backgrounds | 5 | `hills` (Christmas), `lake` (winter), `spring`, `summer`, `autumn` |
| Borders for seasons and weather | 6 | `aurora`, `frost`, `blossom`, `fireflies`, `autumn`, `weather` |
| Borders for holidays | 18 | `garland`, `xmas`, `lights`, `candles`, `advent`, `newyear`, `valentine`, `clover`, `easter`, `midsummer`, `harvest`, `spiderweb`, `halloween`, `flags`, `fireworks`, `lunarnewyear`, `holi`, `diwali` |
| Borders for a part of the day | 5 | `sunrise`, `dew`, `sunset`, `lanterns`, `stars` |
| Border for birthdays and other days you choose | 1 | `railway` |
| Overlays | 8 | `snow`, `petals`, `leaves`, `plumblossom`, `fireworks`, `confetti`, `hearts`, `raindrops` |

The border `flags` has a version for 8 countries, and `fireworks` for 4.

| Special days | Number | Which |
|---|---|---|
| In the calendar of the northern hemisphere | 7 | Christmas, New Year, Valentine's Day, St Patrick's Day, Easter, midsummer, Halloween |
| National days | 7 | Canada, Denmark, Finland, France, Norway, Sweden, USA |
| Other days of a country | 4 | Lucia (Denmark, Norway and Sweden), Thanksgiving in Canada, Thanksgiving in the USA, Bonfire Night (UK) |
| [Holidays of many countries](#advent-diwali-holi-and-lunar-new-year) | 4 | Advent, Diwali, Holi, Lunar New Year |

The last three groups only come when you choose them with [`holidays`](#the-calendar-and-the-borders). You can also add your own days.

On most special days only the border changes, in front of the scene of the season. Christmas has its own scene, Lunar New Year its own overlay,
and Diwali has no background.

## Try it first

**[Open the live preview](https://elentophanes.github.io/MMM-Ambience/preview.html)** in your browser. It runs the real module without MagicMirror, with buttons
for every scene, light, overlay and border, and a demo that shows the scenes in turn. You can try your own pictures there too: they stay in your browser.
The same page is in the files as `preview.html`, and also works without internet.

Settings can go in the address, for example
[`preview.html?display=mirror&scene=winter`](https://elentophanes.github.io/MMM-Ambience/preview.html?display=mirror&scene=winter) or
[`preview.html?testDate=2027-04-25T12:00`](https://elentophanes.github.io/MMM-Ambience/preview.html?testDate=2027-04-25T12:00). The page starts with `display=screen`, and uses
Greenwich to know when it is dark. For another place, add `lat` and `lon`.

## Installation

```bash
cd ~/MagicMirror/modules
git clone https://github.com/elentophanes/MMM-Ambience
```

## Configuration

Add the module to `config/config.js` **twice**: once behind the other modules, and once in front of them. The settings go in
one of the two. Then restart MagicMirror.

```js
{
	module: "MMM-Ambience",
	position: "fullscreen_below",	// the background
	config: {
		display: "mirror",	// or "screen"
		lat: 51.48,	// where the mirror is, to know when it is dark
		lon: 0
	}
},
{
	module: "MMM-Ambience",
	position: "fullscreen_above"	// the border and the overlay
},
```

Other modules that draw a border, snow or a background can clash with this one, such as MMM-SeasonalBorders and MMM-OverlayEffects.
Set `disabled: true` on them, or leave that part out here with [`layers`](#settings).
With a module that switches pages, show both entries on every page. With MMM-pages you can still have [less on some pages](#a-black-page-or-only-the-border).

On a Raspberry Pi it looks best with [graphics acceleration](#on-a-raspberry-pi-turn-on-graphics-acceleration) turned on.

### Keep your place out of config.js

If you share your `config.js`, put your place and birthdays in `config/config.env`. MagicMirror 2.35 or newer fills them in when it starts:

```text
LAT=51.48
LON=0
```

```js
lat: ${LAT},	// without quotation marks, because it is a number
lon: ${LON}
```

Don't share `config.env`. Names that start with `SECRET_` don't work here: MagicMirror hides those from the page, and this module runs in the page.
For the same reason, anyone who can open the page of your mirror can still find the values there.

## Update

```bash
cd ~/MagicMirror/modules/MMM-Ambience
git pull
```

Then restart MagicMirror.

## Settings

All settings go between the braces of `config: { }`, in one of the two entries of the module. Restart MagicMirror after a change.

| Setting | Default | What it does |
|---|---|---|
| `scene` | `"auto"` | `"auto"` follows the calendar. `"christmas"`, `"winter"`, `"spring"`, `"summer"`, `"autumn"` or `"none"` always shows that one |
| `backgrounds` | `[]` | [Your own backgrounds](#your-own-pictures), such as a photo |
| `overlays` | `[]` | [Your own overlays](#your-own-overlays), such as confetti at New Year |
| `weather` | `false` | `true`: [rain and snow that follow the weather](#rain-and-snow-that-follow-the-weather). `[1]`: only on page 1 |
| `light` | `"auto"` | For the four seasons. `"auto"` follows the sun. `"day"`, `"dusk"` or `"night"` always shows that one |
| `display` | `"mirror"` | `"mirror"` or `"screen"`, see above |
| `quality` | `"auto"` | `"full"`, or `"light"` for a computer without graphics acceleration. `"auto"` finds out which one fits, see [below](#on-a-raspberry-pi-turn-on-graphics-acceleration) |
| `layers` | `["background", "overlay", "border"]` | Leave one out to turn it off |
| `pages` | `{}` | With MMM-pages: [a black page, or only the border](#a-black-page-or-only-the-border). There is also [something else on each page](#something-else-on-each-page) |
| `backgroundBrightness` | `1` | 0 to 1 |
| `borderBrightness` | `1` | 0 to 1 |
| `snowflakes` | `100` | Fewer is lighter. It also sets how much there is of the other overlays |
| `visitorMinutes` | `4` | How often the sleigh comes by, on 24 and 25 December. `0` = never |
| `renderScale` | `0.75` | 0.25 to 1, for the moving parts. Lower is lighter but softer |
| `maxFps` | `30` | Pictures a second, for the fastest layer |
| `fadeTime` | `1500` | Milliseconds, when something appears or disappears |
| `speedMeter` | `false` | Shows at the top which quality is used, how many pictures a second each layer gets, and how many it wants |

`config.schema.json` describes all settings for editors and other programs. MagicMirror itself doesn't need it.

### A black page, or only the border

If you use [MMM-pages](https://github.com/edward-shen/MMM-pages), `pages` chooses what to show on which page:

```js
pages: {
	4: ["border"],	// page 4: only the border, on black
	5: []	// page 5: black
}
```

- The first page is 1. A page that isn't in the list shows everything.
- Choose from `"background"`, `"overlay"` and `"border"`. What you left out with `layers` stays off on every page.
- Keep both entries of the module on every page, for example with `classes: "fixed_page"` and `fixed: ["fixed_page"]` in MMM-pages.
- What is hidden doesn't move either, which is less work for the computer.
- In the [light quality](#on-a-raspberry-pi-turn-on-graphics-acceleration) the border and the overlay are one picture. If a page shows only one of them, both
  fade out and in at the page change, and frost, blossom and cobwebs start to grow again.
- It doesn't work for the hidden pages of MMM-pages, because those have a name and no number.

### Something else on each page

Also with MMM-pages, a line in `backgrounds` or `overlays` can be for some pages only, and so can the weather. Add `pages` to the line, with a list of page numbers:

```js
backgrounds: [
	{ show: "custom/family.jpg", pages: [2] },	// page 2: your own photo
	{ show: "none", pages: [3, 4] }	// pages 3 and 4: no background
],
overlays: [
	{ show: "hearts", pages: [2], from: "02-14", to: "02-14" }	// page 2, on 14 February
],
weather: [1]	// page 1: rain and snow that follow the weather
```

- The first page is 1. A line without `pages` is for all pages, and a page without a line of its own shows the scene.
- The first line that fits is used. So put a line for some pages above a line for all pages.
- This `pages` is a list inside a line. The [setting `pages`](#a-black-page-or-only-the-border) is another one: it turns layers off. What is off on a page stays off.
- Pages with the same background and overlay keep them without a change. Otherwise the new one fades in at the page change, which is some more work for the computer.
- The border is the same on all pages, and so is what another module asks for with a [message](#notifications). Only the border `stars` fades along with
  another background, because its sky ends where the land begins.
- All photos are loaded at the start and stay in memory, so a page change doesn't have to wait for them. On a small computer, keep it to a few.

### Your own overlays

The overlay is what moves in front of the text: `snow`, `petals`, `leaves`, `plumblossom`, `fireworks`, `confetti`,
`hearts` or `raindrops`. The first three come with the scenes, and `plumblossom` with [Lunar New Year](#advent-diwali-holi-and-lunar-new-year). With `overlays` you choose one yourself, on the days you want.

![Fireworks, confetti, hearts and raindrops, each in front of a scene](https://raw.githubusercontent.com/elentophanes/Mirror-Modules-Media/main/ambience/overlays.png)

For example:

```js
overlays: [
	{ show: "fireworks", from: "12-31", to: "01-01", dark: true },
	{ show: "confetti", from: "12-31", to: "01-01" },
	{ show: "hearts", from: "02-14", to: "02-14", amount: 0.5 }
]
```

The first line that fits is used, instead of the overlay of the scene. So this shows confetti by day and fireworks after dark.
There is one overlay at a time.

| Part | What it does |
|---|---|
| `show` | The overlay, or `"none"` |
| `from`, `to` | Month and day, or a moving day such as `"easter-1"`. Leave out both for all year |
| `dark` | `true`: only after dark, by the sun, or by the clock without `lat` and `lon` |
| `pages` | With MMM-pages: [only on these pages](#something-else-on-each-page), such as `[1, 3]`. Without it, on all pages |
| `amount` | 0 to 5, a part of `snowflakes`. Without it, 1 |
| `items` | [Your own pictures and emojis](#your-own-pictures) |

The fireworks never burst more than three times in one second, whatever the `amount`. If someone who sees the mirror is
sensitive to flashing light, still leave them out.

### Rain and snow that follow the weather

With `weather: true` the overlay shows the weather of this moment. It is off by default: then the overlay follows the calendar, and it can snow on the
mirror when it is dry outside.

It listens to MagicMirror's own weather module, so you need an entry of that with `type: "current"`. The place and the provider are the ones
you chose there. If you have one already, only add `weather: true`:

```js
{
	module: "weather",
	position: "top_right",
	config: {
		weatherProvider: "openmeteo",	// needs no key
		type: "current",
		lat: 51.48,
		lon: 0
	}
},
{
	module: "MMM-Ambience",
	position: "fullscreen_below",
	config: {
		display: "mirror",
		lat: 51.48,
		lon: 0,
		weather: true
	}
},
{
	module: "MMM-Ambience",
	position: "fullscreen_above"
},
```

| Weather | Overlay |
|---|---|
| Drizzle, showers, rain, thunderstorm, hail | `raindrops`: a few for drizzle, more for showers, and most for the others |
| Snow | `snow`: light, normal or heavy, when the provider says how much (see below) |
| Sleet, or rain and snow together | `snow`, half as much, with a few `raindrops` |
| Dry | That of the calendar, such as petals or leaves, but no snow. Also not at Christmas |

- [Your own overlays](#your-own-overlays) and messages from other modules go first. So a line in `overlays` without dates hides the weather all year.
  For snow at Christmas in any weather:
  `overlays: [{ show: "snow", from: "12-24", to: "12-26" }]`.
- The background and the border still follow the calendar.
- With MMM-pages, `weather: [1, 3]` follows the weather only on pages 1 and 3. The others follow the calendar. See [something else on each page](#something-else-on-each-page).
- Light snow is less than 0.5 mm of water in an hour, and heavy snow 2 mm or more. This works with the providers `openmeteo`, `openweathermap`, `smhi` and
  `yr`. The others count another way, so their snow is always normal. The amount of `openmeteo` is of the hour before, so there heavy snow is
  recognised by its name, and normal snow can be light in its first hour.
- The weather module asks for news every 10 minutes, and some providers are behind or have a forecast instead of a measurement. So it can rain
  outside before it rains on the mirror.
- After a start, and after 3 hours without news, the overlay follows the calendar until the weather is known.
- With entries for the current weather in two places, the last news counts, whichever place it is from.
- Another weather module works too if it sends the same message, `WEATHER_UPDATED`, with `currentWeather.weatherType`.

### Your own pictures

1. Make a folder `custom` inside the module. An update with `git pull` leaves that folder alone:

   ```bash
   mkdir -p ~/MagicMirror/modules/MMM-Ambience/custom
   ```

2. Copy your files into it. For example from another computer, with your own user name and the name of your mirror:

   ```bash
   scp summer.jpg pi@raspberrypi:~/MagicMirror/modules/MMM-Ambience/custom/
   ```

3. Add `backgrounds`, `overlays` or both to the settings in `config.js`, and restart MagicMirror. This shows one photo all year, with balloons
   and hearts that rise in front of it:

   ```js
   {
     module: "MMM-Ambience",
     position: "fullscreen_below",
     config: {
       display: "mirror",
       lat: 51.48,
       lon: 0,
       backgrounds: [{ show: "custom/summer.jpg", position: "right" }],
       overlays: [{ show: "own", items: ["🎈", "❤️"], move: "rise", size: 70, count: 20 }]
     }
   },
   {
     module: "MMM-Ambience",
     position: "fullscreen_above"
   },
   ```

Emojis need no files, only [a font](#good-to-know-about-your-own-pictures). To see first how a photo looks, try it in the
[live preview](https://elentophanes.github.io/MMM-Ambience/preview.html).

#### A photo as the background

With dates, it only comes on those days:

```js
backgrounds: [
	{ show: "custom/summer.jpg", from: "07-01", to: "07-31" },
	{ show: "hills", from: "12-20", to: "12-26" }
]
```

The first line that fits is used, instead of the background of the scene. The overlay and the border go on as usual.

| Part | What it does |
|---|---|
| `show` | Your file, or `"hills"`, `"lake"`, `"spring"`, `"summer"`, `"autumn"` or `"none"` |
| `from`, `to`, `dark`, `pages` | The same as for [overlays](#your-own-overlays) |
| `brightness` | 0 to 1. Without it, 0.6 for your own file, because text is hard to read on a bright photo, and 1 for the others |
| `fit` | `"cover"` fills the screen and cuts off the edges. `"contain"` shows the whole photo, with black around it. Without it, `"cover"` |
| `position` | `"center"`, `"left"`, `"right"`, `"top"` or `"bottom"`: the side of the photo that stays in sight with `"cover"`, or where it goes with `"contain"`. Without it, `"center"` |

On a screen in portrait, a photo in landscape loses more than half its width with `"cover"`. If the best part is at the left, use `position: "left"`
in the line of the photo. That is another `position` than the one of the module, which stays `"fullscreen_below"`.
A photo in portrait from a phone also loses a strip at the sides. Here `position: "right"` brings the whole lighthouse into sight:

![Two photos on the mirror, each with position center and right. Center cuts the lighthouse in half, and right shows all of it](https://raw.githubusercontent.com/elentophanes/Mirror-Modules-Media/main/ambience/own-photos.jpg)

A photo covers the whole screen, so a mirror reflects less behind it, also with `display: "mirror"`.

#### Pictures and emojis that move in front of the text

```js
overlays: [
	{ show: "own", items: ["🎈", "🎂", "custom/logo.svg"], move: "rise", from: "03-07", to: "03-07" },
	{ show: "snow", items: ["custom/reindeer.png"], count: 10, from: "12-01", to: "12-26" }
]
```

`"own"` shows only your items. With another overlay, such as `"snow"`, they come along with it. This example has balloons, a cake and a logo on
7 March, and reindeer in the snow in December. Without `from` and `to` they come every day, instead of the overlay of the scene.

| Part | What it does |
|---|---|
| `items` | Files, emojis, or a text of up to 20 characters |
| `count` | How many there are together, 0 to 200. Without it, 25 |
| `size` | Of the largest ones, 8 to 400 pixels on a screen of 1080 wide. The smallest are half of that. Without it, 56 |
| `move` | `"fall"` or `"rise"`. Without it, `"fall"` |
| `turn` | `"sway"`, `"spin"` or `"none"`. Without it, `"sway"`. Use `"spin"` only for things that may be upside down |

#### Good to know about your own pictures

- The files can be `jpg`, `png`, `webp`, `svg`, `gif` or `avif`. A moving picture stands still. The browser can't show photos in the iPhone's HEIC format: save those as JPG first.
- The name has to be exactly the same, also the capitals. A file that can't be loaded is skipped, with an error in the log, and the scene is there instead.
  After you add the file, restart MagicMirror.
- Emojis need a font. On a Raspberry Pi: `sudo apt install fonts-noto-color-emoji`.
- Anyone who can open the page of your mirror can also open the files in `custom`.
- A photo of about 2000 pixels high is enough for a screen of 1080 x 1920. A much larger one takes more memory while it loads.

### The calendar and the borders

These settings are the same as in MMM-SeasonalBorders, and its README explains them:

| Setting | Default | What it does |
|---|---|---|
| `lat`, `lon` | none | Where the mirror is. Without them there is no aurora, sunrise, dew, sunset or stars, and there are no fireworks |
| `calendar` | `"auto"` | [Which calendar](https://github.com/elentophanes/MMM-SeasonalBorders#calendars) |
| `holidays` | `[]` | [The days of a country, and your own days](https://github.com/elentophanes/MMM-SeasonalBorders#holidays), and [Advent, Diwali, Holi and Lunar New Year](#advent-diwali-holi-and-lunar-new-year) |
| `schedule` | none | [Your own calendar](https://github.com/elentophanes/MMM-SeasonalBorders#your-own-calendar) |
| `trainDays` | `[]` | Days with the train and presents, such as birthdays: `["03-07"]` |
| `daily` | seasons only | [The borders for a part of the day](https://github.com/elentophanes/MMM-SeasonalBorders#daily-borders) |
| `frost`, `spiderweb`, `blossom` | see there | [How they grow](https://github.com/elentophanes/MMM-SeasonalBorders#frost) |
| `border` | `null` | Always show this border |
| `demo` | `0` | Seconds per border: shows them all in turn. `0` = off |
| `testDate` | `null` | Pretend it is this moment: `"2027-10-31"` or `"2027-04-10T22:30"` |

The Christmas scene follows the borders `garland`, `candles`, `xmas`, `lights` and `newyear` in the calendar. The backgrounds
and overlays of the four seasons have their own dates, whatever the border is. On a day with the border `"none"` in your own
calendar there is no scene either. `border`, `demo` and `trainDays` don't change the scene.

### Advent, Diwali, Holi and Lunar New Year

These four have a border of their own, and are off until you choose them with `holidays`. You can mix them with countries:

```js
holidays: ["sweden", "advent", "diwali", "holi", "lunar-new-year"],
```

| `holidays` | Border | When |
|---|---|---|
| `"advent"` | `advent`: paper stars, straw ornaments and four candles, with one more burning each time | Only on the four Sundays before Christmas. On the days between, the calendar goes on |
| `"diwali"` | `diwali`: marigold garlands, rangoli patterns and clay lamps, without a background | The day of Lakshmi Puja and the day before, as in Delhi: 28 and 29 October 2027 |
| `"holi"` | `holi`: splashes of paint, handprints, plates of coloured powder, and clouds of colour that burst | The day of the colours and the day before, with the bonfire, as in Delhi: 21 and 22 March 2027 |
| `"lunar-new-year"` | `lunarnewyear`: red lanterns, firecrackers, plum blossom, and a dragon that comes by. Petals and flowers of the plum tree fall instead of the snow | New Year's Eve and the first three days, as in China: 5 to 8 February 2027 |

- When two holidays fall on the same day, the first one in the list goes first.
- The flowers and lanterns of `lunarnewyear` can cover text or a QR code close to the edge of the screen.
- The dates of Diwali, Holi and Lunar New Year are in the module for 2027 to 2036. In other years these three don't come.
- Diwali and Holi can be a day earlier or later where you live, and Lunar New Year in Korea or Vietnam. For other days, use a line of your own:
  `{ border: "diwali", from: "10-30", to: "10-31" }`.
- `"advent"` (the first Sunday), `"diwali"`, `"holi"` and `"lunar-new-year"` are also moving days for your own lines. This gives fireworks on the
  evening of Diwali: `overlays: [{ show: "fireworks", from: "diwali", to: "diwali", dark: true }]`.

Do you celebrate one of these, and is something not right? Please open an [issue](https://github.com/elentophanes/MMM-Ambience/issues).

## Notifications

Other modules can send these:

| Notification | Payload | What it does |
|---|---|---|
| `AMBIENCE_SCENE_SET` | `{ scene: "christmas", minutes: 30 }` | Shows a scene. Without `minutes`, until the reset or a restart |
| `AMBIENCE_SCENE_RESET` | none | Goes back to the calendar, for the background and the overlay |
| `AMBIENCE_BACKGROUND_SET` | `{ background: "summer", minutes: 30 }` | Changes only the background: `hills`, `lake`, `spring`, `summer`, `autumn` or `none` |
| `AMBIENCE_BACKGROUND_RESET` | none | Goes back to the calendar |
| `AMBIENCE_OVERLAY_SET` | `{ overlay: "leaves", amount: 0.35, minutes: 30 }` | Changes only the overlay: `snow`, `petals`, `leaves`, `plumblossom`, `fireworks`, `confetti`, `hearts`, `raindrops` or `none`. `amount` is a part of `snowflakes`, and can be left out |
| `AMBIENCE_OVERLAY_RESET` | none | Goes back to the calendar |

The border has its own messages, the same as [in MMM-SeasonalBorders](https://github.com/elentophanes/MMM-SeasonalBorders#notifications):
`SEASONAL_BORDER_SET`, `SEASONAL_BORDER_RESET` and `SEASONAL_BORDER_DEMO`.

## On a Raspberry Pi: turn on graphics acceleration

MagicMirror turns off the graphics chip by default. The module notices that, and then uses the light quality: 15 pictures a
second at most, fewer and slower snowflakes, petals and other overlays, and northern lights that stand still. The border and the
overlay also fade out and in together when one of them changes.

With the graphics chip turned on you get the full quality. Measured on a Raspberry Pi 4, with a screen of 1080 x 1920,
MagicMirror 2.38.0 and about 25 other modules:

| Graphics acceleration | Quality | Scene | Pictures a second |
|---|---|---|---|
| On | full | Winter night, with northern lights | 24 to 28. 30 is the maximum |
| On | full | Christmas | 20 to 30 |
| On | full | Christmas, with fireworks, confetti, hearts or raindrops | 27 to 29 |
| Off, the default | light | Winter night, with northern lights | 12 to 13. 15 is the maximum |
| Off, the default | full | Christmas | 8 |

These are short measurements with different versions of the module, so expect some difference on your screen.

To turn it on, start MagicMirror with `ELECTRON_ENABLE_GPU=1`. With pm2, where `MagicMirror` is the name in your pm2 list:

```bash
ELECTRON_ENABLE_GPU=1 pm2 restart MagicMirror --update-env
```

If it runs well, `pm2 save` keeps it that way after a reboot. If the screen stays black or flickers, do the same with `0`.

Judge the speed on the screen itself, a few minutes after the start. Looking through VNC can make it slower.

## Text colours

With `"screen"`, MagicMirror's grey text becomes lighter and gets a soft shadow, or it would get lost on the background.
To choose your own colours, put this in `custom.css`:

```css
body.ambience-screen {
	--color-text: #c6ccd6;
	--color-text-dimmed: #b2bac7;
}
```

## Developer commands

The module itself needs no packages. To check the code with ESLint, run `npm install` once.

- `node --run test`: run the tests
- `node --run lint`: check the code
- `node --run lint:fix`: fix what can be fixed automatically

[TESTING.md](TESTING.md) says what is tested, and what isn't.

## Credits

The coloured Christmas lights (`xmas`) are inspired by
[MMM-OverlayEffects](https://github.com/bl8demast3r/MMM-OverlayEffects) by bl8demast3r (MIT), and use its six
colours. The drawing code was written for this module and MMM-SeasonalBorders.

The maple leaf on the Canadian flag and in the `harvest` border comes from
[Flag of Canada (Pantone).svg](https://commons.wikimedia.org/wiki/File:Flag_of_Canada_(Pantone).svg) on Wikimedia Commons
(public domain). The flag was designed by George F. G. Stanley. The British flag follows
[Flag of the United Kingdom (1-2).svg](https://commons.wikimedia.org/wiki/File:Flag_of_the_United_Kingdom_(1-2).svg) by
Zscout370 (public domain).

Designed and tested by Elentophanes. The code was written with the help of Claude, an AI model by Anthropic.

## License

[MIT](LICENSE)
