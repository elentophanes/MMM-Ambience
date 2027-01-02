/* config.schema.json describes the settings for editors and other programs. These tests fail when it differs from the module.
   Run them with: node --run test */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const Calendar = globalThis.BordersCalendar = require("./borders-calendar.js");	// border-chooser.js expects it as a global, as in the browser
const BorderChooser = require("./border-chooser.js");
const schema = require("./config.schema.json");

// Load the module without MagicMirror. Its mistakes end up in "errors"
const errors = [];
const context = vm.createContext({ BordersCalendar: Calendar, Module: { register () {} }, Log: { error: (text) => errors.push(text) } });
for (const file of ["own-images.js", "MMM-Ambience.js"]) vm.runInContext(fs.readFileSync(path.join(__dirname, file), "utf8"), context);
const Ambience = vm.runInContext("Ambience", context);
const plain = (value) => JSON.parse(JSON.stringify(value));	// objects from another context are never deepEqual
const { properties, definitions } = schema;
const sorted = (list) => [...list].sort();

test("the same settings, with the same defaults", () => {
	const defaults = Object.fromEntries(Object.entries(properties).map(([name, property]) => [name, property.default]));
	assert.deepEqual(defaults, plain(Ambience.defaults));
});

test("the module accepts the values in the schema, and refuses others", () => {
	const isAccepted = (name, value) => {
		errors.length = 0;
		Ambience.parts = [{ config: { [name]: value } }];
		Ambience.readSettings();
		return errors.length === 0;
	};
	const own = Object.keys(properties).slice(0, Object.keys(properties).indexOf("speedMeter")).filter((name) => !["backgrounds", "overlays", "pages", "weather"].includes(name));	// after it come the settings of the border
	for (const name of own) {
		const { type, minimum, maximum, items } = properties[name], values = type === "boolean" ? [true, false] : properties[name].enum;
		for (const value of values ?? (items ? items.enum.map((item) => [item]) : [minimum, maximum])) assert.ok(isAccepted(name, value), `${name}: ${value}`);
		for (const value of values ? ["wrong"] : items ? [["wrong"]] : [minimum - 0.01, maximum + 0.01]) assert.ok(!isAccepted(name, value), `${name}: ${value}`);
	}
	assert.deepEqual(sorted(properties.scene.enum), sorted(["auto", ...Object.keys(Ambience.scenes)]));
	assert.deepEqual(properties.layers.items.enum, plain(Ambience.defaults.layers));
});

test("the module accepts the overlays in the schema, and refuses others", () => {
	const { properties: line, required, then } = definitions.overlay, { show, amount, dark, items, count, size, move, turn } = line;
	const problem = (value) => Ambience.overlayProblem(value);
	assert.equal(properties.overlays.items.$ref, "#/definitions/overlay");
	assert.deepEqual(required, ["show"]);
	assert.deepEqual(show.enum, [...plain(Ambience.overlays), "own", "none"]);
	for (const name of show.enum.filter((other) => other !== "own")) assert.equal(problem({ show: name, amount: amount.minimum, from: "12-31", to: "easter+1", dark: !dark.default }), null);
	assert.equal(problem({ show: "snow", amount: amount.maximum }), null);
	for (const wrong of [amount.minimum - 0.01, amount.maximum + 0.01]) assert.ok(problem({ show: "snow", amount: wrong }));
	assert.ok(problem({ show: "snow", other: 1 }).includes(Object.keys(line).join(", ")));	// it names all of them

	const own = { show: "own", items: ["custom/logo.svg", "A"] };
	assert.deepEqual(then.required, ["items"]);
	assert.ok(problem({ show: "own" }) && problem({ ...own, show: "none" }));
	for (const name of [...plain(Ambience.overlays), "own"]) assert.equal(problem({ ...own, show: name }), null);
	for (const wrong of [[], "A", [1], [" "], ["A".repeat(items.items.anyOf[1].maxLength + 1)]]) assert.ok(problem({ ...own, items: wrong }), JSON.stringify(wrong));
	for (const [name, { minimum, maximum }] of Object.entries({ count, size })) {
		for (const value of [minimum, maximum]) assert.equal(problem({ ...own, [name]: value }), null);
		for (const value of [minimum - 1, maximum + 1, "1"]) assert.ok(problem({ ...own, [name]: value }), `${name} ${value}`);
	}
	assert.ok(problem({ ...own, count: 1.5 }));
	for (const [name, { enum: values }] of Object.entries({ move, turn })) {
		for (const value of values) assert.equal(problem({ ...own, [name]: value }), null);
		assert.ok(problem({ ...own, [name]: "wrong" }));
	}
	for (const [name, other] of Object.entries(definitions.overlay.dependencies)) assert.ok(problem({ show: "snow", [name]: "12-31" }) && other.length === 1);
});

test("the module accepts the backgrounds in the schema, and refuses others", () => {
	const { properties: line, dependencies } = definitions.background, { show, brightness, fit, position } = line;
	const problem = (value) => Ambience.backgroundProblem(value);
	assert.equal(properties.backgrounds.items.$ref, "#/definitions/background");
	assert.deepEqual(show.anyOf[1].enum, [...Object.keys(Ambience.backgrounds), "none"]);
	for (const name of [...show.anyOf[1].enum, "custom/a.jpg"]) assert.equal(problem({ show: name, brightness: brightness.minimum, from: "12-31", to: "easter+1", dark: true }), null);
	for (const value of fit.enum) assert.equal(problem({ show: "custom/a.jpg", fit: value }), null);
	assert.ok(problem({ show: "custom/a.jpg", fit: "wrong" }) && problem({ show: "hills", fit: "cover" }));
	for (const value of position.enum) assert.equal(problem({ show: "custom/a.jpg", position: value }), null);
	for (const wrong of ["middle", "", null, 0, "constructor"]) assert.ok(problem({ show: "custom/a.jpg", position: wrong }), String(wrong));
	assert.ok(problem({ show: "hills", position: "left" }));
	for (const wrong of [brightness.minimum - 0.01, brightness.maximum + 0.01, "1"]) assert.ok(problem({ show: "hills", brightness: wrong }));
	for (const name of Object.keys(dependencies)) assert.ok(problem({ show: "hills", [name]: "12-31" }));
	assert.ok(problem({ show: "hills", other: 1 }).includes(Object.keys(line).join(", ")));
	for (const wrong of [undefined, null, 1, {}, { show: 1 }, { show: "snow" }, { show: "" }]) assert.ok(problem(wrong), JSON.stringify(wrong));
});

test("only files in the folder custom are allowed, in the schema and in the module", () => {
	const file = new RegExp(definitions.file.pattern), emoji = new RegExp(definitions.overlay.properties.items.items.anyOf[1].pattern);
	const good = ["custom/a.jpg", "custom/A photo.of us.JPEG", "custom/summer/b.png", "custom/50% #1?.webp", "custom/\u00e5.svg", "custom/a.gif", "custom/a.avif", "custom/.a.png"];
	const bad = ["a.jpg", "custom/", "custom/.jpg/", "/custom/a.jpg", "custom/../a.jpg", "custom/./a.jpg", "custom//a.jpg", "custom/a/../../b.jpg", "../custom/a.jpg", "custom\\a.jpg", "custom/..\\a.jpg", "customs/a.jpg", "https://example.com/a.jpg", "//example.com/a.jpg", "data:image/png;base64,AA/A", "custom/a.heic", "custom/a.js", "custom/a.html", "custom/a", "custom/jpg"];
	for (const name of good) assert.deepEqual([file.test(name), Ambience.backgroundProblem({ show: name }), Ambience.overlayProblem({ show: "own", items: [name] })], [true, null, null], name);
	for (const name of bad) assert.ok(!file.test(name) && !emoji.test(name) && Ambience.backgroundProblem({ show: name }) && Ambience.overlayProblem({ show: "own", items: [name] }), name);
	assert.match(Ambience.backgroundProblem({ show: "custom/a.HEIC" }), /JPG/);
	for (const name of ["\u{1f388}", "\u2745", "\u{1f468}\u200d\u{1f469}\u200d\u{1f467}\u200d\u{1f466}", "Hi!"]) assert.ok(emoji.test(name) && !file.test(name) && !Ambience.overlayProblem({ show: "own", items: [name] }), name);
	assert.ok(!emoji.test(" "));
});

test("the module accepts the pages in the schema, and refuses others", () => {
	const { patternProperties, additionalProperties } = properties.pages, [[pattern, { items }]] = Object.entries(patternProperties);
	assert.equal(additionalProperties, false);
	assert.deepEqual(items.enum, plain(Ambience.defaults.layers));
	for (const page of ["1", "12", "0", "-1", "01", "1.5", "first", ""]) assert.equal(new RegExp(pattern).test(page), Ambience.pageProblem(page, items.enum) === null, page);
	assert.equal(Ambience.pageProblem("1", []), null);
	assert.ok(Ambience.pageProblem("1", ["wrong"]));
});

test("the module accepts the lists of pages in the schema, and refuses others", () => {
	const { type, minItems, items } = definitions.pageList, { type: kind, minimum } = items;
	assert.deepEqual([type, minItems, kind, minimum], ["array", 1, "integer", 1]);
	assert.deepEqual(properties.weather.anyOf, [{ type: "boolean" }, { $ref: "#/definitions/pageList" }]);
	for (const name of ["overlay", "background"]) assert.equal(definitions[name].properties.pages.$ref, "#/definitions/pageList");
	const isAccepted = (weather) => {
		errors.length = 0;
		Ambience.parts = [{ config: { weather } }];
		Ambience.readSettings();
		return errors.length === 0;
	};
	for (const value of [true, false, [minimum], [1, 3, 12]]) assert.ok(isAccepted(value), JSON.stringify(value));
	for (const value of ["wrong", 1, null, [], [minimum - 1], [1.5], ["1"]]) assert.ok(!isAccepted(value), JSON.stringify(value));
	for (const [problem, show] of [["overlayProblem", "snow"], ["backgroundProblem", "hills"]]) {
		assert.equal(Ambience[problem]({ show, pages: [minimum, 3] }), null);
		for (const pages of [[], [minimum - 1], [1.5], ["1"], 1, null]) assert.ok(Ambience[problem]({ show, pages }), JSON.stringify(pages));
	}
});

test("the same calendars, borders, countries and moving days", () => {
	assert.deepEqual(sorted(properties.calendar.enum), sorted(["auto", "northern", "southern", ...Object.keys(Calendar.calendars)]));
	assert.deepEqual(definitions.border.enum, [...Calendar.names, "none"]);
	assert.deepEqual(sorted(definitions.holidays.enum), sorted(Object.keys(Calendar.holidays)));
	for (const country of Object.values(Calendar.countries).flat()) assert.ok(definitions.country.enum.includes(country) && definitions.holidays.enum.includes(country), country);
	const day = new RegExp(definitions.day.pattern);
	for (const text of ["12-24", ...Object.keys(Calendar.movingDays), "easter-6", "midsummer+2"]) assert.ok(day.test(text) && Calendar.parseDay(text, 2027), text);
	for (const text of ["13-01", "12-32", "christmas", "1-1"]) assert.ok(!day.test(text) && !Calendar.parseDay(text, 2027), text);
	for (const line of [...Object.values(Calendar.calendars), ...Object.values(Calendar.holidays)].flat()) {
		for (const key of Object.keys(line)) assert.ok(definitions.line.properties[key], key);
		if (line.from) assert.ok(day.test(line.from) && day.test(line.to), line.from);
	}
});

test("the same settings for the borders that grow, and for the daily borders", () => {
	const found = [];
	const chooser = (config) => new BorderChooser({ ...plain(Ambience.defaults), ...config }, { log: { info () {}, error: (text) => found.push(text) } });
	const { growing, calendar } = chooser({});
	const defaults = (name) => Object.fromEntries(Object.entries(properties[name].properties).map(([key, value]) => [key, value.default ?? definitions.growTime.default]));
	for (const name of ["frost", "spiderweb", "blossom"]) {
		assert.deepEqual(defaults(name), growing[name]);
		for (const mode of properties[name].properties.mode.enum) chooser({ [name]: { mode } });
	}
	const { bedtime, ...rest } = defaults("daily");
	assert.deepEqual({ ...rest, bedtime: Calendar.parseTime(bedtime) }, calendar.daily);
	assert.deepEqual(properties.daily.properties.borders.items.enum, Calendar.daily);
	for (const during of properties.daily.properties.during.enum) chooser({ daily: { during } });
	assert.deepEqual(found, []);
});
