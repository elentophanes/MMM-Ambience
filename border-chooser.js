/* global BordersCalendar */
/* Decides which border to show: by the calendar, a setting, a message from another module, or the demo.
   No drawing and no MagicMirror code here, so it can be tested without a mirror.

   The rules are the same as in MMM-SeasonalBorders 1.3.0, which still has its own copy of them. */
class BorderChooser {
	// log: { info, error }. onChange() is called when it is time to look at wanted() again
	constructor (config, { log = console, units = "metric", onChange = () => {} } = {}) {
		Object.assign(this, { config: { ...config }, log, units, onChange, override: null, demo: null, temperature: null });
		const { schedule, trainDays, lat, lon, border, holidays } = this.config;
		let name = BordersCalendar.calendarName(this.config.calendar, lat);
		if (!Object.hasOwn(BordersCalendar.calendars, name)) {
			log.error(`Unknown calendar "${name}". Use auto, ${Object.keys(BordersCalendar.calendars).join(", ")}.`);
			name = BordersCalendar.calendarName("auto", lat);
		}
		const hasPlace = Number.isFinite(lat) && Number.isFinite(lon);
		const own = [...[holidays ?? []].flat(), ...(schedule ?? [])];	// written by the user, so mistakes are errors
		this.calendar = { lat, lon };
		// Half a year later for the backgrounds and overlays too
		this.isSouth = name.startsWith("southern") || (lat < 0 && !name.startsWith("northern"));
		this.calendar.schedule = [...this.holidayLines(), ...(schedule ?? BordersCalendar.calendars[name])].filter((entry) => {
			if (!own.includes(entry) && entry.dark && !hasPlace) {
				log.info(`No ${entry.border}, because lat and lon are not set.`);
				return false;
			}
			const problem = BordersCalendar.problem(entry, hasPlace);
			if (problem) log.error(`Skipped a line of the schedule: ${problem}.`);
			return !problem;
		});
		this.calendar.daily = this.dailySettings();
		// The dates can be private (birthdays), so they are not written to the log
		this.calendar.trainDays = (trainDays ?? []).map((text) => BordersCalendar.parseTrainDay(text)).filter((day, i) => {
			if (!day) log.error(`Can't read a day and month in trainDays, number ${i + 1}.`);
			return day;
		});
		if (border && !this.isBorder(border)) {
			log.error(`Unknown border "${border}". Use one of: ${BordersCalendar.names.join(", ")}.`);
			this.config.border = null;
		}
		this.growing = {
			frost: this.growSettings("frost", ["once", "regrow", "temperature", "cycle"]),
			spiderweb: this.growSettings("spiderweb", ["once", "regrow", "cycle"]),
			blossom: this.growSettings("blossom", ["once", "regrow", "cycle"], 20)
		};
		this.startDemo(this.config.demo);
	}

	// Call run() after this many milliseconds, however long. A timer of the browser can't hold more than almost 25 days, and
	// ends at once when it gets more, so a longer time goes in parts. Returns { cancel }
	static later (ms, run) {
		let timer;
		const wait = (left) => {
			const part = Math.min(left, 2 ** 31 - 1);
			timer = setTimeout(() => left > part ? wait(left - part) : run(), part);
		};
		wait(ms);
		return { cancel: () => clearTimeout(timer) };
	}

	isBorder (name) {
		return name === "none" || BordersCalendar.names.includes(name);
	}

	// The setting "holidays" as lines of a calendar. A text is a country or a holiday, and anything else is a line already
	holidayLines () {
		const { holidays } = BordersCalendar;
		return [this.config.holidays ?? []].flat().flatMap((item) => {
			if (typeof item !== "string") return [item];
			const country = item.trim().toLowerCase();
			if (Object.hasOwn(holidays, country)) return holidays[country];
			this.log.error(`Unknown holidays "${item}". Use one or more of: ${Object.keys(holidays).join(", ")}.`);
			return [];
		});
	}

	// The settings of a border that grows, with mistakes replaced by the defaults
	growSettings (name, modes, regrowMinutes = 60) {
		const settings = { mode: "regrow", growTime: 50, regrowMinutes, ...this.config[name] };
		if (!modes.includes(settings.mode)) {
			this.log.error(`Unknown ${name} mode "${settings.mode}". Use one of: ${modes.join(", ")}.`);
			settings.mode = "regrow";
		}
		// "||": also when it isn't a number
		settings.growTime = Math.max(5, Number(settings.growTime) || 50);
		settings.regrowMinutes = Math.max(1, Number(settings.regrowMinutes) || regrowMinutes);
		return settings;
	}

	// The settings of the daily borders, with mistakes replaced by the defaults, and the bedtime in minutes after midnight
	dailySettings () {
		const defaults = { during: "seasons", borders: BordersCalendar.daily, bedtime: "22:30" };
		const settings = { ...defaults, ...this.config.daily };
		const ways = ["seasons", "all", "never"];
		if (!ways.includes(settings.during)) {
			this.log.error(`Unknown daily "during": "${settings.during}". Use one of: ${ways.join(", ")}.`);
			settings.during = defaults.during;
		}
		if (!Array.isArray(settings.borders) || settings.borders.some((name) => !BordersCalendar.daily.includes(name))) {
			this.log.error(`daily "borders" must be a list of: ${BordersCalendar.daily.join(", ")}.`);
			settings.borders = defaults.borders;
		}
		const bedtime = BordersCalendar.parseTime(settings.bedtime);
		if (bedtime === null) this.log.error(`Can't read the daily "bedtime": "${settings.bedtime}". Use for example "${defaults.bedtime}".`);
		settings.bedtime = bedtime ?? BordersCalendar.parseTime(defaults.bedtime);
		return settings;
	}

	now () {
		const { testDate } = this.config;
		if (!testDate) return new Date(Date.now());
		return new Date(testDate.includes("T") ? testDate : `${testDate}T12:00`);	// without a time, JavaScript assumes UTC
	}

	// Messages from other modules
	receive (notification, payload) {
		if (notification === "WEATHER_UPDATED") {
			// The hourly and forecast entries send this too, without current weather
			const value = payload?.currentWeather?.temperature;
			if (Number.isFinite(value)) this.temperature = this.units === "imperial" ? (value - 32) * 5 / 9 : value;
		} else if (notification === "SEASONAL_BORDER_SET") {
			if (!this.isBorder(payload?.border)) {
				this.log.error(`SEASONAL_BORDER_SET with an unknown border: ${payload?.border}`);
				return;
			}
			this.override = { border: payload.border, presents: payload.presents, country: payload.country };
			this.overrideTimer?.cancel();
			if (payload.minutes > 0) {
				const length = payload.minutes * 60 * 1000;
				this.overrideTimer = BorderChooser.later(length, () => this.clearOverride());
				// A daily border plays once, spread over these minutes
				if (BordersCalendar.daily.includes(payload.border)) Object.assign(this.override, { start: Date.now(), end: Date.now() + length });
			}
			this.onChange();
		} else if (notification === "SEASONAL_BORDER_RESET") {
			this.startDemo(0);
			this.clearOverride();
		} else if (notification === "SEASONAL_BORDER_DEMO") {
			this.startDemo(payload?.seconds ?? 30);
			this.clearOverride();
		}
	}

	clearOverride () {
		this.overrideTimer?.cancel();
		this.override = null;
		this.onChange();
	}

	// Show every border in turn. 0 stops it
	startDemo (seconds) {
		clearInterval(this.demoTimer);
		this.demo = null;
		if (!(seconds > 0)) return;
		seconds = Math.max(5, seconds);	// at least 5 seconds, to leave time for the fading
		this.demo = { list: BordersCalendar.demoList(), index: 0, seconds };
		this.demoTimer = setInterval(() => {
			this.demo.index = (this.demo.index + 1) % this.demo.list.length;
			this.onChange();
		}, seconds * 1000);
	}

	// The borders of all lines of the calendar that fit now, without birthdays, parts of the day and borders that were
	// chosen by hand. "none" in someone's own calendar ends the list
	seasons (date = this.now()) {
		const { schedule, lat, lon } = this.calendar;
		const borders = schedule.filter((line) => BordersCalendar.fits(line, date) && (!line.dark || BordersCalendar.isDark(date, lat, lon))).map(({ border }) => border);
		const end = borders.indexOf("none");
		return end < 0 ? borders : borders.slice(0, end + 1);
	}

	// "day", "dusk" or "night", by the height of the sun, or by the clock when lat and lon are not set
	light (date = this.now()) {
		const { lat, lon } = this.calendar;
		if (Number.isFinite(lat) && Number.isFinite(lon)) {
			if (BordersCalendar.isDark(date, lat, lon)) return "night";
			return BordersCalendar.sunHeight(date, lat, lon) < 3 ? "dusk" : "day";
		}
		const hour = date.getHours();
		if (hour < 7 || hour >= 18) return "night";
		return hour < 9 || hour >= 16 ? "dusk" : "day";
	}

	// The border for this moment: { border, presents, country, start, end }, and what drawing it needs
	wanted (date = this.now()) {
		const wanted = BordersCalendar.pick(date, this.calendar);
		const isDemo = Boolean(this.demo) && !this.override;
		// A border that is chosen by hand has no start and end, unless it came with a number of minutes. See progress()
		if (this.config.border || this.demo || this.override) {
			delete wanted.start;
			delete wanted.country;
		}
		if (this.config.border) wanted.border = this.config.border;
		if (this.demo) Object.assign(wanted, this.demo.list[this.demo.index]);
		if (this.override) {
			wanted.border = this.override.border;
			wanted.presents = this.override.presents ?? wanted.presents;
			wanted.country = this.override.country;
			wanted.start = this.override.start;
			wanted.end = this.override.end;
		}
		wanted.isChosen = Boolean(this.override);
		wanted.seconds = isDemo ? Math.max(2, this.demo.seconds - 3) : 40;
		wanted.isDemo = isDemo;
		return wanted;
	}

	// Two borders with the same key look the same. Presents only make a difference to the train, and the date to the candles of Advent
	key ({ border, country, start, presents }) {
		return [border, country, start, border === "railway" && Boolean(presents), ...(border === "advent" ? [BordersCalendar.adventCandles(this.now())] : [])].join("|");
	}

	// In the demo: number and name, such as "3/13 railway". Otherwise empty
	label ({ border, country, presents, isDemo }) {
		if (!isDemo) return "";
		return `${this.demo.index + 1}/${this.demo.list.length} ${border}${country ? ` ${country}` : ""}${border === "railway" && presents ? " with presents" : ""}`;
	}

	// The options for createBorder()
	options ({ country, isDemo, seconds }) {
		const options = { country, candles: BordersCalendar.adventCandles(this.now()) };
		for (const [name, settings] of Object.entries(this.growing)) {
			options[name] = { ...settings };
			if (!isDemo) continue;
			// Grow, hold and melt must all fit in one turn
			options[name].growTime = Math.min(settings.growTime, seconds * 0.5);
			options[name].demo = { hold: seconds * 0.15, thaw: Math.min(10, seconds * 0.35) };
		}
		return options;
	}

	// How far a daily border has come, from 0 to 1. By the clock, or in 40 seconds when it was chosen by hand. age: seconds on the screen
	progress ({ start, end, isChosen, seconds }, age) {
		if (start !== undefined) return Math.min(1, Math.max(0, ((isChosen ? Date.now() : this.now()) - start) / (end - start)));
		return Math.min(1, (age % (seconds + 4)) / seconds);	// 4 seconds at the end, and then again
	}

	// What the drawing needs for every picture
	state (shown, age) {
		return {
			temperature: this.temperature,
			presents: shown.presents,
			progress: this.progress(shown, age),
			moon: BordersCalendar.moonPhase(this.now()),
			south: this.config.lat < 0
		};
	}
}

// The tests load this file with require(); on the mirror page there is no "module"
if (typeof module !== "undefined") module.exports = BorderChooser;
