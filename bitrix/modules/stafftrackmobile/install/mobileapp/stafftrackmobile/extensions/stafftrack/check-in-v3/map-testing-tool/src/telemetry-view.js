/**
 * @module stafftrack/check-in-v3/map-testing-tool/src/telemetry-view
 */
jn.define('stafftrack/check-in-v3/map-testing-tool/src/telemetry-view', (require, exports, module) => {
	const { Type } = require('type');

	// Labels for the TelemetryStage / TelemetryOutcome / AppState values. Plain maps on purpose: a
	// record written by another build keeps its raw code in the list instead of dropping out of the
	// chain, which is exactly the case the journal is read for.
	const STAGE_LABELS = Object.freeze({
		start_attempt: 'Попытка старта',
		preconditions: 'Предусловия',
		settings: 'Настройки',
		permission_remembered: 'Память о выданном разрешении',
		permission_status: 'Разрешение геолокации',
		worktime_sync: 'Синхронизация рабочего времени',
		workday_state: 'Состояние рабочего дня',
		state_load: 'Загрузка состояния',
		position: 'Геопозиция',
		queue: 'Очередь отправки',
		send: 'Отправка',
		cycle: 'Цикл трекинга',
		workday_stop: 'Остановка рабочего дня',
		journal: 'Журнал',
	});

	const OUTCOME_LABELS = Object.freeze({
		ok: 'успех',
		failed: 'ошибка',
		timed_out: 'истекло ожидание',
		cancelled: 'отменено',
		skipped: 'пропущено',
		dropped: 'отброшено',
	});

	const APP_STATE_LABELS = Object.freeze({
		foreground: 'на экране',
		background: 'в фоне',
	});

	const OutcomeTone = Object.freeze({
		SUCCESS: 'success',
		FAILURE: 'failure',
		NEUTRAL: 'neutral',
	});

	const OUTCOME_TONES = Object.freeze({
		ok: OutcomeTone.SUCCESS,
		failed: OutcomeTone.FAILURE,
		timed_out: OutcomeTone.FAILURE,
		dropped: OutcomeTone.FAILURE,
		cancelled: OutcomeTone.NEUTRAL,
		skipped: OutcomeTone.NEUTRAL,
	});

	const NO_VALUE = '—';

	const pad = (value) => String(value).padStart(2, '0');
	const formatTime = (date) => `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
	const formatDay = (date) => `${pad(date.getDate())}.${pad(date.getMonth() + 1)}`;

	const label = (labels, code) => labels[code] || (Type.isNil(code) ? NO_VALUE : String(code));

	const buildDetails = (entry, isSingleVersion) => {
		const parts = [];

		if (!Type.isNil(entry.generation))
		{
			// "generation" in the journal, but the reader is a tester: the number only has to tell one
			// start attempt from another.
			parts.push(`запуск №${entry.generation}`);
		}

		if (!Type.isNil(entry.appState))
		{
			parts.push(label(APP_STATE_LABELS, entry.appState));
		}

		if (!Type.isNil(entry.count))
		{
			parts.push(`количество: ${entry.count}`);
		}

		if (!Type.isNil(entry.repeats))
		{
			// a run of identical events is stored as its first record and a number: without it the row
			// reads as a single event, and the offline stretch behind it disappears from the journal
			parts.push(`подряд: ${entry.repeats}`);
		}

		if (!isSingleVersion)
		{
			parts.push(`сборка ${entry.appVersion ?? NO_VALUE}`);
		}

		return parts.join(' · ');
	};

	/**
	 * Turns the raw journal of TrackingTelemetry into rows a tester can read: newest first, stages and
	 * outcomes spelled out, the build version lifted into a common header while every record shares it.
	 * @param {Array} records - whatever TrackingTelemetry.read() returned
	 * @returns {{
	 *     total: number,
	 *     appVersion: ?string,
	 *     isSingleVersion: boolean,
	 *     rows: Array<{
	 *         key: string,
	 *         day: ?string,
	 *         time: string,
	 *         title: string,
	 *         details: string,
	 *         tone: string,
	 *     }>,
	 * }}
	 */
	const buildTelemetryView = (records) => {
		const entries = (Array.isArray(records) ? records : []).filter((entry) => Type.isPlainObject(entry));

		// The journal is appended in order, but two records can share a millisecond, so the original
		// position breaks the tie and the chain stays in the order it was written.
		const ordered = entries
			.map((entry, index) => ({
				entry,
				index,
				time: Number.isFinite(entry.time) ? entry.time : null,
			}))
			.sort((left, right) => {
				if (left.time === right.time)
				{
					return right.index - left.index;
				}

				if (left.time === null)
				{
					return 1;
				}

				if (right.time === null)
				{
					return -1;
				}

				return right.time - left.time;
			})
		;

		const versions = new Set(entries.map((entry) => entry.appVersion ?? null));
		const isSingleVersion = versions.size <= 1;
		const appVersion = isSingleVersion ? ([...versions][0] ?? null) : null;

		// A 300-record journal spans days, so a bare HH:MM:SS would silently mix them. The day is
		// spelled out on every record that does not belong to the newest one's day.
		const newestTime = ordered.length > 0 ? ordered[0].time : null;
		const newestDay = newestTime === null ? null : formatDay(new Date(newestTime));

		const rows = ordered.map(({ entry, index, time }) => {
			const date = time === null ? null : new Date(time);
			const day = date === null ? null : formatDay(date);

			return {
				key: `record-${index}`,
				day: day !== null && day !== newestDay ? day : null,
				time: date === null ? NO_VALUE : formatTime(date),
				title: `${label(STAGE_LABELS, entry.stage)} · ${label(OUTCOME_LABELS, entry.outcome)}`,
				details: buildDetails(entry, isSingleVersion),
				tone: OUTCOME_TONES[entry.outcome] || OutcomeTone.NEUTRAL,
			};
		});

		return {
			total: rows.length,
			appVersion,
			isSingleVersion,
			rows,
		};
	};

	/**
	 * The whole journal as it leaves the device: records verbatim and in the order they were written,
	 * never trimmed, wrapped in an envelope that says when the copy was taken. Nothing is derived onto
	 * a record, so the "no coordinates" shape of the journal is what lands in the clipboard.
	 * @param {Array} records
	 * @param {number} [exportedAt]
	 * @returns {string}
	 */
	const buildClipboardPayload = (records, exportedAt = Date.now()) => {
		const entries = Array.isArray(records) ? records : [];

		return JSON.stringify(
			{
				exportedAt: new Date(exportedAt).toISOString(),
				appVersion: buildTelemetryView(entries).appVersion,
				count: entries.length,
				records: entries,
			},
			null,
			2,
		);
	};

	module.exports = { buildTelemetryView, buildClipboardPayload, OutcomeTone };
});
