/**
 * @module stafftrack/check-in-v3/map-testing-tool
 */
jn.define('stafftrack/check-in-v3/map-testing-tool', (require, exports, module) => {
	const { Map: MapView, EventType } = require('layout/ui/map');
	const { ScrollView } = require('layout/ui/scroll-view');
	const { Color, Indent } = require('tokens');
	const { Text4, Capital } = require('ui-system/typography/text');
	const { IconView, Icon } = require('ui-system/blocks/icon');
	const { createTestIdGenerator } = require('utils/test');
	const { confirmDefaultAction, confirmDestructiveAction } = require('alert');
	const { showToast, showErrorToast } = require('toast');
	const { Loc } = require('loc');
	const { MarkerType } = require('stafftrack/layout/check-in-v3/marker-type');
	const { computeFanout } = require('stafftrack/layout/check-in-v3/tabs/shifts/content/src/route-fanout');
	const {
		DEFAULT_GAP_THRESHOLD_SEC,
		DEFAULT_GAP_DISTANCE_METERS,
	} = require('stafftrack/layout/check-in-v3/tabs/shifts/content/src/route-segmenter');
	const { getMapStatePresets } = require('stafftrack/check-in-v3/map-testing-tool/fixtures');
	const { HelpSheet } = require('stafftrack/check-in-v3/map-testing-tool/src/help-sheet');
	const { TrackingTelemetry } = require('stafftrack/check-in-v3/auto-check-in/telemetry');
	const {
		buildTelemetryView,
		buildClipboardPayload,
	} = require('stafftrack/check-in-v3/map-testing-tool/src/telemetry-view');
	const { renderTelemetryPanel } = require('stafftrack/check-in-v3/map-testing-tool/src/telemetry-panel');
	const {
		RawFixStore,
		buildRawFixPayload,
	} = require('stafftrack/check-in-v3/map-testing-tool/src/raw-fix-store');
	const { RawFixRecorder, StartRefusal } = require('stafftrack/check-in-v3/map-testing-tool/src/raw-fix-recorder');
	const {
		buildRawFixLayers,
		buildRawFixCallout,
		countRawFixVerdicts,
		parseRawFixNumber,
		findRawFixByNumber,
	} = require('stafftrack/check-in-v3/map-testing-tool/src/raw-fix-layers');
	const { renderRawFixPanel } = require('stafftrack/check-in-v3/map-testing-tool/src/raw-fix-panel');

	const MAP_URL = '/mobile/location/check-in-map.php?mapEngine=maplibre';
	const CENTER = [55.751, 37.6184];

	// Dev-only seeding page (stafftrack/dev/public/check-in-seed, web root symlinked at dev/stafftrack):
	// shipped outside lib/ so it never reaches clients in an update. The seed button reaches it over an
	// authorized HTTP POST, re-seeding against current server state on every tap (no client cache, no
	// status poll on open). The portal host is prepended at call time from the JN `currentDomain` global.
	const SEED_PAGE_PATH = '/dev/stafftrack/check-in-seed/';

	// Single fit padding shared by BOTH fit paths (#applySpec fitBounds AND the map's fitToLayers button,
	// which reads this via initMap). [top, right, bottom, left]: top clears the tallest marker's
	// above-anchor extent (EMPLOYEE_AVATAR is ~63px above its point), right clears the bottom-right
	// control buttons (zoom + fit). Exact px tuned on device.
	const FIT_PADDING = [80, 100, 48, 40];

	// Same-domain default user photo shipped with the main module; loads over the portal that also
	// serves the map page, so the "with photo" avatar renders offline and without external hosts.
	const DEMO_AVATAR_URL = '/bitrix/components/bitrix/main.user.link/templates/.default/images/nopic_user_100_noborder.gif';

	// Legacy (v2) drop-style engine types absent from the v3 MarkerType enum.
	// Values match location/check-in/src/marker-type.js; data shape matches MarkerIconFactory.
	const LAST_CHECK_IN_TYPE = 'lastcheckin';
	const LAST_AUTO_CHECK_IN_TYPE = 'lastautocheckin';
	const FIRST_CHECK_IN_TYPE = 'firstcheckin';
	const FIRST_AUTO_CHECK_IN_TYPE = 'firstautocheckin';
	const TRANSIT_AUTO_CHECK_IN_TYPE = 'transitautocheckin';

	const Section = Object.freeze({
		STATES: 'states',
		MARKERS: 'markers',
		TELEMETRY: 'telemetry',
		RAW_FIXES: 'rawfixes',
	});

	// Why a recording would not start. Every one of them is a refusal of the environment and not of the
	// tester, so each says what is missing rather than that something went wrong.
	const RAW_FIX_REFUSAL_MESSAGES = Object.freeze({
		[StartRefusal.FORBIDDEN]: 'M_STAFFTRACK_MTT_RAW_FIX_ERROR_FORBIDDEN',
		[StartRefusal.NO_CLASSIFIER]: 'M_STAFFTRACK_MTT_RAW_FIX_ERROR_NO_TRACKER',
		[StartRefusal.NO_REALTIME]: 'M_STAFFTRACK_MTT_RAW_FIX_ERROR_NO_REALTIME',
	});

	// Same route style config the orchestrator feeds into the map engine (Content.routeConfig).
	// Hand copy of the product's routeConfig (check-in-v3 shifts/content extension.js): the tool's whole
	// point is showing what the real map draws, so a drifted copy is worse than none. The product builds
	// its config inside the component and exports nothing, which is why this is a copy - keep the two
	// equal, weights included. The gap rule is the exception: it is taken from the segmenter, and a copy
	// of the old numbers here would draw the pauses of the tool by a rule the screen no longer follows.
	const ROUTE_LINE_WEIGHT = 6;
	const ROUTE_LINE_KANT = 2;
	const ROUTE_CONFIG = {
		gapThresholdSec: DEFAULT_GAP_THRESHOLD_SEC,
		gapDistanceMeters: DEFAULT_GAP_DISTANCE_METERS,
		backgroundLayer: {
			color: Color.base8.toHex(),
			weight: ROUTE_LINE_WEIGHT + (ROUTE_LINE_KANT * 2),
			opacity: 1,
			lineCap: 'round',
			lineJoin: 'round',
		},
		mainLayer: {
			color: Color.accentMainPrimary.toHex(),
			weight: ROUTE_LINE_WEIGHT,
			opacity: 1,
			lineCap: 'round',
			lineJoin: 'round',
		},
		dashLayer: {
			color: Color.accentMainPrimary.toHex(),
			weight: ROUTE_LINE_WEIGHT - 1,
			opacity: 1,
			lineCap: 'round',
			lineJoin: 'round',
			dashArray: '8, 6',
		},
	};

	const DEMO_LINE = [
		[55.7505, 37.6182],
		[55.7512, 37.6188],
		[55.7519, 37.6182],
		[55.7526, 37.6188],
	];

	// One path that carries BOTH line types, so the solid stretch and the gap bridge can be compared in
	// one frame instead of two presets apart. Split the way a real route is: the solid parts are the track
	// the app actually has, the middle is the stretch where the signal was lost while moving.
	const DEMO_MIXED_SOLID_A = [
		[55.7505, 37.6182],
		[55.7512, 37.6188],
		[55.7519, 37.6182],
	];
	const DEMO_MIXED_GAP = [
		[55.7519, 37.6182],
		[55.7533, 37.6205],
	];
	const DEMO_MIXED_SOLID_B = [
		[55.7533, 37.6205],
		[55.7540, 37.6199],
		[55.7546, 37.6206],
	];
	const DEMO_MIXED_BOUNDS = [...DEMO_MIXED_SOLID_A, ...DEMO_MIXED_GAP, ...DEMO_MIXED_SOLID_B];

	// Offset demo built with the same geometric pre-offset as the live team map / team presets
	// (route-fanout), NOT the engine's native line-offset. Feeding two identical tracks and taking
	// lane 1's shifted polyline yields one seamless polyline of even width; the native offset instead
	// broke the line into fragments of varying thickness.
	const DEMO_LINE_POINTS = DEMO_LINE.map(([lat, lon]) => ({ lat, lon }));
	const DEMO_OFFSET_SHIFTED = (
		computeFanout([
			{ lane: 0, track: DEMO_LINE_POINTS },
			{ lane: 1, track: DEMO_LINE_POINTS },
		]).get(1) || DEMO_LINE_POINTS
	).map((point) => [point.lat, point.lon]);

	// A dead-straight leg, purely so the heading arrow can be judged against it: on a bending path the
	// arrow's own angle and the line's local angle differ and the two read as unrelated drawings.
	const DEMO_STRAIGHT = [
		[55.7500, 37.6182],
		[55.7540, 37.6182],
	];

	const METERS_PER_LAT_DEGREE = 111320;

	const range = (count) => [...Array(count).keys()];

	const scatter = (index, total, radiusMeters) => {
		const angle = (index / total) * 2 * Math.PI;
		const latOffset = (radiusMeters * Math.cos(angle)) / METERS_PER_LAT_DEGREE;
		const lngOffset = (radiusMeters * Math.sin(angle))
			/ (METERS_PER_LAT_DEGREE * Math.cos((CENTER[0] * Math.PI) / 180));

		return [CENTER[0] + latOffset, CENTER[1] + lngOffset];
	};

	const marker = (id, type, data, coords = CENTER) => ({
		id,
		config: { coords, markerIcon: { type, data } },
	});

	const markerSpec = (id, title, help, type, data) => ({
		id,
		title,
		help,
		markers: [marker(id, type, data)],
		layers: [],
		clustering: null,
		grayscale: false,
		bounds: [CENTER],
		fitOptions: { maxZoom: 17 },
	});

	// Full catalogue of markers / clusters / lines with their state variants, split into two labelled
	// groups: legacy v2 drop-style icons and the new v3 ci-style icons (shared engine types live in v3).
	// Icons are described through the engine-native markerIcon:{type,data} contract; no factory bypass.
	const buildMarkerCatalog = () => {
		const teamMembers = [
			{ id: 201, name: 'Пётр Смирнов', avatarUrl: null },
			{ id: 202, name: 'Анна Кузнецова', avatarUrl: null },
			{ id: 203, name: 'Олег Попов', avatarUrl: null },
		];

		// The cluster disc has a layout of its own for every count up to eight and then spends its last
		// slot on a count of everyone left out, so the presets below sample that range: the smallest
		// layout, a middle one, the full ring and the overflow.
		// 3 m, not the 8 the single eight-member preset used: `scatter` spreads its points around a
		// circle of that radius, so the gap between neighbours GROWS as the count falls (9.4 m at five
		// against 3.3 m at fifteen). At eight metres the five-member preset came out as two separate
		// discs - the engine had every right to split points that far apart. Three keeps every count
		// inside one group.
		// Every third slot is left without a photo on purpose: the disc has to be judgeable both as a ring
		// of faces and with the app's placeholder mixed in, and with no photos at all every slot would be
		// the same drawing and the layout would be impossible to read.
		const clusterMembers = (count) => range(count).map((index) => marker(
			`cluster-${count}-member-${index}`,
			MarkerType.EMPLOYEE_AVATAR,
			{
				id: 300 + index,
				name: `Сотрудник ${index + 1}`,
				avatarUrl: index % 3 === 2 ? null : DEMO_AVATAR_URL,
			},
			scatter(index, count, 3),
		));

		const clusterSpec = (count, title, help) => ({
			id: `mk-cluster-${count}`,
			title,
			help,
			markers: clusterMembers(count),
			layers: [],
			clustering: {},
			grayscale: false,
			bounds: [CENTER],
			fitOptions: { maxZoom: 15 },
		});

		const routeClusterMarkers = range(6).map((index) => marker(
			`route-cluster-member-${index}`,
			index % 2 === 0 ? MarkerType.NUM_PIN : MarkerType.AUTO_DOT,
			index % 2 === 0 ? { num: index + 1 } : {},
			scatter(index, 6, 8),
		));

		const legacyItems = [
			markerSpec('mk-check-in', 'Ручной чекин (CHECK_IN)', 'Метка ручного чекина на карте прежней версии (v2): капля с временем отметки. Появляется там, где сотрудник вручную отметил своё присутствие.', MarkerType.CHECK_IN, { time: '12:30' }),
			markerSpec('mk-auto-check-in', 'Авто-чекин (AUTO_CHECK_IN)', 'Метка автоматического чекина на карте прежней версии (v2): капля с временем. Приложение ставит её само, когда фиксирует остановку сотрудника без ручной отметки.', MarkerType.AUTO_CHECK_IN, { time: '12:35' }),
			markerSpec('mk-last-check-in', 'Последний чекин (LAST_CHECK_IN)', 'Последний за день ручной чекин на карте прежней версии (v2): аватар сотрудника с временем отметки. Отмечает точку, где человек в последний раз отметился вручную.', LAST_CHECK_IN_TYPE, { id: 101, name: 'Иван Петров', avatarUrl: null, time: '12:40' }),
			markerSpec('mk-last-auto-check-in', 'Последний авто-чекин (LAST_AUTO_CHECK_IN)', 'Последний за день автоматический чекин на карте прежней версии (v2): аватар сотрудника с временем. Показывает, где приложение в последний раз зафиксировало остановку.', LAST_AUTO_CHECK_IN_TYPE, { id: 101, name: 'Иван Петров', avatarUrl: null, time: '12:45' }),
			markerSpec('mk-first-check-in', 'Первый чекин (FIRST_CHECK_IN)', 'Первый за день ручной чекин на карте прежней версии (v2): метка с временем начала. Отмечает место, где сотрудник впервые отметился утром.', FIRST_CHECK_IN_TYPE, { time: '09:00' }),
			markerSpec('mk-first-auto-check-in', 'Первый авто-чекин (FIRST_AUTO_CHECK_IN)', 'Первый за день автоматический чекин на карте прежней версии (v2): метка с временем. Приложение ставит её в первой зафиксированной остановке за день.', FIRST_AUTO_CHECK_IN_TYPE, { time: '09:05' }),
			markerSpec('mk-transit-auto-check-in', 'Транзитный авто-чекин (TRANSIT_AUTO_CHECK_IN)', 'Промежуточный автоматический чекин на карте прежней версии (v2): отметка, поставленная в пути между первой и последней остановками. Фиксирует движение сотрудника по маршруту.', TRANSIT_AUTO_CHECK_IN_TYPE, {}),
			{
				id: 'mk-route-cluster',
				title: 'Route-кластер (6)',
				help: 'Точки одного маршрута, оказавшиеся рядом, свёрнуты в общий маркер: номерные пины и авто-точки собираются вместе при отдалении карты. Разворачиваются обратно, когда приблизить нужный участок.',
				markers: routeClusterMarkers,
				layers: [],
				clustering: { mode: 'route' },
				grayscale: false,
				bounds: [CENTER],
				fitOptions: { maxZoom: 15 },
			},
		];

		const modernItems = [
			markerSpec('mk-employee-avatar-photo', 'Капля сотрудника (фото)', 'Сотрудник с загруженным фото: круглая капля, стоящая на своей точке. Появляется в конце дневного маршрута человека или в списке команды и показывает, где он находится.', MarkerType.EMPLOYEE_AVATAR, { id: 101, name: 'Иван Петров', avatarUrl: DEMO_AVATAR_URL }),
			markerSpec('mk-employee-avatar-empty', 'Капля сотрудника (без фото)', 'Сотрудник, у которого не загружено фото: в капле стоит заглушка приложения. Букв нет — инициалы это приём чатов и почты, для людей приложение их не использует.', MarkerType.EMPLOYEE_AVATAR, { id: 101, name: 'Иван Петров', avatarUrl: null }),
			markerSpec('mk-employee-avatar-badge', 'Капля с бейджем', 'На капле синий бейдж с числом: сколько чекинов у этого сотрудника за показанный день. Без числа капля остаётся пустой.', MarkerType.EMPLOYEE_AVATAR, { id: 101, name: 'Иван Петров', avatarUrl: DEMO_AVATAR_URL, checkInCount: 4 }),
			markerSpec('mk-employee-avatar-selected', 'Капля — выбранная', 'Выбранный сотрудник: тот же круг вытянут в острие. Капля приподнята над своей координатой на радиус точки (11 пикселей), чтобы не проглатывать чекин, который на этой координате нарисован: точка — это место, капля — кто там. Смотреть вместе с пресетом «Капля поверх точки».', MarkerType.EMPLOYEE_AVATAR, { id: 101, name: 'Иван Петров', avatarUrl: null, active: true }),
			{
				id: 'mk-pin-over-dot',
				title: 'Капля поверх точки',
				help: 'Как капля выбранного сотрудника стоит на своей точке — по макету. Острие капли приходит РОВНО в центр точки, и капля закрывает её собой: точка — это место, капля — кто там. Обводка одна и та же у обеих, 4 пикселя наружу и в цвет темы, поэтому на затемнённой карте они читаются как один объект, а не как два наложившихся. Оба маркера здесь стоят на одной координате.',
				markers: [
					marker('pin-over-dot-dot', MarkerType.NUM_PIN, { num: 5 }),
					marker('pin-over-dot-pin', MarkerType.EMPLOYEE_AVATAR, { id: 101, name: 'Иван Петров', avatarUrl: DEMO_AVATAR_URL, active: true }),
				],
				layers: [],
				clustering: null,
				grayscale: false,
				bounds: [CENTER],
				fitOptions: { maxZoom: 17 },
			},
			markerSpec('mk-current-location', 'Текущая геопозиция', 'Метка «вы здесь»: собственное текущее положение пользователя по GPS в форме капли. Появляется при просмотре своего сегодняшнего маршрута и двигается по карте в реальном времени.', MarkerType.CURRENT_LOCATION, { id: 101, name: 'Иван Петров', avatarUrl: null }),
			markerSpec('mk-num-pin', 'Точка — ручной чекин', 'Чекин, который сотрудник отметил сам: 14 пикселей заливки и обводка 4 пикселя наружу, по макету. Заливка сплошная — у авто-чекина она же с дыркой. Обводка в цвет темы — белая на светлой карте, почти чёрная на затемнённой; именно она отделяет синюю точку от синей линии, на которой она стоит. Порядковый номер отметки не рисуется: в макете его нет, номер живёт в списке событий дня.', MarkerType.NUM_PIN, { num: 3 }),
			markerSpec('mk-num-pin-active', 'Точка — выбранная', 'Точка на пути в выбранном состоянии: вокруг обводки появляется мягкое синее свечение. Появляется, когда этот чекин выбирают на карте или в списке событий дня.', MarkerType.NUM_PIN, { num: 3, active: true }),
			markerSpec('mk-num-pin-stale', 'Точка — приглушённая', 'Точка на пути в приглушённом виде: заливка уходит в серый, обводка остаётся. Так выглядят отметки старше порога свежести и отметки уже закрытого дня — точка не теряет своего места в семействе, теряет только цвет.', MarkerType.NUM_PIN, { num: 3, stale: true }),
			markerSpec('mk-auto-dot', 'Точка — авто-чекин', 'Чекин, который приложение поставило само на зафиксированной остановке: та же точка, что и ручная, с выбитой серединой. Тот же бокс 14, та же обводка 4 наружу, тот же синий — синего остаётся кольцо 3, а дырка 8 в цвет канта, поэтому она читается как дырка, а не как вторая заливка. Раньше авто-точка была инвертированной (белая заливка, синяя обводка), и это читалось как другой ТИП места, а не как то же место, записанное иначе.', MarkerType.AUTO_DOT, {}),
			markerSpec('mk-auto-dot-active', 'Точка (авто) — выбранная', 'Автоматическая точка-остановка в выбранном состоянии: подсвечена. Появляется, когда эту остановку выбирают на карте или в списке событий маршрута.', MarkerType.AUTO_DOT, { active: true }),
			markerSpec('mk-auto-dot-stale', 'Точка (авто) — приглушённая', 'Автоматическая точка-остановка в приглушённом виде: серее обычного. Так отображаются остановки старше порога свежести или относящиеся к закрытому дню.', MarkerType.AUTO_DOT, { stale: true }),
			markerSpec('mk-start-point', 'Старт маршрута (START_POINT)', 'Точка начала дневного маршрута с треугольной иконкой запуска: первая запись трека за день. 24 пикселя заливки и обводка 4 наружу — та же, что у точки и у кластера точек; раньше обводка была 2 пикселя и рисовалась ВНУТРЬ диска. Иконка внутри в цвет обводки, поэтому обе переворачиваются вместе с темой.', MarkerType.START_POINT, {}),
			markerSpec('mk-start-point-active', 'Старт маршрута — active', 'Точка начала маршрута в выбранном состоянии: подсвечена. Появляется, когда старт дня выбирают на карте или в списке событий.', MarkerType.START_POINT, { active: true }),
			markerSpec('mk-finish-point', 'Финиш маршрута (FINISH_POINT)', 'Точка конца дневного маршрута: последняя запись трека за день, когда она не совпала с каплей сотрудника. Те же 24 заливки и 4 обводки наружу, что у старта — от старта отличается только галочкой вместо треугольника.', MarkerType.FINISH_POINT, {}),
			markerSpec('mk-finish-point-active', 'Финиш маршрута — active', 'Точка конца маршрута в выбранном состоянии: подсвечена. Появляется, когда финиш дня выбирают на карте или в списке событий.', MarkerType.FINISH_POINT, { active: true }),
			markerSpec('mk-stack-2', 'Кластер точек (2)', 'Чекины, которые на этом приближении не разлепить, собраны в одну точку с их числом внутри. 24 пикселя заливки и та же обводка 4 пикселя, что у одиночной точки — семейство одно, а больший размер читается как «их тут больше». Раньше на этом месте была стопка из мелких дисков, которая пыталась расписать состав группы в размере, в котором его всё равно не прочитать.', MarkerType.STACK, { count: 2, discs: [{ kind: 'manual', num: 2 }, { kind: 'manual', num: 1 }] }),
			markerSpec('mk-stack-3', 'Кластер точек (3)', 'Три чекина в одном месте, свёрнутые в одну точку с числом 3. Состав группы (что тут было руками, а что поставило приложение) карта больше не расписывает — на это отвечает список событий дня.', MarkerType.STACK, { count: 3, discs: [{ kind: 'manual', num: 3 }, { kind: 'auto' }, { kind: 'manual', num: 1 }] }),
			markerSpec('mk-stack-5-active', 'Кластер точек (5) — выбранный', 'Кластер из пяти совпавших по месту чекинов в выбранном состоянии: подсвечен. Появляется, когда такую группу повторных визитов выбирают на карте.', MarkerType.STACK, { count: 5, discs: [{ kind: 'manual', num: 5 }, { kind: 'auto' }, { kind: 'green' }], active: true }),
			markerSpec('mk-stack-stale', 'Кластер точек (3) — приглушённый', 'Кластер совпавших по месту чекинов в приглушённом виде: заливка серая, обводка на месте. Так группа повторных визитов выглядит для уже закрытого дня.', MarkerType.STACK, { count: 3, discs: [{ kind: 'manual', num: 3 }, { kind: 'auto' }, { kind: 'green' }], stale: true }),
			markerSpec('mk-finish-group', 'Групповой финиш (FINISH_GROUP)', 'Несколько сотрудников закончили день в одной точке (в пределах 30 метров) — в обзоре команды их капли снимаются и на их месте встаёт вот это. Никакого «финиша» здесь не рисуется и не рисовалось: заменяются капли людей, а не флажки. Это то же самое, что кластер сотрудников — больше одного человека в одном месте, — поэтому теперь это ОДИН и тот же диск, а не второй рисунок той же идеи.', MarkerType.FINISH_GROUP, { members: teamMembers }),
			clusterSpec(2, 'Кластер (2)', 'Двое сотрудников рядом в общем обзоре карты: их метки сворачиваются в общий кружок. На малых числах аватары крупнее — места в кружке хватает.'),
			clusterSpec(5, 'Кластер (5)', 'Пять сотрудников рядом, свёрнутых в общий кружок: аватары мельчают и укладываются кольцом, чтобы поместиться.'),
			clusterSpec(8, 'Кластер (8)', 'Восемь сотрудников рядом — полное кольцо аватаров. Это последнее число, у которого есть своя раскладка.'),
			clusterSpec(15, 'Кластер (15) — перебор', 'Сотрудников больше, чем мест в кружке: кольцо остаётся из восьми, а нижний аватар затемняется и показывает, сколько людей НЕ попало в кружок (15 - 8 = 7), а не сколько их всего.'),
			{
				id: 'mk-line-solid',
				title: 'Линия — сплошная',
				help: 'Сплошная линия маршрута: непрерывный трек по геоданным между точками. Рисуется на участках, где сигнал не терялся и путь известен точно.',
				markers: [],
				layers: [
					{ id: 'demo-line-bg', config: { type: 'polyline', points: DEMO_LINE, options: ROUTE_CONFIG.backgroundLayer } },
					{ id: 'demo-line-main', config: { type: 'polyline', points: DEMO_LINE, options: ROUTE_CONFIG.mainLayer } },
				],
				clustering: null,
				grayscale: false,
				bounds: DEMO_LINE,
			},
			{
				id: 'mk-line-mixed',
				title: 'Путь — сплошная + разрыв',
				help: 'Оба типа линии на одном пути: сплошные участки — трек, который у приложения есть, пунктир в середине — участок, где сигнал потерялся в движении, и путь между двумя концами неизвестен. Подложка под линией одна и та же у обоих типов и следует теме: светлая на светлой карте, тёмная на затемнённой. На пути стоят старт, номерной чекин, авто-точка и кружок конца.',
				markers: [
					marker('mixed-start', MarkerType.START_POINT, {}, DEMO_MIXED_SOLID_A[0]),
					marker('mixed-num', MarkerType.NUM_PIN, { num: 1 }, DEMO_MIXED_SOLID_A[1]),
					marker('mixed-auto', MarkerType.AUTO_DOT, {}, DEMO_MIXED_SOLID_B[1]),
					marker('mixed-end', MarkerType.ROUTE_END, {}, DEMO_MIXED_SOLID_B[2]),
				],
				layers: [
					{ id: 'mixed-a-bg', config: { type: 'polyline', points: DEMO_MIXED_SOLID_A, options: ROUTE_CONFIG.backgroundLayer } },
					{ id: 'mixed-a-main', config: { type: 'polyline', points: DEMO_MIXED_SOLID_A, options: ROUTE_CONFIG.mainLayer } },
					{ id: 'mixed-gap-bg', config: { type: 'polyline', points: DEMO_MIXED_GAP, options: ROUTE_CONFIG.backgroundLayer } },
					{ id: 'mixed-gap', config: { type: 'polyline', points: DEMO_MIXED_GAP, options: ROUTE_CONFIG.dashLayer } },
					{ id: 'mixed-b-bg', config: { type: 'polyline', points: DEMO_MIXED_SOLID_B, options: ROUTE_CONFIG.backgroundLayer } },
					{ id: 'mixed-b-main', config: { type: 'polyline', points: DEMO_MIXED_SOLID_B, options: ROUTE_CONFIG.mainLayer } },
				],
				clustering: null,
				grayscale: false,
				bounds: DEMO_MIXED_BOUNDS,
				fitOptions: { maxZoom: 17 },
			},
			{
				id: 'mk-line-heading',
				title: 'Путь — направление',
				help: 'Большая стрелка направления, перерисованная по кадрам «пример направления»: сплошной наконечник над шахтой ровной толщины 4 пикселя, 136 пикселей в длину. Стоит РЯДОМ с линией — сдвиг 20 пикселей применяется ПОСЛЕ поворота, поэтому стрелка всегда сбоку от линии, в какую бы сторону ни шёл человек. Нужна там, где ни старт, ни финиш не попали в экран и по самой линии не понять направления. Серый инвертируется по теме: тёмный на светлой карте, светлый на затемнённой. Линия здесь нарочно прямая: на изломе угол стрелки и местный угол линии расходятся, и два рисунка перестают читаться как один.',
				markers: [
					marker('heading-dot', MarkerType.NUM_PIN, { num: 2 }, [55.7530, 37.6182]),
				],
				layers: [
					{ id: 'heading-bg', config: { type: 'polyline', points: DEMO_STRAIGHT, options: ROUTE_CONFIG.backgroundLayer } },
					{ id: 'heading-main', config: { type: 'polyline', points: DEMO_STRAIGHT, options: ROUTE_CONFIG.mainLayer } },
					{
						id: 'heading-arrows',
						config: {
							type: 'headings',
							// One candidate beside the middle of the straight leg, carrying that leg's own
							// bearing (due north). A layer and not a marker: the arrow is a feature of the
							// engine's symbol layer, the way the screen sends it (route-assets, route-headings).
							// No straightMercatorMeters - the room an arrow has is what the screen measures on a
							// real route, and the engine reads a missing one as "fits", which is what a preset
							// showing the glyph wants at every zoom.
							points: [{ lat: 55.7520, lng: 37.6182, bearing: 0, order: 0 }],
						},
					},
				],
				clustering: null,
				grayscale: false,
				bounds: DEMO_STRAIGHT,
				fitOptions: { maxZoom: 17 },
			},
			{
				id: 'mk-line-dash',
				title: 'Линия — пунктир (разрыв)',
				help: 'Пунктирный участок маршрута: мостик через разрыв геоданных. Появляется там, где связь пропадала и точный путь между двумя точками неизвестен.',
				markers: [],
				layers: [
					{ id: 'demo-line-dash', config: { type: 'polyline', points: DEMO_LINE, options: ROUTE_CONFIG.dashLayer } },
				],
				clustering: null,
				grayscale: false,
				bounds: DEMO_LINE,
			},
			{
				id: 'mk-line-offset',
				title: 'Линия — разведение (offset)',
				help: 'Разведение наложенных маршрутов «колодой карт»: на общем участке линии сотрудников сдвигаются вбок на небольшой шаг, чтобы читаться раздельно и не сливаться в одну жирную полосу. Сдвиг геометрический — вторая линия остаётся одной сплошной полосой ровной толщины и не рвётся на фрагменты. Здесь показаны опорная линия и вторая, сдвинутая на шаг лейна.',
				markers: [],
				layers: [
					{ id: 'demo-offset-base', config: { type: 'polyline', points: DEMO_LINE, options: ROUTE_CONFIG.mainLayer } },
					{ id: 'demo-offset-shifted', config: { type: 'polyline', points: DEMO_OFFSET_SHIFTED, options: { ...ROUTE_CONFIG.mainLayer, color: '#df532d' } } },
				],
				clustering: null,
				grayscale: false,
				bounds: DEMO_LINE,
			},
			{
				id: 'mk-line-gradient',
				title: 'Линия — свежесть (градиент)',
				help: 'Свежесть маршрута градиентом: старая часть линии выцветает в серый, а свежая остаётся цветной, переход между ними плавный. Так на карте видно, какой отрезок пути пройден давно, а какой — только что.',
				markers: [],
				layers: [
					// gradientStops: grey head (#97a2b2, matches route-line-freshness STALE_LINE_COLOR) fading into the route colour.
					{
						id: 'demo-gradient',
						config: {
							type: 'polyline',
							points: DEMO_LINE,
							options: {
								...ROUTE_CONFIG.mainLayer,
								gradientStops: [[0, '#97a2b2'], [0.5, '#97a2b2'], [0.8, ROUTE_CONFIG.mainLayer.color], [1, ROUTE_CONFIG.mainLayer.color]],
							},
						},
					},
				],
				clustering: null,
				grayscale: false,
				bounds: DEMO_LINE,
			},
		];

		return [
			{ id: 'v3', groupTitle: 'Чекин v3', items: modernItems },
			{ id: 'v2', groupTitle: 'Чекин v2 (legacy)', items: legacyItems },
		];
	};

	/**
	 * Manual testing tool: a live check-in map plus a section selector. Draws every marker / cluster
	 * / line state (the MARKERS section) and every whole-map preset (the STATES section) on demand,
	 * built from the same pure route builders as the production render, with no portal data, Redux, Geo or
	 * timeman runtime coupling. The TELEMETRY section is the only reader of the auto check-in journal:
	 * on a stand it is the way a diagnostic record leaves the device.
	 */
	class MapStatesTestingTool extends LayoutComponent
	{
		constructor(props)
		{
			super(props);

			this.mapRef = null;
			this.catalog = buildMarkerCatalog();
			this.presets = getMapStatePresets(ROUTE_CONFIG);

			// Built once and shared by the panel and the recorder: the session has one owner, and a second
			// store over the same record would append to a copy of it made before the last write.
			this.rawFixStore = new RawFixStore();
			this.rawFixRecorder = new RawFixRecorder({
				store: this.rawFixStore,
				onFix: () => this.#onRawFixRecorded(),
			});

			this.state = {
				isMapReady: false,
				activeSection: Section.STATES,
				selectedId: null,
				telemetryRecords: [],
				rawFixes: [],
				isRecordingRawFixes: false,
				selectedRawFixCallout: null,
			};

			this.getTestId = createTestIdGenerator({
				prefix: 'map-testing-tool',
				context: this,
			});
		}

		render()
		{
			return View(
				{
					style: { flex: 1, flexDirection: 'column' },
					testId: this.getTestId('root'),
				},
				this.#renderMap(),
				this.#renderPanel(),
			);
		}

		#renderMap()
		{
			return View(
				{ style: { flex: 3 }, testId: this.getTestId('map') },
				MapView({
					ref: (ref) => {
						this.mapRef = ref;
					},
					mapUrl: MAP_URL,
					isLoading: !this.state.isMapReady,
					onReceiveEvent: this.#onReceiveEvent,
				}),
			);
		}

		// The recording outlives neither the screen nor the section: the shared geoposition session counts
		// its subscribers, and one left behind here would keep the receiver up for a tool nobody has open.
		componentWillUnmount()
		{
			this.rawFixRecorder.stop();
		}

		#onReceiveEvent = (event) => {
			if (event.eventType === EventType.MARKER_CLICKED)
			{
				this.#onRawFixMarkerTap(event.data?.markerId);

				return;
			}

			if (event.eventType === EventType.PAGE_WITH_MAP_LOADED)
			{
				this.mapRef?.initMap({ mapCenter: CENTER, fitBoundsPadding: FIT_PADDING });

				// Auto-select and draw the first selectable item of the active section, so the live map
				// is never blank on open and the list shows a highlighted row right away.
				const firstItem = this.#firstSelectableItem();

				this.setState(
					{
						isMapReady: true,
						selectedId: firstItem ? firstItem.id : null,
					},
					() => {
						if (firstItem)
						{
							this.#applySpec(firstItem);

							return;
						}

						// The map can turn ready AFTER the tester reached the raw fix section: the draw of
						// the entry was a no-op then, and nothing else repaints a session that is not
						// growing - so the entry's draw is repeated here.
						if (this.state.activeSection === Section.RAW_FIXES)
						{
							this.#drawRawFixes({ fitBounds: true });
						}
					},
				);
			}
		};

		#renderPanel()
		{
			return View(
				{
					style: {
						flex: 2,
						backgroundColor: Color.bgContentPrimary.toHex(),
					},
					testId: this.getTestId('panel'),
				},
				this.#renderSectionTabs(),
				this.#renderSectionBody(),
			);
		}

		#renderSectionBody()
		{
			if (this.state.activeSection === Section.RAW_FIXES)
			{
				return this.#renderRawFixPanel();
			}

			if (this.state.activeSection !== Section.TELEMETRY)
			{
				return this.#renderList();
			}

			return renderTelemetryPanel({
				view: buildTelemetryView(this.state.telemetryRecords),
				getTestId: this.getTestId,
				onRefresh: () => this.#reloadTelemetry(),
				onCopy: () => this.#onCopyTelemetry(),
				onClear: () => this.#onClearTelemetry(),
			});
		}

		#renderSectionTabs()
		{
			return View(
				{
					style: {
						flexDirection: 'row',
						borderBottomWidth: 1,
						borderBottomColor: Color.bgSeparatorSecondary.toHex(),
					},
				},
				this.#renderTab(Section.STATES, 'Состояния'),
				this.#renderTab(Section.MARKERS, 'Маркеры'),
				this.#renderTab(Section.TELEMETRY, 'Телеметрия'),
				this.#renderTab(Section.RAW_FIXES, 'Фиксы'),
			);
		}

		#renderTab(section, title)
		{
			const isActive = this.state.activeSection === section;

			return View(
				{
					style: {
						flex: 1,
						alignItems: 'center',
						paddingVertical: Indent.M.toNumber(),
						backgroundColor: isActive ? Color.accentMainPrimary.toHex() : Color.bgContentPrimary.toHex(),
					},
					onClick: () => this.#onSelectSection(section),
					testId: this.getTestId(`tab-${section}`),
				},
				Text4({
					text: title,
					color: isActive ? Color.baseWhiteFixed : Color.base1,
				}),
			);
		}

		#renderList()
		{
			// ScrollView renders rows as direct children of render(), so setState repaints them and the
			// selection highlight appears immediately (native ListView caches cells and skips renderItem).
			return ScrollView(
				{
					style: { flex: 1 },
					testId: this.getTestId('list'),
				},
				...this.#renderRows(),
			);
		}

		#renderRows()
		{
			// The MARKERS section is split into labelled groups (non-selectable headers + marker rows);
			// the STATES section stays flat.
			if (this.state.activeSection === Section.MARKERS)
			{
				return this.catalog.reduce((rows, group) => {
					rows.push(this.#renderGroupHeader(group));
					group.items.forEach((item) => rows.push(this.#renderRow(item)));

					return rows;
				}, []);
			}

			return this.#activeItems().map((item) => this.#renderRow(item));
		}

		#renderGroupHeader(group)
		{
			return View(
				{
					style: {
						paddingLeft: Indent.XL2.toNumber(),
						paddingRight: Indent.XL2.toNumber(),
						paddingTop: Indent.XL.toNumber(),
						paddingBottom: Indent.XS.toNumber(),
						backgroundColor: Color.bgContentPrimary.toHex(),
					},
					testId: this.getTestId(`group-${group.id}`),
				},
				Capital({
					text: group.groupTitle,
					color: Color.base4,
				}),
			);
		}

		// Flat list of selectable items for the active section (group headers excluded).
		#activeItems()
		{
			return this.#sectionItems(this.state.activeSection);
		}

		#sectionItems(section)
		{
			if (section === Section.MARKERS)
			{
				return this.catalog.reduce((items, group) => items.concat(group.items), []);
			}

			if (section === Section.STATES)
			{
				return this.presets;
			}

			// Neither of the remaining sections is a catalogue: the telemetry one draws nothing on the map
			// at all, and the raw fix one draws a recorded session rather than an item picked from a list.
			return [];
		}

		#firstSelectableItem(section = this.state.activeSection)
		{
			return this.#sectionItems(section)[0] || null;
		}

		#renderRow(item)
		{
			const isSelected = this.state.selectedId === item.id;

			return View(
				{
					style: {
						flexDirection: 'row',
						alignItems: 'center',
						// Selected row keeps its title aligned: accent bar (XS) + left padding (L) === XL2.
						paddingLeft: isSelected ? Indent.L.toNumber() : Indent.XL2.toNumber(),
						paddingRight: Indent.XL2.toNumber(),
						paddingVertical: Indent.L.toNumber(),
						borderBottomWidth: 1,
						borderBottomColor: Color.bgSeparatorSecondary.toHex(),
						borderLeftWidth: isSelected ? Indent.XS.toNumber() : 0,
						borderLeftColor: Color.accentMainPrimary.toHex(),
						backgroundColor: isSelected ? Color.accentSoftBlue3.toHex() : Color.bgContentPrimary.toHex(),
					},
					onClick: () => this.#onSelect(item),
					testId: this.getTestId(`item-${item.id}`),
				},
				Text4({
					text: item.title,
					color: isSelected ? Color.accentMainPrimary : undefined,
					accent: isSelected,
					style: { flex: 1 },
				}),
				this.#renderSeedIcon(item),
				this.#renderInfoIcon(item),
			);
		}

		// Seed icon with its own tap zone: only on presets that declare a dev-seed scenario. Tapping it
		// creates the case's data on the server (behind a confirm) instead of selecting the row. The info
		// icon stays rightmost so every row lines up whether or not it has a seed button.
		#renderSeedIcon(item)
		{
			if (!item.seed)
			{
				return null;
			}

			return IconView({
				testId: this.getTestId(`seed-${item.id}`),
				icon: Icon.MAGIC_WAND,
				color: Color.accentMainPrimary,
				size: 24,
				style: { marginLeft: Indent.M.toNumber() },
				onClick: () => this.#onSeed(item),
			});
		}

		// Info icon with its own tap zone: tapping it opens the help drawer instead of selecting the row.
		#renderInfoIcon(item)
		{
			return IconView({
				testId: this.getTestId(`info-${item.id}`),
				icon: Icon.INFO_CIRCLE,
				color: Color.base4,
				size: 24,
				style: { marginLeft: Indent.M.toNumber() },
				onClick: () => this.#onShowHelp(item),
			});
		}

		#onShowHelp(item)
		{
			HelpSheet.open({
				title: item.title,
				description: item.help,
				seed: item.seed || null,
			});
		}

		#onSeed(item)
		{
			const { seed } = item;
			if (!seed)
			{
				return;
			}

			// The first gate check happens on the server on this tap; the tool itself needs no network to
			// open, so the status endpoint is never polled up front.
			confirmDefaultAction({
				title: Loc.getMessage('M_STAFFTRACK_MTT_SEED_CONFIRM_TITLE'),
				description: seed.mode === 'append'
					? Loc.getMessage('M_STAFFTRACK_MTT_SEED_CONFIRM_DESC_APPEND')
					: Loc.getMessage('M_STAFFTRACK_MTT_SEED_CONFIRM_DESC_RESET'),
				actionButtonText: Loc.getMessage('M_STAFFTRACK_MTT_SEED_CONFIRM_ACTION'),
				onAction: () => this.#runSeed(seed),
			});
		}

		#runSeed(seed)
		{
			// Authorized POST to the dev page. `params` is a JSON string per the page contract; the reply
			// body is the raw JSON payload. `X-Requested-With` marks it as AJAX. Raw BX.ajax does NOT inject
			// the session (only BX.ajax.runAction does), so the session id is passed explicitly: the
			// `X-Bitrix-Csrf-Token` header is the load-bearing path (check_bitrix_sessid reads it via
			// getHeader, independent of POST body parsing), and the `sessid` field mirrors the dev page's
			// own inline form for parity when the body is parsed into $_POST.
			const sessid = BX.bitrix_sessid();

			void BX.ajax({
				url: `${currentDomain}${SEED_PAGE_PATH}`,
				method: 'POST',
				dataType: 'json',
				data: {
					action: 'seed',
					scenarioId: seed.scenarioId,
					params: JSON.stringify(seed.params || {}),
					sessid,
				},
				headers: {
					'X-Requested-With': 'XMLHttpRequest',
					'X-Bitrix-Csrf-Token': sessid,
				},
				prepareData: true,
			})
				.then((response) => this.#onSeedResponse(response, seed))
				.catch((error) => this.#onSeedTransportError(error))
			;
		}

		// Transport-level failure (page unreachable, non-JSON body, network) as opposed to a domain error,
		// which arrives as valid JSON and is handled in #onSeedResponse. Logs the HTTP status and a short
		// response fragment so on device a 404 (missing web symlink) reads differently from an HTML-200
		// (sessid gate rejected -> login page rendered instead of JSON). User-facing text stays generic.
		#onSeedTransportError(error)
		{
			const xhr = error?.xhr || error;
			const status = xhr?.status;
			const bodyStart = typeof xhr?.responseText === 'string' ? xhr.responseText.slice(0, 200) : undefined;

			console.error('[map-testing-tool] seed request failed', { status, bodyStart });

			showErrorToast({ message: Loc.getMessage('M_STAFFTRACK_MTT_SEED_ERROR_GENERIC') });
		}

		#onSeedResponse(response, seed)
		{
			if (Array.isArray(response?.errors) && response.errors.length > 0)
			{
				this.#onSeedError(response, seed);

				return;
			}

			if (Array.isArray(response?.seededUserIds))
			{
				this.#onSeedSuccess(response, seed);

				return;
			}

			showErrorToast({ message: Loc.getMessage('M_STAFFTRACK_MTT_SEED_ERROR_GENERIC') });
		}

		#onSeedSuccess(data, seed)
		{
			if (data.degraded === true)
			{
				// N/M are participant counts. seededUserIds already includes the manager, so the target is
				// the scenario's target subordinates plus that manager, keeping the "N of M" ratio honest.
				const seededCount = Array.isArray(data.seededUserIds) ? data.seededUserIds.length : 0;
				const targetParticipants = (seed.targetSubordinates || 0) + 1;

				showToast({
					message: Loc.getMessage('M_STAFFTRACK_MTT_SEED_DEGRADED', {
						'#CURRENT#': seededCount,
						'#TARGET#': targetParticipants,
					}),
				});

				return;
			}

			showToast({ message: Loc.getMessage('M_STAFFTRACK_MTT_SEED_SUCCESS') });
		}

		#onSeedError(response, seed)
		{
			const code = response?.errors?.[0]?.code;

			let message;
			if (code === 'NOT_ENOUGH_SUBORDINATES')
			{
				message = Loc.getMessage('M_STAFFTRACK_MTT_SEED_ERROR_NOT_ENOUGH', { '#MIN#': seed.minSubordinates });
			}
			else if (code === 'DEV_SEED_DISABLED')
			{
				message = Loc.getMessage('M_STAFFTRACK_MTT_SEED_ERROR_DISABLED');
			}
			else if (code === 'SCENARIO_UNKNOWN')
			{
				message = Loc.getMessage('M_STAFFTRACK_MTT_SEED_ERROR_UNKNOWN');
			}
			else
			{
				message = Loc.getMessage('M_STAFFTRACK_MTT_SEED_ERROR_GENERIC');
			}

			showErrorToast({ message });
		}

		#onSelectSection(section)
		{
			if (section === this.state.activeSection)
			{
				return;
			}

			// Switching sections auto-selects and draws the first item of the new section.
			const firstItem = this.#firstSelectableItem(section);
			const nextState = {
				activeSection: section,
				selectedId: firstItem ? firstItem.id : null,
			};

			// The recording outlives neither the screen nor the section (the unmount says as much): a
			// switch away stops it, or the receiver stays up - and the button of the section would come
			// back saying "recording" over a recorder already stopped by the unmount of the screen.
			// Unconditionally, not by isRecordingRawFixes: a start still waiting on its permission has
			// not set the flag yet, and only the stop's generation bump keeps it from subscribing to the
			// receiver after the tester has already left the section (StartRefusal.DISPOSED).
			if (this.state.activeSection === Section.RAW_FIXES)
			{
				this.rawFixRecorder.stop();
				nextState.isRecordingRawFixes = false;
			}

			if (section === Section.TELEMETRY)
			{
				nextState.telemetryRecords = this.#readTelemetryJournal();
			}

			if (section === Section.RAW_FIXES)
			{
				// Re-read on every entry: the session outlives the screen, so the tool holds no copy of it
				// between visits to the section.
				nextState.rawFixes = this.rawFixStore.read();
				nextState.selectedRawFixCallout = null;
			}

			this.setState(
				nextState,
				() => {
					if (firstItem)
					{
						this.#applySpec(firstItem);

						return;
					}

					if (section === Section.RAW_FIXES)
					{
						this.#drawRawFixes({ fitBounds: true });
					}
				},
			);
		}

		#reloadTelemetry()
		{
			this.setState({ telemetryRecords: this.#readTelemetryJournal() });
		}

		// A fresh instance per action: the journal is written by the tracking cycle in another JS
		// context, so the tool holds no copy of it between taps.
		#readTelemetryJournal()
		{
			try
			{
				return new TrackingTelemetry().read();
			}
			catch (error)
			{
				console.error('[map-testing-tool] telemetry journal is unreadable', error);

				return [];
			}
		}

		#onCopyTelemetry()
		{
			const payload = buildClipboardPayload(this.state.telemetryRecords);

			void Promise.resolve()
				.then(() => Application.copyToClipboard(payload))
				.then(() => showToast({ message: Loc.getMessage('M_STAFFTRACK_MTT_TELEMETRY_COPIED') }))
				.catch(() => showErrorToast({ message: Loc.getMessage('M_STAFFTRACK_MTT_TELEMETRY_COPY_ERROR') }))
			;
		}

		#onClearTelemetry()
		{
			confirmDestructiveAction({
				title: Loc.getMessage('M_STAFFTRACK_MTT_TELEMETRY_CLEAR_TITLE'),
				description: Loc.getMessage('M_STAFFTRACK_MTT_TELEMETRY_CLEAR_DESC'),
				destructionText: Loc.getMessage('M_STAFFTRACK_MTT_TELEMETRY_CLEAR_ACTION'),
				onDestruct: () => this.#clearTelemetry(),
			});
		}

		#clearTelemetry()
		{
			try
			{
				new TrackingTelemetry().clear();
			}
			catch (error)
			{
				console.error('[map-testing-tool] telemetry journal cannot be cleared', error);
				showErrorToast({ message: Loc.getMessage('M_STAFFTRACK_MTT_TELEMETRY_CLEAR_ERROR') });

				return;
			}

			this.setState({ telemetryRecords: [] });
			showToast({ message: Loc.getMessage('M_STAFFTRACK_MTT_TELEMETRY_CLEARED') });
		}

		#renderRawFixPanel()
		{
			// The same build the map is drawn from, so the note about a trimmed drawing counts the fixes
			// the map actually shows rather than the ones the session holds.
			const { renderedCount, totalCount } = buildRawFixLayers(this.state.rawFixes);

			return renderRawFixPanel({
				counts: countRawFixVerdicts(this.state.rawFixes),
				isRecording: this.state.isRecordingRawFixes,
				renderedCount,
				totalCount,
				selectedCallout: this.state.selectedRawFixCallout,
				getTestId: this.getTestId,
				onToggleRecording: () => this.#onToggleRawFixRecording(),
				onShare: () => this.#onShareRawFixes(),
				onClear: () => this.#onClearRawFixes(),
			});
		}

		// Every recorded fix repaints the session, so a tester watching the map sees the series grow.
		// The fixes arrive at the ten-metre filter of the shared geoposition session, which is a rate a
		// repaint keeps up with; the map is left where the tester put it, so a redraw never fights a pan.
		#onRawFixRecorded()
		{
			if (this.state.activeSection !== Section.RAW_FIXES)
			{
				return;
			}

			this.setState(
				{ rawFixes: this.rawFixStore.read() },
				() => this.#drawRawFixes({ fitBounds: false }),
			);
		}

		#onToggleRawFixRecording()
		{
			if (this.state.isRecordingRawFixes)
			{
				this.#stopRawFixRecording();

				return;
			}

			void this.#startRawFixRecording();
		}

		async #startRawFixRecording()
		{
			const result = await this.rawFixRecorder.start();

			if (!result.ok)
			{
				// The screen's own doing, not an error: the tester left the section or the screen while
				// the start waited on its flag, and the stop cancelled it. Nothing to toast about - and
				// no message to toast with.
				if (result.reason === StartRefusal.DISPOSED)
				{
					return;
				}

				showErrorToast({ message: Loc.getMessage(RAW_FIX_REFUSAL_MESSAGES[result.reason]) });

				return;
			}

			this.setState({ isRecordingRawFixes: true });
			showToast({ message: Loc.getMessage('M_STAFFTRACK_MTT_RAW_FIX_RECORDING_STARTED') });
		}

		#stopRawFixRecording()
		{
			this.rawFixRecorder.stop();

			this.setState(
				{
					isRecordingRawFixes: false,
					rawFixes: this.rawFixStore.read(),
				},
				() => this.#drawRawFixes({ fitBounds: true }),
			);
		}

		#onShareRawFixes()
		{
			const payload = buildRawFixPayload(this.state.rawFixes);

			void Promise.resolve()
				.then(() => Application.copyToClipboard(payload))
				.then(() => showToast({ message: Loc.getMessage('M_STAFFTRACK_MTT_RAW_FIX_COPIED') }))
				.catch(() => showErrorToast({ message: Loc.getMessage('M_STAFFTRACK_MTT_RAW_FIX_COPY_ERROR') }))
			;
		}

		#onClearRawFixes()
		{
			confirmDestructiveAction({
				title: Loc.getMessage('M_STAFFTRACK_MTT_RAW_FIX_CLEAR_TITLE'),
				description: Loc.getMessage('M_STAFFTRACK_MTT_RAW_FIX_CLEAR_DESC'),
				destructionText: Loc.getMessage('M_STAFFTRACK_MTT_RAW_FIX_CLEAR_ACTION'),
				onDestruct: () => this.#clearRawFixes(),
			});
		}

		#clearRawFixes()
		{
			this.rawFixStore.clear();

			this.setState(
				{ rawFixes: [], selectedRawFixCallout: null },
				() => this.#drawRawFixes({ fitBounds: false }),
			);

			showToast({ message: Loc.getMessage('M_STAFFTRACK_MTT_RAW_FIX_CLEARED') });
		}

		/**
		 * @param {{ fitBounds: boolean }} options - a fit is for entering the section and for the end of a
		 *     recording; a fit on every fix would take the map away from a tester reading it
		 */
		#drawRawFixes({ fitBounds })
		{
			const map = this.mapRef;
			if (!map || !this.state.isMapReady)
			{
				return;
			}

			const { markers, layers, bounds } = buildRawFixLayers(this.state.rawFixes);

			map.clearMarkers();
			map.clearLayers();
			// A pin folded into a cluster loses its number, and the number is the order of the series.
			map.disableClustering();
			map.setGrayscale(false);

			if (layers.length > 0)
			{
				map.addLayers(layers);
			}

			if (markers.length > 0)
			{
				map.addMarkers(markers);
			}

			if (fitBounds && bounds.length > 0)
			{
				map.fitBounds(bounds, { padding: FIT_PADDING, animate: true });
			}
		}

		/**
		 * @param {string} markerId
		 * @returns {boolean} whether the tap belonged to the recorded session
		 */
		#onRawFixMarkerTap(markerId)
		{
			const number = parseRawFixNumber(markerId);

			if (number === null)
			{
				return false;
			}

			const fix = findRawFixByNumber(this.state.rawFixes, number);

			this.setState({
				selectedRawFixCallout: fix ? buildRawFixCallout(fix, number) : null,
			});

			return true;
		}

		#onSelect(item)
		{
			this.setState({ selectedId: item.id });
			this.#applySpec(item);
		}

		#applySpec(spec)
		{
			const map = this.mapRef;
			if (!map || !this.state.isMapReady)
			{
				return;
			}

			map.clearMarkers();
			map.clearLayers();
			map.disableClustering();
			map.setGrayscale(Boolean(spec.grayscale));

			if (Array.isArray(spec.layers) && spec.layers.length > 0)
			{
				map.addLayers(spec.layers);
			}

			if (Array.isArray(spec.markers) && spec.markers.length > 0)
			{
				map.addMarkers(spec.markers);
			}

			if (spec.clustering)
			{
				map.enableClustering(spec.clustering);
			}

			if (Array.isArray(spec.bounds) && spec.bounds.length > 0)
			{
				// FIT_PADDING first so it survives when a spec passes only maxZoom/animate; a spec that
				// sets its own padding still wins via the spread.
				map.fitBounds(spec.bounds, { padding: FIT_PADDING, animate: true, ...spec.fitOptions });
			}
		}
	}

	module.exports = {
		MapStatesTestingTool: (props) => new MapStatesTestingTool(props),
	};
});
