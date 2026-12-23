# MMM-Ambience

A module for [MagicMirror²](https://github.com/MagicMirrorOrg/MagicMirror) that draws a scene around your other modules:
a background behind the text, an overlay in front of it, and a border around the screen.

**An early version, for testing.** It has one scene, Christmas: snowy hills, falling snow and coloured lights. It always
shows that scene, and doesn't follow the calendar yet. If you only want a border that changes with the season, use
[MMM-SeasonalBorders](https://github.com/elentophanes/MMM-SeasonalBorders).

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
		display: "mirror"	// or "screen"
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
| `scene` | `"christmas"` | The only one for now |
| `display` | `"mirror"` | `"mirror"` or `"screen"`, see above |
| `layers` | `["background", "overlay", "border"]` | Leave one out to turn it off |
| `backgroundBrightness` | `1` | 0 to 1 |
| `snowflakes` | `100` | Fewer is lighter |
| `renderScale` | `0.75` | 0.25 to 1, for the moving parts. Lower is lighter but softer |
| `maxFps` | `30` | Pictures a second, for the fastest layer |
| `fadeTime` | `1500` | Milliseconds, when the scene appears |
| `speedMeter` | `false` | Shows at the top how many pictures a second each layer gets, and how many it wants |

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

Open `preview.html` in a browser.

## License

[MIT](LICENSE)
