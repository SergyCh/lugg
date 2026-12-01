/**
 * @module stafftrack/check-in-v3/map-testing-tool/src/help-sheet
 */
jn.define('stafftrack/check-in-v3/map-testing-tool/src/help-sheet', (require, exports, module) => {
	const { BottomSheet } = require('bottom-sheet');
	const { Color, Indent } = require('tokens');
	const { Text3, Capital } = require('ui-system/typography/text');
	const { Box } = require('ui-system/layout/box');
	const { ScrollView } = require('layout/ui/scroll-view');
	const { createTestIdGenerator } = require('utils/test');

	// Seed-only guidance. Shown under a preset's description when it has a dev-seed button, so the
	// reference stays with the case a tester is about to create. Inline ru text, matching the tool's
	// existing inline help style; not for the marker catalogue (those rows have no seed).
	const SEED_GUIDANCE = Object.freeze({
		invariantTitle: 'Две «человеческие» метки — не путайте',
		invariantBody: 'Капля с остриём вниз — это ваше текущее местоположение («вы здесь») или живой хвост ещё идущего маршрута; она двигается в реальном времени. Круглый аватар с хвостиком — это финишная (последняя) точка сотрудника за день, она стоит на месте завершения. Обе метки показывают человека на карте, но означают разное.',
		preconditionsTitle: 'Предпосылки стенда',
		preconditionsBody: 'Кнопка создаёт данные только при выполнении условий: вы администратор портала, включена опция dev_check_in_seed_enabled=Y, а у участников включён показ раздела «Чекины». Командным кейсам дополнительно нужны подчинённые с таким же включённым показом.',
		degradedTitle: 'Что вы увидите вживую',
		degradedBody: 'Это командный кейс. Если подчинённых с доступом окажется меньше целевого числа, данные создадутся для тех, кто есть, а на экране появится предупреждение о неполном составе. На карте тогда будет меньше маршрутов, а групповые эффекты — кластер, групповой финиш, разведение линий — беднее, чем в полном составе.',
	});

	/**
	 * Bottom-sheet drawer with the reference text for one catalog marker, map-state preset or whole
	 * section of the tool. Dev-only helper of the map testing tool: shows the item title in the
	 * navigation bar and its plain-text description in the body, followed by any labelled sections the
	 * caller passed. For a seedable preset it also appends the seed guidance: the two person-in-point
	 * icons, the stand preconditions and (for team cases) the degraded outcome.
	 */
	class HelpSheet extends LayoutComponent
	{
		/**
		 * @param {object} props
		 * @param {string} props.title
		 * @param {string} [props.description]
		 * @param {Array<{ key: string, title: string, text: string }>} [props.sections]
		 * @param {?object} [props.seed]
		 * @param {object} [props.parentWidget]
		 */
		static open({ title, description = '', sections = [], seed = null, parentWidget = PageManager })
		{
			void new BottomSheet({
				titleParams: { text: title, type: 'dialog' },
				component: new HelpSheet({ description, sections, seed }),
			})
				.setParentWidget(parentWidget)
				.open()
			;
		}

		constructor(props)
		{
			super(props);

			this.getTestId = createTestIdGenerator({
				prefix: 'map-testing-tool-help',
				context: this,
			});
		}

		render()
		{
			return Box(
				{
					testId: this.getTestId('root'),
					withPaddingHorizontal: true,
				},
				ScrollView(
					{ style: { flex: 1 } },
					...this.#renderBody(),
				),
			);
		}

		#renderBody()
		{
			const { description, sections = [], seed } = this.props;

			const body = [];

			if (description)
			{
				body.push(Text3({
					testId: this.getTestId('text'),
					text: description,
					color: Color.base1,
					style: {
						paddingTop: Indent.XL.toNumber(),
						paddingBottom: Indent.L.toNumber(),
					},
				}));
			}

			sections.forEach((section) => {
				body.push(this.#renderSection(section.key, section.title, section.text));
			});

			if (seed)
			{
				body.push(this.#renderSection('invariant', SEED_GUIDANCE.invariantTitle, SEED_GUIDANCE.invariantBody));
				body.push(this.#renderSection('preconditions', SEED_GUIDANCE.preconditionsTitle, SEED_GUIDANCE.preconditionsBody));

				if (seed.targetSubordinates)
				{
					body.push(this.#renderSection('degraded', SEED_GUIDANCE.degradedTitle, SEED_GUIDANCE.degradedBody));
				}
			}

			return body;
		}

		#renderSection(key, title, text)
		{
			return View(
				{
					testId: this.getTestId(`section-${key}`),
					style: { paddingBottom: Indent.XL.toNumber() },
				},
				Capital({
					text: title,
					color: Color.base4,
					style: { paddingBottom: Indent.XS.toNumber() },
				}),
				Text3({
					text,
					color: Color.base1,
				}),
			);
		}
	}

	module.exports = { HelpSheet };
});
