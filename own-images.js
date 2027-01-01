/* global TAU, seeded, newCanvas */
/* Your own pictures and emojis: which files are allowed, loading them, and drawing them as a background or an overlay.
   Uses seeded() and newCanvas() from borders-draw.js. */

/* Loads the pictures that are needed now, and lets go of the others.
   address(path): where the browser finds the file. onChange(): a file is ready, or failed. onError(file): it can't be loaded */
class OwnImages {
	static folder = "custom";
	static kinds = ["jpg", "jpeg", "png", "webp", "svg", "gif", "avif"];

	constructor ({ address, onChange, onError }) {
		Object.assign(this, { address, onChange, onError, files: new Map() });	// file => { image, state }
	}

	// Anything with a dot or a slash is meant as a file, and the rest is an emoji or a short text
	static isFile (text) {
		return typeof text === "string" && (/[./\\]/).test(text);
	}

	// What is wrong with this name of a file? Returns a text, or null when it is fine.
	// Only files in the module's own folder, so the module never asks another computer for something
	static problem (file) {
		const [folder, ...rest] = file.split("/"), kind = file.split(".").at(-1).toLowerCase();
		const isInside = folder === this.folder && rest.length > 0 && !file.includes("\\") && rest.every((part) => !["", ".", ".."].includes(part));
		if (!isInside) return `"${file}" has to be in the folder "${this.folder}" of the module, such as "${this.folder}/photo.jpg"`;
		if (["heic", "heif"].includes(kind)) return `"${file}" is a kind that the browser can't show. Save it as JPG first`;
		if (!this.kinds.includes(kind)) return `"${file}" has to end in: ${this.kinds.join(", ")}`;
		return null;
	}

	// From now on only these files are needed. One that failed is remembered, or it would be tried again every minute
	need (files) {
		for (const [file, { state }] of this.files) if (state !== "failed" && !files.includes(file)) this.files.delete(file);
		for (const file of files) if (!this.files.has(file)) this.load(file);
	}

	load (file) {
		const entry = { image: new Image(), state: "loading" };
		this.files.set(file, entry);
		const settle = (state) => {
			if (this.files.get(file) !== entry) return;	// not needed any more
			entry.state = state;
			if (state === "failed") this.onError(file);
			this.onChange();
		};
		entry.image.src = this.address(file.split("/").map(encodeURIComponent).join("/"));
		// decode() is ready when the picture can be drawn without a wait
		entry.image.decode().then(() => settle(entry.image.naturalWidth > 0 && entry.image.naturalHeight > 0 ? "ready" : "failed"), () => settle("failed"));
	}

	isLoading (files) {
		return files.some((file) => this.files.get(file)?.state === "loading");
	}

	hasFailed (file) {
		return this.files.get(file)?.state === "failed";
	}

	get (file) {
		return this.files.get(file)?.image;
	}
}

// A photo over the whole screen. fit "cover": fills it, and cuts off what sticks out. "contain": all of it, with black around it.
// position: the side of the photo that stays in sight with "cover", and the side of the screen where it goes with "contain"
function drawPhoto (c, image, W, H, fit, position) {
	const { naturalWidth: w, naturalHeight: h } = image;
	const scale = (fit === "contain" ? Math.min : Math.max)(W / w, H / h);
	const across = { left: 0, right: 1 }[position] ?? .5, down = { top: 0, bottom: 1 }[position] ?? .5;
	c.save();
	c.fillStyle = "#000";
	c.fillRect(0, 0, W, H);
	c.imageSmoothingQuality = "high";
	c.drawImage(image, (W - w * scale) * across, (H - h * scale) * down, w * scale, h * scale);
	c.restore();
}

/* Your own pictures and emojis, that fall or rise. Returns { fps, draw(c, t) }, as createOverlay() does.
   items: loaded pictures, or texts. size: of the largest ones, on a screen of 1080 wide. The smallest are half of that */
function createOwnItems (items, W, H, { count = 25, speed = 1, move = "fall", turn = "sway", size = 56 } = {}) {
	const rnd = seeded(3112), U = Math.min(W, H) / 1080, box = Math.max(1, Math.ceil(size * U));
	const between = (a, b) => a + (b - a) * rnd();

	// Every item is drawn once in a square, and then only copied
	const stamps = items.map((item) => {
		const canvas = newCanvas(box, box), c = canvas.getContext("2d");
		if (typeof item === "string") {
			const font = (px) => `${px}px "Noto Color Emoji", "Apple Color Emoji", "Segoe UI Emoji", sans-serif`;
			c.font = font(box * .8);
			const { width } = c.measureText(item);
			if (width > box * .96) c.font = font(box * .8 * box * .96 / width);
			c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = "#e8f2ff";		// the colour is for symbols such as a star
			c.fillText(item, box / 2, box * .53);
		} else {
			const scale = box / Math.max(item.naturalWidth, item.naturalHeight), w = item.naturalWidth * scale, h = item.naturalHeight * scale;
			c.imageSmoothingQuality = "high";
			c.drawImage(item, (box - w) / 2, (box - h) / 2, w, h);
		}
		return canvas;
	});
	const pieces = Array.from({ length: count }, (_, i) => {
		const near = rnd();		// 0 is far away, 1 is close. The places are spread evenly, because so few would bunch up by chance
		return {
			image: stamps[i % stamps.length], size: box * (.5 + .5 * near), speed: (34 + 52 * near) * U * speed, x: i * .618 % 1 * W, y: rnd() * H,
			sway: between(10, 34) * U, v: between(.4, .9), p: rnd() * TAU, spin: between(.3, .8) * (rnd() < .5 ? -1 : 1)
		};
	});
	return { fps: 30, draw (c, t) {
		for (const b of pieces) {
			const way = b.y + b.speed * t, room = H + 2 * b.size, along = way % room - b.size, y = move === "rise" ? H - along : along;
			const swing = Math.sin(t * b.v + b.p);
			// Somewhere else each time it comes back
			const x = (b.x + Math.floor(way / room) * W * .618) % W + b.sway * swing;
			if (turn === "none") { c.drawImage(b.image, x - b.size / 2, y - b.size / 2, b.size, b.size); continue; }
			c.save(); c.translate(x, y); c.rotate(turn === "spin" ? t * b.spin + b.p : .22 * swing);
			c.drawImage(b.image, -b.size / 2, -b.size / 2, b.size, b.size);
			c.restore();
		}
	} };
}

// Used by other files on the page. This line is for tools that load the file with require()
if (typeof module !== "undefined") module.exports = { OwnImages, drawPhoto, createOwnItems };
