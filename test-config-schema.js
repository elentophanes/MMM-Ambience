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
vm.runInContext(fs.readFileSync(path.join(__dirname, "MMM-Ambience.js"), "utf8"), context);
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
	const own = Object.keys(properties).slice(0, Object.keys(properties).indexOf("speedMeter")).filter((name) => !["overlays", "pages"].includes(name));	// after it come the settings of the border
	for (const name of own) {
		const { enum: values, minimum, maximum, items } = properties[name];
		for (const value of values ?? (items ? items.enum.map((item) => [item]) : [minimum, maximum])) assert.ok(isAccepted(name, value), `${name}: ${value}`);
		for (const value of values ? ["wrong"] : items ? [["wrong"]] : [minimum - 0.01, maximum + 0.01]) assert.ok(!isAccepted(name, value), `${name}: ${value}`);
	}
	assert.deepEqual(sorted(properties.scene.enum), sorted(["auto", ...Object.keys(Ambience.scenes)]));
	assert.deepEqual(properties.layers.items.enum, plain(Ambience.defaults.layers));
});

test("the module accepts the overlays in the schema, and refuses others", () => {
	const { properties: line, required } = definitions.overlay, { show, amount, dark } = line;
	const problem = (value) => Ambience.overlayProblem(value);
	assert.equal(properties.overlays.items.$ref, "#/definitions/overlay");
	assert.deepEqual(required, ["show"]);
	assert.deepEqual(show.enum, [...plain(Ambience.overlays), "none"]);
	for (const name of show.enum) assert.equal(problem({ show: name, amount: amount.minimum, from: "12-31", to: "easter+1", dark: !dark.default }), null);
	assert.equal(problem({ show: "snow", amount: amount.maximum }), null);
	for (const wrong of [amount.minimum - 0.01, amount.maximum + 0.01]) assert.ok(problem({ show: "snow", amount: wrong }));
	assert.ok(problem({ show: "snow", other: 1 }).includes(Object.keys(line).join(", ")));	// it names all of them
	for (const [name, other] of Object.entries(definitions.overlay.dependencies)) assert.ok(problem({ show: "snow", [name]: "12-31" }) && other.length === 1);
});

test("the module accepts the pages in the schema, and refuses others", () => {
	const { patternProperties, additionalProperties } = properties.pages, [[pattern, { items }]] = Object.entries(patternProperties);
	assert.equal(additionalProperties, false);
	assert.deepEqual(items.enum, plain(Ambience.defaults.layers));
	for (const page of ["1", "12", "0", "-1", "01", "1.5", "first", ""]) assert.equal(new RegExp(pattern).test(page), Ambience.pageProblem(page, items.enum) === null, page);
	assert.equal(Ambience.pageProblem("1", []), null);
	assert.ok(Ambience.pageProblem("1", ["wrong"]));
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
