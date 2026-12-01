/**
 * @module stafftrack/layout/check-in-v3/tabs/shifts/stub
 */
jn.define('stafftrack/layout/check-in-v3/tabs/shifts/stub', (require, exports, module) => {
	const { Line } = require('utils/skeleton');
	const { Indent, Component } = require('tokens');
	const { makeLibraryImagePath, downloadImages, isImageInCache } = require('asset-manager');
	const {
		getIntroAnimation,
		IntroClipPhase,
		INTRO_CLIP_START_TIMEOUT_MS,
	} = require('stafftrack/check-in-v3/intro-clip');

	const IMAGE_URI = makeLibraryImagePath('map-shimmer-background.gif', 'graphic', 'stafftrack');
	// Mirrors the layout of buttons rendered by layout/ui/map and content/extension
	const PILL_SHIMMER_WIDTH = 103;
	const PILL_SHIMMER_HEIGHT = 38;
	const CHIP_BUTTON_SIZE = 38; // ChipButtonSize.L height
	const FIT_BUTTON_BOTTOM = 100;
	const ADD_BUTTON_HEIGHT = 58;
	const ADD_BUTTON_WIDTH = 125;

	// The black the loop turns on: space, around the planet. It is also what a stub shows before its tab is
	// opened, and what shows under a loop that is still decoding.
	const INTRO_OPENING_BLACK = '#000000';
	const FULL_AREA = {
		position: 'absolute',
		top: 0,
		left: 0,
		right: 0,
		bottom: 0,
	};

	// The cover dissolves over this long once the dive has landed. The length is part of the drop-in
	// choreography the map page pins in its own tests (location.check-in intro-overlay: fade, then a
	// 30px/140ms drop).
	const INTRO_FADE_MS = 300;

	// The dive comes up over the loop this long rather than being cut to: on the wrap the two pictures are
	// the same frame and the fade is invisible, and away from it the fade turns a jump cut into a dissolve.
	const INTRO_DIVE_CROSSFADE_MS = 300;

	// On Android an image the app has never fetched is checked by a request of its own before it is shown: the
	// start is reported as soon as the headers are in, and a failure follows when that request is cancelled.
	// The two travel on threads of their own and may land either way round, a few milliseconds apart. A dive
	// that fails is given this long for a start that may still land.
	const INTRO_DIVE_FAILURE_GRACE_MS = 250;

	// How long the intro may keep a ready map waiting for the turn to come round. The dive can only begin
	// where the loop begins (intro-clip), and a turn is 4800 ms: always waiting for the wrap would add up to
	// a whole turn to a map that is already ready - the intro adding to the wait it exists to hide. Within
	// this much of the wrap the stub waits and the two pictures meet on the same frame; past it the dive
	// starts at once and crosses over on the fade. Most openings land outside the window, and that trade was
	// measured and accepted: every millisecond added here is a millisecond of delay.
	const INTRO_LOOP_WRAP_WAIT_MAX_MS = 600;

	// The loop covers a wait of unknown length, but not of unbounded length: a map page that never reports
	// would leave the section turning for as long as the app lives. Counted from the moment the content goes
	// under the loop - before that there is nothing to dive into. Sized to outlast the map's own load (4-7 s
	// on the stand) and to leave the dive and the fade inside the page's marker-hold fallback of 12 s.
	const INTRO_LOOP_HOLD_MAX_MS = 8000;

	// Nothing under the cover is ready to be touched: an empty handler keeps the touches on the cover.
	const absorbTouch = () => {};

	const reportDiveNotFetched = (error) => {
		console.error('check-in v3: the dive of the intro was not fetched ahead', error);
	};

	/**
	 * One animated image of the intro - the loop, or the dive over it. FROZEN: a re-render that reaches a
	 * native Image restarts its animation from the first frame, and the stub re-renders when the content goes
	 * under the loop and when the dive joins it. Its inputs are fixed when it is made.
	 */
	class IntroImage extends LayoutComponent
	{
		shouldComponentUpdate()
		{
			return false;
		}

		render()
		{
			const { testId, uri, onSuccess, onFailure } = this.props;

			return Image({
				testId,
				style: FULL_AREA,
				resizeMode: 'cover',
				autoPlayAnimation: true,
				uri,
				onSuccess,
				onFailure,
			});
		}
	}

	/**
	 * The stub of the shifts tab, and the whole of the intro of the check-in map: the loop while the tab
	 * loads, the content of the tab mounted under it (embedContent), and the dive and the fade once the
	 * content reports its day ready through the run of the opening (stafftrack/check-in-v3/intro-clip).
	 *
	 * The places are fixed from the first render on - the content slot first, the cover after it, and in the
	 * cover the loop first and the dive after it - so neither the content nor the loop is ever mounted anew.
	 * The stub redraws only when that picture changes: a redraw during the fades would hand the animated views
	 * back the opacity of their style.
	 */
	class Stub extends LayoutComponent
	{
		// The run of the opening, handed over by the tabs when they open this tab (beginIntro).
		#run = null;
		// Whether this stub started the loop and so is the one to play it. A stub asked after the run was
		// begun elsewhere never plays it over: it stays black.
		#isPlaying = false;
		#intro = null;
		#isMounted = false;
		#isUnmounted = false;
		#unsubscribe = null;
		#content = null;
		// When the loop decoded: the phase of the turn is counted from here (#beginExit).
		#loopStartedAt = null;
		#isFollowingAppState = false;
		#isDiving = false;
		#isFading = false;
		#isCoverOff = false;
		#coverRef = null;
		#diveRef = null;
		#holdTimer = null;
		#wrapTimer = null;
		#diveStartTimer = null;
		#passTimer = null;
		#watchdogTimer = null;
		// The picture last drawn or asked for: the native side applies a setState later than it is asked, and
		// a second ask for the same picture would be a second render.
		#picture = null;

		componentDidMount()
		{
			this.#isMounted = true;
			// The tabs can open a tab in the same turn as they show its stub - on Android the stubs are shown
			// again right before the init - while the mount is a report from the native side that lands after
			// that turn. Such a stub has drawn the black it was built with, and whatever it was handed since
			// is drawn here.
			this.#redraw();
		}

		componentWillUnmount()
		{
			this.#isMounted = false;
			this.#isUnmounted = true;
			this.#unsubscribe?.();
			this.#unsubscribe = null;
			this.#clearTimers();
			this.#stopFollowingAppState();
			if (this.#isPlaying)
			{
				this.#run.endMeasure('unmounted');
			}
		}

		/**
		 * Asked by the tabs as the init of this stub's tab starts - which is how the stub learns that its tab
		 * is the one being opened, and so its moment to put the loop up. The run comes with the ask and not
		 * with the props: the tabs make one per opening, and the stub is on screen before the opening begins.
		 *
		 * @param {IntroClipRun} run the run of this opening
		 */
		beginIntro(run)
		{
			const intro = getIntroAnimation();
			// A stub that holds a content is bound to the run that content reports to.
			if (!intro || !run || this.#isUnmounted || this.#content)
			{
				return;
			}

			this.#run = run;
			if (run.begin())
			{
				this.#isPlaying = true;
				this.#intro = intro;
			}

			// Subscribed after the begin, so the one redraw below covers both.
			this.#unsubscribe?.();
			this.#unsubscribe = run.subscribe(this.#onRunChanged);
			this.#redraw();
		}

		/**
		 * Asked by the tabs once the content of this stub's tab is built: a stub whose cover is up keeps the
		 * content under it instead of being replaced by it - a showComponent would take the loop away and a
		 * new one would start from its first frame. May arrive before the mount: the mount draws it then.
		 *
		 * @param {LayoutComponent} content
		 * @returns {boolean} whether the stub took the content; false leaves it to showComponent
		 */
		embedContent(content)
		{
			if (!content || this.#content || this.#isUnmounted || !this.#isCoverUp())
			{
				return false;
			}

			this.#content = content;
			this.#run.coverContent();
			this.#holdTimer = setTimeout(() => this.#startDive('held'), INTRO_LOOP_HOLD_MAX_MS);
			this.#redraw();

			return true;
		}

		render()
		{
			this.#picture = this.#pictureKey();

			// A skeleton flashing before the loop would read as a glitch, so a theme with an intro opens on
			// the loop's own black: tap, black, planet, one unbroken picture.
			if (!getIntroAnimation() && !this.#content)
			{
				return this.#renderSkeleton();
			}

			return View(
				{
					testId: 'check-in-shifts-stub-intro',
					style: {
						flex: 1,
						backgroundColor: INTRO_OPENING_BLACK,
					},
				},
				View(
					{
						testId: 'check-in-shifts-stub-content',
						style: {
							flex: 1,
						},
					},
					this.#content,
				),
				this.#renderCover(),
			);
		}

		#renderCover()
		{
			if (!this.#isCoverUp())
			{
				return null;
			}

			return View(
				{
					testId: 'check-in-shifts-stub-intro-cover',
					ref: this.#bindCoverRef,
					onClick: absorbTouch,
					style: {
						...FULL_AREA,
						backgroundColor: INTRO_OPENING_BLACK,
					},
				},
				new IntroImage({
					testId: 'check-in-shifts-stub-intro-clip',
					uri: this.#intro.loopUri,
					onSuccess: this.#onLoopStarted,
					onFailure: this.#onLoopFailed,
				}),
				// Mounted at the moment it should start: the dive is one pass, and a pass started early would
				// be resting on its last frame by the time it was shown. It comes up transparent and is faded in
				// on its own decode. A view of its own, because the opacity of the cover belongs to the fade out.
				this.#isDiving && View(
					{
						testId: 'check-in-shifts-stub-intro-dive',
						ref: this.#bindDiveRef,
						clickable: false,
						style: {
							...FULL_AREA,
							opacity: 0,
						},
					},
					new IntroImage({
						testId: 'check-in-shifts-stub-intro-dive-clip',
						uri: this.#intro.diveUri,
						onSuccess: this.#onDiveStarted,
						onFailure: this.#onDiveFailed,
					}),
				),
			);
		}

		#isCoverUp()
		{
			const phase = this.#run?.phase ?? IntroClipPhase.IDLE;

			return this.#isPlaying
				&& !this.#isCoverOff
				&& phase !== IntroClipPhase.IDLE
				&& phase !== IntroClipPhase.FAILED;
		}

		#pictureKey()
		{
			return [this.#isCoverUp(), Boolean(this.#content), this.#isDiving].join('|');
		}

		// Only a stub the framework has mounted can ask to be drawn again; one handed something before that
		// draws it at its mount.
		#redraw(callback)
		{
			const picture = this.#pictureKey();
			if (!this.#isMounted || picture === this.#picture)
			{
				callback?.();

				return;
			}

			this.#picture = picture;
			this.setState({ picture }, callback);
		}

		#onRunChanged = () => {
			if (this.#run.phase === IntroClipPhase.FAILED)
			{
				// No picture is left to hold the content behind, so nothing of the exit is left to time: the
				// cover goes with the redraw below, and the run tells the content it is uncovered.
				this.#clearTimers();
				this.#stopFollowingAppState();
			}
			else if (this.#run.isContentReady)
			{
				this.#beginExit();
			}

			this.#redraw();
		};

		// The loop has decoded, and this is the moment the turn begins, so the moment its phase is counted
		// from.
		#onLoopStarted = () => {
			if (this.#isUnmounted || this.#loopStartedAt !== null)
			{
				return;
			}

			this.#run?.loopStarted();
			if (this.#run?.phase !== IntroClipPhase.LOOPING)
			{
				return;
			}

			this.#loopStartedAt = Date.now();
			this.#followAppState();
			// The day can be ready before the loop has even decoded - a warm page against a cold image.
			if (this.#run.isContentReady)
			{
				this.#beginExit();
			}

			// A dive that has already begun asks for its file itself, and a second ask would share the network
			// with it.
			if (!this.#isDiving)
			{
				this.#fetchDiveAhead();
			}
		};

		#onLoopFailed = () => {
			if (!this.#isUnmounted)
			{
				this.#run?.loopFailed();
			}
		};

		// The dive is mounted only at the moment it should start (#renderCover), and a file the image layer
		// does not hold yet is fetched right then: on Android its start is reported on the headers of a check
		// of its own (INTRO_DIVE_FAILURE_GRACE_MS), and the pass is timed while the picture is still on its
		// way. Fetched while the loop turns, the file is in the cache of the image layer by the time the day is
		// ready. Not before the loop has decoded: the loop is what is on the screen, and the two would share
		// the network. A file the image layer already holds is not asked for again: whether the native fetch
		// would go to the network for it anyway is not known, and the section is opened many times a day. Nor
		// is a file the dive began to fetch by itself while the cache was being asked. A cache that cannot be
		// read counts as a cold one. Nothing of the intro waits on this or fails with it.
		#fetchDiveAhead()
		{
			const uri = this.#intro.diveUri;
			try
			{
				isImageInCache(uri)
					.catch(() => false)
					.then((isCached) => (isCached === true || this.#isDiving ? null : downloadImages([uri])))
					.catch(reportDiveNotFetched)
				;
			}
			catch (error)
			{
				reportDiveNotFetched(error);
			}
		}

		// iOS starts an animated image over from its first frame when the app comes back to it, so the turn
		// begins again here. A count kept across that would land the dive in the middle of the turn.
		#onAppActive = () => {
			if (this.#loopStartedAt === null || this.#isDiving || this.#isCoverOff)
			{
				return;
			}

			this.#loopStartedAt = Date.now();
		};

		#followAppState()
		{
			if (!this.#isFollowingAppState)
			{
				this.#isFollowingAppState = true;
				BX.addCustomEvent('onAppActive', this.#onAppActive);
			}
		}

		#stopFollowingAppState()
		{
			if (this.#isFollowingAppState)
			{
				this.#isFollowingAppState = false;
				BX.removeCustomEvent('onAppActive', this.#onAppActive);
			}
		}

		/**
		 * How much of the turn is left. The phase is counted rather than read: the native image reports its
		 * decode and nothing else - not the frame it is on, not the end of a pass.
		 *
		 * @returns {number} milliseconds, 0 on the wrap itself
		 */
		#turnRemainderMs()
		{
			const loopMs = this.#intro?.loopMs ?? 0;
			if (!loopMs || this.#loopStartedAt === null)
			{
				return 0;
			}

			const phase = (Date.now() - this.#loopStartedAt) % loopMs;

			return phase === 0 ? 0 : loopMs - phase;
		}

		// The content is ready and the loop gives way: near the end of the turn the stub waits for the wrap, so
		// the dive begins on the frame the loop is showing; anywhere else it crosses over on the fade at once.
		#beginExit()
		{
			// The wait, once armed, is the decision: a second report must not arm another one on top of it.
			if (!this.#content || this.#wrapTimer || this.#loopStartedAt === null
				|| this.#run?.phase !== IntroClipPhase.LOOPING)
			{
				return;
			}

			const remainder = this.#turnRemainderMs();
			if (remainder > 0 && remainder <= INTRO_LOOP_WRAP_WAIT_MAX_MS)
			{
				clearTimeout(this.#holdTimer);
				this.#holdTimer = null;
				this.#wrapTimer = setTimeout(() => this.#startDive('day'), remainder);

				return;
			}

			this.#startDive('day');
		}

		/**
		 * @param {string} source 'day' - the content is ready, or 'held' - the loop held as long as it may
		 */
		#startDive(source)
		{
			if (this.#isDiving || this.#isCoverOff || !this.#isMounted || !this.#run?.startDive(source))
			{
				return;
			}

			this.#isDiving = true;
			clearTimeout(this.#wrapTimer);
			clearTimeout(this.#holdTimer);
			this.#wrapTimer = null;
			this.#holdTimer = null;
			this.#stopFollowingAppState();
			// The bound the loop had: a dive that never decodes is a stall, and the cover comes off over the
			// loop that is still turning under it.
			this.#diveStartTimer = setTimeout(this.#fadeOutCover, INTRO_CLIP_START_TIMEOUT_MS);
			this.#redraw();
		}

		// The dive has decoded and its one pass is starting: it comes up over the loop, and the cover runs on
		// the dive's own length from here.
		#onDiveStarted = () => {
			if (this.#isFading || this.#isCoverOff || this.#passTimer || this.#isUnmounted)
			{
				return;
			}

			clearTimeout(this.#diveStartTimer);
			this.#diveStartTimer = null;
			this.#diveRef?.animate({ opacity: 1, duration: INTRO_DIVE_CROSSFADE_MS });
			this.#passTimer = setTimeout(this.#fadeOutCover, Math.max(0, this.#intro?.diveMs ?? 0));
		};

		// A failure that lands after the start is not a failure of the pass, and one that lands before it may be
		// followed by the start (INTRO_DIVE_FAILURE_GRACE_MS). Past that the loop is still the picture, and the
		// cover goes the way it would have after the dive.
		#onDiveFailed = () => {
			if (this.#isFading || this.#isCoverOff || this.#passTimer || this.#isUnmounted)
			{
				return;
			}

			clearTimeout(this.#diveStartTimer);
			this.#diveStartTimer = setTimeout(this.#fadeOutCover, INTRO_DIVE_FAILURE_GRACE_MS);
		};

		#fadeOutCover = () => {
			if (this.#isFading || this.#isCoverOff || this.#isUnmounted)
			{
				return;
			}

			this.#isFading = true;
			this.#clearTimers();
			// The watchdog stands in for an animate callback the native layer never delivers, so the content
			// cannot stay behind a fully transparent cover.
			this.#watchdogTimer = setTimeout(this.#takeCoverOff, INTRO_FADE_MS + 2000);
			if (this.#coverRef)
			{
				this.#coverRef.animate({ opacity: 0, duration: INTRO_FADE_MS }, this.#takeCoverOff);

				return;
			}

			this.#takeCoverOff();
		};

		// The content is told only once the cover has left the screen: taking it down is a native teardown of
		// a few hundred milliseconds, and markers revealed before it would arrive behind a cover still there.
		#takeCoverOff = () => {
			if (this.#isCoverOff || this.#isUnmounted)
			{
				return;
			}

			this.#isCoverOff = true;
			this.#clearTimers();
			this.#run.lowerCover();
			this.#redraw(() => this.#run.uncover());
		};

		#clearTimers()
		{
			clearTimeout(this.#holdTimer);
			clearTimeout(this.#wrapTimer);
			clearTimeout(this.#diveStartTimer);
			clearTimeout(this.#passTimer);
			clearTimeout(this.#watchdogTimer);
			this.#holdTimer = null;
			this.#wrapTimer = null;
			this.#diveStartTimer = null;
			this.#passTimer = null;
			this.#watchdogTimer = null;
		}

		#bindCoverRef = (ref) => {
			this.#coverRef = ref;
		};

		#bindDiveRef = (ref) => {
			this.#diveRef = ref;
		};

		#renderSkeleton()
		{
			return View(
				{
					testId: 'check-in-shifts-stub',
					style: {
						flex: 1,
						overflow: 'hidden',
					},
				},
				Image({
					style: {
						position: 'absolute',
						top: 0,
						left: 0,
						right: 0,
						bottom: 0,
					},
					uri: IMAGE_URI,
					resizeMode: 'cover',
					autoPlayAnimation: true,
				}),
				this.#renderControlButtons(),
				this.#renderWorktimePill(),
				this.#renderAddCheckInButton(),
			);
		}

		#renderWorktimePill()
		{
			return View(
				{
					style: {
						position: 'absolute',
						top: Indent.XL3.toNumber(),
						right: Indent.XL3.toNumber(),
						zIndex: 2,
						alignItems: 'flex-start',
					},
				},
				Line(PILL_SHIMMER_WIDTH, PILL_SHIMMER_HEIGHT, 0, 0, Component.elementAccentCorner.toNumber()),
			);
		}

		#renderControlButtons()
		{
			return View(
				{
					style: {
						position: 'absolute',
						top: 0,
						bottom: 0,
						right: Indent.XL3.toNumber(),
					},
				},
				View(
					{
						style: {
							flex: 1,
							justifyContent: 'center',
							paddingBottom: Indent.M.toNumber(),
						},
					},
					this.#renderZoomButtons(),
				),
				this.#renderFitButton(),
			);
		}

		#renderZoomButtons()
		{
			return View(
				{},
				Line(CHIP_BUTTON_SIZE, CHIP_BUTTON_SIZE, 0, Indent.M.toNumber(), Component.chipsLCorner.toNumber()),
				Line(CHIP_BUTTON_SIZE, CHIP_BUTTON_SIZE, 0, 0, Component.chipsLCorner.toNumber()),
			);
		}

		#renderFitButton()
		{
			return View(
				{
					style: {
						position: 'absolute',
						bottom: FIT_BUTTON_BOTTOM,
						alignItems: 'center',
					},
				},
				// fit-to-me (stacked above fit-to-layers, mirrors layout/ui/map)
				Line(CHIP_BUTTON_SIZE, CHIP_BUTTON_SIZE, 0, Indent.M.toNumber(), Component.chipsLCorner.toNumber()),
				// fit-to-layers (bottom slot)
				Line(CHIP_BUTTON_SIZE, CHIP_BUTTON_SIZE, 0, 0, Component.chipsLCorner.toNumber()),
			);
		}

		#renderAddCheckInButton()
		{
			return View(
				{
					style: {
						position: 'absolute',
						bottom: Indent.XL3.toNumber(),
						right: Indent.XL3.toNumber(),
					},
				},
				Line(ADD_BUTTON_WIDTH, ADD_BUTTON_HEIGHT, 0, 0, Component.popupCorner.toNumber()),
			);
		}
	}

	module.exports = { Stub, stubImageUri: IMAGE_URI };
});
