/* global LayerClock, createBackground, createOverlay, createBorder, MM */
/* MMM-Ambience: a background, an overlay and a border that belong together.

   The module is in the config twice: at fullscreen_below for the background, and at fullscreen_above for the overlay and
   the border. The two share their settings and one clock, so everything is drawn at the same moments. */

const Ambience = {
	defaults: {
		scene: "christmas",
		display: "mirror",	// "mirror": light on black, so a mirror keeps reflecting. "screen": full colour, for a display
		layers: ["background", "overlay", "border"],	// leave one out to turn it off
		backgroundBrightness: 1,	// 0 to 1
		snowflakes: 100,
		renderScale: 0.75,	// 0.25 to 1, for the moving parts. Lower is lighter but softer
		maxFps: 30,
		fadeTime: 1500,	// ms, when the scene appears
		speedMeter: false	// shows how fast it runs, and writes it to the log every minute
	},
	scenes: {
		christmas: { background: "hills", overlay: "snow", border: "xmas" }
	},
	places: { fullscreen_below: ["background"], fullscreen_above: ["border", "overlay"] },	// the last one is in front
	parts: [],	// the one or two copies of the module on this page
	settings: null,
	clock: null,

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
		check("scene", (value) => Object.hasOwn(scenes, value), `one of: ${Object.keys(scenes).join(", ")}`);
		check("display", (value) => ["mirror", "screen"].includes(value), "\"mirror\" or \"screen\"");
		check("layers", (value) => Array.isArray(value) && value.every((layer) => defaults.layers.includes(layer)), `a list of: ${defaults.layers.join(", ")}`);
		check("backgroundBrightness", between(0, 1), "a number from 0 to 1");
		check("snowflakes", between(0, 1000), "a number from 0 to 1000");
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
			Log.error(`[MMM-Ambience] The ${name} failed and is switched off:`, error);
			for (const part of this.parts) part.hideLayer(name);
		} });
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
		// MagicMirror's greys are made for black. On a coloured background they need to be lighter
		const hasBackground = this.settings.layers.includes("background") && this.parts.some((part) => part.data.position === "fullscreen_below");
		document.body.classList.toggle("ambience-screen", this.settings.display === "screen" && hasBackground);
		if (this.settings.speedMeter) this.startMeter();
	},

	startMeter () {
		const meter = document.createElement("div");
		meter.className = "ambience-meter";
		document.body.append(meter);
		let turn = 0;
		setInterval(() => {
			const { layers, screen, longest } = this.clock.measure();
			const text = [...Object.entries(layers).map(([name, { fps, wanted }]) => `${name} ${fps.toFixed(1)}/${wanted.toFixed(0)}`), `screen ${screen.toFixed(1)}`, `longest ${longest.toFixed(0)} ms`].join("  ");
			meter.textContent = text;
			if (turn++ % 12 === 0) Log.info(`[MMM-Ambience] Per second, now/wanted: ${text}`);
		}, 5000);
	}
};

Module.register("MMM-Ambience", {
	defaults: {},	// see Ambience.defaults. Here they would hide which copy has a setting

	getScripts () {
		return ["borders-draw.js", "backgrounds-draw.js", "overlays-draw.js", "layer-clock.js"].map((name) => this.file(name));
	},

	getStyles () {
		return [this.file("MMM-Ambience.css")];
	},

	start () {
		this.canvases = {};	// for each layer: the canvases that belong to it
		this.painters = {};	// for each layer: [pictures a second, function that draws one]
		this.paused = false;
		if (!Object.hasOwn(Ambience.places, this.data.position)) {
			Log.error(`[MMM-Ambience] Can't be used at position "${this.data.position}". Use fullscreen_below and fullscreen_above.`);
			return;
		}
		Ambience.parts.push(this);
		window.addEventListener("resize", () => {
			clearTimeout(this.resizeTimer);
			this.resizeTimer = setTimeout(() => this.build(), 300);
		});
	},

	getDom () {
		// Built once and kept
		if (!this.wrapper) {
			this.wrapper = document.createElement("div");
			this.wrapper.className = "ambience";
		}
		return this.wrapper;
	},

	notificationReceived (notification) {
		if (notification !== "DOM_OBJECTS_CREATED" || !Ambience.parts.includes(this)) return;
		Ambience.begin();
		this.wrapper.style.transition = `opacity ${Ambience.settings.fadeTime}ms`;
		this.build();
		setTimeout(() => { this.wrapper.style.opacity = 1; }, 50);
	},

	// Paint everything again, for the size of the window
	build () {
		if (!Ambience.settings) return;
		const { scene, layers } = Ambience.settings;
		this.pause();
		this.wrapper.replaceChildren();
		this.canvases = {};
		this.painters = {};
		this.size = { width: window.innerWidth, height: window.innerHeight };
		for (const layer of Ambience.places[this.data.position]) {
			if (!layers.includes(layer)) continue;
			try {
				this.painters[layer] = this[layer](Ambience.scenes[scene][layer]);
			} catch (error) {
				Log.error(`[MMM-Ambience] Can't draw the ${layer}:`, error);
				this.hideLayer(layer);
			}
		}
		this.play();
	},

	newLayerCanvas (layer, scale) {
		const { width, height } = this.size;
		const canvas = Object.assign(document.createElement("canvas"), { width: Math.round(width * scale), height: Math.round(height * scale) });
		(this.canvases[layer] ??= []).push(canvas);
		this.wrapper.append(canvas);
		const context = canvas.getContext("2d");
		context.scale(scale, scale);	// from here on everything is in screen pixels
		return context;
	},

	// Each of the next three makes one layer, and returns its speed and the function that draws a picture
	background (name) {
		const { width, height } = this.size;
		const context = this.newLayerCanvas("background", 1);
		context.canvas.style.opacity = Ambience.settings.backgroundBrightness;
		const painter = createBackground(name, context, width, height, { display: Ambience.settings.display });
		return [painter.fps, painter.draw];
	},

	overlay (name) {
		const { width, height } = this.size;
		const context = this.newLayerCanvas("overlay", Ambience.settings.renderScale);
		const painter = createOverlay(name, width, height, { count: Ambience.settings.snowflakes });
		return [painter.fps, (time) => {
			context.clearRect(0, 0, width, height);
			painter.draw(context, time);
		}];
	},

	border (name) {
		const { width, height } = this.size;
		const still = this.newLayerCanvas("border", 1);
		const context = this.newLayerCanvas("border", Ambience.settings.renderScale);
		const painter = createBorder(name, still, width, height);
		const band = 110;	// nothing is drawn further from the edge, so only this part needs clearing
		return [painter.fps, (time) => {
			context.clearRect(0, 0, width, band);
			context.clearRect(0, height - band, width, band);
			context.clearRect(0, band, band, height - 2 * band);
			context.clearRect(width - band, band, band, height - 2 * band);
			painter.draw(context, time, {});
		}];
	},

	hideLayer (layer) {
		for (const canvas of this.canvases[layer] ?? []) canvas.remove();
		delete this.canvases[layer];
		delete this.painters[layer];
	},

	play () {
		if (this.paused) return;
		for (const [layer, painter] of Object.entries(this.painters)) Ambience.clock.add(layer, ...painter);
	},

	pause () {
		for (const layer of Object.keys(this.painters)) Ambience.clock.remove(layer);
	},

	// MagicMirror calls these when the module is hidden and shown
	suspend () {
		this.paused = true;
		this.pause();
	},

	resume () {
		this.paused = false;
		this.play();
	}
});
