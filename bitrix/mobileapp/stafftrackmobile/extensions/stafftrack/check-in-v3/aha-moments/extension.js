/**
 * @module stafftrack/check-in-v3/aha-moments
 */
jn.define('stafftrack/check-in-v3/aha-moments', (require, exports, module) => {
	const { Loc } = require('loc');
	const { AhaMoment } = require('ui-system/popups/aha-moment');
	const { AHA_STEP_DELAY_MS, AhaRunResult } = require('stafftrack/check-in-v3/aha-moments/const');
	const { AHA_STEPS } = require('stafftrack/check-in-v3/aha-moments/src/steps-config');
	const { loadOnboardingConfig, markEmployeeState } = require('stafftrack/check-in-v3/onboarding/api');
	const { EmployeeOnboardingStage, ONBOARDING_TYPE } = require('stafftrack/check-in-v3/onboarding/const');

	class AhaMomentsOrchestrator
	{
		/**
		 * @param {AhaMomentsHost} content
		 * @return {Promise<AhaRunResultValue>}
		 */
		static async runIfNeeded(content)
		{
			const config = await AhaMomentsOrchestrator.#loadConfig();

			if (!config || config.type !== ONBOARDING_TYPE.EMPLOYEE)
			{
				return AhaRunResult.NOT_APPLICABLE;
			}

			if (!content.isAhaScreenReady())
			{
				return AhaRunResult.ABORTED;
			}

			const visibleSteps = AhaMomentsOrchestrator.#getVisibleSteps(config, content);

			await AhaMomentsOrchestrator.#showSteps(visibleSteps, content);

			return AhaRunResult.STARTED;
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
		 * @return {AhaVisibleStep[]}
		 */
		static #getVisibleSteps(config, content)
		{
			const visibleSteps = [];
			for (let canonicalIndex = config.employeeAhaResumeIndex; canonicalIndex < AHA_STEPS.length; canonicalIndex++)
			{
				const step = AHA_STEPS[canonicalIndex];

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
		 * @return {Promise<void>}
		 */
		static async #showSteps(visibleSteps, content)
		{
			for (let i = 0; i < visibleSteps.length; i++)
			{
				const { step, canonicalIndex } = visibleSteps[i];
				const isLast = i === visibleSteps.length - 1;
				const progress = { current: i + 1, total: visibleSteps.length };

				// eslint-disable-next-line no-await-in-loop
				const action = await AhaMomentsOrchestrator.#showStep(step, content, progress, isLast);

				void markEmployeeState(EmployeeOnboardingStage.AHA, canonicalIndex + 1);

				if (action === 'stop')
				{
					return;
				}
			}
		}

		/**
		 * @param {AhaStepConfig} step
		 * @param {AhaMomentsHost} content
		 * @param {AhaStepProgress} progress
		 * @param {boolean} [isLast=false]
		 * @return {Promise<AhaStepAction>}
		 */
		static #showStep(step, content, progress, isLast = false)
		{
			return new Promise((resolve) => {
				const targetRef = step.getTargetRef(content);

				if (!targetRef)
				{
					resolve('next');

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
						setTimeout(() => resolve(advanced ? 'next' : 'stop'), AHA_STEP_DELAY_MS);
					},
				});
			});
		}
	}

	module.exports = {
		AhaMomentsOrchestrator,
		AhaRunResult,
	};
});
