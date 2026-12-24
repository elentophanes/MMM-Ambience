/* global TAU, seeded, newCanvas */
/* Draws the overlays, in front of the text.

   createOverlay(name, W, H, { count, speed }) returns { fps, draw(c, t) }. t is the time in seconds, and the canvas is empty.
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

	// Petals or leaves that turn while they fall
	function makeFalling(colours, small, large, slowest, fastest) {
		const SIZE = 48;
		const images = colours.map((colour) => {
			const canvas = newCanvas(SIZE, SIZE), c = canvas.getContext("2d"), m = SIZE / 2;
			c.fillStyle = colour; c.beginPath(); c.moveTo(2, m); c.quadraticCurveTo(m, 2, SIZE - 2, m); c.quadraticCurveTo(m, SIZE - 2, 2, m); c.fill();
			c.strokeStyle = "rgba(90,45,25,.3)"; c.lineWidth = 2; c.beginPath(); c.moveTo(5, m); c.lineTo(SIZE - 5, m); c.stroke();
			return canvas;
		});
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

	return {
		snow: makeSnow,
		petals: () => makeFalling(["#f6cfda", "#f3b9cb", "#fbe6ec"], 9, 18, 28, 64),
		leaves: () => makeFalling(["#d9963a", "#b9502b", "#e2b454", "#9c3a2c"], 17, 34, 32, 72)
	}[name]();
}

// Used by another file on the page. This line is for tools that load the file with require()
if (typeof module !== "undefined") module.exports = createOverlay;
