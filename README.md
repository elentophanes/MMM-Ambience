# MMM-Ambience

A module for [MagicMirror²](https://github.com/MagicMirrorOrg/MagicMirror) that draws a scene around your other modules:
a background behind the text, an overlay in front of it, and a border around the screen.

The border changes with the seasons, the holidays and the time of day. The background and the overlay come with a scene.

**An early version, for testing.** It has two scenes, Christmas and winter. On other days you only get the border. If the border is all you want, use
[MMM-SeasonalBorders](https://github.com/elentophanes/MMM-SeasonalBorders).

**Christmas:** snowy hills and falling snow. It comes with the Christmas borders of the calendar, from 1 December to 6 January, or 13 January with a
Nordic calendar. It stays when another border takes over for a while, such as the lanterns in the evening.
On 24 and 25 December a sleigh with reindeer crosses the sky every few minutes, behind the text.
In front of a scene, the starry night has no moon of its own, and its stars stay in the sky.

**Winter:** a frozen lake with a red cabin, which comes with the frost, after Christmas until the end of February (in the
southern hemisphere in July and August). It has a day, a dusk and a night with northern lights, and follows the sun. That
needs `lat` and `lon`; without them it goes by the clock.

There are two versions of every scene:

- `"mirror"`: light on black, with the scene along the bottom, so a mirror keeps reflecting.
- `"screen"`: the full picture, for a display without a mirror in front of it.

## Using it

Put the module in the `modules` folder of MagicMirror, and add it to `config/config.js` **twice**: once behind the other
modules, and once in front of them. The settings go in one of the two.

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

If you use MMM-SeasonalBorders or MMM-OverlayEffects, set `disabled: true` on them, or you get two borders and double snow.
With a module that switches pages, show both entries on every page.

## Settings

| Setting | Default | What it does |
|---|---|---|
| `scene` | `"auto"` | `"auto"` follows the calendar. `"christmas"`, `"winter"` or `"none"` always shows that one |
| `light` | `"auto"` | For the winter scene. `"auto"` follows the sun. `"day"`, `"dusk"` or `"night"` always shows that one |
| `display` | `"mirror"` | `"mirror"` or `"screen"`, see above |
| `layers` | `["background", "overlay", "border"]` | Leave one out to turn it off |
| `backgroundBrightness` | `1` | 0 to 1 |
| `borderBrightness` | `1` | 0 to 1 |
| `snowflakes` | `100` | Fewer is lighter |
| `visitorMinutes` | `4` | How often the sleigh comes by, on 24 and 25 December. `0` = never |
| `renderScale` | `0.75` | 0.25 to 1, for the moving parts. Lower is lighter but softer |
| `maxFps` | `30` | Pictures a second, for the fastest layer |
| `fadeTime` | `1500` | Milliseconds, when something appears or disappears |
| `speedMeter` | `false` | Shows at the top how many pictures a second each layer gets, and how many it wants |

### The calendar and the borders

These settings are the same as in MMM-SeasonalBorders, and its README explains them:

| Setting | Default | What it does |
|---|---|---|
| `lat`, `lon` | none | Where the mirror is. Without them there is no aurora, sunrise, dew, sunset or stars, and there are no fireworks |
| `calendar` | `"auto"` | [Which calendar](https://github.com/elentophanes/MMM-SeasonalBorders#calendars) |
| `holidays` | `[]` | [The days of a country, and your own days](https://github.com/elentophanes/MMM-SeasonalBorders#holidays) |
| `schedule` | none | [Your own calendar](https://github.com/elentophanes/MMM-SeasonalBorders#your-own-calendar) |
| `trainDays` | `[]` | Days with the train and presents, such as birthdays: `["03-07"]` |
| `daily` | seasons only | [The borders for a part of the day](https://github.com/elentophanes/MMM-SeasonalBorders#daily-borders) |
| `frost`, `spiderweb`, `blossom` | see there | [How they grow](https://github.com/elentophanes/MMM-SeasonalBorders#frost) |
| `border` | `null` | Always show this border |
| `demo` | `0` | Seconds per border: shows them all in turn. `0` = off |
| `testDate` | `null` | Pretend it is this moment: `"2027-10-31"` or `"2027-04-10T22:30"` |

A scene follows the border of the season. If your own calendar has none of `garland`, `candles`, `xmas`, `lights` and
`newyear`, the Christmas scene never comes by itself, and without `frost` neither does the winter scene. `border`, `demo` and `trainDays` don't change the scene.

## Notifications

Other modules can send these:

| Notification | Payload | What it does |
|---|---|---|
| `AMBIENCE_SCENE_SET` | `{ scene: "christmas", minutes: 30 }` | Shows a scene. Without `minutes`, until the reset or a restart |
| `AMBIENCE_SCENE_RESET` | none | Goes back to the calendar |

The border has its own messages, the same as [in MMM-SeasonalBorders](https://github.com/elentophanes/MMM-SeasonalBorders#notifications):
`SEASONAL_BORDER_SET`, `SEASONAL_BORDER_RESET` and `SEASONAL_BORDER_DEMO`.

## On a Raspberry Pi: turn on graphics acceleration

MagicMirror turns off the graphics chip by default, and then this module is too heavy for a Raspberry Pi 4. Measured on
one, with a screen of 1080 x 1920, MagicMirror 2.38.0 and about 25 other modules:

| Graphics acceleration | Pictures a second |
|---|---|
| Off, the default | 8 |
| On | 30, the maximum |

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

## Trying it without MagicMirror

Open `preview.html` in a browser. Settings can go in the address, such as `preview.html?display=screen&testDate=2026-12-20`.

## License

[MIT](LICENSE)
