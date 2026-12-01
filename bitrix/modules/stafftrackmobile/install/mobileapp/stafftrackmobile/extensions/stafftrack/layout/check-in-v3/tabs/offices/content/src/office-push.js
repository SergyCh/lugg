/**
 * @module stafftrack/layout/check-in-v3/tabs/offices/content/src/office-push
 */
jn.define('stafftrack/layout/check-in-v3/tabs/offices/content/src/office-push', (require, exports, module) => {
	const { loadOffice, LoadOfficeOutcomeKind } = require('stafftrack/layout/check-in-v3/office-detail');

	const PULL_EVENT = 'onPullEvent-stafftrack';
	const OFFICE_PULL_COMMANDS = new Set(['office_add', 'office_update']);
	const OFFICE_DELETE_COMMAND = 'office_delete';

	const officeIdOf = (params) => {
		const officeId = Number(params?.officeId);

		return Number.isInteger(officeId) && officeId > 0 ? officeId : null;
	};

	const mergePushedOffices = (offices, pushedOffices) => {
		const listedIds = new Set(offices.map(({ id }) => id));
		const unlistedOffices = [...pushedOffices.entries()]
			.filter(([officeId]) => !listedIds.has(officeId))
			.map(([, office]) => office);

		return [
			...offices.map((office) => (pushedOffices.has(office.id) ? pushedOffices.get(office.id) : office)),
			...unlistedOffices,
		].filter((office) => office !== null);
	};

	class OfficePush
	{
		#onOfficeChanged;
		#onOfficeLoaded;
		#onOfficeUnavailable;
		#tokens = new Map();
		#pushesDuringListLoad = new Set();

		/**
		 * @param {{
		 *     onOfficeChanged?: function(number): void,
		 *     onOfficeLoaded?: function(object): void,
		 *     onOfficeUnavailable?: function(number): void,
		 * }} options
		 */
		constructor({ onOfficeChanged = () => {}, onOfficeLoaded = () => {}, onOfficeUnavailable = () => {} })
		{
			this.#onOfficeChanged = onOfficeChanged;
			this.#onOfficeLoaded = onOfficeLoaded;
			this.#onOfficeUnavailable = onOfficeUnavailable;
		}

		subscribe()
		{
			BX.addCustomEvent(PULL_EVENT, this.#handlePull);
		}

		destroy()
		{
			BX.removeCustomEvent(PULL_EVENT, this.#handlePull);
			this.#tokens = new Map();
			this.#pushesDuringListLoad = new Set();
		}

		/**
		 * @param {Promise<?object[]>} listRequest
		 * @return {Promise<?object[]>}
		 */
		async trackListLoad(listRequest)
		{
			const pushedOffices = new Map();
			this.#pushesDuringListLoad.add(pushedOffices);

			try
			{
				const offices = await listRequest;

				return offices === null ? null : mergePushedOffices(offices, pushedOffices);
			}
			finally
			{
				this.#pushesDuringListLoad.delete(pushedOffices);
			}
		}

		#handlePull = (command, params) => {
			const officeId = officeIdOf(params);

			if (officeId === null)
			{
				return;
			}

			if (command === OFFICE_DELETE_COMMAND)
			{
				this.applyDeletion(officeId);
			}
			else if (OFFICE_PULL_COMMANDS.has(command))
			{
				void this.#applyPush(officeId);
			}
		};

		/**
		 * Applies a deletion known without a push the way the push of it does.
		 *
		 * @param {number} officeId
		 */
		applyDeletion(officeId)
		{
			this.#tokens.delete(officeId);
			this.#pushesDuringListLoad.forEach((pushedOffices) => pushedOffices.set(officeId, null));
			this.#onOfficeChanged(officeId);
			this.#onOfficeUnavailable(officeId);
		}

		async #applyPush(officeId)
		{
			const token = {};
			this.#tokens.set(officeId, token);
			const outcome = await loadOffice(officeId);

			if (this.#tokens.get(officeId) !== token)
			{
				return;
			}

			this.#tokens.delete(officeId);
			this.#onOfficeChanged(officeId);

			if (outcome.kind === LoadOfficeOutcomeKind.error)
			{
				return;
			}

			const office = outcome.kind === LoadOfficeOutcomeKind.loaded ? outcome.office : null;
			this.#pushesDuringListLoad.forEach((pushedOffices) => pushedOffices.set(officeId, office));

			if (office === null)
			{
				this.#onOfficeUnavailable(officeId);

				return;
			}

			this.#onOfficeLoaded(office);
		}
	}

	module.exports = { OfficePush };
});
