import { Runtime } from 'main.core';
import { BMenu, type MenuOptions, type MenuItemOptions } from 'ui.system.menu.vue';
import { BLine } from 'ui.system.skeleton.vue';
import { Icon } from 'ui.icon-set.api.core';
import { BIcon, CRM, Outline } from 'ui.icon-set.api.vue';
import 'ui.icon-set.crm';
import 'ui.icon-set.outline';

import { Model } from 'tasks.v2.const';
import { Color } from 'tasks.v2.lib.color';
import { groupService } from 'tasks.v2.provider.service.group-service';
import { taskService } from 'tasks.v2.provider.service.task-service';
import { ScrumManager } from 'tasks.v2.lib.scrum-manager';
import type { GroupModel } from 'tasks.v2.model.groups';
import type { StageModel } from 'tasks.v2.model.stages';
import type { TaskModel } from 'tasks.v2.model.tasks';

import './stage.css';

// @vue/component
export const Stage = {
	components: {
		BIcon,
		BMenu,
		BLine,
	},
	inject: {
		task: {},
		taskId: {},
	},
	setup(): { task: TaskModel }
	{
		return {
			Outline,
		};
	},
	data(): Object
	{
		return {
			isMenuShown: false,
			isStageLoading: false,
			isStageUnmounted: false,
			stageLoadGen: 0,
			stageMenuGen: 0,
			stageRequests: new Map(),
		};
	},
	computed: {
		group(): GroupModel
		{
			return this.$store.getters[`${Model.Groups}/getById`](this.groupId);
		},
		groupId(): number
		{
			return this.task?.groupId ?? 0;
		},
		stageId(): number
		{
			return this.task?.stageId ?? 0;
		},
		projectContext(): string
		{
			return `${this.taskId}:${this.groupId}:${Boolean(this.task)}:${Boolean(this.group)}`;
		},
		stage(): StageModel
		{
			return this.$store.getters[`${Model.Stages}/getById`](this.stageId);
		},
		menuOptions(): Function
		{
			return (): MenuOptions => ({
				id: 'tasks-field-group-stage-menu',
				bindElement: this.$refs.stage,
				offsetTop: 8,
				maxWidth: 500,
				items: this.menuItems,
				maxHeight: window.innerHeight / 2,
				targetContainer: document.body,
			});
		},
		menuItems(): MenuItemOptions[]
		{
			const stages = this.$store.getters[`${Model.Stages}/getByIds`](this.group?.stagesIds ?? [])
				.sort(({ sort: a }, { sort: b }) => a - b)
			;

			return stages?.map((stage: StageModel): MenuItemOptions => ({
				title: stage.title,
				svg: this.getStageSvg(new Color(stage.color).limit(250).toRgb()),
				isSelected: stage.id === this.stage?.id,
				onClick: async () => {
					const error = await this.setStage(stage.id);
					if (error)
					{
						void Runtime.loadExtension('ui.notification')
							.then(() => {
								BX.UI.Notification.Center.notify({
									content: this.loc('TASKS_V2_GROUP_STAGE_MOVE_ERROR'),
								});
							})
							.catch((notificationError) => {
								console.error('Stage: failure notification error', notificationError);
							})
						;
					}

					return error;
				},
			}));
		},
		backgroundColor(): string
		{
			return new Color(this.stage.color).setOpacity(0.1).limit(250).toRgb();
		},
		isDarkColor(): boolean
		{
			return new Color(this.stage.color).isDark();
		},
		readonly(): boolean
		{
			return !this.task?.rights?.sort;
		},
	},
	watch: {
		projectContext(): void
		{
			this.stageMenuGen += 1;
			this.isMenuShown = false;
			void this.ensureStage();
		},
	},
	created(): void
	{
		void this.ensureStage();
	},
	beforeUnmount(): void
	{
		this.isStageUnmounted = true;
		this.stageLoadGen += 1;
		this.stageMenuGen += 1;
		this.isStageLoading = false;
		this.isMenuShown = false;
		this.stageRequests.clear();
	},
	methods: {
		getStageSvg(color: string): SVGElement
		{
			return new Icon({ icon: CRM.STAGE, color }).render();
		},
		async loadStages(groupId: number): Promise<void>
		{
			const group = this.$store.getters[`${Model.Groups}/getById`](groupId);
			if (group?.stagesIds?.length)
			{
				return;
			}

			let request = this.stageRequests.get(groupId);
			if (!request)
			{
				request = groupService.getStages(groupId);
				this.stageRequests.set(groupId, request);
			}

			try
			{
				await request;
			}
			catch (error)
			{
				console.error('Stage: getStages error', error);
			}
			finally
			{
				if (this.stageRequests.get(groupId) === request)
				{
					this.stageRequests.delete(groupId);
				}
			}
		},
		async handleClick(): Promise<void>
		{
			if (this.isStageUnmounted || !this.task || !this.groupId || !this.group || this.readonly)
			{
				return;
			}

			const gen = ++this.stageMenuGen;
			const { projectContext, groupId } = this;

			if (!this.group.stagesIds?.length)
			{
				await this.loadStages(groupId);
			}

			if (
				this.isStageUnmounted
				|| gen !== this.stageMenuGen
				|| projectContext !== this.projectContext
				|| this.readonly
				|| !this.group?.stagesIds?.length
			)
			{
				return;
			}

			this.isMenuShown = true;
		},
		handleMenuClose(): void
		{
			this.stageMenuGen += 1;
			this.isMenuShown = false;
		},
		async setStage(stageId: number): Promise<?Error>
		{
			const scrumManager = new ScrumManager({
				taskId: this.task.id,
				parentId: this.task.parentId,
				groupId: this.task.groupId,
			});

			const isScrum = scrumManager.isScrum(this.group?.type);
			let isFinishStage = false;
			if (isScrum)
			{
				const stage: ?StageModel = await this.$store.getters[`${Model.Stages}/getById`](stageId) ?? null;
				isFinishStage = stage?.systemType === 'FINISH';
			}

			if (isFinishStage)
			{
				try
				{
					const { checkListCompletionService, isCompletionSuccessful } = await Runtime.loadExtension(
						'tasks.v2.lib.check-list-completion',
					);
					// V2 always delegates checklist completion to the server, even for an empty client snapshot
					const moveToFinishStage = () => taskService.setStage(
						this.taskId,
						stageId,
						{ completeWithChecklist: true },
					);
					const completionResult = await checkListCompletionService.run({
						taskId: this.taskId,
						complete: moveToFinishStage,
						completeWithChecklist: moveToFinishStage,
						completeAsIs: () => taskService.setStage(this.taskId, stageId),
						beforeComplete: () => scrumManager.handleDodDisplay(),
					});

					if (!isCompletionSuccessful(completionResult))
					{
						return completionResult.error;
					}
				}
				catch (error)
				{
					console.error('Stage: setStage error', error);

					return error;
				}
			}
			else
			{
				const error = await taskService.setStage(this.taskId, stageId);
				if (error)
				{
					return error;
				}
			}

			if (isScrum)
			{
				void scrumManager?.handleParentState();
			}

			return null;
		},
		async ensureStage(): Promise<void>
		{
			const gen = ++this.stageLoadGen;
			const { projectContext, groupId } = this;
			this.isStageLoading = false;

			if (this.isStageUnmounted || !this.task || !groupId || this.stage?.id)
			{
				return;
			}

			if (!this.group?.stagesIds?.length)
			{
				this.isStageLoading = true;
				try
				{
					await this.loadStages(groupId);
				}
				finally
				{
					if (gen === this.stageLoadGen)
					{
						this.isStageLoading = false;
					}
				}
			}

			if (
				!this.isStageUnmounted
				&& gen === this.stageLoadGen
				&& projectContext === this.projectContext
			)
			{
				this.applyDefaultStage();
			}
		},
		applyDefaultStage(): void
		{
			// A freshly created project has no assigned stage yet, so the server returns
			// no stage on update; pick the system start stage (NEW), falling back to the
			// first kanban stage by sort.
			if (this.stage?.id)
			{
				return;
			}

			const stages = this.$store.getters[`${Model.Stages}/getByIds`](this.group?.stagesIds ?? []);
			const defaultStage = stages.find((stage: StageModel) => stage.systemType === 'NEW')
				?? [...stages].sort(({ sort: a }, { sort: b }) => a - b)[0];

			if (defaultStage?.id)
			{
				taskService.updateStoreTask(this.taskId, { stageId: defaultStage.id });
			}
		},
	},
	template: `
		<!-- aria-expanded stays false: the menu stamps the open state itself and writes this value back on close. -->
		<component
			:is="readonly ? 'div' : 'button'"
			v-if="stage?.id"
			:type="readonly ? null : 'button'"
			class="tasks-field-group-stage"
			:class="{ '--dark': isDarkColor, '--readonly': readonly }"
			:style="{
				'--stage-color': '#' + stage.color,
				'--stage-background': backgroundColor,
			}"
			:title="stage?.title"
			:aria-label="readonly ? null : loc('TASKS_V2_GROUP_STAGE_ARIA_LABEL')"
			:aria-haspopup="readonly ? null : 'menu'"
			:aria-expanded="readonly ? null : false"
			:data-task-id="taskId"
			:data-task-field-id="'stageId'"
			:data-task-field-value="stageId"
			:data-task-stage-title="stage?.title"
			ref="stage"
			@click="handleClick"
		>
			<div class="tasks-field-group-stage-text-container print-background-white print-font-weight-normal print-no-padding-left print-font-size-lg">
				<div class="tasks-field-group-stage-text print-font-color-base-1">{{ stage.title }}</div>
			</div>
			<div class="tasks-field-group-stage-arrow print-ignore"/>
			<BIcon v-if="!readonly" :name="Outline.CHEVRON_DOWN_S" class="print-ignore" aria-hidden="true"/>
		</component>
		<div v-else-if="isStageLoading" class="tasks-field-group-stage-loader">
			<BLine :width="80" :height="10"/>
		</div>
		<BMenu v-if="isMenuShown" :options="menuOptions()" @close="handleMenuClose"/>
	`,
};
