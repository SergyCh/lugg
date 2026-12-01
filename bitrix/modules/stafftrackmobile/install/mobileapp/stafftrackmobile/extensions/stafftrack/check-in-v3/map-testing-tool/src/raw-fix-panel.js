/**
 * @module stafftrack/check-in-v3/map-testing-tool/src/raw-fix-panel
 */
jn.define('stafftrack/check-in-v3/map-testing-tool/src/raw-fix-panel', (require, exports, module) => {
	const { Color, Indent } = require('tokens');
	const { Text3, Text5, Text6 } = require('ui-system/typography/text');
	const { IconView, Icon } = require('ui-system/blocks/icon');
	const { Button, ButtonDesign, ButtonSize } = require('ui-system/form/buttons/button');
	const { ScrollView } = require('layout/ui/scroll-view');
	const { HelpSheet } = require('stafftrack/check-in-v3/map-testing-tool/src/help-sheet');
	const {
		RawFixVerdict,
		RAW_FIX_VERDICT_COLORS,
		RAW_FIX_VERDICT_LABELS,
	} = require('stafftrack/check-in-v3/map-testing-tool/src/raw-fix-verdict');

	// The instruction for the section, written for a tester and kept where the section is, the way the
	// telemetry guide is. Inline ru text, matching the tool's existing help style.
	const GUIDE = Object.freeze({
		title: 'Сырые фиксы на карте',
		intro: 'Раздел показывает, что именно отдал GPS-модуль устройства и как это разобрал чекин: '
			+ 'какие фиксы приняты, какие отброшены и с какой заявленной точностью они пришли.',
		sections: [
			{
				key: 'steps',
				title: 'Порядок работы',
				text: '1. Нажмите «Очистить», иначе фиксы прошлого прогона смешаются с новыми.\n'
					+ '2. Нажмите «Запись» и не закрывайте инструмент.\n'
					+ '3. Пройдите сценарий: постойте на месте, затем пройдите 150–200 метров пешком.\n'
					+ '4. Нажмите «Стоп» — точки появятся на карте.\n'
					+ '5. Нажмите «Поделиться JSON» и отправьте результат разработчику.',
			},
			{
				key: 'reading',
				title: 'Как читать карту',
				text: 'Каждый фикс — пронумерованный пин, номер показывает порядок получения. Серая линия '
					+ 'соединяет фиксы по времени, поэтому видно, как шёл сырой ряд.\n'
					+ 'Цвет точки под пином — вердикт. Зелёная: фикс принят и участвует в построении '
					+ 'маршрута. Серая: фикс устарел, приложение получило его слишком поздно, чтобы по '
					+ 'нему судить. Красная: фикс отброшен как скачок — смещение, которого не даёт '
					+ 'никакое движение.\n'
					+ 'Кольцо вокруг точки — заявленная точность: чем оно шире, тем хуже устройство знает, '
					+ 'где находится. Тап по пину показывает время, точность и вердикт.',
			},
			{
				key: 'rules',
				title: 'Чем считается вердикт',
				text: 'Вердикт не придуман инструментом: фикс прогоняется через те же проверки, что и в '
					+ 'бою — правило свежести чекина и конечный автомат геопозиции. Поэтому «скачок» '
					+ 'здесь означает ровно то же, что запись «Отбраковка фикса» в журнале телеметрии.\n'
					+ 'Внутри остановки скачки не отбраковываются вовсе — так же устроен и боевой '
					+ 'алгоритм, поэтому красных точек на стоянке не будет.',
			},
			{
				key: 'limits',
				title: 'Ограничения',
				text: 'Фиксы приходят из общей геосессии чекина, у неё фильтр в 10 метров: пока вы стоите '
					+ 'на месте, новых фиксов почти нет, это нормально.\n'
					+ 'Сеанс хранит до 2000 фиксов; при переполнении старая половина прореживается вдвое, '
					+ 'чтобы начало прогона не пропало. На карту наносятся последние 300 — остальные '
					+ 'остаются в выгрузке JSON.',
			},
			{
				key: 'privacy',
				title: 'Что уезжает в буфер',
				text: 'Кнопка «Поделиться JSON» кладёт в буфер обмена весь сеанс: координаты, время, '
					+ 'точность и вердикт каждого фикса. Это ваши координаты — отправляйте только '
					+ 'разработчику и очищайте сеанс после разбора.\n'
					+ 'Запись доступна только со включённым меню разработчика и хранится в отдельном '
					+ 'контейнере инструмента: журнал телеметрии и очередь отправки она не трогает.',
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

	const LEGEND = Object.freeze([
		RawFixVerdict.ACCEPTED,
		RawFixVerdict.SKIPPED,
		RawFixVerdict.DROPPED,
	]);

	const renderHeaderText = (counts, isRecording) => {
		if (counts.total === 0)
		{
			return isRecording ? 'Идёт запись · фиксов пока нет' : 'Сеанс пуст';
		}

		return `${isRecording ? 'Идёт запись' : 'Сеанс'} · фиксов: ${counts.total}`;
	};

	const renderActions = ({ counts, isRecording, getTestId, onToggleRecording, onShare, onClear }) => View(
		{
			style: {
				flexDirection: 'row',
				alignItems: 'center',
				paddingTop: Indent.M.toNumber(),
			},
		},
		Button({
			testId: getTestId('raw-fix-toggle'),
			text: isRecording ? 'Стоп' : 'Запись',
			design: isRecording ? ButtonDesign.OUTLINE_ACCENT_2 : ButtonDesign.FILLED,
			size: ButtonSize.S,
			stretched: true,
			style: { flex: 1, marginRight: Indent.S.toNumber() },
			onClick: onToggleRecording,
		}),
		Button({
			testId: getTestId('raw-fix-share'),
			text: 'Поделиться JSON',
			design: ButtonDesign.OUTLINE,
			size: ButtonSize.S,
			stretched: true,
			disabled: counts.total === 0,
			style: { flex: 1, marginRight: Indent.S.toNumber() },
			onClick: onShare,
		}),
		Button({
			testId: getTestId('raw-fix-clear'),
			text: 'Очистить',
			design: ButtonDesign.OUTLINE,
			size: ButtonSize.S,
			stretched: true,
			disabled: counts.total === 0 || isRecording,
			style: { flex: 1 },
			onClick: onClear,
		}),
	);

	const renderLegendRow = ({ verdict, counts, getTestId }) => View(
		{
			style: {
				flexDirection: 'row',
				alignItems: 'center',
				paddingLeft: Indent.XL2.toNumber(),
				paddingRight: Indent.XL2.toNumber(),
				paddingVertical: Indent.S.toNumber(),
				borderBottomWidth: 1,
				borderBottomColor: Color.bgSeparatorSecondary.toHex(),
			},
			testId: getTestId(`raw-fix-legend-${verdict}`),
		},
		View({
			style: {
				width: 12,
				height: 12,
				borderRadius: 6,
				backgroundColor: RAW_FIX_VERDICT_COLORS[verdict],
				marginRight: Indent.M.toNumber(),
			},
		}),
		Text5({
			text: RAW_FIX_VERDICT_LABELS[verdict],
			color: Color.base2,
			style: { flex: 1 },
		}),
		Text5({
			text: String(counts[verdict] ?? 0),
			color: Color.base3,
			accent: true,
		}),
	);

	const renderSelected = ({ selectedCallout, getTestId }) => View(
		{
			style: {
				paddingHorizontal: Indent.XL2.toNumber(),
				paddingVertical: Indent.M.toNumber(),
				borderBottomWidth: 1,
				borderBottomColor: Color.bgSeparatorSecondary.toHex(),
			},
			testId: getTestId('raw-fix-selected'),
		},
		Text6({ text: selectedCallout, color: Color.base2 }),
	);

	const renderEmptyState = (getTestId) => View(
		{
			style: {
				paddingHorizontal: Indent.XL2.toNumber(),
				paddingTop: Indent.XL4.toNumber(),
			},
			testId: getTestId('raw-fix-empty'),
		},
		Text3({
			text: 'Сеанс пуст',
			color: Color.base2,
			accent: true,
		}),
		Text5({
			text: 'Нажмите «Запись» и пройдите сценарий. Фиксы приходят из общей геосессии чекина: '
				+ 'пока вы стоите на месте, новых почти не будет.',
			color: Color.base4,
			style: { paddingTop: Indent.XS.toNumber() },
		}),
	);

	const renderRenderNote = ({ renderedCount, totalCount, getTestId }) => View(
		{
			style: {
				paddingHorizontal: Indent.XL2.toNumber(),
				paddingTop: Indent.M.toNumber(),
			},
			testId: getTestId('raw-fix-render-note'),
		},
		Text6({
			text: `На карте показаны последние ${renderedCount} из ${totalCount}. Остальные — в выгрузке.`,
			color: Color.base4,
		}),
	);

	/**
	 * The raw fix section of the map testing tool: the recording controls over the tally of the session
	 * by verdict, the legend the map is read by and the label of the last tapped fix. Stateless by
	 * design, like the telemetry panel - the session and the handlers belong to the tool.
	 * @param {object} props
	 * @param {object} props.counts - the result of countRawFixVerdicts
	 * @param {boolean} props.isRecording
	 * @param {number} props.renderedCount
	 * @param {number} props.totalCount
	 * @param {?string} props.selectedCallout
	 * @param {Function} props.getTestId
	 * @param {Function} props.onToggleRecording
	 * @param {Function} props.onShare
	 * @param {Function} props.onClear
	 */
	const renderRawFixPanel = ({
		counts,
		isRecording,
		renderedCount,
		totalCount,
		selectedCallout,
		getTestId,
		onToggleRecording,
		onShare,
		onClear,
	}) => View(
		{
			style: { flex: 1 },
			testId: getTestId('raw-fix'),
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
					testId: getTestId('raw-fix-summary'),
					text: renderHeaderText(counts, isRecording),
					color: Color.base3,
					style: { flex: 1 },
				}),
				// Same info icon and drawer as every other section of the tool.
				IconView({
					testId: getTestId('raw-fix-info'),
					icon: Icon.INFO_CIRCLE,
					color: Color.base4,
					size: 24,
					style: { marginLeft: Indent.M.toNumber() },
					onClick: openGuide,
				}),
			),
			renderActions({ counts, isRecording, getTestId, onToggleRecording, onShare, onClear }),
		),
		ScrollView(
			{
				style: { flex: 1 },
				testId: getTestId('raw-fix-body'),
			},
			...(counts.total === 0
				? [renderEmptyState(getTestId)]
				: [
					selectedCallout ? renderSelected({ selectedCallout, getTestId }) : null,
					...LEGEND.map((verdict) => renderLegendRow({ verdict, counts, getTestId })),
					renderedCount < totalCount
						? renderRenderNote({ renderedCount, totalCount, getTestId })
						: null,
				]),
		),
	);

	module.exports = { renderRawFixPanel };
});
