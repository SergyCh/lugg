/* Виджет «Последние сообщения Ленты». Без сборки, обычный ES2015. */
(function () {
	'use strict';

	BX.namespace('BX.Luggar');

	/**
	 * Класс создаётся в момент инициализации, а не при загрузке файла:
	 * так не важно, загрузился ли BX.Landing.Widget.Base раньше нашего скрипта.
	 */
	function createWidgetClass()
	{
		const Base = BX.Landing && BX.Landing.Widget && BX.Landing.Widget.Base;
		if (!Base)
		{
			return null;
		}

		return class FeedWidget extends Base
		{
			constructor(element, options)
			{
				super(element);
				this.initialize(element, options);
			}

			initialize(element, options)
			{
				const widgetOptions = {
					mainContainer: element.querySelector('.landing-widget-view-main'),
					sidebarContainer: element.querySelector('.landing-widget-view-sidebar'),
					isShowExtendButton: options.isShowExtendButton,
					extendButton: element.querySelector('.landing-widget-view-main .landing-widget-button.extend-list-button'),
					viewAllButton: element.querySelector('.landing-widget-view-main .landing-widget-button.view-all-button'),
					grid: element.querySelector('.landing-widget-view-main .landing-widget-content-grid'),
					gridExtendedClass: 'extended',
					buttonHideClass: 'hide',
				};
				// Оставляет main- или sidebar-вариант в зависимости от колонки, где стоит виджет
				this.deleteContextDependentContainer(widgetOptions);
				// «Развернуть» → «Вся лента»
				this.toggleExtendViewButtonBehavior(widgetOptions);
			}
		};
	}

	function bindPostClicks(element)
	{
		element.addEventListener('click', function (event) {
			if (event.target.closest('a, button'))
			{
				return;
			}
			const item = event.target.closest('.landing-widget-lfeed-item[data-url]');
			if (!item)
			{
				return;
			}
			const url = item.dataset.url;
			if (BX.SidePanel && BX.SidePanel.Instance)
			{
				BX.SidePanel.Instance.open(url, { cacheable: false });
			}
			else
			{
				window.top.location.href = url;
			}
		});
	}

	BX.Luggar.FeedWidget = {
		widgetClass: null,

		init(element, options)
		{
			if (!element)
			{
				return;
			}

			// В режиме редактирования главной клики не нужны, как у системных виджетов
			if (options.isEditMode)
			{
				return;
			}

			if (!this.widgetClass)
			{
				this.widgetClass = createWidgetClass();
			}

			if (this.widgetClass)
			{
				new this.widgetClass(element, options);
			}
			else
			{
				// Базовый класс не нашёлся — показываем всё без сворачивания
				const grid = element.querySelector('.landing-widget-content-grid');
				if (grid)
				{
					grid.classList.add('extended');
				}
				element.querySelectorAll('.extend-list-button').forEach((b) => b.remove());
				element.querySelectorAll('.view-all-button').forEach((b) => b.classList.remove('hide'));
			}

			bindPostClicks(element);
		},
	};
})();
