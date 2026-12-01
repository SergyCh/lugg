/**
 * @module stafftrack/check-in-v3/map-testing-tool/src/raw-fix-recorder
 */
jn.define('stafftrack/check-in-v3/map-testing-tool/src/raw-fix-recorder', (require, exports, module) => {
	const { checkFeatureFlag, FeatureFlagType } = require('feature-flag');
	const { CurrentLocation } = require('stafftrack/check-in-v3/current-location');
	const { RawFixClassifier } = require('stafftrack/check-in-v3/map-testing-tool/src/raw-fix-classifier');

	const StartRefusal = Object.freeze({
		// The flag of the developer menu said no, or never answered. Recording coordinates is the one
		// thing this tool does that outlives the screen, so the unknown is resolved towards not recording.
		FORBIDDEN: 'forbidden',
		// The tracker exports no class on this portal, so the production checks cannot be run. A session
		// classified by rules of the tool's own would say nothing about the tracker, so none is offered.
		NO_CLASSIFIER: 'no_classifier',
		// The native app has no continuous session to subscribe to.
		NO_REALTIME: 'no_realtime',
		// The screen was taken down while the permission was being asked: a start that continued past
		// its owner would subscribe to coordinates nobody is left to stop.
		DISPOSED: 'disposed',
	});

	/**
	 * Records the raw fixes of the receiver for as long as a tester holds the recording open, and files
	 * each of them under the verdict the production checks reach.
	 *
	 * The fixes come from CurrentLocation, which owns the GPS lifecycle of the check-in domain and
	 * counts its subscribers: subscribing here neither changes the parameters of the running session
	 * (they are fixed module constants shared by every subscriber) nor stops it when this tool
	 * unsubscribes while the tracker is still listening. Nothing of the tracker is written - not its
	 * queue, not its persisted state and not its telemetry journal.
	 *
	 * Every start is gated on the developer menu flag. The gate is here rather than only on the screen
	 * because this is the part that writes coordinates to the device: the tool has no other way in, and
	 * a build without the developer menu has no way to ever take a session off.
	 * @class RawFixRecorder
	 */
	class RawFixRecorder
	{
		/**
		 * @param {{
		 *     store: object,
		 *     onFix: function(object): void,
		 *     createClassifier?: function(): ?object,
		 *     location?: object,
		 *     checkPermission?: function(): Promise<boolean>,
		 * }} props
		 */
		constructor(props)
		{
			this.store = props.store;
			this.onFix = props.onFix;
			this.createClassifier = props.createClassifier ?? (() => RawFixClassifier.createProduction());
			this.location = props.location ?? CurrentLocation.getInstance();
			this.checkPermission = props.checkPermission
				?? (() => checkFeatureFlag(FeatureFlagType.DEVELOPER_MENU));
			this.classifier = null;
			this.recording = false;
			// Bumped by every stop: a start that awaited the permission checks it on the way back, so a
			// stop landed during the wait - the unmount of the screen - cancels the start it raced.
			this.generation = 0;
			this.handlePosition = (position) => this.#record(position);
		}

		isRecording()
		{
			return this.recording;
		}

		/**
		 * @returns {Promise<{ ok: boolean, reason?: string }>}
		 */
		async start()
		{
			if (this.recording)
			{
				return { ok: true };
			}

			const generation = this.generation;
			let isAllowed = false;
			try
			{
				isAllowed = await this.checkPermission() === true;
			}
			catch (error)
			{
				// a flag that failed to answer says nothing about the build, and the unknown does not record
			}

			if (generation !== this.generation)
			{
				return { ok: false, reason: StartRefusal.DISPOSED };
			}

			// Two starts can cross on the await (a double tap ahead of the state update): the one that
			// lost the race finds the recording already running and joins it, instead of replacing the
			// live classifier with a blank machine and subscribing a second handler.
			if (this.recording)
			{
				return { ok: true };
			}

			if (!isAllowed)
			{
				return { ok: false, reason: StartRefusal.FORBIDDEN };
			}

			if (!this.location.isRealtimeSupported())
			{
				return { ok: false, reason: StartRefusal.NO_REALTIME };
			}

			// A machine of its own per session: the jump rule measures against the fix before it, and a
			// machine carried over from an earlier recording would judge the first fix of this one against
			// a position the receiver left hours ago.
			this.classifier = this.createClassifier();

			if (!this.classifier)
			{
				return { ok: false, reason: StartRefusal.NO_CLASSIFIER };
			}

			this.recording = true;
			this.location.subscribe(this.handlePosition);

			return { ok: true };
		}

		stop()
		{
			// ahead of the recording check: a stop must also cancel a start still waiting on its
			// permission, or the screen that went down leaves a subscription nobody owns
			this.generation++;

			if (!this.recording)
			{
				return;
			}

			this.recording = false;
			this.location.unsubscribe(this.handlePosition);
			// a suspect the machine held for a next reading is released honest, the way the machine's own
			// boundary rule releases it: the session carries no next reading to settle it with
			for (const fix of this.classifier?.flush() ?? [])
			{
				this.store.append(fix);
				this.onFix?.(fix);
			}
			this.classifier = null;
			// what the open write window still holds goes to the device now, so a session is whole the
			// moment the recording stops and can be read or shared straight away
			this.store.flush();
		}

		/**
		 * @param {object} position
		 */
		#record(position)
		{
			if (!this.recording || !this.classifier)
			{
				return;
			}

			try
			{
				// a reading may finalize nothing (held as a spike suspect) or two fixes at once (the held
				// one settled plus itself) - the classifier hands back whatever is final, in observed order
				for (const fix of this.classifier.classify(position))
				{
					this.store.append(fix);
					this.onFix?.(fix);
				}
			}
			catch (error)
			{
				console.error('[map-testing-tool] raw fix cannot be recorded', error);
			}
		}
	}

	module.exports = { RawFixRecorder, StartRefusal };
});
