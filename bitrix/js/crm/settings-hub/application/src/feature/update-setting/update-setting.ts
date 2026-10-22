import { Type } from 'main.core';

import { type SettingsStateController, type UpdateSettingHandler } from '../../context/settings-state';
import {
	type SettingObjectValue,
	type SettingValue,
	type SettingsPresentation,
} from '../../infrastructure/service/settings/types';
import { settingBindingRegistry } from '../../registry/setting-binding-registry';

export type SettingsUpdateService = Readonly<{
	update: (code: string, value: SettingValue) => Promise<SettingsPresentation>,
}>;

type UpdateErrorHandler = () => void;

const ignoreUpdateError: UpdateErrorHandler = () => {};

function isSettingObjectValue(value: SettingValue): value is SettingObjectValue
{
	return Type.isPlainObject(value);
}

export function createUpdateSetting(
	context: SettingsStateController,
	service: SettingsUpdateService,
	onError: UpdateErrorHandler = ignoreUpdateError,
): UpdateSettingHandler
{
	return async (id, projectedValue): Promise<void> => {
		const binding = settingBindingRegistry.get(id);
		const state = context.getHydrated(id);
		if (
			binding?.kind !== 'v2'
			|| state === null
			|| !state.canEdit
			|| context.isCodePending(binding.code)
		)
		{
			return;
		}

		const snapshot = state.setting;
		let value = projectedValue;
		if (binding.valuePath !== undefined)
		{
			if (!isSettingObjectValue(snapshot.value))
			{
				return;
			}

			value = { ...snapshot.value, [binding.valuePath]: projectedValue };
		}

		try
		{
			context.applyOptimisticValue(binding.code, value);
		}
		catch
		{
			return;
		}

		context.setPending(binding.code, true);
		try
		{
			const presentation = await service.update(binding.code, value);
			context.replacePresentation(presentation);
		}
		catch
		{
			context.restoreSnapshot(snapshot);
			onError();
		}
		finally
		{
			context.setPending(binding.code, false);
		}
	};
}
