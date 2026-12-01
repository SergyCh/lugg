/**
 * @module stafftrack/check-in-v3/aha-moments
 */
jn.define('stafftrack/check-in-v3/aha-moments', (require, exports, module) => {
	const { Loc } = require('loc');
	const { AhaMoment } = require('ui-system/popups/aha-moment');
	const { AHA_STEP_DELAY_MS, AhaRunResult, AhaRunMode } = require('stafftrack/check-in-v3/aha-moments/const');
	const { AHA_STEPS } = require('stafftrack/check-in-v3/aha-moments/src/steps-config');
	const { loadOnboardingConfig, markEmployeeState } = require('stafftrack/check-in-v3/onboarding/api');
	const {
		EmployeeOnboardingStage,
		GeoAhaStep,
		GeoAhaState,
		ONBOARDING_TYPE,
	} = require('stafftrack/check-in-v3/onboarding/const');

	const GEO_STEP_CANONICAL_INDEX = AHA_STEPS.findIndex(({ requiresGeo }) => requiresGeo === true);

	class AhaMomentsOrchestrator
	{
		static #isGeoStepSettled = false;

		/**
		 * @param {AhaMomentsHost} content
		 * @param {AhaRunModeValue} [mode=AhaRunMode.FULL]
		 * @return {Promise<AhaRunResultValue>}
		 */
		static async runIfNeeded(content, mode = AhaRunMode.FULL)
		{
			const config = await AhaMomentsOrchestrator.#loadConfig();

			if (!config || config.type !== ONBOARDING_TYPE.EMPLOYEE)
			{
				return AhaRunResult.NOT_APPLICABLE;
			}

			if (!content.isAhaScreenReady(mode))
			{
				return AhaRunResult.ABORTED;
			}

			const visibleSteps = AhaMomentsOrchestrator.#getVisibleSteps(config, content, mode);

			const isStoppedByUser = await AhaMomentsOrchestrator.#showSteps(visibleSteps, content, mode, config);

			if (mode === AhaRunMode.FULL && !isStoppedByUser)
			{
				const geoStepResult = await AhaMomentsOrchestrator.#showGeoStepIfNeeded(content, config);

				if (geoStepResult === AhaRunResult.ABORTED)
				{
					return AhaRunResult.STARTED_GEO_PENDING;
				}
			}

			return AhaRunResult.STARTED;
		}

		/**
		 * @param {AhaMomentsHost} content
		 * @return {Promise<AhaRunResultValue>}
		 */
		static async runGeoStepIfNeeded(content)
		{
			if (!AhaMomentsOrchestrator.#isGeoStepPossible())
			{
				return AhaRunResult.NOT_APPLICABLE;
			}

			const config = await AhaMomentsOrchestrator.#loadConfig();

			if (!config)
			{
				return AhaRunResult.ABORTED;
			}

			return AhaMomentsOrchestrator.#showGeoStepIfNeeded(content, config);
		}

		static #isGeoStepPossible()
		{
			return !AhaMomentsOrchestrator.#isGeoStepSettled && GEO_STEP_CANONICAL_INDEX >= 0;
		}

		/**
		 * @param {AhaMomentsHost} content
		 * @return {Promise<AhaRunResultValue>}
		 */
		static async #showGeoStepIfNeeded(content, config)
		{
			const isGeoStepNeeded = AhaMomentsOrchestrator.#isGeoStepPossible()
				&& AhaMomentsOrchestrator.#shouldShowDeferredGeoStep(config);

			if (!isGeoStepNeeded)
			{
				return AhaRunResult.NOT_APPLICABLE;
			}

			const step = AHA_STEPS[GEO_STEP_CANONICAL_INDEX];

			if (!content.isAhaScreenReady(AhaRunMode.FULL) || !step.getTargetRef(content))
			{
				return AhaRunResult.ABORTED;
			}

			AhaMomentsOrchestrator.#isGeoStepSettled = true;

			const { isShown } = await AhaMomentsOrchestrator.#showStep(step, content, null, true);

			if (!isShown)
			{
				AhaMomentsOrchestrator.#isGeoStepSettled = false;

				return AhaRunResult.ABORTED;
			}

			void AhaMomentsOrchestrator.#markGeoStepState(GeoAhaStep.SHOWN);

			return AhaRunResult.STARTED;
		}

		/**
		 * @param {number} step
		 * @return {Promise<boolean>}
		 */
		static async #markGeoStepState(step)
		{
			const isMarked = await markEmployeeState(EmployeeOnboardingStage.GEO_AHA, step);

			if (isMarked)
			{
				return true;
			}

			const isMarkedOnRetry = await markEmployeeState(EmployeeOnboardingStage.GEO_AHA, step);

			if (!isMarkedOnRetry)
			{
				console.error('AhaMomentsOrchestrator.#markGeoStepState: failed to mark geo step state', step);
			}

			return isMarkedOnRetry;
		}

		static #shouldShowDeferredGeoStep(config)
		{
			if (!config || config.type !== ONBOARDING_TYPE.EMPLOYEE)
			{
				return false;
			}

			return config.employeeGeoAhaState === GeoAhaState.PENDING;
		}

		static async #loadConfig()
		{
			try
			{
				return await loadOnboardingConfig();
			}
			catch (error)
			{
				console.error('AhaMomentsOrchestrator.runIfNeeded: loadOnboardingConfig failed', error);

				return null;
			}
		}

		/**
		 * @param {AhaMomentsHost} content
		 * @param {AhaRunModeValue} mode
		 * @return {AhaVisibleStep[]}
		 */
		static #getVisibleSteps(config, content, mode)
		{
			const visibleSteps = [];
			for (let canonicalIndex = config.employeeAhaResumeIndex; canonicalIndex < AHA_STEPS.length; canonicalIndex++)
			{
				const step = AHA_STEPS[canonicalIndex];

				if (mode === AhaRunMode.NO_GEO && step.requiresGeo === true)
				{
					continue;
				}

				if (!step.getTargetRef(content))
				{
					continue;
				}

				visibleSteps.push({ step, canonicalIndex });
			}

			return visibleSteps;
		}

		/**
		 * @param {AhaVisibleStep[]} visibleSteps
		 * @param {AhaMomentsHost} content
		 * @param {AhaRunModeValue} mode
		 * @return {Promise<boolean>}
		 */
		static async #showSteps(visibleSteps, content, mode, config)
		{
			let isGeoStepMarked = false;

			for (let i = 0; i < visibleSteps.length; i++)
			{
				const { step, canonicalIndex } = visibleSteps[i];
				const isLast = i === visibleSteps.length - 1;
				const progress = { current: i + 1, total: visibleSteps.length };

				// eslint-disable-next-line no-await-in-loop
				const { action, isShown } = await AhaMomentsOrchestrator.#showStep(step, content, progress, isLast);

				void markEmployeeState(EmployeeOnboardingStage.AHA, canonicalIndex + 1);

				if (isShown && !isGeoStepMarked)
				{
					isGeoStepMarked = AhaMomentsOrchestrator.#tryMarkGeoStepState(step, canonicalIndex, mode, config);
				}

				if (action === 'stop')
				{
					return true;
				}
			}

			return false;
		}

		/**
		 * @param {AhaStepConfig} step
		 * @param {number} canonicalIndex
		 * @param {AhaRunModeValue} mode
		 * @return {boolean}
		 */
		static #tryMarkGeoStepState(step, canonicalIndex, mode, config)
		{
			if (step.requiresGeo === true)
			{
				AhaMomentsOrchestrator.#isGeoStepSettled = true;
				void AhaMomentsOrchestrator.#markGeoStepState(GeoAhaStep.SHOWN);

				return true;
			}

			const isGeoStepPassedBy = mode === AhaRunMode.NO_GEO
				&& GEO_STEP_CANONICAL_INDEX >= 0
				&& canonicalIndex > GEO_STEP_CANONICAL_INDEX
				&& config.employeeAhaResumeIndex <= GEO_STEP_CANONICAL_INDEX;

			if (isGeoStepPassedBy)
			{
				void AhaMomentsOrchestrator.#markGeoStepState(GeoAhaStep.PENDING);

				return true;
			}

			return false;
		}

		/**
		 * @param {AhaStepConfig} step
		 * @param {AhaMomentsHost} content
		 * @param {AhaStepProgress|null} progress
		 * @param {boolean} [isLast=false]
		 * @return {Promise<AhaStepOutcome>}
		 */
		static #showStep(step, content, progress, isLast = false)
		{
			return new Promise((resolve) => {
				const targetRef = step.getTargetRef(content);

				if (!targetRef)
				{
					resolve({ action: 'next', isShown: false });

					return;
				}

				let advanced = false;

				AhaMoment.show({
					testId: step.testId,
					targetRef,
					title: step.title,
					description: step.description,
					progress,
					disableHideByOutsideClick: false,
					buttonText: isLast
						? Loc.getMessage('M_STAFFTRACK_AHA_BUTTON_DONE')
						: Loc.getMessage('M_STAFFTRACK_AHA_BUTTON_NEXT'),
					bottomButtonType: 'close',
					onClick: () => {
						advanced = true;
					},
					onHide: () => {
						const action = advanced ? 'next' : 'stop';

						setTimeout(() => resolve({ action, isShown: true }), AHA_STEP_DELAY_MS);
					},
				});
			});
		}
	}

	module.exports = {
		AhaMomentsOrchestrator,
		AhaRunResult,
		AhaRunMode,
	};
});
