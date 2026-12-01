/**
 * @module stafftrack/check-in-v2/cache
 */
jn.define('stafftrack/check-in-v2/cache', (require, exports, module) => {
	const { Geo } = require('utils/geo');

	const SHARED_STORAGE_KEY = 'check-in';
	const STORAGE_KEY = 'geo-cache';
	const CACHE_RADIUS_METERS = 30;
	const MAX_ENTRIES = 30;
	const CACHE_TTL_MONTHS = 3;

	class CheckInCacheStorage
	{
		constructor(props = {})
		{
			this.storage = props.storage || Application.sharedStorage(SHARED_STORAGE_KEY);
		}

		findByRadius(latitude, longitude, radius = CACHE_RADIUS_METERS)
		{
			const threshold = CheckInCacheStorage.#getExpirationThreshold();
			const entries = this.#getEntries();
			const freshEntries = entries.filter((entry) => (entry.timestamp ?? 0) >= threshold);

			if (freshEntries.length !== entries.length)
			{
				this.#setEntries(freshEntries);
			}

			for (const entry of freshEntries)
			{
				if (Geo.isWithinRadius(entry.latitude, entry.longitude, latitude, longitude, radius))
				{
					return entry;
				}
			}

			return null;
		}

		add({ latitude, longitude, address, snapshot })
		{
			const entries = this.#getEntries();

			entries.unshift({
				latitude,
				longitude,
				address,
				snapshot,
				timestamp: Date.now(),
			});

			if (entries.length > MAX_ENTRIES)
			{
				entries.length = MAX_ENTRIES;
			}

			this.#setEntries(entries);
		}

		static #getExpirationThreshold()
		{
			const threshold = new Date();
			threshold.setMonth(threshold.getMonth() - CACHE_TTL_MONTHS);

			return threshold.getTime();
		}

		#getEntries()
		{
			return this.storage.get(STORAGE_KEY) ?? [];
		}

		#setEntries(entries)
		{
			this.storage.set(STORAGE_KEY, entries);
		}
	}

	module.exports = {
		CheckInCacheStorage,
	};
});
