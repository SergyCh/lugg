/**
 * @module stafftrack/check-in-v3/intro-clip
 */
jn.define('stafftrack/check-in-v3/intro-clip', (require, exports, module) => {
	const AppTheme = require('apptheme');
	const { makeLibraryImagePath } = require('asset-manager');
	const { PerfPoint } = require('debug/prism');

	// The intro over the opening check-in map: which themes have one, where its assets live, and the run of
	// it that each opening of the shifts tab plays (IntroClipRun). One module answers for this because three
	// parties need the same answer: the tabs, the stub and the content.
	//
	// THE INTRO IS TWO ANIMATIONS, not one. A LOOP turns while the section loads, and a DIVE plays once at
	// the end of it and leaves the map behind. They are two files because they answer two different
	// questions: how long the loop runs is decided by the map, and how long the dive runs is decided by the
	// dive. A single clip cannot do both, and trying was the whole defect of the cut before this one - its
	// length was fixed, the wait it covered was not, and whichever it was set to it was wrong: too short and
	// the section stood on a still frame with the map still loading behind it, too long and it held a map
	// that had been ready for seconds.
	//
	// BOTH PLAY IN THE STUB of the shifts tab, and the content of the tab is mounted UNDER the loop instead
	// of replacing the stub: the native layer hands no image across a showComponent, so a replaced stub
	// takes its turning planet with it and a second copy starts over from frame 0. The map loads under the
	// planet, the content reports through the run when its day is ready (or when there will be none), and
	// the stub dives and takes the cover off.
	//
	// Both schemes name the same pair of files, and they are one pair rather than a copy per theme: the shot
	// is a night dive from orbit - black space giving way to city lights - and nothing in it belongs to one
	// scheme rather than the other. What differs between the themes is the map underneath, which the intro
	// hides while it runs. So the assets live outside the themed folders (withTheme=false below). A cut made
	// specially for one theme would be a second pair named here, which this shape already allows. A theme
	// left out opens the plain way, and its markers then arrive on the map without a cover to arrive from
	// behind (see the content's #deliverHeldMarkers).
	//
	// Animated images played natively, not video: the map's WebView forbids script-started playback.
	//
	// WHAT THE NUMBERS BELOW ARE. Both files are made of full-canvas keyframes, every frame, and that is a
	// requirement rather than an accident of encoding. Decode cost is what the native player ticks on: it
	// puts a FLOOR under every frame and ignores any delay shorter than it. Measured on the stand: 43 ms for
	// an inter-frame diff, 63 ms for a keyframe. A file that mixes the two has two floors, and the tick
	// jumps where they meet - which is a brake you can see. So: do not "optimise" any stretch back into diff
	// frames, and keep every delay above 63 ms.
	//
	//   LOOP - 48 frames, 100 ms each, 4800 ms, and the loop count in its own file is 0, which is what makes
	//     it endless. Nothing in JS can set that count: the native Image has no prop for it, and no event
	//     for the end of a pass either, so the file is the only place it can be said. The planet turns
	//     exactly 360 degrees over the 48 frames, 7.5 degrees a frame, and frame 48 is not written because
	//     it would be frame 0 again - the wrap is one ordinary step like every other.
	//   DIVE - 17 frames, delays falling 100 -> 64 ms, 1321 ms, loop count 1. Its first three frames are the
	//     same rotation at the same rate, so it CONTINUES the loop rather than starting against it; the rest
	//     is the camera falling from 47 145 km to 60 km.
	//
	// THE ONE PLACE THE TWO MEET. The dive can only begin where the loop begins - its frame 0 is a copy of
	// the loop's frame 0, the same rendered pixels, so the two are interchangeable at that one phase of the
	// turn and at no other. (In the PNG masters the two frames are byte-for-byte the same file. After each
	// container's own lossy encode the decoded frames differ a little - measured at 47 dB PSNR, far below
	// anything an eye resolves - so they are indistinguishable rather than identical, which is all the seam
	// needs.) The stub uses this: it counts the phase of the turn from the moment its loop decoded and lands
	// the dive on the wrap when the wrap is close enough to be worth waiting for (INTRO_LOOP_WRAP_WAIT_MAX_MS
	// in the stub of the shifts tab, with the reason the wait is bounded).
	//
	// The `-v2` in the filenames is a cache key, not a note to the reader. The app fetches assets through
	// makeLibraryImagePath, which builds a plain path with no version or hash in it, and the image layer
	// caches by URL: bytes replaced under a name that stays the same leave every install that has already
	// played the intro on the OLD ones until its image cache happens to be evicted. Verified on the stand -
	// the cache held a byte-identical copy of the previous asset. So a new cut ships under new filenames;
	// editing the files in place does not ship them.
	const INTRO_V2 = {
		loopAsset: 'checkin-intro-loop-v2.webp',
		loopMs: 4800,
		diveAsset: 'checkin-intro-dive-v2.webp',
		diveMs: 1321,
	};

	const INTRO_BY_COLOR_SCHEME = {
		dark: INTRO_V2,
		light: INTRO_V2,
	};

	/**
	 * The intro for the app's current theme, ready to render, or null when this theme opens plain.
	 *
	 * @returns {?{loopUri: string, loopMs: number, diveUri: string, diveMs: number}}
	 */
	const getIntroAnimation = () => {
		// The intro is chosen by colour SCHEME: the assets are one shot for both themes.
		const scheme = String(AppTheme.id).includes('dark') ? 'dark' : 'light';
		const intro = INTRO_BY_COLOR_SCHEME[scheme];
		if (!intro)
		{
			return null;
		}

		return {
			loopUri: makeLibraryImagePath(intro.loopAsset, 'graphic', 'stafftrack', false),
			loopMs: intro.loopMs,
			diveUri: makeLibraryImagePath(intro.diveAsset, 'graphic', 'stafftrack', false),
			diveMs: intro.diveMs,
		};
	};

	const IntroClipPhase = Object.freeze({
		// The shifts tab has not been opened yet.
		IDLE: 'idle',
		// The stub has put the loop up, and it is decoding.
		STARTING: 'starting',
		// The loop is turning. Nothing here times this phase: the loop covers a wait of unknown length.
		LOOPING: 'looping',
		// The dive plays over the loop, and the cover comes off after it.
		DIVING: 'diving',
		// The cover is off the screen: the content is what the section shows.
		UNCOVERED: 'uncovered',
		// The loop never got going - no asset, a decode error, no start within the bound. A content already
		// under the loop is uncovered at once: there is no picture left to hold it behind.
		FAILED: 'failed',
	});

	const COVERING_PHASES = new Set([
		IntroClipPhase.STARTING,
		IntroClipPhase.LOOPING,
		IntroClipPhase.DIVING,
	]);

	// A loop that has not decoded by this point is not masking the wait - it IS the wait. The run gives up
	// on it, and the section opens plainly. The stub bounds the decode of the dive by the same number.
	const INTRO_CLIP_START_TIMEOUT_MS = 2500;

	const INTRO_PERF_BADGE = 'StaffTrack CheckIn Intro Cover';
	// In the order the intro goes through them: any one of them can be the open one when the measure ends.
	const INTRO_PERF_POINTS = ['Loop Start', 'Loop Wait', 'Dive', 'Cover Down', 'Page Wait'];

	/**
	 * One run of the intro, shared by the stub that plays it and the content under it: the phase, whether
	 * the content is under the cover, whether the content is ready to be seen, and the measure of the cover
	 * (Prism, INTRO_PERF_BADGE).
	 *
	 * One run per opening of the tab, made by the tabs (check-in-v3/tabs, #initTabById). This module keeps
	 * none on purpose: the JS context of the section outlives the shell built in it, and a run held here
	 * would be found spent by every opening after the first.
	 */
	class IntroClipRun
	{
		#phase = IntroClipPhase.IDLE;
		#timer = null;
		#listeners = new Set();
		#perfPoint = null;
		#hasContent = false;
		#isContentReady = false;
		#isCoverLowered = false;
		#isWaitingForPage = false;
		#perfLabel = null;

		/**
		 * @param {{perfLabel?: ?string}} [options]
		 */
		constructor({ perfLabel = null } = {})
		{
			this.#perfLabel = perfLabel;
		}

		/**
		 * @returns {string} one of IntroClipPhase
		 */
		get phase()
		{
			return this.#phase;
		}

		/**
		 * Whether the content is under the cover: its markers are held and nothing may point at it yet.
		 *
		 * @returns {boolean}
		 */
		get isCovering()
		{
			return this.#hasContent && COVERING_PHASES.has(this.#phase);
		}

		/**
		 * @returns {boolean} whether the content has said the loop may give way (contentReady)
		 */
		get isContentReady()
		{
			return this.#isContentReady;
		}

		/**
		 * Starts the intro, once per opening of the section: only the first ask plays it.
		 *
		 * @returns {boolean} whether this ask started it - the one who asked is the one to play it
		 */
		begin()
		{
			const intro = getIntroAnimation();
			if (this.#phase !== IntroClipPhase.IDLE || !intro)
			{
				return false;
			}

			const loopLabel = `${intro.loopMs}ms loop`;
			const perfContext = this.#perfLabel ? `${this.#perfLabel}, ${loopLabel}` : loopLabel;
			this.#perfPoint = new PerfPoint(INTRO_PERF_BADGE, perfContext).start();
			this.#perfPoint.startPoint('Loop Start');
			this.#timer = setTimeout(() => this.#giveUp('gave-up'), INTRO_CLIP_START_TIMEOUT_MS);
			this.#enter(IntroClipPhase.STARTING);

			return true;
		}

		/**
		 * The loop has decoded and is turning.
		 */
		loopStarted()
		{
			if (this.#phase !== IntroClipPhase.STARTING)
			{
				return;
			}

			clearTimeout(this.#timer);
			this.#timer = null;
			this.#perfPoint?.endPoint('Loop Start', { source: 'loop' });
			this.#perfPoint?.startPoint('Loop Wait');
			this.#enter(IntroClipPhase.LOOPING);
		}

		/**
		 * The image reported that the loop cannot be shown.
		 */
		loopFailed()
		{
			if (this.#phase === IntroClipPhase.STARTING)
			{
				this.#giveUp('failed');
			}
		}

		/**
		 * @param {function(string): void} listener called with the phase on every change of the run
		 * @returns {function(): void} takes the listener away again
		 */
		subscribe(listener)
		{
			this.#listeners.add(listener);

			return () => {
				this.#listeners.delete(listener);
			};
		}

		/**
		 * The stub took the content under its loop. A loop still decoding counts: its black already hides
		 * what is under it.
		 *
		 * @returns {boolean} whether the content is covered from now on
		 */
		coverContent()
		{
			const isCoverUp = this.#phase === IntroClipPhase.STARTING || this.#phase === IntroClipPhase.LOOPING;
			if (this.#hasContent || !isCoverUp)
			{
				return false;
			}

			this.#hasContent = true;
			this.#notify();

			return true;
		}

		/**
		 * The content has its day on the map, or knows there will be none: the loop may give way.
		 */
		contentReady()
		{
			if (this.#isContentReady)
			{
				return;
			}

			this.#isContentReady = true;
			this.#notify();
		}

		/**
		 * The loop gives way to the dive. Only a turning loop can: the dive continues the loop from its
		 * frame 0, and a loop still decoding has no turn to continue.
		 *
		 * @param {string} source why - the day is ready ('day') or the loop held as long as it may ('held')
		 * @returns {boolean} whether the dive starts
		 */
		startDive(source)
		{
			if (this.#phase !== IntroClipPhase.LOOPING)
			{
				return false;
			}

			this.#perfPoint?.endPoint('Loop Wait', { source });
			this.#perfPoint?.startPoint('Dive');
			this.#enter(IntroClipPhase.DIVING);

			return true;
		}

		/**
		 * The stub starts taking the cover off the screen. The native teardown is measured on its own: it
		 * costs a few hundred milliseconds, and that is why the content is told only once it is over.
		 */
		lowerCover()
		{
			if (this.#phase !== IntroClipPhase.DIVING || this.#isCoverLowered)
			{
				return;
			}

			this.#isCoverLowered = true;
			this.#perfPoint?.endPoint('Dive', { source: 'dived' });
			this.#perfPoint?.startPoint('Cover Down');
		}

		/**
		 * The cover is off the screen: the content shows itself from here.
		 */
		uncover()
		{
			if (this.#phase === IntroClipPhase.DIVING)
			{
				this.#enter(IntroClipPhase.UNCOVERED);
			}
		}

		/**
		 * The content keeps its markers for a map page that has not reported in yet.
		 */
		waitForPage()
		{
			if (this.#phase !== IntroClipPhase.UNCOVERED || this.#isWaitingForPage)
			{
				return;
			}

			this.#isWaitingForPage = true;
			this.#perfPoint?.endPoint('Cover Down', { source: 'page-wait' });
			this.#perfPoint?.startPoint('Page Wait');
		}

		/**
		 * Ends the measure, if it is still open, with whichever sub-point is open named by the source. Only
		 * the measure: a loop that is still the picture goes on turning - once the tabs have given up on the
		 * last attempt to load the tab, it is all that stands between the user and a blank tab.
		 *
		 * @param {string} source what ended it, for the trace
		 */
		endMeasure(source)
		{
			const point = this.#perfPoint;
			if (!point)
			{
				return;
			}

			this.#perfPoint = null;
			INTRO_PERF_POINTS.forEach((key) => point.endPoint(key, { source }));
			point.end();
		}

		#giveUp(source)
		{
			clearTimeout(this.#timer);
			this.#timer = null;
			this.endMeasure(source);
			this.#enter(IntroClipPhase.FAILED);
		}

		#enter(phase)
		{
			this.#phase = phase;
			this.#notify();
		}

		#notify()
		{
			[...this.#listeners].forEach((listener) => {
				try
				{
					listener(this.#phase);
				}
				catch (error)
				{
					console.error(error);
				}
			});
		}
	}

	module.exports = {
		getIntroAnimation,
		IntroClipPhase,
		IntroClipRun,
		INTRO_CLIP_START_TIMEOUT_MS,
	};
});
