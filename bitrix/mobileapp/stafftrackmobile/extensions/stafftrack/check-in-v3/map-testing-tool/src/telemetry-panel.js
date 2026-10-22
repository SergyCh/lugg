/**
 * @module stafftrack/check-in-v3/map-testing-tool/src/telemetry-panel
 */
jn.define('stafftrack/check-in-v3/map-testing-tool/src/telemetry-panel', (require, exports, module) => {
	const { Color, Indent } = require('tokens');
	const { Text3, Text5, Text6, Text7 } = require('ui-system/typography/text');
	const { IconView, Icon } = require('ui-system/blocks/icon');
	const { Button, ButtonDesign, ButtonSize } = require('ui-system/form/buttons/button');
	const { ScrollView } = require('layout/ui/scroll-view');
	const { HelpSheet } = require('stafftrack/check-in-v3/map-testing-tool/src/help-sheet');
	const { OutcomeTone } = require('stafftrack/check-in-v3/map-testing-tool/src/telemetry-view');

	// Wide enough for the "DD.MM" line above the clock, so titles of every row start at one edge.
	const TIME_COLUMN_WIDTH = 72;

	// The instruction for the section, written for a tester and kept where the section is: it opens in
	// the same drawer the marker catalogue uses, so the journal stays the content of the screen.
	// Inline ru text, matching the tool's existing help style.
	const GUIDE = Object.freeze({
		title: 'Журнал телеметрии',
		intro: 'Журнал показывает, на какой стадии обрывается запуск слежения за перемещением. '
			+ 'Он нужен, когда чекины не появились, а по внешним признакам причина не видна.',
		sections: [
			{
				key: 'steps',
				title: 'Порядок работы',
				text: '1. Нажмите «Очистить», иначе записи прошлого прогона смешаются с новыми.\n'
					+ '2. Выполните сценарий: откройте свой маршрут, сверните приложение, пройдите '
					+ '150–200 метров пешком, разверните приложение.\n'
					+ '3. Вернитесь на вкладку «Телеметрия» или нажмите «Обновить» — журнал перечитается.\n'
					+ '4. Прочитайте цепочку записей.\n'
					+ '5. Нажмите «Скопировать» и отправьте результат разработчику.',
			},
			{
				key: 'reading',
				title: 'Как читать цепочку',
				text: 'Свежие записи сверху, поэтому цепочка читается снизу вверх — от первой попытки к '
					+ 'последнему событию. Зелёная запись означает, что стадия прошла, серая — что её '
					+ 'пропустили, красная — что на ней всё и оборвалось. Когда запуск удался, цепочка '
					+ 'заканчивается зелёными записями «Цикл трекинга».\n'
					+ 'Номер запуска рядом с записью помогает не перепутать попытки между собой: у всех '
					+ 'записей одной попытки он одинаковый.',
			},
			{
				key: 'stages',
				title: 'Что означают стадии',
				text: 'Попытка старта — приложение решило запустить слежение.\n'
					+ 'Предусловия — проверка, можно ли вообще запускаться.\n'
					+ 'Настройки — загрузка настроек чекина с портала.\n'
					+ 'Разрешение геолокации — разрешён ли приложению доступ к местоположению.\n'
					+ 'Синхронизация рабочего времени — сверка рабочего дня с сервером.\n'
					+ 'Состояние рабочего дня — открыт день или уже закрыт.\n'
					+ 'Загрузка состояния — чтение того, что приложение сохранило на устройстве.\n'
					+ 'Геопозиция — получение координат от устройства.\n'
					+ 'Очередь отправки — точки, которые накопились и ждут отправки.\n'
					+ 'Отправка — передача накопленных точек на портал.\n'
					+ 'Цикл трекинга — само слежение: запустилось и работает.\n'
					+ 'Остановка рабочего дня — закрытие дня и остановка слежения.\n'
					+ 'Журнал — сам журнал: запись «отброшено» означает, что часть ранних записей '
					+ 'не поместилась и в цепочке их нет.',
			},
			{
				key: 'empty',
				title: 'Если журнал пуст',
				text: 'Вместо списка появится объяснение, что это значит и куда смотреть. Коротко: '
					+ 'ни одной попытки запуска не было.',
			},
			{
				key: 'copy',
				title: 'Что уезжает в буфер',
				text: 'Кнопка «Скопировать» кладёт в буфер обмена весь журнал целиком, без обрезки. '
					+ 'Координат в нём нет — ни ваших, ни чужих. Вставьте содержимое буфера в переписку '
					+ 'с разработчиком.',
			},
		],
	});

	const openGuide = () => {
		HelpSheet.open({
			title: GUIDE.title,
			description: GUIDE.intro,
			sections: GUIDE.sections,
		});
	};

	const TONE_COLORS = Object.freeze({
		[OutcomeTone.SUCCESS]: Color.accentMainSuccess,
		[OutcomeTone.FAILURE]: Color.accentMainAlert,
		[OutcomeTone.NEUTRAL]: Color.base2,
	});

	const renderHeaderText = (view) => {
		if (!view.isSingleVersion)
		{
			return `Сборки разные · записей: ${view.total}`;
		}

		return view.appVersion
			? `Сборка ${view.appVersion} · записей: ${view.total}`
			: `Записей: ${view.total}`;
	};

	const renderActions = ({ view, getTestId, onRefresh, onCopy, onClear }) => View(
		{
			style: {
				flexDirection: 'row',
				alignItems: 'center',
				paddingTop: Indent.M.toNumber(),
			},
		},
		Button({
			testId: getTestId('telemetry-refresh'),
			text: 'Обновить',
			design: ButtonDesign.OUTLINE,
			size: ButtonSize.S,
			stretched: true,
			style: { flex: 1, marginRight: Indent.S.toNumber() },
			onClick: onRefresh,
		}),
		Button({
			testId: getTestId('telemetry-copy'),
			text: 'Скопировать',
			design: ButtonDesign.FILLED,
			size: ButtonSize.S,
			stretched: true,
			disabled: view.total === 0,
			style: { flex: 1, marginRight: Indent.S.toNumber() },
			onClick: onCopy,
		}),
		Button({
			testId: getTestId('telemetry-clear'),
			text: 'Очистить',
			design: ButtonDesign.OUTLINE,
			size: ButtonSize.S,
			stretched: true,
			disabled: view.total === 0,
			style: { flex: 1 },
			onClick: onClear,
		}),
	);

	const renderRow = ({ row, getTestId }) => View(
		{
			style: {
				flexDirection: 'row',
				paddingLeft: Indent.XL2.toNumber(),
				paddingRight: Indent.XL2.toNumber(),
				paddingVertical: Indent.S.toNumber(),
				borderBottomWidth: 1,
				borderBottomColor: Color.bgSeparatorSecondary.toHex(),
			},
			testId: getTestId(`telemetry-${row.key}`),
		},
		View(
			{ style: { width: TIME_COLUMN_WIDTH } },
			row.day ? Text7({ text: row.day, color: Color.base4 }) : null,
			Text6({ text: row.time, color: Color.base3 }),
		),
		View(
			{ style: { flex: 1 } },
			Text5({
				text: row.title,
				color: TONE_COLORS[row.tone] || Color.base2,
				accent: true,
			}),
			row.details ? Text6({ text: row.details, color: Color.base4 }) : null,
		),
	);

	const renderEmptyState = (getTestId) => View(
		{
			style: {
				paddingHorizontal: Indent.XL2.toNumber(),
				paddingTop: Indent.XL4.toNumber(),
			},
			testId: getTestId('telemetry-empty'),
		},
		Text3({
			text: 'Журнал пуст',
			color: Color.base2,
			accent: true,
		}),
		Text5({
			text: 'Записи появляются на каждой попытке запустить слежение. Пусто после прогона — ни одной '
				+ 'попытки не было: проверьте рабочий день, разрешение геолокации и настройки чекина.',
			color: Color.base4,
			style: { paddingTop: Indent.XS.toNumber() },
		}),
	);

	/**
	 * The telemetry section of the map testing tool: the auto check-in journal, newest record first,
	 * over a header with the build version, the record count, the copy / clear / refresh actions and
	 * the info icon opening the guide. Stateless by design - the records and the handlers belong to
	 * the tool, so switching sections cannot leave a stale journal behind.
	 * @param {object} props
	 * @param {object} props.view - the result of buildTelemetryView
	 * @param {Function} props.getTestId
	 * @param {Function} props.onRefresh
	 * @param {Function} props.onCopy
	 * @param {Function} props.onClear
	 */
	const renderTelemetryPanel = ({ view, getTestId, onRefresh, onCopy, onClear }) => View(
		{
			style: { flex: 1 },
			testId: getTestId('telemetry'),
		},
		View(
			{
				style: {
					paddingHorizontal: Indent.XL2.toNumber(),
					paddingVertical: Indent.M.toNumber(),
					borderBottomWidth: 1,
					borderBottomColor: Color.bgSeparatorSecondary.toHex(),
				},
			},
			View(
				{ style: { flexDirection: 'row', alignItems: 'center' } },
				Text6({
					testId: getTestId('telemetry-summary'),
					text: renderHeaderText(view),
					color: Color.base3,
					style: { flex: 1 },
				}),
				// Same info icon and drawer as every row of the marker catalogue.
				IconView({
					testId: getTestId('telemetry-info'),
					icon: Icon.INFO_CIRCLE,
					color: Color.base4,
					size: 24,
					style: { marginLeft: Indent.M.toNumber() },
					onClick: openGuide,
				}),
			),
			renderActions({ view, getTestId, onRefresh, onCopy, onClear }),
		),
		ScrollView(
			{
				style: { flex: 1 },
				testId: getTestId('telemetry-list'),
			},
			...(view.total === 0
				? [renderEmptyState(getTestId)]
				: view.rows.map((row) => renderRow({ row, getTestId }))),
		),
	);

	module.exports = { renderTelemetryPanel };
});
