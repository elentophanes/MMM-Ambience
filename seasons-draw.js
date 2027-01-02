/* global TAU, clamp, seeded, newCanvas */
/* The backgrounds "spring", "summer" and "autumn", in the light of the day, the dusk or the night.

   makeSeason(still, W, H, season, { isMirror, light }) works like createBackground() in backgrounds-draw.js, which calls it.
   The land is painted in the colours of the day, each part on a canvas of its own, and that is tinted for the dusk and the night.
   Uses TAU, clamp(), seeded() and newCanvas() from borders-draw.js. */

const SEASON_SKY = {
	spring: { day: ["#28526f", "#457690", "#739ca6", "#a3b8a6"], dusk: ["#1a1f4a", "#483e76", "#97607f", "#d0957e"], night: ["#050a1c", "#0b1b38", "#183853", "#2b5564"] },
	summer: { day: ["#1b4d76", "#35749a", "#6a9fb4", "#a9c0ba"], dusk: ["#14204c", "#454781", "#ab687c", "#e29f68"], night: ["#0a1332", "#182a55", "#334d77", "#6c7489"] },
	autumn: { day: ["#36454f", "#586670", "#80847f", "#a5947a"], dusk: ["#1c1934", "#4d3356", "#8f4a4e", "#c4773f"], night: ["#060814", "#10172b", "#202d43", "#374450"] }
};
const SEASON_TINT = { spring: { dusk: "#b5859a", night: "#36506f" }, summer: { dusk: "#bd8a94", night: "#47608a" }, autumn: { dusk: "#b8808a", night: "#384b68" } };

// Paints the whole picture. isBare: only the land, without a sky and mist. U: the size of one pixel on a screen of 1080 wide.
// Returns the lights that can flicker: [x, y, size, colour, power], and the place of the lighthouse
function paintSeason(page, W, H, U, season, light, isBare) {
	let c = page;
	const rnd = seeded({ spring: 321, summer: 621, autumn: 922 }[season]), isDay = light === "day", isNight = light === "night";
	const between = (a, b) => a + (b - a) * rnd();
	const pick = (list) => list[Math.floor(rnd() * list.length)];
	const gradient = (y0, y1, colours) => {
		const g = c.createLinearGradient(0, y0, 0, y1);
		colours.forEach((colour, i) => g.addColorStop(i / (colours.length - 1), colour));
		return g;
	};
	const glow = (x, y, r, colour, alpha, flat = 1) => {
		c.save(); c.translate(x, y); c.scale(1, flat);
		const g = c.createRadialGradient(0, 0, 0, 0, 0, r);
		g.addColorStop(0, `rgba(${colour},${alpha})`); g.addColorStop(.4, `rgba(${colour},${alpha * .4})`); g.addColorStop(1, `rgba(${colour},0)`);
		c.fillStyle = g; c.fillRect(-r, -r, 2 * r, 2 * r); c.restore();
	};
	const disc = (x, y, r, colour) => { c.fillStyle = colour; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
	const shape = (colour, ...points) => { c.fillStyle = colour; c.beginPath(); for (const [x, y] of points) c.lineTo(x, y); c.closePath(); c.fill(); };
	const line = (width, colour, ...points) => { c.lineWidth = width; c.strokeStyle = colour; c.beginPath(); for (const [x, y] of points) c.lineTo(x, y); c.stroke(); };
	const wave = (base, height, length) => {
		const parts = [1, 2.3, 4.1].map((f, i) => ({ f: f * TAU / (length * W), p: rnd() * TAU, a: height * H / (1 + 1.7 * i) }));
		return (x) => base * H + parts.reduce((sum, { f, p, a }) => sum + a * Math.sin(x * f + p), 0);
	};
	const ground = (top, bottom, colours) => {
		c.fillStyle = gradient(Math.min(top(0), top(W / 2), top(W)) - 10 * U, bottom * H, colours);
		c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W + 8; x += 8) c.lineTo(x, top(x)); c.lineTo(W + 8, H); c.fill();
	};
	const lamps = [];		// lights that are switched on after the tint
	let beam = null;

	/* ---------- Plants ---------- */
	// A leafy tree: many round tufts, dark at the bottom right and light at the top left
	function leafy(x, y, size, [dark, middle, bright], { trunk = "#5a4636", width = .36, tufts = 34 } = {}) {
		line(size * .055, trunk, [x, y], [x + size * .01, y - size * .55]);
		line(size * .03, trunk, [x, y - size * .35], [x - size * .16, y - size * .6]); line(size * .03, trunk, [x, y - size * .3], [x + size * .17, y - size * .58]);
		const fine = clamp(size / U / 260);
		const blobs = Array.from({ length: Math.round(tufts * (1 + 3.2 * fine)) }, () => {
			const a = rnd() * TAU, d = Math.sqrt(rnd());
			return [x + Math.cos(a) * d * size * width, y - size * .68 + Math.sin(a) * d * size * .3, size * between(.07, .13) * (1 - .5 * fine)];
		});
		for (const [dx, dy, colour, k] of [[.025, .03, dark, 1.15], [0, 0, middle, .95], [-.03, -.035, bright, .5]]) for (const [bx, by, r] of blobs) disc(bx + dx * size, by + dy * size, r * k, colour);
	}
	function birch(x, y, size, colours) {
		leafy(x, y, size, colours, { trunk: "#d9d6cc", width: .25, tufts: 30 });
		for (let i = 0; i < 7; i++) { const ty = y - size * between(.02, .24); line(size * .009, "#3b3732", [x - size * .024, ty], [x + size * between(-.01, .02), ty + size * .004]); }
	}
	function pine(x, y, size, colour, edge) {
		c.fillStyle = colour; c.fillRect(x - size * .025, y - size * .12, size * .05, size * .14);
		for (let i = 0; i < 5; i++) {
			const top = y - size + i * size * .165, half = size * .4 * (.32 + .17 * i), h = size * .3;
			shape(colour, [x, top], [x + half, top + h], [x, top + h * .85], [x - half, top + h]);
			shape(edge, [x, top], [x + half * .1, top + h * .6], [x - half * .4, top + h * .75], [x - half, top + h]);
		}
	}
	const wood = (count, from, to, small, large, top, plant) => {
		const trees = Array.from({ length: count }, () => ({ x: between(from, to) * W, s: between(small, large) * U }));
		for (const { x, s } of trees.sort((a, b) => a.s - b.s)) plant(x, top(x) + s * .04, s);
	};
	const grass = (count, top, colours, tall) => {
		for (let i = 0; i < count; i++) {
			const x = rnd() * W, near = rnd(), y = top(x) + (H - top(x)) * near, h = tall * (.4 + .8 * near) * U;
			c.strokeStyle = pick(colours); c.lineWidth = (1 + 1.4 * near) * U;
			c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + between(-4, 4) * U, y - h * .6, x + between(-12, 12) * U, y - h); c.stroke();
		}
	};
	const flowers = (count, top, colours, size) => {
		for (let i = 0; i < count; i++) {
			const x = rnd() * W, near = Math.pow(rnd(), .8), y = top(x) + (H - top(x)) * near, r = size * (.35 + .9 * near) * U, colour = pick(colours);
			line(1.3 * U, "#4d7a3e", [x, y], [x, y + 4 * r]);
			for (let k = 0; k < 5; k++) disc(x + Math.cos(k * TAU / 5) * r * .75, y + Math.sin(k * TAU / 5) * r * .6, r * .55, colour);
			disc(x, y, r * .4, "#f0c94e");
		}
	};

	/* ---------- Sky ---------- */
	c.lineCap = c.lineJoin = "round";
	if (!isBare) { c.fillStyle = gradient(0, H * .64, SEASON_SKY[season][light]); c.fillRect(0, 0, W, H); }
	if (!isBare && !isDay) for (let i = 0; i < 240; i++) {
		const y = H * .5 * Math.pow(rnd(), 1.4);
		disc(rnd() * W, y, between(.5, 1.6) * U, `rgba(228,236,255,${between(.25, .9) * (1 - y / (H * .56)) * (isNight ? season === "summer" ? .6 : 1 : .4)})`);
	}
	const sunX = { spring: .7, summer: .36, autumn: .3 }[season] * W, sunColour = { day: "255,240,205", dusk: "255,180,115", night: "150,190,215" }[light];
	if (!isBare) glow(sunX, H * .6, 640 * U, sunColour, { day: .42, dusk: .6, night: season === "summer" ? .28 : .1 }[light], .6);
	if (isDay) for (let i = 0; i < 7; i++) {		// thin clouds
		const x = rnd() * W, y = between(.24, .53) * H;
		for (let k = 0; k < 9; k++) glow(x + between(-150, 150) * U, y + between(-9, 9) * U, between(60, 130) * U, "245,248,248", .09, .22);
	}

	// Paint on a canvas of its own, and give it the light of the moment. Always a new canvas, which doesn't change after it is copied: on a
	// Raspberry Pi 4 with MagicMirror 2.39.0 the copy can come after the next change. With one canvas for all, only the last part was on the page
	const tinted = (paint) => {
		let layer = newCanvas(W, H);
		c = layer.getContext("2d"); c.lineCap = c.lineJoin = "round"; paint();
		if (!isDay) {
			const bright = layer;
			layer = newCanvas(W, H); c = layer.getContext("2d"); c.drawImage(bright, 0, 0);
			c.globalCompositeOperation = "multiply"; c.fillStyle = SEASON_TINT[season][light]; c.fillRect(0, 0, W, H);
			c.globalCompositeOperation = "destination-in"; c.drawImage(bright, 0, 0);
		}
		c = page; c.drawImage(layer, 0, 0);
		return layer;
	};
	const mist = (y0, y1, alpha) => {
		if (isBare) return;
		const colour = { day: { spring: "200,215,200", summer: "205,220,218", autumn: "205,196,178" }, dusk: { spring: "215,150,140", summer: "232,170,130", autumn: "205,130,95" }, night: { spring: "60,100,120", summer: "105,120,150", autumn: "75,95,115" } }[light][season];
		c.fillStyle = gradient(y0 * H, y1 * H, [`rgba(${colour},0)`, `rgba(${colour},${alpha})`, `rgba(${colour},0)`]); c.fillRect(0, y0 * H, W, (y1 - y0) * H);
	};

	/* ---------- Spring: a valley with a stream ---------- */
	function spring() {
		const fresh = ["#4f7a3f", "#76a04e", "#a6c468"], pink = ["#b56f8b", "#dc9db4", "#f6cfda"], white = ["#a8b09c", "#dcdccf", "#f8f4ea"];
		tinted(() => {
			ground(wave(.592, .012, .9), .7, ["#6f9296", "#6b8f84"]);
			ground(wave(.622, .012, 1.2), .74, ["#5f8878", "#58815f"]);
		});
		mist(.57, .68, .4);
		const a = wave(.662, .009, 1.3), b = wave(.725, .010, 1.5), d = wave(.85, .009, 1.4);
		tinted(() => {
			ground(a, .78, ["#6b9455", "#577f49"]);
			for (const [x0, x1, y0, y1, colour] of [[.02, .3, .675, .69, "#87a85c"], [.33, .55, .672, .686, "#b3b566"], [.66, .97, .678, .694, "#7fa35a"]]) shape(colour, [x0 * W, y0 * H + 6 * U], [x1 * W, y0 * H], [(x1 + .04) * W, y1 * H], [(x0 - .03) * W, y1 * H + 8 * U]);		// fields
			wood(30, 0, 1, 26, 52, a, (x, y, s) => leafy(x, y, s, rnd() < .25 ? pink : fresh, { tufts: 14 }));
			ground(b, .92, ["#7aa457", "#5d8846", "#4a7139"]);
			wood(7, 0, .27, 90, 150, b, (x, y, s) => birch(x, y, s, fresh));
			wood(6, .78, 1, 90, 150, b, (x, y, s) => leafy(x, y, s, rnd() < .5 ? white : fresh));
		});
		// The stream, with the colours of the sky
		const middle = (v) => W * (.545 + .075 * Math.sin(v * 10.5 + .5) * (.45 + .6 * v) - .1 * v), half = (v) => (1 + 92 * Math.pow(v, 2.3)) * U, y = (v) => H * (.737 + .265 * Math.pow(v, 1.75)), sky = SEASON_SKY[season][light];
		const bed = (extra) => { c.beginPath(); for (let i = 0; i <= 60; i++) c.lineTo(middle(i / 60) - half(i / 60) - extra * (i / 60), y(i / 60)); for (let i = 60; i >= 0; i--) c.lineTo(middle(i / 60) + half(i / 60) + extra * (i / 60), y(i / 60)); c.closePath(); };
		c.fillStyle = isDay ? "#4c6a3b" : isNight ? "#14243a" : "#4b3f50"; bed(9 * U); c.fill();
		c.fillStyle = gradient(H * .73, H, [sky[3], sky[2], sky[1]]); bed(0); c.fill();
		for (let i = 0; i < 46; i++) { const v = Math.pow(rnd(), .7), x = middle(v) + between(-.75, .75) * half(v), l = (4 + 26 * v) * U; line((.7 + 1.4 * v) * U, `rgba(240,248,250,${isNight ? .14 : .3})`, [x - l, y(v)], [x + l, y(v) + between(-2, 2) * U]); }
		tinted(() => {
			// The wooden bridge
			const v = .46, bx = middle(v), by = y(v), w = half(v) + 62 * U, rise = 26 * U, deck = (u, up) => [bx + u * w, by - rise * (1 - u * u) - up * U];
			const arc = (up, width, colour) => line(width * U, colour, ...Array.from({ length: 25 }, (_, i) => deck(i / 12 - 1, up)));
			arc(-3, 13, "#5d4331"); arc(3, 7, "#8d6a4a");
			for (let i = -3; i <= 3; i++) line(4 * U, "#7b5a40", deck(i / 3, 3), deck(i / 3, 36));
			arc(35, 5, "#a27d59"); arc(20, 3, "#8d6a4a");
			// The big tree in blossom, left of the departures
			leafy(W * .3, H * .845, 270 * U, pink, { tufts: 70, width: .42 });
			for (let i = 0; i < 110; i++) { const a = rnd() * TAU, r = Math.sqrt(rnd()); c.fillStyle = "#f3c5d3"; c.beginPath(); c.ellipse(W * .3 + Math.cos(a) * r * 150 * U, H * .85 + Math.sin(a) * r * 26 * U, 4 * U, 2 * U, rnd() * 3, 0, TAU); c.fill(); }
		});
		tinted(() => {
			const bank = (x) => d(x) + 26 * U + 260 * U * Math.exp(-Math.pow((x - W * .41) / (200 * U), 2));		// leaves the stream open
			ground(bank, 1.02, ["#6d9a4b", "#4e7a39", "#335528"]);
			grass(420, bank, ["#7fae55", "#5f8f42", "#9cc168", "#476f34"], 34);
			flowers(120, bank, ["#f7f7f2", "#f7f7f2", "#8aa6e0", "#f3d65c", "#e7a2bd"], 9);
		});
	}

	/* ---------- Summer: islands in the sea ---------- */
	function summer() {
		const S = H * .642;
		const sea = isDay ? ["#7fa9b3", "#3f7f98", "#235a78", "#1a4662"] : isNight ? ["#5a657f", "#2c4468", "#172b4e", "#0f1e3a"] : ["#d19377", "#8a5f80", "#463f73", "#242a56"];
		tinted(() => {		// islands far away
			for (const [x0, x1, h] of [[-.05, .34, 17], [.5, .72, 11], [.8, 1.06, 20]]) {
				const top = (x) => S - h * U * Math.pow(Math.max(0, Math.sin(Math.PI * clamp((x / W - x0) / (x1 - x0)))), .5);
				c.fillStyle = "#5d7d80"; c.beginPath(); for (let i = 0; i <= 50; i++) { const x = (x0 + (x1 - x0) * i / 50) * W; c.lineTo(x, top(x)); } c.closePath(); c.fill();
				wood(Math.round((x1 - x0) * 75), x0 + .03, x1 - .03, 16, 34, top, (x, y, s) => pine(x, y, s, "#456a68", "#5d8580"));
			}
			// The lighthouse
			const x = W * .19, y = S - 12 * U, h = 92 * U;
			shape("#eee9df", [x - 11 * U, y], [x - 7 * U, y - h], [x + 7 * U, y - h], [x + 11 * U, y]);
			shape("#b2463e", [x - 9.7 * U, y - h * .32], [x - 8.6 * U, y - h * .6], [x + 8.6 * U, y - h * .6], [x + 9.7 * U, y - h * .32]);
			c.fillStyle = "#3b4246"; c.fillRect(x - 10 * U, y - h - 3 * U, 20 * U, 4 * U); c.fillRect(x - 6 * U, y - h - 17 * U, 12 * U, 14 * U);
			shape("#b2463e", [x - 9 * U, y - h - 16 * U], [x, y - h - 27 * U], [x + 9 * U, y - h - 16 * U]);
			lamps.push([x, y - h - 10 * U, 120 * U, "255,232,170", .8]);
			beam = [x, y - h - 10 * U];
		});
		mist(.61, .66, .35);
		c.fillStyle = gradient(S, H, sea); c.fillRect(0, S, W, H - S);
		glow(sunX, S + 20 * U, 420 * U, sunColour, { day: .35, dusk: .55, night: .2 }[light], .3);
		for (let i = 0; i < 330; i++) {		// waves, and the glitter under the sun
			const u = Math.pow(rnd(), 1.5), yy = S + (H * .93 - S) * u, isGlitter = i % 3 === 0;
			const x = isGlitter ? sunX + between(-1, 1) * (24 + 150 * u) * U : rnd() * W, l = (4 + 46 * u) * U * between(.4, 1.2);
			line((.7 + 2 * u) * U, isGlitter ? `rgba(${sunColour},${(isNight ? .25 : .55) * between(.4, 1)})` : `rgba(${isDay ? "225,240,242" : isNight ? "150,175,210" : "245,190,170"},${between(.06, .2)})`, [x - l, yy], [x, yy - 1.5 * u * U], [x + l, yy]);
		}
		// Upside down in the water: fading copies of what stands on it
		const reflect = (foot, h, paint) => {
			const layer = tinted(paint);
			const flipped = newCanvas(W, Math.ceil(h)), f = flipped.getContext("2d");
			f.scale(1, -1); f.drawImage(layer, 0, -foot); f.setTransform(1, 0, 0, 1, 0, 0); f.globalCompositeOperation = "destination-in";
			const g = f.createLinearGradient(0, 0, 0, h); g.addColorStop(0, "rgba(0,0,0,.42)"); g.addColorStop(1, "rgba(0,0,0,0)"); f.fillStyle = g; f.fillRect(0, 0, W, h);
			c.drawImage(flipped, 0, foot);
		};
		reflect(H * .735, 130 * U, () => {		// the sailing boat
			const x = W * .27, y = H * .735, s = 62 * U;
			shape("#6d4c38", [x - s * .8, y - s * .2], [x + s * .95, y - s * .24], [x + s * .6, y], [x - s * .6, y]); line(2 * U, "#e8e2d4", [x - s * .8, y - s * .2], [x + s * .95, y - s * .24]);
			line(3 * U, "#5c4636", [x, y - s * .2], [x, y - s * 2.1]);
			c.fillStyle = "#f2eee4"; c.beginPath(); c.moveTo(x - 3 * U, y - s * 2.05); c.quadraticCurveTo(x - s * .75, y - s * 1, x - s * .75, y - s * .36); c.lineTo(x - 3 * U, y - s * .36); c.fill();
			c.fillStyle = "#dcd8cd"; c.beginPath(); c.moveTo(x + 4 * U, y - s * 1.9); c.quadraticCurveTo(x + s * .55, y - s * .9, x + s * .85, y - s * .34); c.lineTo(x + 4 * U, y - s * .42); c.fill();
		});
		const rock = (cx, y, w, h, dark = "#7d7570", bright = "#a89c92") => {
			c.fillStyle = gradient(y - h, y, [bright, dark]);
			c.beginPath(); c.moveTo(cx - w, y); c.bezierCurveTo(cx - w * .85, y - h * .9, cx - w * .4, y - h * 1.1, cx - w * .05, y - h * .85); c.bezierCurveTo(cx + w * .3, y - h * 1.2, cx + w * .8, y - h * .7, cx + w, y); c.closePath(); c.fill();
		};
		reflect(H * .797, 210 * U, () => {		// an island with a boathouse
			const x = W * .56, y = H * .797, s = 64 * U;
			for (const [dx, k] of [[1.35, 2.7], [2.1, 2.2], [.95, 1.9], [2.7, 1.5]]) pine(x + dx * s, y - s * .25, k * s, "#34584a", "#527a62");
			rock(x + s * 1.3, y, s * 2.9, s * .72);
			leafy(x + s * 3.2, y - s * .1, s * 1.1, ["#416a3a", "#5f8c4a", "#86ab60"], { tufts: 16 });
			const hx = x - s * .7, w = s * .95, h = s * .95, base = y - s * .3;
			for (const dx of [-.9, -.3, .3, .9]) line(5 * U, "#54453a", [hx + dx * w, base], [hx + dx * w, y]);
			c.fillStyle = "#9c3a32"; c.fillRect(hx - w, base - h * .8, 2 * w, h * .82);
			for (let i = 1; i < 12; i++) line(1 * U, "rgba(70,20,18,.45)", [hx - w + i * w / 6, base - h * .8], [hx - w + i * w / 6, base]);
			shape("#9c3a32", [hx - w, base - h * .78], [hx, base - h * 1.5], [hx + w, base - h * .78]);
			line(9 * U, "#4a4645", [hx - w * 1.13, base - h * .7], [hx, base - h * 1.52], [hx + w * 1.13, base - h * .7]);
			c.fillStyle = "#efeae0"; for (const dx of [-1, .93]) c.fillRect(hx + dx * w, base - h * .8, w * .07, h * .82);
			c.fillRect(hx - w * .36, base - h * .66, w * .72, h * .68); c.fillStyle = "#4d6d63"; c.fillRect(hx - w * .3, base - h * .6, w * .6, h * .62); line(3 * U, "#efeae0", [hx, base - h * .6], [hx, base]);
			c.fillStyle = "#efeae0"; c.fillRect(hx - w * .17, base - h * 1.17, w * .34, h * .3); c.fillStyle = isDay ? "#4a6470" : "#e6d2a0"; c.fillRect(hx - w * .12, base - h * 1.12, w * .24, h * .2);
			lamps.push([hx, base - h * 1.02, 90 * U, "255,190,105", .7]);
			c.fillStyle = "#8b7560"; c.fillRect(hx - w * 2.5, base, w * 3.6, 7 * U);		// the jetty
			for (const dx of [-2.4, -1.8, -1.3]) line(5 * U, "#5e4f43", [hx + dx * w, base], [hx + dx * w, y + 4 * U]);
		});
		tinted(() => {		// rocks and grass on this side
			rock(W * .03, H * 1.01, W * .42, H * .115, "#5f5955", "#9b8f86"); rock(W * .98, H * 1.01, W * .36, H * .085, "#58534f", "#958a80"); rock(W * .5, H * 1.02, W * .34, H * .055, "#625b56", "#a0948a");
			for (let i = 0; i < 26; i++) { const x = rnd() * W, y = between(.945, .995) * H; line(1.3 * U, "rgba(60,52,48,.4)", [x, y], [x + between(30, 110) * U, y + between(-9, 9) * U]); }
			const edge = (x) => H * (.985 - .055 * Math.pow(Math.abs(x / W - .5) * 2, 1.6));
			for (let i = 0; i < 230; i++) {
				const side = rnd() < .5, x = (side ? between(-.02, .24) : between(.76, 1.02)) * W, y = edge(x) + between(0, 60) * U, h = between(40, 110) * U;
				c.strokeStyle = pick(["#6f8f4d", "#557540", "#94a85d"]); c.lineWidth = 2 * U; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x, y - h * .6, x + between(-20, 20) * U, y - h); c.stroke();
				if (i % 9 === 0) for (let k = 0; k < 9; k++) { const q = k / 9; for (const dx of [-1, 1]) disc(x + dx * (7 - 5 * q) * U, y - h * (.55 + .6 * q), (5.2 - 3 * q) * U, pick(["#7a68b8", "#9a83d0", "#c78fc0"])); }		// lupins
				if (i % 14 === 5) { for (let k = 0; k < 8; k++) disc(x + Math.cos(k * TAU / 8) * 7 * U, y - h + Math.sin(k * TAU / 8) * 6 * U, 4 * U, "#f6f4ec"); disc(x, y - h, 4 * U, "#efc548"); }
			}
		});
		if (isDay) for (const [x, y, k] of [[.62, .47, 1], [.68, .455, .8], [.57, .492, .7], [.83, .52, .6]]) { c.strokeStyle = "rgba(245,247,247,.85)"; c.lineWidth = 3 * k * U; c.beginPath(); c.moveTo(x * W - 20 * k * U, y * H - 5 * U); c.quadraticCurveTo(x * W - 8 * k * U, y * H - 13 * k * U, x * W, y * H); c.quadraticCurveTo(x * W + 8 * k * U, y * H - 13 * k * U, x * W + 20 * k * U, y * H - 5 * U); c.stroke(); }
	}

	/* ---------- Autumn: a misty forest ---------- */
	function autumn() {
		const golds = [["#8a5a22", "#c78a34", "#e9bd5c"], ["#7d3420", "#b9502b", "#dd7c42"], ["#6e2620", "#a23a2e", "#c95a44"], ["#6d6a2c", "#9c9440", "#c5b95c"]], dark = ["#3d5146", "#587060"];
		const layer = (base, height, length, colours, count, small, large, bottom) => {
			const top = wave(base, height, length);
			tinted(() => { ground(top, bottom, colours); wood(count, -.02, 1.02, small, large, top, (x, y, s) => rnd() < .35 ? pine(x, y, s * 1.15, ...dark) : leafy(x, y, s, pick(golds), { tufts: 13 })); });
		};
		tinted(() => ground(wave(.575, .013, .8), .66, ["#7d7f7c", "#85796a"]));
		mist(.55, .65, .5);
		layer(.612, .010, 1.1, ["#8d7452", "#846443"], 60, 24, 44, .7); mist(.585, .67, .62);
		layer(.655, .009, 1.3, ["#8a673a", "#74502f"], 44, 44, 78, .74); mist(.63, .725, .6);
		const b = wave(.722, .008, 1.5);
		tinted(() => {
			ground(b, .9, ["#a07c42", "#83602f", "#624624"]);
			wood(9, -.02, .3, 110, 190, b, (x, y, s) => rnd() < .3 ? pine(x, y, s * 1.2, ...dark) : leafy(x, y, s, pick(golds)));
			wood(9, .72, 1.02, 110, 190, b, (x, y, s) => rnd() < .3 ? pine(x, y, s * 1.2, ...dark) : leafy(x, y, s, pick(golds)));
		});
		mist(.71, .81, .42);
		tinted(() => {
			// The moose, side view, looking to the left
			const x = W * .5, y = H * .8, s = 60 * U, brown = "#4a3527", grey = "#8d7a68";
			for (const [dx, bend, shade] of [[-.62, -.05, "#3a2a20"], [.78, .06, "#3a2a20"], [-.45, .05, grey], [.95, -.06, grey]]) { line(s * .15, brown, [x + dx * s, y - s * 1.25], [x + (dx + bend) * s, y - s * .72]); line(s * .09, shade, [x + (dx + bend) * s, y - s * .72], [x + (dx + bend * .3) * s, y]); }
			c.fillStyle = brown; c.beginPath(); c.moveTo(x + s * 1.12, y - s * 1.75); c.bezierCurveTo(x + s * .7, y - s * 2, x + s * .1, y - s * 1.9, x - s * .35, y - s * 2.22);
			c.bezierCurveTo(x - s * .7, y - s * 2.3, x - s * .95, y - s * 2.15, x - s * 1.1, y - s * 2.2); c.bezierCurveTo(x - s * 1.4, y - s * 2.3, x - s * 1.55, y - s * 2.05, x - s * 1.85, y - s * 1.78);
			c.bezierCurveTo(x - s * 2, y - s * 1.62, x - s * 1.86, y - s * 1.46, x - s * 1.68, y - s * 1.52); c.bezierCurveTo(x - s * 1.45, y - s * 1.62, x - s * 1.3, y - s * 1.68, x - s * 1.12, y - s * 1.66);
			c.bezierCurveTo(x - s * .95, y - s * 1.4, x - s * .75, y - s * 1.08, x - s * .4, y - s * 1.02); c.bezierCurveTo(x + s * .1, y - s * .95, x + s * .55, y - s * 1, x + s * .8, y - s * 1.05); c.bezierCurveTo(x + s * 1.2, y - s * 1.1, x + s * 1.25, y - s * 1.5, x + s * 1.12, y - s * 1.75); c.fill();
			line(s * .09, brown, [x - s * 1.22, y - s * 1.66], [x - s * 1.18, y - s * 1.4]);		// the beard
			shape(brown, [x - s * 1.02, y - s * 2.16], [x - s * .72, y - s * 2.42], [x - s * .86, y - s * 2.12]);		// ear
			for (const [way, colour] of [[1, "#b39a78"], [-1, "#cdb490"]]) {		// antlers, like open hands
				const ax = x - s * 1.12, ay = y - s * 2.2, k = way * s;
				line(s * .08, colour, [ax, ay], [ax + k * .28, ay - s * .2]);
				shape(colour, [ax + k * .22, ay - s * .12], [ax + k * .7, ay - s * .22], [ax + k * .98, ay - s * .62], [ax + k * .8, ay - s * .5], [ax + k * .78, ay - s * .84], [ax + k * .6, ay - s * .58], [ax + k * .5, ay - s * .9], [ax + k * .4, ay - s * .56], [ax + k * .24, ay - s * .72]);
			}
			disc(x - s * 1.42, y - s * 1.98, s * .035, "#120c08");
		});
		const d = wave(.845, .009, 1.2);
		tinted(() => {
			ground((x) => d(x) + 14 * U, 1.02, ["#8d6a35", "#6b4a26", "#3f2b18"]);
			for (const [x, size, side] of [[.05, 430, 0], [.14, 330, 1], [.95, 440, 0], [.86, 300, 1]]) birch(x * W, d(x * W) + (30 + 26 * (1 - side)) * U, size * U, golds[side ? 0 : 3 * (x > .5)]);
			grass(260, (x) => d(x) + 18 * U, ["#a88a48", "#86692f", "#bfa35c", "#6b5028"], 36);
			for (let i = 0; i < 420; i++) {		// fallen leaves
				const x = rnd() * W, near = rnd(), y = d(x) + 18 * U + (H - d(x)) * near;
				c.fillStyle = pick(["#d9963a", "#b9502b", "#e2b454", "#9c3a2c", "#c97a35"]); c.beginPath(); c.ellipse(x, y, (3 + 6 * near) * U, (1.6 + 3 * near) * U, rnd() * 3, 0, TAU); c.fill();
			}
			for (const [x, y, k] of [[.4, .945, 1], [.435, .955, .7], [.37, .96, .6], [.6, .975, .9], [.63, .968, .55]]) {		// fly agarics
				const mx = x * W, my = y * H, r = 27 * k * U;
				shape("#efe6d6", [mx - r * .24, my], [mx - r * .17, my - r * 1.3], [mx + r * .17, my - r * 1.3], [mx + r * .27, my]);
				c.fillStyle = "#c23a2b"; c.beginPath(); c.moveTo(mx - r, my - r * 1.15); c.bezierCurveTo(mx - r * .9, my - r * 2.3, mx + r * .9, my - r * 2.3, mx + r, my - r * 1.15); c.quadraticCurveTo(mx, my - r * .95, mx - r, my - r * 1.15); c.fill();
				for (const [dx, dy, q] of [[-.5, -1.45, .12], [0, -1.8, .14], [.48, -1.5, .12], [-.12, -1.3, .1], [.25, -1.24, .08]]) disc(mx + dx * r, my + dy * r, q * r, "#f7f0e4");
			}
		});
		if (isBare) return;
		// Cranes on their way south
		c.strokeStyle = isNight ? "rgba(190,205,225,.4)" : "rgba(30,26,34,.7)"; c.lineWidth = 2.4 * U;
		for (let i = -4; i <= 5; i++) { const x = W * .7 + Math.abs(i) * 27 * U, y = H * .475 + i * 15 * U - Math.abs(i) * 5 * U, r = 13 * U; c.beginPath(); c.moveTo(x - r, y - r * (.5 + .4 * (i & 1))); c.quadraticCurveTo(x - r * .3, y - r * .4, x, y); c.quadraticCurveTo(x + r * .4, y - r * .5, x + r, y - r * (.6 + .3 * (i & 1))); c.moveTo(x - r * .9, y + r * .12); c.lineTo(x + r * .4, y); c.stroke(); }
	}

	({ spring, summer, autumn })[season]();
	return { lamps, beam };
}

function makeSeason(still, W, H, season, { isMirror = false, light = "night" } = {}) {
	const c = still, U = Math.min(W, H) / 1080, isDay = light === "day";
	let k = 1, top = 0, found;
	if (isMirror) {
		// The same land in the dark, smaller and along the bottom. On a mirror only the lamps show the time of the day
		const [look, darker] = { spring: ["night", .1], summer: ["night", .8], autumn: ["dusk", .7] }[season];
		k = .6;
		const w = Math.ceil(W / k), h = Math.ceil(H * .7), land = newCanvas(w, h);
		found = paintSeason(land.getContext("2d"), w, h, U, season, look, true);
		top = H - h * k;
		c.fillStyle = "#000"; c.fillRect(0, 0, W, H);
		c.drawImage(land, 0, top, W, h * k);
		const copy = newCanvas(W, H); copy.getContext("2d").drawImage(c.canvas, 0, 0, W, H);
		c.save(); c.globalCompositeOperation = "multiply"; c.globalAlpha = darker; c.drawImage(copy, 0, 0, W, H); c.restore();		// darker, but the light parts less
	} else found = paintSeason(c, W, H, U, season, light, false);

	/* ---------- What moves after dark: some stars, the lamp of the boathouse and the lighthouse ---------- */
	const rnd = seeded(808), between = (a, b) => a + (b - a) * rnd();
	const stars = isDay ? [] : Array.from({ length: isMirror ? 14 : 22 }, () => ({ x: between(.04, .96) * W, y: between(.02, isMirror ? .07 : .36) * H, r: between(1.1, 2) * U, size: 9 * U, colour: "255,255,255", power: .35, v: between(.3, .9), p: rnd() * TAU, low: .28 }));
	const lamps = isDay ? [] : found.lamps.map(([x, y, size, colour, power]) => ({ x: x * k, y: top + y * k, r: 0, size: size * k, colour, power, v: 1.1, p: x, low: .72 }));
	const beam = isDay || !found.beam ? null : { x: found.beam[0] * k, y: top + found.beam[1] * k, reach: 420 * U * k, half: 30 * U * k };
	// Keep what is under each of them, to put it back
	const keep = (x, y, w, h) => {
		const left = Math.floor(x - w) - 1, above = Math.floor(y - h) - 1, kept = newCanvas(Math.ceil(2 * w) + 3, Math.ceil(2 * h) + 3);
		kept.getContext("2d").drawImage(c.canvas, left, above, kept.width, kept.height, 0, 0, kept.width, kept.height);
		return [kept, left, above];
	};
	const boxes = [...stars, ...lamps].map((q) => keep(q.x, q.y, q.size, q.size));
	if (beam) boxes.push(keep(beam.x, beam.y, beam.reach, beam.half));
	return { fps: isDay ? 1 : 3, draw(t) {
		for (const [kept, left, above] of boxes) c.drawImage(kept, left, above);
		for (const q of [...stars, ...lamps]) {
			const a = q.low + (1 - q.low) * (.5 + .5 * Math.sin(t * q.v + q.p));
			const g = c.createRadialGradient(q.x, q.y, 0, q.x, q.y, q.size);
			g.addColorStop(0, `rgba(${q.colour},${a * q.power})`); g.addColorStop(.4, `rgba(${q.colour},${a * q.power * .4})`); g.addColorStop(1, `rgba(${q.colour},0)`);
			c.fillStyle = g; c.fillRect(q.x - q.size, q.y - q.size, 2 * q.size, 2 * q.size);
			if (q.r) { c.fillStyle = `rgba(${q.colour},${a})`; c.beginPath(); c.arc(q.x, q.y, q.r, 0, TAU); c.fill(); }
		}
		if (!beam) return;
		for (const way of [-1, 1]) {		// the light turns: long and weak to the sides, gone when it points away
			const turn = Math.cos(t * .35) * way, x = beam.x + turn * beam.reach, power = Math.abs(turn) * (turn * way > 0 ? .4 : .3);
			if (Math.abs(turn) < .05) continue;
			const g = c.createLinearGradient(beam.x, 0, x, 0); g.addColorStop(0, `rgba(255,238,190,${power})`); g.addColorStop(1, "rgba(255,238,190,0)");
			c.fillStyle = g; c.beginPath(); c.moveTo(beam.x, beam.y - 2 * U * k); c.lineTo(x, beam.y - beam.half); c.lineTo(x, beam.y + beam.half); c.lineTo(beam.x, beam.y + 2 * U * k); c.fill();
		}
	} };
}

// Used by another file on the page. This line is for tools that load the file with require()
if (typeof module !== "undefined") module.exports = makeSeason;
