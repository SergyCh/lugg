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
	const { MarkerType } = require('stafftrack/layout/check-in-v3/tabs/shifts/content/src/marker-type');
	const { computeFanout } = require('stafftrack/layout/check-in-v3/tabs/shifts/content/src/route-fanout');
	const { buildDirectionArrows } = require('stafftrack/layout/check-in-v3/tabs/shifts/content/src/route-arrows');
	const { getMapStatePresets } = require('stafftrack/check-in-v3/map-testing-tool/fixtures');
	const { HelpSheet } = require('stafftrack/check-in-v3/map-testing-tool/src/help-sheet');
	const { TrackingTelemetry } = require('stafftrack/check-in-v3/auto-check-in/telemetry');
	const {
		buildTelemetryView,
		buildClipboardPayload,
	} = require('stafftrack/check-in-v3/map-testing-tool/src/telemetry-view');
	const { renderTelemetryPanel } = require('stafftrack/check-in-v3/map-testing-tool/src/telemetry-panel');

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
	});

	// Same route style config the orchestrator feeds into the map engine (Content.routeConfig).
	const ROUTE_CONFIG = {
		gapThresholdSec: 300,
		gapDistanceMeters: 150,
		backgroundLayer: {
			color: Color.baseWhiteFixed.toHex(),
			weight: 9,
			opacity: 1,
			lineCap: 'round',
			lineJoin: 'round',
		},
		mainLayer: {
			color: '#0075FF',
			weight: 5,
			opacity: 1,
			lineCap: 'round',
			lineJoin: 'round',
		},
		dashLayer: {
			color: '#0075FF',
			weight: 4,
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

	// Direction arrows built by the production builder from the line itself, so bearings run ALONG the
	// path and the heads sit on the line (the old hardcoded 20 deg / 200 deg pointed in near-opposite
	// directions and drifted off the polyline).
	const DEMO_ARROWS = buildDirectionArrows(DEMO_LINE, DEMO_LINE);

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

		const clusterMarkers = range(8).map((index) => marker(
			`cluster-member-${index}`,
			MarkerType.EMPLOYEE_AVATAR,
			{ id: 300 + index, name: `Сотрудник ${index + 1}`, avatarUrl: null },
			scatter(index, 8, 8),
		));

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
			markerSpec('mk-employee-avatar-photo', 'Аватар сотрудника (фото)', 'Аватар сотрудника с загруженным фото: круглая метка с обводкой и хвостиком, указывающим на точку. Появляется в конце дневного маршрута человека или в списке команды и показывает, где он находится.', MarkerType.EMPLOYEE_AVATAR, { id: 101, name: 'Иван Петров', avatarUrl: DEMO_AVATAR_URL }),
			markerSpec('mk-employee-avatar-initials', 'Аватар сотрудника (инициалы)', 'Аватар сотрудника, у которого нет фото: на цветном круге с обводкой и хвостиком показаны инициалы. Так помечается конечная точка маршрута человека или его место в списке команды, когда фотография не загружена.', MarkerType.EMPLOYEE_AVATAR, { id: 101, name: 'Иван Петров', avatarUrl: null }),
			markerSpec('mk-employee-avatar-active', 'Аватар сотрудника — active', 'Аватар сотрудника с пульсирующей обводкой: так выделяется выбранный или только что обновившийся человек. Пульсация привлекает внимание к тому, чью точку сейчас смотрят или кто прислал свежую геопозицию.', MarkerType.EMPLOYEE_AVATAR, { id: 101, name: 'Иван Петров', avatarUrl: null, active: true }),
			markerSpec('mk-current-location', 'Текущая геопозиция', 'Метка «вы здесь»: собственное текущее положение пользователя по GPS в форме капли. Появляется при просмотре своего сегодняшнего маршрута и двигается по карте в реальном времени.', MarkerType.CURRENT_LOCATION, { id: 101, name: 'Иван Петров', avatarUrl: null }),
			markerSpec('mk-num-pin', 'Номерной пин (NUM_PIN)', 'Значимая точка маршрута с порядковым номером: ручной или объединённый чекин. Номер показывает, каким по счёту событием за день была эта отметка.', MarkerType.NUM_PIN, { num: 3 }),
			markerSpec('mk-num-pin-active', 'Номерной пин — active', 'Нумерованная точка маршрута в выбранном состоянии: увеличенная и подсвеченная. Появляется, когда руководитель выбирает соответствующее событие в списке событий дня.', MarkerType.NUM_PIN, { num: 3, active: true }),
			markerSpec('mk-num-pin-stale', 'Номерной пин — stale', 'Нумерованная точка маршрута в приглушённом виде: серее обычного. Так показываются отметки старше порога свежести или относящиеся к уже закрытому дню.', MarkerType.NUM_PIN, { num: 3, stale: true }),
			markerSpec('mk-auto-dot', 'Авто-точка (AUTO_DOT)', 'Небольшая точка-остановка без номера: автоматический чекин на линии маршрута. Приложение ставит её там, где зафиксировало паузу в движении, без ручной отметки сотрудника.', MarkerType.AUTO_DOT, {}),
			markerSpec('mk-auto-dot-active', 'Авто-точка — active', 'Автоматическая точка-остановка в выбранном состоянии: подсвечена. Появляется, когда эту остановку выбирают на карте или в списке событий маршрута.', MarkerType.AUTO_DOT, { active: true }),
			markerSpec('mk-auto-dot-stale', 'Авто-точка — stale', 'Автоматическая точка-остановка в приглушённом виде: серее обычного. Так отображаются остановки старше порога свежести или относящиеся к закрытому дню.', MarkerType.AUTO_DOT, { stale: true }),
			markerSpec('mk-start-point', 'Старт маршрута (START_POINT)', 'Точка начала дневного маршрута с треугольной иконкой запуска: первая запись трека за день. Показывает, откуда сотрудник начал перемещение.', MarkerType.START_POINT, {}),
			markerSpec('mk-start-point-active', 'Старт маршрута — active', 'Точка начала маршрута в выбранном состоянии: подсвечена. Появляется, когда старт дня выбирают на карте или в списке событий.', MarkerType.START_POINT, { active: true }),
			markerSpec('mk-finish-point', 'Финиш маршрута (FINISH_POINT)', 'Точка конца дневного маршрута: последняя запись трека за день, когда она не совпала с аватаром сотрудника. Показывает, где сотрудник завершил перемещение.', MarkerType.FINISH_POINT, {}),
			markerSpec('mk-finish-point-active', 'Финиш маршрута — active', 'Точка конца маршрута в выбранном состоянии: подсвечена. Появляется, когда финиш дня выбирают на карте или в списке событий.', MarkerType.FINISH_POINT, { active: true }),
			markerSpec('mk-stack-2', 'Стопка ×2', 'Две значимые точки, попавшие в один радиус, свёрнуты в стопку с числом 2. Так показываются повторные визиты в одно место, чтобы близкие отметки не перекрывали друг друга.', MarkerType.STACK, { count: 2, discs: [{ kind: 'manual', num: 2 }, { kind: 'manual', num: 1 }] }),
			markerSpec('mk-stack-3', 'Стопка ×3', 'Три значимые точки в одном месте, свёрнутые в стопку с числом 3: на дисках виден состав — ручные отметки с номерами и авто-чекины. Появляется, когда сотрудник несколько раз отметился в одной точке.', MarkerType.STACK, { count: 3, discs: [{ kind: 'manual', num: 3 }, { kind: 'auto' }, { kind: 'manual', num: 1 }] }),
			markerSpec('mk-stack-5-active', 'Стопка ×5 — active', 'Стопка из пяти совпавших по месту точек в выбранном состоянии: подсвечена. Появляется, когда такую группу повторных визитов выбирают на карте.', MarkerType.STACK, { count: 5, discs: [{ kind: 'manual', num: 5 }, { kind: 'auto' }, { kind: 'green' }], active: true }),
			markerSpec('mk-stack-stale', 'Стопка ×3 — stale', 'Стопка совпавших по месту точек в приглушённом виде: серее обычного. Так группа повторных визитов выглядит для уже закрытого дня.', MarkerType.STACK, { count: 3, discs: [{ kind: 'manual', num: 3 }, { kind: 'auto' }, { kind: 'green' }], stale: true }),
			markerSpec('mk-finish-group', 'Групповой финиш (FINISH_GROUP)', 'Групповой финиш команды: несколько сотрудников закончили день в одной точке, их аватары показаны укладкой друг на друга. Появляется в обзоре команды, когда финиши людей совпали по месту.', MarkerType.FINISH_GROUP, { members: teamMembers }),
			{
				id: 'mk-cluster',
				title: 'Обычный кластер (8)',
				help: 'Много сотрудников рядом в общем обзоре карты: при отдалении их метки сворачиваются в общий кружок с аватарами и счётчиком. Так метки не слипаются, когда людей на одном участке слишком много.',
				markers: clusterMarkers,
				layers: [],
				clustering: {},
				grayscale: false,
				bounds: [CENTER],
				fitOptions: { maxZoom: 15 },
			},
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
				id: 'mk-line-arrows',
				title: 'Линия — стрелки направления',
				help: 'Линия маршрута со стрелками направления: они показывают, в какую сторону сотрудник двигался на каждом отрезке пути. Помогают понять последовательность перемещения по треку.',
				markers: [],
				layers: [
					{ id: 'demo-line-main', config: { type: 'polyline', points: DEMO_LINE, options: ROUTE_CONFIG.mainLayer } },
					{ id: 'demo-arrows', config: { type: 'arrows', points: DEMO_ARROWS, options: { color: ROUTE_CONFIG.mainLayer.color, opacity: 1 } } },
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

			this.state = {
				isMapReady: false,
				activeSection: Section.STATES,
				selectedId: null,
				telemetryRecords: [],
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

		#onReceiveEvent = (event) => {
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

			// The telemetry section draws nothing on the map, so it has no selectable items.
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

			if (section === Section.TELEMETRY)
			{
				nextState.telemetryRecords = this.#readTelemetryJournal();
			}

			this.setState(
				nextState,
				() => {
					if (firstItem)
					{
						this.#applySpec(firstItem);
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
