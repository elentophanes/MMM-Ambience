/* global TAU, seeded, newCanvas */
/* Draws the overlays, in front of the text.

   createOverlay(name, W, H, { count, speed }) returns { fps, draw(c, t) }. t is the time in seconds, and the canvas is empty.
   count: how much there is, 100 is normal. For snow, petals, leaves, plumblossom and confetti it is the number of pieces.
   speed: 1 is normal. Slower looks smoother with few pictures a second.
   Uses seeded() and newCanvas() from borders-draw.js. */

function createOverlay(name, W, H, { count = 100, speed = 1 } = {}) {
	const rnd = seeded(1225), U = Math.min(W, H) / 1080;
	const between = (a, b) => a + (b - a) * rnd();

	function makeSnow() {
		// Every kind of flake is drawn once, and then only copied
		const SIZE = 48;
		const sprite = (paint) => {
			const canvas = newCanvas(SIZE, SIZE), c = canvas.getContext("2d");
			c.translate(SIZE / 2, SIZE / 2);
			paint(c);
			return canvas;
		};
		const dot = sprite((c) => {
			const g = c.createRadialGradient(0, 0, 0, 0, 0, SIZE / 2);
			g.addColorStop(0, "#fff"); g.addColorStop(.35, "rgba(240,247,255,.85)"); g.addColorStop(1, "rgba(225,238,255,0)");
			c.fillStyle = g; c.fillRect(-SIZE / 2, -SIZE / 2, SIZE, SIZE);
		});
		const crystal = (branches) => sprite((c) => {
			c.strokeStyle = "#e8f2ff"; c.lineWidth = 2.2; c.lineCap = "round";
			for (let i = 0; i < 6; i++) {
				c.rotate(TAU / 6);
				c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -21);
				for (const [at, length] of branches) for (const side of [-1, 1]) { c.moveTo(0, -at); c.lineTo(side * length * .8, -at - length * .6); }
				c.stroke();
			}
		});
		const crystals = [crystal([[8, 6], [14, 6]]), crystal([[11, 9]]), crystal([[6, 4], [11, 6], [16, 4]])];
		const flakes = Array.from({ length: count }, (_, i) => {
			const near = Math.pow(rnd(), 2), isCrystal = i % 6 === 0;		// near: 0 is far away, 1 is close
			return {
				image: isCrystal ? crystals[i % crystals.length] : dot,
				size: (isCrystal ? 14 + 14 * near : 5 + 11 * near) * U,
				alpha: isCrystal ? .75 : .4 + .5 * near,
				speed: (32 + 75 * near) * U * speed, x: rnd() * W, y: rnd() * H,
				sway: between(8, 32) * U, v: between(.3, .9), p: rnd() * TAU, spin: isCrystal ? between(-.5, .5) : 0
			};
		});
		return { fps: 30, draw(c, t) {
			for (const f of flakes) {
				const room = H + 2 * f.size, y = (f.y + f.speed * t) % room - f.size, x = f.x + f.sway * Math.sin(t * f.v + f.p);
				c.globalAlpha = f.alpha;
				if (!f.spin) { c.drawImage(f.image, x - f.size / 2, y - f.size / 2, f.size, f.size); continue; }
				c.save(); c.translate(x, y); c.rotate(t * f.spin);
				c.drawImage(f.image, -f.size / 2, -f.size / 2, f.size, f.size);
				c.restore();
			}
			c.globalAlpha = 1;
		} };
	}

	// One petal or leaf of each colour
	function leafShapes(colours) {
		const SIZE = 48;
		return colours.map((colour) => {
			const canvas = newCanvas(SIZE, SIZE), c = canvas.getContext("2d"), m = SIZE / 2;
			c.fillStyle = colour; c.beginPath(); c.moveTo(2, m); c.quadraticCurveTo(m, 2, SIZE - 2, m); c.quadraticCurveTo(m, SIZE - 2, 2, m); c.fill();
			c.strokeStyle = "rgba(90,45,25,.3)"; c.lineWidth = 2; c.beginPath(); c.moveTo(5, m); c.lineTo(SIZE - 5, m); c.stroke();
			return canvas;
		});
	}

	// Loose round petals of a plum tree, and one whole flower for every three of them. The same colours as in the border for Lunar New Year
	function plumShapes() {
		const shapes = [];
		for (const [petal, heart] of [["#ff9db5", "#d23a63"], ["#f4587c", "#a3123d"], ["#ffd3dd", "#e0668a"], ["#e63a55", "#8d0f2c"]]) {
			const disc = (c, x, y, r, colour) => { c.fillStyle = colour; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
			const flower = stamp(48, (c) => {
				for (let i = 0; i < 5; i++) disc(c, 13.5 * Math.cos(i * TAU / 5), 13.5 * Math.sin(i * TAU / 5), 9.8, petal);
				disc(c, 0, 0, 7, heart);
				for (let i = 0; i < 7; i++) disc(c, 11 * Math.cos(i * TAU / 7), 11 * Math.sin(i * TAU / 7), 1.6, "#ffe08a");
			});
			const loose = stamp(48, (c) => {
				disc(c, 0, 0, 13, petal);
				c.globalAlpha = .45; disc(c, -9, 0, 4, heart);		// where it was attached
			});
			shapes.push(flower, loose, loose, loose);
		}
		return shapes;
	}

	// Pictures that turn while they fall
	function makeFalling(images, small, large, slowest, fastest) {
		const bits = Array.from({ length: count }, (_, i) => ({
			image: images[i % images.length], size: between(small, large) * U, x: rnd() * W, y: rnd() * H, speed: between(slowest, fastest) * U * speed,
			wind: between(8, 20) * U, sway: between(20, 50) * U, v: between(.5, .9), spin: between(.5, 1.1) * (rnd() < .5 ? -1 : 1), p: rnd() * TAU
		}));
		return { fps: 30, draw(c, t) {
			c.globalAlpha = .82;
			for (const b of bits) {
				const edge = b.size + b.sway, x = (b.x + b.wind * t) % (W + 2 * edge) - edge + b.sway * Math.sin(t * b.v + b.p), y = (b.y + b.speed * t) % (H + 2 * b.size) - b.size;
				c.save(); c.translate(x, y); c.rotate(t * b.spin + b.p); c.scale(1, .3 + .6 * Math.abs(Math.sin(t * 1.1 + b.p)));
				c.drawImage(b.image, -b.size / 2, -b.size / 2, b.size, b.size);
				c.restore();
			}
			c.globalAlpha = 1;
		} };
	}

	// A picture of one thing, drawn once and then only copied. paint() gets the middle at 0, 0
	function stamp(size, paint) {
		const canvas = newCanvas(size, size), c = canvas.getContext("2d");
		c.translate(size / 2, size / 2);
		paint(c);
		return canvas;
	}

	// Rockets that burst in the upper half. Never more than three in one second, because flashing light can be harmful to some people
	function makeFireworks() {
		const COLOURS = ["255,196,84", "255,92,84", "104,164,255", "126,232,140", "240,140,255", "244,244,255"], PERIOD = 5, RISE = .9, LIFE = 2.4;
		const slots = Math.min(10, Math.ceil(count * .06)), shots = [], time0 = 100;
		const glows = COLOURS.map((rgb) => stamp(128, (c) => {
			const g = c.createRadialGradient(0, 0, 0, 0, 0, 64);
			g.addColorStop(0, `rgba(${rgb},.8)`); g.addColorStop(.4, `rgba(${rgb},.22)`); g.addColorStop(1, `rgba(${rgb},0)`);
			c.fillStyle = g; c.fillRect(-64, -64, 128, 128);
		}));
		// Every slot fires once in a period, somewhere else each time
		function shot(slot, n) {
			if (shots[slot]?.n === n) return shots[slot];
			const random = seeded((Math.imul(slot + n * slots + 1, 0x9E3779B1) >>> 2) + 1);
			random(); random(); random();
			const kind = ["ball", "ball", "ring", "willow"][Math.floor(random() * 4)], size = (135 + 95 * random()) * U, main = kind === "willow" ? 0 : Math.floor(random() * COLOURS.length);
			const many = kind === "ring" ? 32 : 52, sparks = Array.from({ length: many }, (_, i) => {
				const angle = (i + random() * .5) / many * TAU, far = size * (kind === "ring" ? 1 : Math.sqrt(1 - Math.pow(random() * .97, 2)));
				return { dx: Math.cos(angle) * far, dy: Math.sin(angle) * far * (kind === "ring" ? .55 : 1), life: .7 + .3 * random(), isSecond: i % 3 === 0 };
			});
			return shots[slot] = { n, kind, main, second: kind === "willow" ? 0 : Math.floor(random() * COLOURS.length), sparks, wait: random() * .5 * PERIOD / slots, x: W * (.1 + .8 * random()), y: H * (.08 + .4 * random()) };
		}
		return { fps: 30, draw(c, t) {
			c.save();
			c.globalCompositeOperation = "lighter";
			for (let slot = 0; slot < slots; slot++) {
				const time = t * speed + time0 + slot * PERIOD / slots, n = Math.floor(time / PERIOD), s = shot(slot, n), age = time - n * PERIOD - s.wait - RISE;
				if (age < -RISE || age > LIFE) continue;
				if (age < 0) {		// the rocket on its way up, slower and slower
					const y = s.y + H * .4 * Math.pow(-age / RISE, 1.6);
					c.fillStyle = "#ffd08a";
					for (const [i, alpha] of [.8, .4, .15].entries()) { c.globalAlpha = alpha; c.fillRect(s.x - 1.3 * U, y + i * 26 * U, 2.6 * U, 26 * U); }
					continue;
				}
				const glow = 170 * U, isWillow = s.kind === "willow", fall = (isWillow ? 62 : 26) * U, back = isWillow ? .5 : .3;
				if (age < 1.2) { c.globalAlpha = .7 * Math.exp(-2.4 * age) * (1 - age / 1.2); c.drawImage(glows[s.main], s.x - glow, s.y - glow, 2 * glow, 2 * glow); }
				const at = (q, a) => { const k = 1 - Math.exp(-3.2 * a); return [s.x + q.dx * k, s.y + q.dy * k + fall * a * a]; };
				c.globalAlpha = Math.min(1, 1.6 * (1 - age / LIFE));
				const colours = [s.main, s.second].map((i) => `rgb(${COLOURS[i]})`), wide = (isWillow ? 2.6 : 4) * U;
				for (const [i, q] of s.sparks.entries()) {
					if (age > LIFE * q.life || (age > LIFE * .55 && Math.sin(age * 34 + i * 2.4) < -.2)) continue;	// they sparkle at the end
					const [x0, y0] = at(q, Math.max(0, age - back)), [x, y] = at(q, age);
					c.save(); c.translate(x, y); c.rotate(Math.atan2(y0 - y, x0 - x));	// rectangles, because lines are slow on a Raspberry Pi
					c.fillStyle = colours[q.isSecond ? 1 : 0]; c.fillRect(0, -wide / 2, Math.hypot(x0 - x, y0 - y), wide);
					c.restore();
				}
			}
			c.restore();
		} };
	}

	// Pieces of paper that tumble. The back is darker than the front
	function makeConfetti() {
		const COLOURS = [["#f7c948", "#b98d1f"], ["#ef5d76", "#a93649"], ["#4fb3e8", "#2b769f"], ["#69cf8e", "#3a8a59"], ["#b98af0", "#7c55ad"], ["#f2f4f8", "#a9b0bd"]];
		const pieces = Array.from({ length: count }, (_, i) => ({
			colours: COLOURS[i % COLOURS.length], isRound: i % 5 === 4, w: between(9, 16) * U, h: between(7, 11) * U, x: rnd() * W, y: rnd() * H, speed: between(70, 150) * U * speed,
			sway: between(12, 44) * U, v: between(.6, 1.4), turn: between(2.2, 5) * speed, spin: between(-.9, .9), p: rnd() * TAU
		}));
		return { fps: 30, draw(c, t) {
			c.save();
			c.globalAlpha = .92;
			for (const b of pieces) {
				const fallen = b.y + b.speed * t, room = H + 40 * U, y = fallen % room - 20 * U, face = Math.cos(t * b.turn + b.p);
				// Somewhere else each time it comes from the top
				const x = (b.x + Math.floor(fallen / room) * W * .618) % W + b.sway * Math.sin(t * b.v + b.p);
				c.save(); c.translate(x, y); c.rotate(t * b.spin + b.p); c.scale(1, Math.max(.12, Math.abs(face)));
				c.fillStyle = b.colours[face > 0 ? 0 : 1];
				if (b.isRound) { c.beginPath(); c.arc(0, 0, b.h * .6, 0, TAU); c.fill(); } else c.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
				c.restore();
			}
			c.restore();
		} };
	}

	// Hearts that float up, and fade in at the bottom and out at the top
	function makeHearts() {
		const images = [["#ff9db0", "#e0355a"], ["#ffb8c6", "#f0668a"], ["#ff8a8a", "#c3203f"], ["#ffd3dd", "#f59ab4"]].map(([light, dark]) => stamp(96, (c) => {
			const g = c.createRadialGradient(-16, -20, 4, 0, 0, 56);
			g.addColorStop(0, light); g.addColorStop(1, dark);
			c.fillStyle = g; c.beginPath(); c.moveTo(0, 40);
			c.bezierCurveTo(-28, 18, -43, 3, -43, -15); c.bezierCurveTo(-43, -31, -32, -39, -21, -39); c.bezierCurveTo(-11, -39, -3, -33, 0, -24);
			c.bezierCurveTo(3, -33, 11, -39, 21, -39); c.bezierCurveTo(32, -39, 43, -31, 43, -15); c.bezierCurveTo(43, 3, 28, 18, 0, 40); c.fill();
		}));
		const hearts = Array.from({ length: Math.ceil(count * .3) }, (_, i) => {
			const near = Math.pow(rnd(), 1.6);		// 0 is far away, 1 is close. The places are spread evenly, because so few would bunch up by chance
			return { image: images[i % images.length], size: (17 + 34 * near) * U, alpha: .55 + .4 * near, speed: (34 + 52 * near) * U * speed, x: i * .618 % 1 * W, y: rnd() * H, sway: between(10, 34) * U, v: between(.4, .9), p: rnd() * TAU };
		});
		return { fps: 30, draw(c, t) {
			c.save();
			for (const h of hearts) {
				const risen = h.y + h.speed * t, room = H + 2 * h.size, y = H + h.size - risen % room, swing = Math.sin(t * h.v + h.p);
				const x = (h.x + Math.floor(risen / room) * W * .618) % W + h.sway * swing, size = h.size * (1 + .05 * Math.sin(t * 3 + h.p));
				c.save(); c.globalAlpha = h.alpha * Math.max(0, Math.min(1, (H + h.size - y) / (H * .1), (y + h.size) / (H * .2)));
				c.translate(x, y); c.rotate(.22 * swing); c.drawImage(h.image, -size / 2, -size / 2, size, size); c.restore();
			}
			c.restore();
		} };
	}

	// Falling rain, a little slanted. The drops close by make a ring where they land, near the bottom
	function makeRaindrops() {
		const SLANT = -.09, RING = .45, wide = W - SLANT * H;
		// The slant is in the picture of the drop, because turning every drop costs much more
		const streak = stamp(64, (c) => {
			const g = c.createLinearGradient(0, -32, 0, 32);
			g.addColorStop(0, "rgba(190,215,240,0)"); g.addColorStop(.8, "rgba(200,222,245,.75)"); g.addColorStop(1, "rgba(235,245,255,.95)");
			c.fillStyle = g; c.beginPath(); c.moveTo(20, -32); c.quadraticCurveTo(0, 22, -8, 28); c.quadraticCurveTo(-20, 35, -32, 28); c.quadraticCurveTo(-26, 18, 20, -32); c.fill();
		});
		const ring = stamp(64, (c) => { c.strokeStyle = "#d5e6f8"; c.lineWidth = 3; c.beginPath(); c.ellipse(0, 0, 29, 9, 0, 0, TAU); c.stroke(); });
		const drops = Array.from({ length: Math.ceil(count * 1.6) }, () => {
			const near = Math.pow(rnd(), 1.8), isNear = near > .3, length = (34 + 56 * near) * U, pace = (620 + 520 * near) * U * speed, land = isNear ? H * between(.88, .985) : H + length;
			return { length, pace, land, isNear, width: .148 * length, alpha: .45 + .4 * near, cycle: land / pace + (isNear ? RING : 0), x: rnd() * wide, p: rnd() };
		});
		return { fps: 30, draw(c, t) {
			const rings = [];
			c.save();
			for (const d of drops) {
				const turns = t / d.cycle + d.p, turn = Math.floor(turns), age = (turns - turn) * d.cycle, y = Math.min(d.land, age * d.pace), x = (d.x + turn * wide * .618) % wide + SLANT * y;
				if (d.isNear && y === d.land) { rings.push([x, y, Math.min(1, (age - d.land / d.pace) / RING)]); continue; }
				c.globalAlpha = d.alpha; c.drawImage(streak, x - d.width * .19, y - d.length, d.width, d.length);
			}
			for (const [x, y, u] of rings) { const size = (9 + 53 * u) * U; c.globalAlpha = .75 * (1 - u); c.drawImage(ring, x - size / 2, y - size / 2, size, size); }
			c.restore();
		} };
	}

	return {
		snow: makeSnow,
		petals: () => makeFalling(leafShapes(["#f6cfda", "#f3b9cb", "#fbe6ec"]), 9, 18, 28, 64),
		leaves: () => makeFalling(leafShapes(["#d9963a", "#b9502b", "#e2b454", "#9c3a2c"]), 17, 34, 32, 72),
		plumblossom: () => makeFalling(plumShapes(), 17, 32, 28, 64),
		fireworks: makeFireworks,
		confetti: makeConfetti,
		hearts: makeHearts,
		raindrops: makeRaindrops
	}[name]();
}

// Used by another file on the page. This line is for tools that load the file with require()
if (typeof module !== "undefined") module.exports = createOverlay;
