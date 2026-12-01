/**
 * @module stafftrack/office-selector/src/create-handler
 */
jn.define('stafftrack/office-selector/src/create-handler', (require, exports, module) => {
	const { requireLazy } = require('require-lazy');
	const { toSelectorItem } = require('stafftrack/office-selector/src/result');

	const OFFICE_FORM_EXTENSION = 'stafftrack:layout/check-in-v3/office-form';
	const FORM_CLOSE_EVENT = 'onViewRemoved';

	const defaultLoadOfficeForm = async () => {
		const { OfficeForm } = await requireLazy(OFFICE_FORM_EXTENSION, false) ?? {};

		return OfficeForm ?? null;
	};

	const toCreatedOffice = (office) => {
		const id = Number(office?.id);
		if (!Number.isInteger(id) || id <= 0)
		{
			return null;
		}

		const previewUrl = office.photos?.[0]?.previewUrl;

		return {
			id,
			title: typeof office.title === 'string' ? office.title : '',
			...(typeof previewUrl === 'string' && previewUrl !== '' ? { avatar: previewUrl } : {}),
		};
	};

	/**
	 * @param {{ loadOfficeForm?: function(): Promise<?object>, getParentWidget: function(): ?object }} options
	 * @return {function(): Promise<object>}
	 */
	const createOfficeCreationHandler = ({ loadOfficeForm = defaultLoadOfficeForm, getParentWidget }) => {
		let pendingCreation = null;

		const openForm = async () => {
			const OfficeForm = await loadOfficeForm();
			if (!OfficeForm)
			{
				throw new Error('Office form is not loaded');
			}

			return new Promise((resolve, reject) => {
				const onOfficeCreated = (office) => {
					const createdOffice = toCreatedOffice(office);
					if (createdOffice)
					{
						resolve(toSelectorItem(createdOffice));
					}
					else
					{
						reject(new Error('Created office has no id'));
					}
				};

				OfficeForm.openInBottomSheet({ parentWidget: getParentWidget?.(), onOfficeCreated })
					.then((sheet) => {
						if (!sheet)
						{
							reject(new Error('Office form is not opened'));

							return;
						}

						sheet.on?.(FORM_CLOSE_EVENT, () => reject(new Error('Office form is closed without creation')));
					})
					.catch(reject);
			});
		};

		const handler = () => {
			if (!pendingCreation)
			{
				const creation = openForm();
				const release = () => {
					pendingCreation = null;
				};
				creation.then(release).catch(release);
				pendingCreation = creation;
			}

			return pendingCreation;
		};
		handler.isCreating = () => pendingCreation !== null;

		return handler;
	};

	module.exports = { createOfficeCreationHandler };
});
