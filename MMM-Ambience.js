/* global LayerClock, BordersCalendar, BorderChooser, createBackground, createVisitor, createOverlay, createBorder, newCanvas, OwnImages, drawPhoto, createOwnItems, MM */
/* MMM-Ambience: a background, an overlay and a border that belong together, and follow the calendar.

   The module is in the config twice: at fullscreen_below for the background, and at fullscreen_above for the overlay and
   the border. The two share their settings and one clock, so everything is drawn at the same moments. */

const Ambience = {
	defaults: {
		scene: "auto",	// "auto" follows the calendar. Or always the same one: "christmas", "winter", "spring", "summer", "autumn" or "none"
		backgrounds: [],	// your own backgrounds, such as { show: "custom/summer.jpg", from: "07-01", to: "07-31" }. The first line that fits is used
		overlays: [],	// your own overlays, such as { show: "confetti", from: "12-31", to: "01-01" } or { show: "own", items: ["custom/logo.svg"] }
		weather: false,	// true: rain and snow when MagicMirror's weather module says so, and no snow when it is dry. [1, 3]: only on these pages
		light: "auto",	// "auto" follows the sun. Or always "day", "dusk" or "night". Not for Christmas
		quality: "auto",	// "full", or "light" for a computer without graphics acceleration. "auto" finds out which one fits
		display: "mirror",	// "mirror": light on black, so a mirror keeps reflecting. "screen": full colour, for a display
		layers: ["background", "overlay", "border"],	// leave one out to turn it off
		pages: {},	// the layers on some pages of MMM-pages: { 4: ["border"], 5: [] }. The first page is 1. Other pages show everything
		backgroundBrightness: 1,	// 0 to 1
		borderBrightness: 1,	// 0 to 1
		snowflakes: 100,	// also sets how much there is of the other overlays
		visitorMinutes: 4,	// how often the sleigh comes by, on 24 and 25 December. 0 = never
		renderScale: 0.75,	// 0.25 to 1, for the moving parts. Lower is lighter but softer
		maxFps: 30,
		fadeTime: 1500,	// ms, when something appears or disappears
		speedMeter: false,	// shows how fast it runs

		// These are the settings of MMM-SeasonalBorders, see the README
		calendar: "auto",
		holidays: [],
		schedule: null,
		trainDays: [],
		lat: null,
		lon: null,
		frost: {},
		spiderweb: {},
		blossom: {},
		daily: {},
		border: null,
		demo: 0,
		testDate: null
	},
	// The parts to choose from. skyline: where the sky ends, as a part of the height. hasLight: it has a day, a dusk and a night
	backgrounds: {
		hills: { skyline: { screen: 0.57, mirror: 0.85 }, visitor: { name: "sleigh", from: "12-24", to: "12-25" } },	// crosses it now and then
		lake: { skyline: { screen: 0.57, mirror: 0.84 }, hasLight: true },
		spring: { skyline: { screen: 0.57, mirror: 0.82 }, hasLight: true },
		summer: { skyline: { screen: 0.59, mirror: 0.82 }, hasLight: true },
		autumn: { skyline: { screen: 0.56, mirror: 0.82 }, hasLight: true }
	},
	overlays: ["snow", "petals", "leaves", "plumblossom", "fireworks", "confetti", "hearts", "raindrops"],	// the last four only come when someone asks for them

	// The backgrounds and the overlays each have their own dates, and the border has its calendar. The first line that fits is used.
	// borders: comes with these borders of the calendar, and stays when a daily border or the train takes over.
	// Diwali has no scene: its lamps and garlands look best on black. south: the dates in the southern hemisphere. amount: how many, as a part of the setting "snowflakes"
	schedules: {
		background: [
			{ show: "hills", borders: ["garland", "candles", "xmas", "lights", "newyear"] },
			{ show: "none", borders: ["none", "diwali"] },
			{ show: "lake", from: "12-01", to: "02-29", south: { from: "06-01", to: "08-31" } },
			{ show: "spring", from: "03-01", to: "05-31", south: { from: "09-01", to: "11-30" } },
			{ show: "summer", from: "06-01", to: "08-31", south: { from: "12-01", to: "02-29" } },
			{ show: "autumn", from: "09-01", to: "11-30", south: { from: "03-01", to: "05-31" } }
		],
		overlay: [
			{ show: "plumblossom", amount: 0.35, borders: ["lunarnewyear"] },
			{ show: "snow", borders: ["garland", "candles", "xmas", "lights", "newyear"] },
			{ show: "none", borders: ["none", "diwali"] },
			{ show: "snow", amount: 0.6, from: "12-01", to: "02-29", south: { from: "06-01", to: "08-31" } },
			{ show: "petals", amount: 0.35, from: "03-01", to: "05-31", south: { from: "09-01", to: "11-30" } },
			{ show: "leaves", amount: 0.35, from: "09-01", to: "11-30", south: { from: "03-01", to: "05-31" } }
		]
	},

	// A background and an overlay that belong together, to choose both at once
	scenes: {
		christmas: { background: { show: "hills" }, overlay: { show: "snow" } },
		winter: { background: { show: "lake" }, overlay: { show: "snow", amount: 0.6 } },
		spring: { background: { show: "spring" }, overlay: { show: "petals", amount: 0.35 } },
		summer: { background: { show: "summer" }, overlay: { show: "none" } },
		autumn: { background: { show: "autumn" }, overlay: { show: "leaves", amount: 0.35 } },
		none: { background: { show: "none" }, overlay: { show: "none" } }
	},
	// The overlay for the setting "weather", by the name of the picture that the weather module shows, such as "day-rain". Each
	// provider has its own selection of them. The first line that fits is used, and for all other weather it is dry. also: a second kind, together with the first
	weatherOverlays: [
		{ names: /sandstorm/, show: "none" },
		{ names: /sleet-storm/, show: "raindrops" },	// a thunderstorm with hail, often in summer
		{ names: /sleet|rain-mix/, show: "snow", amount: 0.5, also: { show: "raindrops", amount: 0.4 } },
		{ names: /snow/, show: "snow" },	// how much: see heavySnow
		{ names: /sprinkle|drizzle/, show: "raindrops", amount: 0.4 },
		{ names: /shower/, show: "raindrops", amount: 0.7 },
		{ names: /rain|storm|hail/, show: "raindrops" }
	],
	// Light, normal and heavy snow, by the precipitation in mm of water. Only of the providers that give it for about one hour: others
	// count the whole day, or the thickness of the snow. Their names don't say how heavy it is either, so there it is normal.
	// names: the one that a provider only uses for heavy snow. Open-Meteo's amount is of the hour before, so it is still 0 when the snow begins
	heavySnow: { providers: ["openmeteo", "openweathermap", "smhi", "yr"], names: { openmeteo: "snow" }, steps: [{ below: 0.5, amount: 0.4 }, { below: 2, amount: 1 }, { below: Infinity, amount: 1.6 }] },
	weatherHours: 3,	// after this time without news the weather isn't known any more
	places: { fullscreen_below: ["background"], fullscreen_above: ["border", "overlay"] },	// the last one is in front
	// The light quality. Without graphics acceleration every see-through canvas over the whole screen costs a lot, so the
	// border and the overlay share one there: the layer "front". The snow is slower, because that hides the lower speed
	light: { maxFps: 15, snowflakes: 0.6, speed: 0.6, renderScale: 1 },
	photoBrightness: 0.6,	// of your own photos, unless their line has another one. Text is hard to read on a bright photo
	isLight: false,
	parts: [],	// the one or two copies of the module on this page
	settings: null,
	clock: null,
	chooser: null,
	images: null,	// your own pictures
	overrides: { background: null, overlay: null },	// set by a notification
	weather: null,	// the last news of the weather module: { type, water, isHeavy, time }. water: in mm, or null when it can't be used
	page: null,	// the page that MMM-pages shows now, from 1. null: not known
	usesPages: false,	// does a setting depend on the page?
	timers: {},
	lastVisit: null,

	// The settings of both copies together, with mistakes replaced by the defaults
	readSettings () {
		const { defaults, scenes } = this;
		const settings = Object.assign({}, defaults, ...this.parts.map((part) => part.config));
		const check = (name, isGood, hint) => {
			if (isGood(settings[name])) return;
			Log.error(`[MMM-Ambience] Can't use ${name}: ${JSON.stringify(settings[name])}. Use ${hint}.`);
			settings[name] = defaults[name];
		};
		check("backgrounds", Array.isArray, "a list, such as [{ show: \"custom/summer.jpg\", from: \"07-01\", to: \"07-31\" }]");
		check("overlays", Array.isArray, "a list, such as [{ show: \"confetti\", from: \"12-31\", to: \"01-01\" }]");
		for (const name of ["backgrounds", "overlays"]) settings[name] = settings[name].filter((line, i) => {
			const problem = name === "overlays" ? this.overlayProblem(line) : this.backgroundProblem(line);
			if (problem) Log.error(`[MMM-Ambience] Skipped number ${i + 1} of ${name}: ${problem}.`);
			return !problem;
		});
		check("pages", (value) => typeof value === "object" && value !== null && !Array.isArray(value), "pages with their layers, such as { 4: [\"border\"], 5: [] }");
		settings.pages = Object.fromEntries(Object.entries(settings.pages).filter(([page, layers]) => {
			const problem = this.pageProblem(page, layers);
			if (problem) Log.error(`[MMM-Ambience] Skipped page ${page} of pages: ${problem}.`);
			return !problem;
		}));
		const between = (low, high) => (value) => this.isBetween(value, low, high);
		check("scene", (value) => value === "auto" || Object.hasOwn(scenes, value), `one of: auto, ${Object.keys(scenes).join(", ")}`);
		check("weather", (value) => typeof value === "boolean" || this.isPageList(value), "true, false, or a list of pages, such as [1, 3]");
		check("light", (value) => ["auto", "day", "dusk", "night"].includes(value), "one of: auto, day, dusk, night");
		check("quality", (value) => ["auto", "full", "light"].includes(value), "one of: auto, full, light");
		check("display", (value) => ["mirror", "screen"].includes(value), "\"mirror\" or \"screen\"");
		check("layers", (value) => Array.isArray(value) && value.every((layer) => defaults.layers.includes(layer)), `a list of: ${defaults.layers.join(", ")}`);
		check("backgroundBrightness", between(0, 1), "a number from 0 to 1");
		check("borderBrightness", between(0, 1), "a number from 0 to 1");
		check("snowflakes", between(0, 1000), "a number from 0 to 1000");
		check("visitorMinutes", between(0, 1440), "a number of minutes, up to 1440");
		check("renderScale", between(0.25, 1), "a number from 0.25 to 1");
		check("maxFps", between(1, 60), "a number from 1 to 60");
		check("fadeTime", between(0, 60000), "a number of milliseconds, up to 60000");
		return settings;
	},

	// What is wrong with this line of the setting "backgrounds"? Returns a text, or null when it is fine
	backgroundProblem (line) {
		const isPhoto = OwnImages.isFile(line?.show), names = [...Object.keys(this.backgrounds), "none"];
		if (isPhoto) {
			const problem = OwnImages.problem(line.show);
			if (problem) return problem;
		} else if (!names.includes(line?.show)) return `show has to be your own file, such as "custom/photo.jpg", or one of: ${names.join(", ")}`;
		const problem = this.lineProblem(line, ["show", "from", "to", "dark", "pages", "brightness", "fit", "position"]);
		if (problem) return problem;
		if (line.brightness !== undefined && !this.isBetween(line.brightness, 0, 1)) return "brightness has to be a number from 0 to 1";
		if (line.fit !== undefined && !isPhoto) return "fit is only for your own file";
		if (line.fit !== undefined && !["cover", "contain"].includes(line.fit)) return "fit has to be \"cover\" or \"contain\"";
		if (line.position !== undefined && !isPhoto) return "position is only for your own file";
		if (line.position !== undefined && !["center", "left", "right", "top", "bottom"].includes(line.position)) return "position has to be one of: center, left, right, top, bottom";
		return null;
	},

	// The same for a line of the setting "overlays"
	overlayProblem (line) {
		const names = [...this.overlays, "own", "none"];
		if (!names.includes(line?.show)) return `show has to be one of: ${names.join(", ")}`;
		const problem = this.lineProblem(line, ["show", "amount", "from", "to", "dark", "pages", "items", "count", "size", "move", "turn"]);
		if (problem) return problem;
		if (line.amount !== undefined && !this.isBetween(line.amount, 0, 5)) return "amount has to be a number from 0 to 5";
		if (line.items === undefined) {
			if (line.show === "own") return "\"own\" needs items, such as [\"custom/logo.svg\"]";
			const early = ["count", "size", "move", "turn"].find((key) => line[key] !== undefined);
			return early ? `${early} is only for items` : null;
		}
		if (line.show === "none") return "for only your own items, use show: \"own\"";
		if (!Array.isArray(line.items) || !line.items.length || !line.items.every((item) => typeof item === "string" && item.trim())) return "items has to be a list of files and emojis, such as [\"custom/logo.svg\"]";
		for (const item of line.items) {
			if (OwnImages.isFile(item)) {
				const wrong = OwnImages.problem(item);
				if (wrong) return wrong;
			} else if (item.length > 20) return `"${item}" is too long for an emoji`;	// a family or a flag can be 14 long
		}
		if (line.count !== undefined && !(Number.isInteger(line.count) && this.isBetween(line.count, 0, 200))) return "count has to be a whole number from 0 to 200";
		if (line.size !== undefined && !this.isBetween(line.size, 8, 400)) return "size has to be a number from 8 to 400";
		if (line.move !== undefined && !["fall", "rise"].includes(line.move)) return "move has to be \"fall\" or \"rise\"";
		if (line.turn !== undefined && !["sway", "spin", "none"].includes(line.turn)) return "turn has to be \"sway\", \"spin\" or \"none\"";
		return null;
	},

	isBetween (value, low, high) {
		return typeof value === "number" && value >= low && value <= high;
	},

	// Pages of MMM-pages, such as [1, 3]. The first page is 1
	isPageList (value) {
		return Array.isArray(value) && value.length > 0 && value.every((page) => Number.isInteger(page) && page >= 1);
	},

	// What both kinds of lines have: the dates, "dark", the pages, and no parts with another name
	lineProblem (line, known) {
		const strange = Object.keys(line).find((key) => !known.includes(key));
		if (strange) return `unknown "${strange}", use ${known.join(", ")}`;
		if ((line.from === undefined) !== (line.to === undefined)) return "from and to are needed together";
		if (line.from !== undefined && [line.from, line.to].some((text) => BordersCalendar.parseDay(text, BordersCalendar.sampleYear) === null)) return "can't read from or to, use for example \"12-31\"";
		if (line.dark !== undefined && typeof line.dark !== "boolean") return "dark has to be true or false";
		if (line.pages !== undefined && !this.isPageList(line.pages)) return "pages has to be a list of numbers, such as [1, 3]. The first page is 1";
		return null;
	},

	// What is wrong with this page of the setting "pages"? Returns a text, or null when it is fine
	pageProblem (page, layers) {
		if (!(/^[1-9]\d*$/).test(page)) return "a page is a number, and the first one is 1";
		const names = this.defaults.layers;
		if (!Array.isArray(layers) || !layers.every((layer) => names.includes(layer))) return `it needs a list of: ${names.join(", ")}. Or [] for a black page`;
		return null;
	},

	// Is there a graphics chip that helps? Without one the browser refuses this kind of canvas, or offers a slow imitation
	hasAcceleration () {
		const context = document.createElement("canvas").getContext("webgl", { failIfMajorPerformanceCaveat: true });
		context?.getExtension("WEBGL_lose_context")?.loseContext();	// it was only a question, so give it back
		return Boolean(context);
	},

	// Called by each copy when MagicMirror has put everything on the page. Only the first call does something
	begin () {
		if (this.settings) return;
		this.settings = this.readSettings();
		const { quality } = this.settings;
		this.isLight = quality === "light" || (quality === "auto" && !this.hasAcceleration());
		if (this.isLight && quality === "auto") Log.info("[MMM-Ambience] No graphics acceleration, so this is the light quality. See the README.");
		this.clock = new LayerClock({ maxFps: this.isLight ? Math.min(this.settings.maxFps, this.light.maxFps) : this.settings.maxFps, onError: (name, error) => {
			Log.error(`[MMM-Ambience] The ${name} failed and is switched off until the next change:`, error);
			for (const part of this.parts) name === "visitor" ? part.endVisit() : part.clear(name);
		} });
		this.chooser = new BorderChooser(this.settings, {
			log: { info: (text) => Log.info(`[MMM-Ambience] ${text}`), error: (text) => Log.error(`[MMM-Ambience] ${text}`) },
			units: typeof config === "undefined" ? "metric" : config.units,
			onChange: () => this.refresh()
		});
		this.images = new OwnImages({
			address: (file) => this.parts[0].file(file),
			onChange: () => this.refresh(),
			onError: (file) => Log.error(`[MMM-Ambience] Can't load "${file}", so it is left out. Is it in the module's folder, with exactly this name?`)
		});
		for (const position of Object.keys(this.places)) {
			const count = this.parts.filter((part) => part.data.position === position).length;
			if (count > 1) Log.error(`[MMM-Ambience] The module is in the config ${count} times at ${position}. Keep one.`);
			if (count === 0 && this.places[position].some((layer) => this.settings.layers.includes(layer))) {
				Log.warn(`[MMM-Ambience] No ${this.places[position].join(" and ")}, because the module isn't in the config at ${position}.`);
			}
		}
		if (typeof MM !== "undefined" && MM.getModules().some(({ name }) => name === "MMM-SeasonalBorders") && this.settings.layers.includes("border")) {
			Log.warn("[MMM-Ambience] MMM-SeasonalBorders is on too, so there are two borders. Set disabled: true on it, or leave \"border\" out of layers.");
		}
		if (this.settings.weather && typeof MM !== "undefined" && !MM.getModules().some(({ name }) => (/weather/i).test(name))) {
			Log.warn("[MMM-Ambience] The setting weather needs a weather module in the config, such as MagicMirror's own with type: \"current\". Until then the overlay follows the calendar.");
		}
		const { pages, weather } = this.settings, named = this.namedPages();
		this.usesPages = Object.keys(pages).length > 0 || named.length > 0;
		if (named.length && typeof MM !== "undefined" && !MM.getModules().some(({ name }) => (/pages/i).test(name))) {
			Log.warn(`[MMM-Ambience] The pages in ${Array.isArray(weather) ? "weather, " : ""}backgrounds or overlays need the module MMM-pages. Without it, what is only for some pages doesn't come.`);
		}
		for (const part of this.parts) part.prepare();
		this.refresh();
		setInterval(() => this.refresh(), 60 * 1000);
		window.addEventListener("resize", () => {
			clearTimeout(this.resizeTimer);
			this.resizeTimer = setTimeout(() => { for (const part of this.parts) part.rebuild(); }, 300);
		});
		if (this.settings.speedMeter) this.startMeter();
	},

	// The pages that have something of their own in backgrounds, overlays or weather
	namedPages () {
		const { backgrounds, overlays, weather } = this.settings;
		return [...new Set([...backgrounds, ...overlays].flatMap(({ pages }) => pages ?? []).concat(Array.isArray(weather) ? weather : []))];
	},

	// The line of the schedule for "background" or "overlay" that counts now. A message goes first, then
	// the setting "backgrounds" or "overlays", then the weather, and then the setting "scene".
	// page: null when it isn't known, and then a line for some pages doesn't count
	choose (layer, page = this.page) {
		if (this.overrides[layer]) return this.overrides[layer];
		const date = this.chooser.now();
		const own = this.settings[`${layer}s`].find((line) => (!line.pages || line.pages.includes(page)) && BordersCalendar.fits(line, date) && (!line.dark || this.chooser.light() === "night") && !this.isBroken(line));
		if (own) return own;
		const weather = layer === "overlay" ? this.weatherNow(page) : null;
		if (weather && weather.show !== "none") return weather;
		const line = this.chooseScene(layer, date);
		return weather && line.show === "snow" ? weather : line;	// it is dry, so no snow. Petals and leaves can stay
	},

	// The same, by the setting "scene" or the calendar
	chooseScene (layer, date) {
		if (this.settings.scene !== "auto") return this.scenes[this.settings.scene][layer];
		const seasons = this.chooser.seasons();
		return this.schedules[layer].find((line) => {
			if (line.borders) return line.borders.some((border) => seasons.includes(border));
			return BordersCalendar.fits(this.chooser.isSouth ? line.south : line, date);
		}) ?? { show: "none" };
	},

	// The overlay that shows the weather of this moment, "none" when it is dry, or null when it isn't known or not asked for on this page
	weatherNow (page) {
		const { weather } = this.settings, isAsked = Array.isArray(weather) ? weather.includes(page) : weather;
		if (!isAsked || !this.weather || performance.now() - this.weather.time > this.weatherHours * 3600 * 1000) return null;
		const { type, water, isHeavy } = this.weather, line = this.weatherOverlays.find(({ names }) => names.test(type)) ?? { show: "none" };
		if (isHeavy) return { ...line, amount: this.heavySnow.steps.at(-1).amount };
		if (line.show !== "snow" || line.also || water === null) return line;
		return { ...line, amount: this.heavySnow.steps.find(({ below }) => water < below).amount };
	},

	// The files that a line needs
	filesOf (line) {
		return [line.show, ...(line.items ?? [])].filter((name) => OwnImages.isFile(name));
	},

	// Is there nothing left to show, because the files can't be loaded? Then the next line counts
	isBroken ({ show, items }) {
		return show === "own" ? items.every((item) => this.images.hasFailed(item)) : this.images.hasFailed(show);
	},

	// The items of a line that go along with the overlay, without the files that can't be loaded
	ownItems ({ items = [], count = 25, size, move, turn }) {
		const names = items.filter((item) => !this.images.hasFailed(item));
		if (!names.length) return null;
		return { key: JSON.stringify([names, count, size, move, turn]), items: names.map((name) => OwnImages.isFile(name) ? this.images.get(name) : name), count, size, move, turn };
	},

	// The border for this moment. In front of a background that has a day, fireflies wait for the dusk
	chooseBorder (background) {
		const border = this.chooser.wanted();
		const isByCalendar = !border.isChosen && !border.isDemo && !this.settings.border;
		if (border.border !== "fireflies" || !isByCalendar || !background?.hasLight || this.chooser.light() !== "day") return border;
		const seasons = this.chooser.seasons();
		return { ...border, border: seasons[seasons.indexOf("fireflies") + 1] ?? "none" };	// the next line of the calendar
	},

	// Look at the calendar, and change the layers that have to change
	refresh () {
		if (!this.chooser) return;	// the chooser itself is still starting
		const line = this.choose("background"), overlay = this.choose("overlay"), { show } = line;
		const isOn = (...names) => this.parts.some((part) => names.some((name) => part.layers[name]));
		const files = { background: isOn("background") ? this.filesOf(line) : [], overlay: isOn("overlay", "front") ? this.filesOf(overlay) : [] };
		// Also those of the other pages, or they would be loaded again at every page change. null: a page without something of its own
		const others = [null, ...this.namedPages()].flatMap((page) => Object.keys(files).filter((name) => name === "background" ? isOn(name) : isOn(name, "front")).flatMap((name) => this.filesOf(this.choose(name, page))));
		this.images.need([...new Set([...Object.values(files).flat(), ...others])]);
		// A layer that still needs a file stays as it is. This function is called again when the file is there
		const waiting = Object.keys(files).filter((name) => this.images.isLoading(files[name]));
		if (this.isLight && waiting.includes("overlay")) waiting.push("front");
		const isPhoto = OwnImages.isFile(show), own = this.ownItems(overlay);
		const background = !isOn("background") ? null : isPhoto ? {} : this.backgrounds[show];
		const border = this.chooseBorder(background);
		const shown = this.settings.pages[this.page] ?? this.defaults.layers;	// on this page
		// These two have their own sky. In front of a background the starry one is cut off at the skyline, and both lose their moon
		const skyline = background && shown.includes("background") && { stars: background.skyline?.[this.settings.display], fireflies: 1 }[border.border] || null;
		const light = !background?.hasLight ? undefined : this.settings.light === "auto" ? this.chooser.light() : this.settings.light;
		const wanted = {
			background: background && {
				key: [show, light, line.brightness, line.fit, line.position].join("|"), name: show, light, fit: line.fit, position: line.position,
				photo: isPhoto ? this.images.get(show) : null, brightness: line.brightness ?? (isPhoto ? this.photoBrightness : 1)
			},
			overlay: overlay.show !== "none" && { key: [overlay.show, overlay.amount, own?.key, overlay.also?.show].join("|"), name: overlay.show, amount: overlay.amount ?? 1, own, also: overlay.also },
			border: border.border !== "none" && { key: `${this.chooser.key(border)}|${skyline}`, name: border.border, border, skyline }
		};
		if (this.isLight) {
			const { border: one, overlay: two } = Object.fromEntries(["border", "overlay"].map((name) => [name, this.settings.layers.includes(name) && shown.includes(name) && wanted[name]]));
			wanted.front = (one || two) && { ...one, key: `${one && one.key}|${two && two.key}`, name: one ? one.name : "none", overlay: two };
		}
		const hasFront = shown.includes("border") || shown.includes("overlay");
		for (const part of this.parts) part.changeLayers(wanted, hasFront ? [...shown, "front"] : shown, waiting);
		this.sendVisitor();
	},

	// Is it time for a visitor? Looked at every minute, and shortly after the background appears
	sendVisitor () {
		const visitor = this.backgrounds[this.choose("background").show]?.visitor, { visitorMinutes } = this.settings;
		if (!visitor || !visitorMinutes || !BordersCalendar.fits(visitor, this.chooser.now())) return;
		// 5 seconds of slack, because the timer isn't exact
		if (this.lastVisit !== null && performance.now() - this.lastVisit < visitorMinutes * 60000 - 5000) return;
		if (this.parts.some((part) => part.startVisit(visitor.name))) this.lastVisit = performance.now();
	},

	// MMM-pages counts from 0. Its first message can come before this module has started, so then it is only remembered
	turnTo (index) {
		if (!Number.isInteger(index) || index < 0 || this.page === index + 1) return;
		this.page = index + 1;
		if (this.usesPages) this.refresh();
	},

	// The weather module sends this every 10 minutes or so, and perhaps before this module has started. Its entries for the
	// hours and the days send it too, without the current weather
	hearWeather ({ currentWeather, providerName } = {}) {
		if (!currentWeather) return;
		const { weatherType: type, precipitationAmount: amount } = currentWeather;
		const isInch = typeof config !== "undefined" && config.units === "imperial";	// then the weather module has changed it to inches
		const water = this.heavySnow.providers.includes(providerName) && this.isBetween(amount, 0, 1000) ? amount * (isInch ? 25.4 : 1) : null;
		const isHeavy = typeof providerName === "string" && Object.hasOwn(this.heavySnow.names, providerName) && this.heavySnow.names[providerName] === type;
		this.weather = typeof type === "string" && type ? { type, water, isHeavy, time: performance.now() } : null;
		if (this.settings?.weather) this.refresh();
	},

	// Every message reaches both copies. Only the first one passes it on
	receive (notification, payload) {
		const [, what, action] = (/^AMBIENCE_(SCENE|BACKGROUND|OVERLAY)_(SET|RESET)$/).exec(notification) ?? [];
		if (!what) {
			this.chooser.receive(notification, payload);
			return;
		}
		const layers = what === "SCENE" ? ["background", "overlay"] : [what.toLowerCase()];
		if (action === "RESET") {
			for (const layer of layers) this.override(layer, null);
			return;
		}
		const name = payload?.[what.toLowerCase()];
		const names = { SCENE: Object.keys(this.scenes), BACKGROUND: [...Object.keys(this.backgrounds), "none"], OVERLAY: [...this.overlays, "none"] }[what];
		if (!names.includes(name)) {
			Log.warn(`[MMM-Ambience] ${notification} with an unknown ${what.toLowerCase()}: ${name}. Use one of: ${names.join(", ")}`);
			return;
		}
		const amount = parseFloat(payload.amount);	// NaN when it is left out
		const line = { show: name, amount: amount >= 0 && amount <= 5 ? amount : undefined };
		for (const layer of layers) this.override(layer, what === "SCENE" ? this.scenes[name][layer] : line, payload.minutes);
	},

	// Show something else in one layer, for a number of minutes or until the reset. null goes back to the schedule
	override (layer, line, minutes) {
		this.timers[layer]?.cancel();
		this.overrides[layer] = line;
		if (minutes > 0) this.timers[layer] = BorderChooser.later(minutes * 60 * 1000, () => this.override(layer, null));
		this.refresh();
	},

	startMeter () {
		const meter = document.createElement("div");
		meter.className = "ambience-meter";
		document.body.append(meter);
		setInterval(() => {
			const { layers, screen, longest } = this.clock.measure();
			meter.textContent = [this.isLight ? "light" : "full", ...Object.entries(layers).map(([name, { fps, wanted }]) => `${name} ${fps.toFixed(1)}/${wanted.toFixed(0)}`), `screen ${screen.toFixed(1)}`, `longest ${longest.toFixed(0)} ms`].join("  ");
		}, 5000);
	}
};

Module.register("MMM-Ambience", {
	defaults: {},	// see Ambience.defaults. Here they would hide which copy has a setting

	getScripts () {
		return ["borders-calendar.js", "border-chooser.js", "borders-draw.js", "lake-draw.js", "seasons-draw.js", "backgrounds-draw.js", "visitors-draw.js", "overlays-draw.js", "own-images.js", "layer-clock.js"].map((name) => this.file(name));
	},

	getStyles () {
		return [this.file("MMM-Ambience.css")];
	},

	start () {
		this.layers = {};	// for each layer: { box, wanted, painted, painter, timer, isHidden }. painted: the key of what was painted last
		this.paused = false;
		this.visitor = null;	// the canvas of a visitor, while it is on the screen
		if (!Object.hasOwn(Ambience.places, this.data.position)) {
			Log.error(`[MMM-Ambience] Can't be used at position "${this.data.position}". Use fullscreen_below and fullscreen_above.`);
			return;
		}
		Ambience.parts.push(this);
	},

	getDom () {
		// Built once and kept. The layers change inside it, without updateDom()
		if (!this.wrapper) {
			this.wrapper = document.createElement("div");
			this.wrapper.className = "ambience";
		}
		return this.wrapper;
	},

	notificationReceived (notification, payload) {
		if (!Ambience.parts.includes(this)) return;
		if (notification === "WEATHER_UPDATED" && Ambience.parts[0] === this) Ambience.hearWeather(payload ?? {});	// the border hears it below
		if (notification === "DOM_OBJECTS_CREATED") Ambience.begin();
		else if (notification === "NEW_PAGE") Ambience.turnTo(payload);
		else if (Ambience.settings && Ambience.parts[0] === this) Ambience.receive(notification, payload);
	},

	// Make an empty box for each layer. They keep their order, and each of them fades on its own
	prepare () {
		const { layers, fadeTime } = Ambience.settings;
		let names = Ambience.places[this.data.position].filter((name) => layers.includes(name));
		if (Ambience.isLight && names.length && !names.includes("background")) names = ["front"];
		for (const name of names) {
			const box = document.createElement("div");
			box.className = "ambience-layer";
			box.style.transition = `opacity ${fadeTime}ms`;
			this.wrapper.append(box);
			this.layers[name] = { box, wanted: null, painted: null, painter: null, timer: null, isHidden: false };
		}
	},

	// Not called show(): that is MagicMirror's own function, which MMM-pages uses at every page change
	// shown: the layers for this page. The others stay as they are, but hidden. waiting: the ones that need a file first
	changeLayers (wanted, shown, waiting = []) {
		for (const [name, layer] of Object.entries(this.layers)) {
			if (!shown.includes(name)) {
				this.hideLayer(name);
				continue;
			}
			if (waiting.includes(name)) continue;
			const next = wanted[name] || null, wasHidden = layer.isHidden;
			layer.isHidden = false;
			if (wasHidden && (next?.key ?? null) === layer.painted) {
				clearTimeout(layer.timer);
				layer.wanted = next;
				this.reveal(name);
				this.showLabel(name);
				continue;
			}
			if (!wasHidden && next?.key === layer.wanted?.key) {
				layer.wanted = next;
				this.showLabel(name);	// the demo may have started or stopped on this same border
				continue;
			}
			const wasEmpty = wasHidden ? layer.box.style.visibility === "hidden" : !layer.wanted;
			const isNew = next?.name !== layer.wanted?.name;	// and not the same border for another page
			layer.wanted = next;
			if (name === "background" && next && layer.painter && layer.box.style.opacity === "1") {
				this.crossfade();
				continue;
			}
			if (isNew && (name === "border" || name === "front")) Log.info(`[MMM-Ambience] Border: ${next?.name ?? "none"}`);
			layer.box.style.opacity = 0;
			clearTimeout(layer.timer);
			layer.timer = setTimeout(() => this.build(name), wasEmpty ? 50 : Ambience.settings.fadeTime);
		}
	},

	// Hide a layer on this page. What is painted stays, so it is back at once, and frost doesn't have to grow again
	hideLayer (name) {
		const layer = this.layers[name];
		if (layer.isHidden) return;
		layer.isHidden = true;
		layer.box.style.opacity = 0;
		clearTimeout(layer.timer);
		layer.timer = setTimeout(() => {
			layer.box.style.visibility = "hidden";	// less work for the browser than only see-through
			if (Ambience.clock.layers.has(name)) Ambience.clock.remove(name);
			if (name !== "background") return;
			this.endVisit();
			this.setTextColours(false);
		}, Ambience.settings.fadeTime);
	},

	// Show what is painted in a layer, and let it move
	reveal (name) {
		const { box, painter } = this.layers[name];
		if (!painter) return;
		if (name === "background") this.setTextColours(true);
		box.style.visibility = "";
		box.style.opacity = name === "border" ? Ambience.settings.borderBrightness : 1;
		if (!this.paused) Ambience.clock.add(name, ...painter);
	},

	// Paint a layer again, for the size of the window
	build (name) {
		const layer = this.layers[name];
		this.clear(name);
		layer.painted = layer.wanted?.key ?? null;	// also if it fails, or it would fail again at every page change
		if (!layer.wanted) return;
		this.size = { width: window.innerWidth, height: window.innerHeight };
		try {
			layer.painter = this[name](layer.wanted);
		} catch (error) {
			Log.error(`[MMM-Ambience] Can't draw the ${name}:`, error);
			this.clear(name);
			return;
		}
		if (name === "background") setTimeout(() => Ambience.sendVisitor(), Ambience.settings.fadeTime + 5000);
		this.showLabel(name);
		this.reveal(name);
	},

	// From one background to the next, without black in between
	crossfade () {
		const layer = this.layers.background, { fadeTime } = Ambience.settings;
		this.endVisit();
		const old = [...layer.box.children];
		layer.painted = layer.wanted.key;
		try {
			layer.painter = this.background(layer.wanted);
		} catch (error) {
			Log.error("[MMM-Ambience] Can't draw the background:", error);
			this.clear("background");
			return;
		}
		this.setTextColours(true);	// a photo can need other ones than the background before it
		const canvas = layer.box.lastChild, { style } = canvas, { opacity } = style, transition = `opacity ${fadeTime}ms`;
		style.opacity = 0;
		void canvas.offsetWidth;	// asking for it makes the browser note the 0. Otherwise it can start at the end, and there is no fade
		setTimeout(() => {
			Object.assign(style, { transition, opacity });
			// The old one shines through a new one that is dimmed, such as a photo. So it fades out, or the screen would be too bright until it is removed
			if (Number(opacity) < 1) for (const before of old) Object.assign(before.style, { transition, opacity: 0 });
		}, 50);
		setTimeout(() => { for (const before of old) before.remove(); }, fadeTime + 100);
		if (!this.paused) Ambience.clock.add("background", ...layer.painter);
	},

	rebuild () {
		for (const [name, layer] of Object.entries(this.layers)) {
			// A layer that is fading out is painted for the new size at the end of that, and a hidden one when its page comes
			if (layer.isHidden) {
				this.clear(name);
				layer.painted = null;
			} else if (layer.painter) this.build(name);
		}
	},

	// Also called when a layer fails. It stays empty until something else has to be shown
	clear (name) {
		const layer = this.layers[name];
		if (!layer) return;
		if (Ambience.clock.layers.has(name)) Ambience.clock.remove(name);
		if (name === "background") this.endVisit();
		layer.box.replaceChildren();
		layer.painter = null;
		if (name === "background") this.setTextColours(false);
	},

	// Let a visitor cross the background. Returns false if that can't be now
	startVisit (name) {
		const layer = this.layers.background;
		if (!layer?.painter || layer.isHidden || this.paused || this.visitor) return false;
		const { width, height } = this.size;
		const { canvas, fps, draw } = createVisitor(name, width, height, { display: Ambience.settings.display });
		this.visitor = canvas;
		layer.box.append(canvas);
		let begin = null;
		const step = (time) => {
			begin ??= time;
			if (!draw(time - begin)) this.endVisit();
		};
		Ambience.clock.add("visitor", fps, step);
		return true;
	},

	endVisit () {
		if (!this.visitor) return;
		this.visitor.remove();
		this.visitor = null;
		Ambience.clock.remove("visitor");
	},

	// MagicMirror's greys are made for black. On a coloured background they need to be lighter, and always on a photo
	setTextColours (hasBackground) {
		document.body.classList.toggle("ambience-screen", hasBackground && (Ambience.settings.display === "screen" || Boolean(this.layers.background.wanted?.photo)));
	},

	// The name of the border, only in the demo
	showLabel (name) {
		const { box, wanted, painter } = this.layers[name];
		if (!painter || !wanted?.border) return;	// only the border has a name
		const text = Ambience.chooser.label(wanted.border);
		let label = box.querySelector(".ambience-label");
		if (!text) {
			label?.remove();
			return;
		}
		if (!label) {
			label = document.createElement("div");
			label.className = "ambience-label";
			box.append(label);
		}
		label.textContent = text;
	},

	newLayerCanvas (name, scale) {
		const { width, height } = this.size;
		const canvas = Object.assign(document.createElement("canvas"), { width: Math.round(width * scale), height: Math.round(height * scale) });
		this.layers[name].box.append(canvas);
		const context = canvas.getContext("2d");
		context.scale(scale, scale);	// from here on everything is in screen pixels
		return context;
	},

	// Each of the next three makes one layer, and returns its speed and the function that draws a picture
	background ({ name, light, photo, fit, position, brightness }) {
		const { width, height } = this.size;
		const context = this.newLayerCanvas("background", 1);
		context.canvas.style.opacity = Ambience.settings.backgroundBrightness * brightness;
		if (photo) {
			drawPhoto(context, photo, width, height, fit, position);
			return [1, () => {}];	// nothing moves
		}
		const painter = createBackground(name, context, width, height, { display: Ambience.settings.display, light, isCalm: Ambience.isLight });
		return [painter.fps, painter.draw];
	},

	overlay (wanted) {
		const { width, height } = this.size;
		const context = this.newLayerCanvas("overlay", Ambience.settings.renderScale);
		const painter = this.overlayPainter(wanted);
		return [painter.fps, (time) => {
			context.clearRect(0, 0, width, height);
			painter.draw(context, time);
		}];
	},

	// An overlay with your own items behind it, or only those. also: a second kind, for sleet. part: how many, as a part of the full quality
	overlayPainter ({ name, amount, own, also }, { part = 1, speed = 1 } = {}) {
		const { width, height } = this.size, painters = [];
		if (own) painters.push(createOwnItems(own.items, width, height, { ...own, count: Math.round(own.count * part), speed }));
		for (const kind of [{ show: name, amount }, also]) {
			if (kind && kind.show !== "own") painters.push(createOverlay(kind.show, width, height, { count: Math.round(Ambience.settings.snowflakes * kind.amount * part), speed }));
		}
		return { fps: Math.max(...painters.map(({ fps }) => fps)), draw: (context, time) => { for (const { draw } of painters) draw(context, time); } };
	},

	// The light quality: the border and the overlay together on one canvas
	front ({ name, border, skyline, overlay }) {
		const { width, height } = this.size, { chooser, settings, light } = Ambience;
		const context = this.newLayerCanvas("front", light.renderScale);
		const falling = overlay ? this.overlayPainter(overlay, { part: light.snowflakes, speed: light.speed }) : null;
		if (!border) return [falling.fps, (time) => { context.clearRect(0, 0, width, height); falling.draw(context, time); }];
		// The part of the border that stands still is not on the page, but copied from here
		const still = newCanvas(width, height).getContext("2d"), painter = createBorder(name, still, width, height, chooser.options(border));
		if (name === "fireflies" && skyline) still.clearRect(width - 82, 0, 82, 80);	// its moon
		else if (skyline) this.fadeBelowSky(still, height * skyline);
		let begin = null;
		return [Math.max(painter.fps, falling ? falling.fps : 0), (time) => {
			begin ??= time;
			context.clearRect(0, 0, width, height);
			context.save();
			if (name === "stars" && skyline) this.clipToSky(context, height * skyline);
			painter.draw(context, time, chooser.state(border, time - begin));
			context.restore();
			context.save();
			context.globalCompositeOperation = "destination-over";	// the part that stands still goes underneath
			context.globalAlpha = still.canvas.style.opacity || 1;	// the weather glow breathes this way
			for (const [x, y, w, h] of this.edges(110)) context.drawImage(still.canvas, x, y, w, h, x, y, w, h);
			if (settings.borderBrightness < 1) {
				context.globalCompositeOperation = "destination-in";	// keeps this much of what is there
				context.globalAlpha = settings.borderBrightness;
				context.fillRect(0, 0, width, height);
			}
			context.restore();
			falling?.draw(context, time);
		}];
	},

	// The strips along the four sides, as [x, y, width, height]. A border draws nothing further from the edge
	edges (band) {
		const { width, height } = this.size;
		return [[0, 0, width, band], [0, height - band, width, band], [0, band, band, height - 2 * band], [width - band, band, band, height - 2 * band]];
	},

	border ({ name, border, skyline }) {
		const { width, height } = this.size, { chooser } = Ambience;
		const still = this.newLayerCanvas("border", 1);
		const context = this.newLayerCanvas("border", Ambience.settings.renderScale);
		const painter = createBorder(name, still, width, height, chooser.options(border));
		if (name === "fireflies" && skyline) still.clearRect(width - 82, 0, 82, 80);	// its moon
		else if (skyline) this.fadeBelowSky(still, height * skyline);
		let begin = null;
		return [painter.fps, (time) => {
			begin ??= time;
			// Wipe everything, also the middle, where a border never draws. A fault in the graphics can make the canvas black,
			// and with only the edges wiped, the middle stayed black: a large box in front of all modules
			context.clearRect(0, 0, width, height);
			context.save();
			if (name === "stars" && skyline) this.clipToSky(context, height * skyline);	// after the wiping, or that would stop at the skyline
			painter.draw(context, time, chooser.state(border, time - begin));
			context.restore();
		}];
	},

	// For the starry border: nothing below the skyline, and without its moon, because many mirrors already show the real one.
	// Done here and not in borders-draw.js, which MMM-SeasonalBorders uses too
	fadeBelowSky (still, bottom) {
		const { width, height } = this.size;
		const fade = still.createLinearGradient(0, bottom * 0.85, 0, bottom);
		fade.addColorStop(0, "rgba(0,0,0,0)");
		fade.addColorStop(1, "#000");
		still.save();
		still.globalCompositeOperation = "destination-out";	// erases instead of painting
		still.fillStyle = fade;
		still.fillRect(0, bottom * 0.85, width, height);
		still.restore();
	},

	clipToSky (moving, bottom) {
		const { width } = this.size;
		moving.beginPath();
		moving.rect(0, 0, width, bottom);
		moving.rect(width - 110, 14, 96, 96);	// the moon with its glow. "evenodd" makes this a hole
		moving.clip("evenodd");
	},

	// MagicMirror calls these when the module is hidden and shown
	suspend () {
		this.paused = true;
		if (!Ambience.clock) return;
		this.endVisit();
		for (const [name, { painter }] of Object.entries(this.layers)) if (painter) Ambience.clock.remove(name);
	},

	resume () {
		this.paused = false;
		if (!Ambience.clock) return;
		for (const [name, { painter, isHidden }] of Object.entries(this.layers)) if (painter && !isHidden) Ambience.clock.add(name, ...painter);
	}
});
