/* Runs the layers, and measures how well that goes.

   clock.add(name, fps, draw)   draw(t) paints one picture, t is the time in seconds
   clock.remove(name)
   clock.restart(isShared)      true: all layers draw at the same moments. false: every layer has its own timer, as
                                separate modules would. Only for comparing the two
   clock.measure()              what happened since the last call

   A layer that fails is switched off, and the others go on. onError(name, error) is called once for it. */
class LayerClock {
	constructor ({ maxFps = 30, onError = () => {} } = {}) {
		Object.assign(this, { maxFps, onError, layers: new Map(), isShared: true, runs: 0, start: performance.now() });
		this.clearCounts();
	}

	clearCounts () {
		this.since = performance.now();
		this.drawMs = 0;
		this.moments = 0;
		this.longest = 0;
		for (const layer of this.layers.values()) layer.count = 0;
	}

	add (name, fps, draw) {
		this.layers.set(name, { fps: Math.min(fps, this.maxFps), draw, count: 0 });
		this.restart();
	}

	remove (name) {
		this.layers.delete(name);
		this.restart();
	}

	restart (isShared = this.isShared) {
		this.isShared = isShared;
		const run = ++this.runs;		// loops with an older number stop by themselves
		this.lastMoment = null;
		this.clearCounts();
		const layers = [...this.layers];
		if (!layers.length) return;
		if (!isShared) {
			// The first layer starts one picture of the screen (17 ms) before the others: the worst case for modules
			// that start on their own. When they all start together, they happen to stay together
			for (const [i, [name, layer]] of layers.entries()) {
				layer.wanted = layer.fps;
				this.loop(run, layer.fps, () => this.drawLayer(name, layer), i ? 17 : 0);
			}
			return;
		}
		// The fastest layer sets the pace. The others join every second, third ... time
		const pace = Math.max(...layers.map(([, { fps }]) => fps));
		for (const [, layer] of layers) {
			layer.every = Math.ceil(pace / layer.fps - 0.01);
			layer.wanted = pace / layer.every;
		}
		let turn = 0;
		this.loop(run, pace, () => {
			for (const [name, layer] of layers) if (turn % layer.every === 0) this.drawLayer(name, layer);
			turn++;
		});
	}

	loop (run, fps, work, delay = 0) {
		let due = performance.now() + delay;
		const next = () => {
			if (run !== this.runs) return;
			requestAnimationFrame((now) => {
				if (run !== this.runs) return;
				// Layers that draw for the same picture on the screen get the same "now"
				if (now !== this.lastMoment) {
					if (this.lastMoment !== null) this.longest = Math.max(this.longest, now - this.lastMoment);
					this.lastMoment = now;
					this.moments++;
				}
				const before = performance.now();
				work();
				const after = performance.now();
				this.drawMs += after - before;
				// Keep to the rhythm, but don't try to catch up when it fell behind
				due = Math.max(due + 1000 / fps, after);
				setTimeout(next, Math.max(0, due - after - 8));		// 8 ms: about the average wait for the screen
			});
		};
		if (delay) setTimeout(next, delay);
		else next();
	}

	drawLayer (name, layer) {
		if (this.layers.get(name) !== layer) return;
		try {
			layer.draw((performance.now() - this.start) / 1000);
			layer.count++;
		} catch (error) {
			this.remove(name);		// this also sets a new pace
			this.onError(name, error);
		}
	}

	measure () {
		const seconds = (performance.now() - this.since) / 1000;
		const result = {
			seconds,
			screen: this.moments / seconds,		// how often the screen had to be put together again
			busy: this.drawMs / seconds / 10,		// % of the time spent drawing, without what the browser does after that
			longest: this.longest,		// ms, the longest wait between two pictures
			layers: Object.fromEntries([...this.layers].map(([name, { count, wanted }]) => [name, { fps: count / seconds, wanted }]))
		};
		this.clearCounts();
		return result;
	}
}

// The tests load this file with require(); on the mirror page there is no "module"
if (typeof module !== "undefined") module.exports = LayerClock;
