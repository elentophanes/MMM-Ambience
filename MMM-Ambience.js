/* global LayerClock, BordersCalendar, BorderChooser, createBackground, createVisitor, createOverlay, createBorder, MM */
/* MMM-Ambience: a background, an overlay and a border that belong together, and follow the calendar.

   The module is in the config twice: at fullscreen_below for the background, and at fullscreen_above for the overlay and
   the border. The two share their settings and one clock, so everything is drawn at the same moments. */

const Ambience = {
	defaults: {
		scene: "auto",	// "auto" follows the calendar. Or always the same one: "christmas", "winter" or "none"
		light: "auto",	// "auto" follows the sun. Or always "day", "dusk" or "night". Only for scenes that have them
		display: "mirror",	// "mirror": light on black, so a mirror keeps reflecting. "screen": full colour, for a display
		layers: ["background", "overlay", "border"],	// leave one out to turn it off
		backgroundBrightness: 1,	// 0 to 1
		borderBrightness: 1,	// 0 to 1
		snowflakes: 100,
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
	// seasons: the scene comes with these borders of the calendar. It stays when a daily border or the train takes over
	scenes: {
		christmas: {
			background: "hills",
			overlay: "snow",
			skyline: { screen: 0.57, mirror: 0.85 },	// where the sky ends, as a part of the height
			seasons: ["garland", "candles", "xmas", "lights", "newyear"],
			visitor: { name: "sleigh", from: "12-24", to: "12-25" }	// crosses the background now and then
		},
		winter: {
			background: "lake",
			hasLight: true,	// the background has a day, a dusk and a night
			overlay: "snow",
			amount: 0.6,	// less snow than at Christmas
			skyline: { screen: 0.57, mirror: 0.84 },
			seasons: ["frost"]
		},
		none: { seasons: [] }
	},
	places: { fullscreen_below: ["background"], fullscreen_above: ["border", "overlay"] },	// the last one is in front
	parts: [],	// the one or two copies of the module on this page
	settings: null,
	clock: null,
	chooser: null,
	sceneOverride: null,	// set by a notification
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
		const between = (low, high) => (value) => typeof value === "number" && value >= low && value <= high;
		check("scene", (value) => value === "auto" || Object.hasOwn(scenes, value), `one of: auto, ${Object.keys(scenes).join(", ")}`);
		check("light", (value) => ["auto", "day", "dusk", "night"].includes(value), "one of: auto, day, dusk, night");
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

	// Called by each copy when MagicMirror has put everything on the page. Only the first call does something
	begin () {
		if (this.settings) return;
		this.settings = this.readSettings();
		this.clock = new LayerClock({ maxFps: this.settings.maxFps, onError: (name, error) => {
			Log.error(`[MMM-Ambience] The ${name} failed and is switched off until the next change:`, error);
			for (const part of this.parts) name === "visitor" ? part.endVisit() : part.clear(name);
		} });
		this.chooser = new BorderChooser(this.settings, {
			log: { info: (text) => Log.info(`[MMM-Ambience] ${text}`), error: (text) => Log.error(`[MMM-Ambience] ${text}`) },
			units: typeof config === "undefined" ? "metric" : config.units,
			onChange: () => this.refresh()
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
		for (const part of this.parts) part.prepare();
		this.refresh();
		setInterval(() => this.refresh(), 60 * 1000);
		window.addEventListener("resize", () => {
			clearTimeout(this.resizeTimer);
			this.resizeTimer = setTimeout(() => { for (const part of this.parts) part.rebuild(); }, 300);
		});
		if (this.settings.speedMeter) this.startMeter();
	},

	sceneName () {
		if (this.sceneOverride) return this.sceneOverride;
		if (this.settings.scene !== "auto") return this.settings.scene;
		for (const season of this.chooser.seasons()) {
			const found = Object.keys(this.scenes).find((name) => this.scenes[name].seasons.includes(season));
			if (found) return found;
		}
		return "none";
	},

	// Look at the calendar, and change the layers that have to change
	refresh () {
		if (!this.chooser) return;	// the chooser itself is still starting
		const scene = this.scenes[this.sceneName()], border = this.chooser.wanted();
		// The starry border has its own sky. In front of a scene it is cut off at the skyline
		const hasBackground = Boolean(scene.background) && this.parts.some((part) => part.layers.background);
		const skyline = border.border === "stars" && hasBackground ? scene.skyline[this.settings.display] : null;
		const light = !scene.hasLight ? undefined : this.settings.light === "auto" ? this.chooser.light() : this.settings.light;
		const wanted = {
			background: scene.background && { key: `${scene.background}|${light}`, name: scene.background, light },
			overlay: scene.overlay && { key: `${scene.overlay}|${scene.amount}`, name: scene.overlay, amount: scene.amount ?? 1 },
			border: border.border !== "none" && { key: `${this.chooser.key(border)}|${skyline}`, name: border.border, border, skyline }
		};
		for (const part of this.parts) part.changeLayers(wanted);
		this.sendVisitor();
	},

	// Is it time for a visitor? Looked at every minute, and shortly after the background appears
	sendVisitor () {
		const { visitor } = this.scenes[this.sceneName()], { visitorMinutes } = this.settings;
		if (!visitor || !visitorMinutes || !BordersCalendar.fits(visitor, this.chooser.now())) return;
		// 5 seconds of slack, because the timer isn't exact
		if (this.lastVisit !== null && performance.now() - this.lastVisit < visitorMinutes * 60000 - 5000) return;
		if (this.parts.some((part) => part.startVisit(visitor.name))) this.lastVisit = performance.now();
	},

	// Every message reaches both copies. Only the first one passes it on
	receive (notification, payload) {
		if (notification === "AMBIENCE_SCENE_SET") {
			if (!Object.hasOwn(this.scenes, payload?.scene)) {
				Log.warn(`[MMM-Ambience] AMBIENCE_SCENE_SET with an unknown scene: ${payload?.scene}`);
				return;
			}
			this.setScene(payload.scene, payload.minutes);
		} else if (notification === "AMBIENCE_SCENE_RESET") {
			this.setScene(null);
		} else {
			this.chooser.receive(notification, payload);
		}
	},

	setScene (name, minutes) {
		clearTimeout(this.sceneTimer);
		this.sceneOverride = name;
		if (minutes > 0) this.sceneTimer = setTimeout(() => this.setScene(null), minutes * 60 * 1000);
		this.refresh();
	},

	startMeter () {
		const meter = document.createElement("div");
		meter.className = "ambience-meter";
		document.body.append(meter);
		setInterval(() => {
			const { layers, screen, longest } = this.clock.measure();
			meter.textContent = [...Object.entries(layers).map(([name, { fps, wanted }]) => `${name} ${fps.toFixed(1)}/${wanted.toFixed(0)}`), `screen ${screen.toFixed(1)}`, `longest ${longest.toFixed(0)} ms`].join("  ");
		}, 5000);
	}
};

Module.register("MMM-Ambience", {
	defaults: {},	// see Ambience.defaults. Here they would hide which copy has a setting

	getScripts () {
		return ["borders-calendar.js", "border-chooser.js", "borders-draw.js", "lake-draw.js", "backgrounds-draw.js", "visitors-draw.js", "overlays-draw.js", "layer-clock.js"].map((name) => this.file(name));
	},

	getStyles () {
		return [this.file("MMM-Ambience.css")];
	},

	start () {
		this.layers = {};	// for each layer: { box, wanted, painter, timer }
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
		if (notification === "DOM_OBJECTS_CREATED") Ambience.begin();
		else if (Ambience.settings && Ambience.parts[0] === this) Ambience.receive(notification, payload);
	},

	// Make an empty box for each layer. They keep their order, and each of them fades on its own
	prepare () {
		const { layers, fadeTime } = Ambience.settings;
		for (const name of Ambience.places[this.data.position]) {
			if (!layers.includes(name)) continue;
			const box = document.createElement("div");
			box.className = "ambience-layer";
			box.style.transition = `opacity ${fadeTime}ms`;
			this.wrapper.append(box);
			this.layers[name] = { box, wanted: null, painter: null, timer: null };
		}
	},

	// Not called show(): that is MagicMirror's own function, which MMM-pages uses at every page change
	changeLayers (wanted) {
		for (const [name, layer] of Object.entries(this.layers)) {
			const next = wanted[name] || null;
			if (next?.key === layer.wanted?.key) {
				layer.wanted = next;
				this.showLabel(name);	// the demo may have started or stopped on this same border
				continue;
			}
			const wasEmpty = !layer.wanted;
			layer.wanted = next;
			if (name === "background" && next && layer.painter && layer.box.style.opacity === "1") {
				this.crossfade();
				continue;
			}
			if (name === "border") Log.info(`[MMM-Ambience] Border: ${next?.name ?? "none"}`);
			layer.box.style.opacity = 0;
			clearTimeout(layer.timer);
			layer.timer = setTimeout(() => this.build(name), wasEmpty ? 50 : Ambience.settings.fadeTime);
		}
	},

	// Paint a layer again, for the size of the window
	build (name) {
		const layer = this.layers[name];
		this.clear(name);
		if (!layer.wanted) return;
		this.size = { width: window.innerWidth, height: window.innerHeight };
		try {
			layer.painter = this[name](layer.wanted);
		} catch (error) {
			Log.error(`[MMM-Ambience] Can't draw the ${name}:`, error);
			this.clear(name);
			return;
		}
		if (name === "background") {
			this.setTextColours(true);
			setTimeout(() => Ambience.sendVisitor(), Ambience.settings.fadeTime + 5000);
		}
		this.showLabel(name);
		layer.box.style.opacity = name === "border" ? Ambience.settings.borderBrightness : 1;
		if (!this.paused) Ambience.clock.add(name, ...layer.painter);
	},

	// From one background to the next, without black in between
	crossfade () {
		const layer = this.layers.background, { fadeTime, backgroundBrightness } = Ambience.settings;
		this.endVisit();
		const old = [...layer.box.children];
		try {
			layer.painter = this.background(layer.wanted);
		} catch (error) {
			Log.error("[MMM-Ambience] Can't draw the background:", error);
			this.clear("background");
			return;
		}
		const { style } = layer.box.lastChild;
		style.opacity = 0;
		style.transition = `opacity ${fadeTime}ms`;
		setTimeout(() => { style.opacity = backgroundBrightness; }, 50);
		setTimeout(() => { for (const canvas of old) canvas.remove(); }, fadeTime + 100);
		if (!this.paused) Ambience.clock.add("background", ...layer.painter);
	},

	rebuild () {
		for (const name of Object.keys(this.layers)) {
			// A layer that is fading out is painted for the new size at the end of that
			if (this.layers[name].painter) this.build(name);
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
		if (!layer?.painter || this.paused || this.visitor) return false;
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

	// MagicMirror's greys are made for black. On a coloured background they need to be lighter
	setTextColours (hasBackground) {
		document.body.classList.toggle("ambience-screen", hasBackground && Ambience.settings.display === "screen");
	},

	// The name of the border, only in the demo
	showLabel (name) {
		const { box, wanted, painter } = this.layers[name];
		if (name !== "border" || !painter) return;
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
	background ({ name, light }) {
		const { width, height } = this.size;
		const context = this.newLayerCanvas("background", 1);
		context.canvas.style.opacity = Ambience.settings.backgroundBrightness;
		const painter = createBackground(name, context, width, height, { display: Ambience.settings.display, light });
		return [painter.fps, painter.draw];
	},

	overlay ({ name, amount }) {
		const { width, height } = this.size;
		const context = this.newLayerCanvas("overlay", Ambience.settings.renderScale);
		const painter = createOverlay(name, width, height, { count: Math.round(Ambience.settings.snowflakes * amount) });
		return [painter.fps, (time) => {
			context.clearRect(0, 0, width, height);
			painter.draw(context, time);
		}];
	},

	border ({ name, border, skyline }) {
		const { width, height } = this.size, { chooser } = Ambience;
		const still = this.newLayerCanvas("border", 1);
		const context = this.newLayerCanvas("border", Ambience.settings.renderScale);
		const painter = createBorder(name, still, width, height, chooser.options(border));
		if (skyline) this.keepInSky(still, context, height * skyline);
		const band = 110;	// nothing is drawn further from the edge, so only this part needs clearing
		let begin = null;
		return [painter.fps, (time) => {
			begin ??= time;
			context.clearRect(0, 0, width, band);
			context.clearRect(0, height - band, width, band);
			context.clearRect(0, band, band, height - 2 * band);
			context.clearRect(width - band, band, band, height - 2 * band);
			painter.draw(context, time, chooser.state(border, time - begin));
		}];
	},

	// For the starry border: nothing below the skyline, and without its moon, because many mirrors already show the real one.
	// Done here and not in borders-draw.js, which MMM-SeasonalBorders uses too
	keepInSky (still, moving, bottom) {
		const { width, height } = this.size;
		const fade = still.createLinearGradient(0, bottom * 0.85, 0, bottom);
		fade.addColorStop(0, "rgba(0,0,0,0)");
		fade.addColorStop(1, "#000");
		still.save();
		still.globalCompositeOperation = "destination-out";	// erases instead of painting
		still.fillStyle = fade;
		still.fillRect(0, bottom * 0.85, width, height);
		still.restore();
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
		for (const [name, { painter }] of Object.entries(this.layers)) if (painter) Ambience.clock.add(name, ...painter);
	}
});
