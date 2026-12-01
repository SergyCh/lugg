/* global Partial */

import { type Store } from 'ui.vue3.vuex';
import { GroupType, Model, Endpoint } from 'tasks.v2.const';
import { apiClient } from 'tasks.v2.lib.api-client';
import { mapDtoToModel, mapStageDtoToModel, type GroupModel } from 'tasks.v2.model.groups';
import { type TaskModel } from 'tasks.v2.model.tasks';
import { type GroupInfo } from './types';

type CoreApplication = {
	getParams: () => { features: { isNewProjectsOn: boolean } },
	getStore: () => Store,
};

class GroupService
{
	async getUrl(id: number, type: string): Promise<string>
	{
		if (this.#getCore().getParams().features.isNewProjectsOn)
		{
			return this.getProjectUrl(id, type);
		}

		if (type !== GroupType.Collab)
		{
			return `/workgroups/group/${id}/`;
		}

		try
		{
			return apiClient.post(Endpoint.GroupUrlGet, { group: { id, type } });
		}
		catch (error)
		{
			console.error('GroupService: getUrl error', error);

			return '';
		}
	}

	async getStages(id: number): Promise<void>
	{
		try
		{
			const data = await apiClient.post(Endpoint.GroupStageList, { group: { id } });

			const stages = data.map((stage) => mapStageDtoToModel(stage));
			const stagesIds = stages.map((stage) => stage.id);

			await Promise.all([
				this.#getCore().getStore().dispatch(`${Model.Stages}/upsertMany`, stages),
				this.#getCore().getStore().dispatch(`${Model.Groups}/update`, {
					id,
					fields: { stagesIds },
				}),
			]);
		}
		catch (error)
		{
			console.error('GroupService: getStages error', error);
		}
	}

	async getGroup(id: number): Promise<?GroupModel>
	{
		try
		{
			const data = await apiClient.post(Endpoint.GroupGet, { group: { id } });

			const group = mapDtoToModel(data);

			await this.#getCore().getStore().dispatch(`${Model.Groups}/insert`, group);

			return group;
		}
		catch (error)
		{
			console.error('GroupService: getGroup error', error);

			return null;
		}
	}

	async getGroupByTaskId(id: number): Promise<?GroupModel>
	{
		try
		{
			const data = await apiClient.post(Endpoint.GroupGetByTaskId, { task: { id } });

			const group = mapDtoToModel(data);

			await this.#getCore().getStore().dispatch(`${Model.Groups}/insert`, group);

			return group;
		}
		catch (error)
		{
			console.error('GroupService: getGroupByTaskId error', error);

			return null;
		}
	}

	#scrumInfoPromises: { [taskId: number | string]: Promise } = {};
	#scrumInfoStates: { [taskId: number | string]: string } = {};
	#scrumInfoSubscribers: { [taskId: number | string]: Set<(state: string) => void> } = {};
	#scrumInfoUnsubscribers: { [taskId: number | string]: () => void } = {};
	#scrumInfoContexts: {
		[taskId: number | string]: { store: Store, groupId: ?number, hasTask: boolean },
	} = {};
	// Monotonic generation per task, bumped synchronously before every fetch's await. It is the
	// request ordering guard: the response is applied only if its generation is still current, so a
	// stale fetch (a mount-fetch started before a group change, or an earlier force in a burst)
	// cannot overwrite the fresh data a later fetch just wrote — last writer wins.
	//
	// Force refetches are deliberately NOT coalesced. Coalescing by taskId alone was incorrect:
	// a second group change would await the in-flight request of the first and skip its own,
	// letting the first group's answer land on a task already moved to the second group. Each
	// force now issues its own request and bumps the generation, so the last change always wins
	// regardless of response order. The trade-off — a burst of rapid changes fires N requests
	// instead of 1 — is accepted: correctness over de-dup, and group changes are rare.
	#scrumInfoGen: { [taskId: number | string]: number } = {};

	async getScrumInfo(taskId: number, options: { force?: boolean } = {}): Promise<void>
	{
		// A create-mode draft has a string taskId; force skips hasScrumInfo, so guard here too —
		// otherwise the string reaches Scrum.getTaskInfo(int) and throws a BinderArgumentException.
		if (!this.#isRealTaskId(taskId))
		{
			return;
		}

		// Skip the refetch when the current group is known to be non-scrum: Epic/StoryPoints —
		// the only consumers of this data — are not mounted for such groups, so there is nothing
		// to update. Skip ONLY on a known non-scrum type; when the group is not in the store yet
		// (type undefined) fall through to the fetch to preserve current behavior.
		const store = this.#getCore().getStore();
		const task = this.#getStoreTask(taskId);
		const groupId = task?.groupId;
		if (groupId != null && groupId <= 0)
		{
			this.#invalidateScrumInfo(taskId);

			return;
		}

		const group = store.getters[`${Model.Groups}/getById`](groupId ?? 0);
		if (group && group.type !== GroupType.Scrum)
		{
			this.#invalidateScrumInfo(taskId);

			return;
		}

		const force = options.force === true;

		if (!force && this.hasScrumInfo(taskId))
		{
			await this.#scrumInfoPromises[taskId];

			return;
		}

		const gen = (this.#scrumInfoGen[taskId] ?? 0) + 1;
		this.#scrumInfoGen[taskId] = gen;

		const promise = new Resolvable();
		this.#scrumInfoPromises[taskId] = promise;
		const context = { store, groupId, hasTask: Boolean(task) };
		this.#scrumInfoContexts[taskId] = context;
		const isCurrent = (): boolean => {
			if (this.#scrumInfoGen[taskId] !== gen)
			{
				return false;
			}

			if (!this.#isScrumInfoContextCurrent(taskId, context))
			{
				this.#invalidateScrumInfo(taskId);

				return false;
			}

			return true;
		};
		const unsubscribe = store.subscribe(() => isCurrent());
		this.#setScrumInfoState(taskId, 'loading');

		try
		{
			const data = await apiClient.post(Endpoint.ScrumGetTaskInfo, { taskId });
			if (data?.status === 'error')
			{
				throw new Error('Scrum information request failed');
			}

			// Drop the result if a newer fetch superseded this one; last writer wins.
			if (isCurrent())
			{
				if (!this.#getStoreTask(taskId))
				{
					this.#invalidateScrumInfo(taskId);

					return;
				}

				await Promise.all([
					store.dispatch(`${Model.Epics}/upsert`, data.epic),
					this.#updateStoreTask(taskId, {
						storyPoints: data.storyPoints,
						epicId: data.epic?.id,
						canCreateEpic: data.canCreateEpic === true,
						canUpdateScrumFields: data.canUpdateScrumFields === true,
					}),
				]);
				if (isCurrent())
				{
					this.#setScrumInfoState(taskId, 'loaded');
				}
			}
		}
		catch (error)
		{
			console.error('GroupService: getScrumInfo error', error);

			// Drop the cache entry: otherwise hasScrumInfo() keeps reporting data that never
			// arrived, every plain retry short-circuits on the resolved promise, and the task is
			// stuck with the fail-safe canCreateEpic: false until a force refetch or a reload.
			// Guarded by the generation — a newer fetch may already own the entry.
			if (isCurrent())
			{
				this.#setScrumInfoState(taskId, 'error');
				delete this.#scrumInfoPromises[taskId];
				delete this.#scrumInfoContexts[taskId];
			}
		}
		finally
		{
			unsubscribe();

			// A superseded caller must wait for the current generation before it observes completion.
			// Otherwise a component that started before a group change can keep the loading state after
			// the new force request has already started.
			const current = this.#scrumInfoPromises[taskId];
			if (current && current !== promise)
			{
				await current;
			}

			// Always resolve so a failed fetch cannot leave the promise forever-pending and
			// hang the next mount on a phantom loader.
			promise.resolve();
		}
	}

	// Resolves the "create epic" right for a create-mode draft, whose string taskId keeps getScrumInfo
	// (which needs a real taskId for Scrum.getTaskInfo(int)) from ever confirming it. The right does
	// not depend on the task: server-side it is Group::can(groupId, ACTION_CREATE_TASKS) — the same
	// gate as getTaskInfo and createEpic — so it is answered by groupId alone and the draft's string
	// id never leaves the client. A real task keeps resolving the right through getScrumInfo.
	async getEpicCreationRight(taskId: number | string): Promise<void>
	{
		if (this.#isRealTaskId(taskId))
		{
			return;
		}

		const groupId = this.#getStoreTask(taskId)?.groupId ?? 0;
		const group = this.#getCore().getStore().getters[`${Model.Groups}/getById`](groupId);
		if (groupId <= 0 || group?.type !== GroupType.Scrum)
		{
			return;
		}

		// Share getScrumInfo's generation guard: setHasScrumInfo() bumps it on every group/flow change
		// and resets canCreateEpic to false, so a late response for a superseded group must not
		// overwrite the fresh state. Bump-and-capture, apply only if still current — last writer wins.
		const gen = (this.#scrumInfoGen[taskId] ?? 0) + 1;
		this.#scrumInfoGen[taskId] = gen;

		try
		{
			const canCreateEpic = await apiClient.post(Endpoint.ScrumGetEpicCreationRight, { groupId });

			if (this.#scrumInfoGen[taskId] === gen)
			{
				this.#updateStoreTask(taskId, { canCreateEpic: canCreateEpic === true });
			}
		}
		catch (error)
		{
			console.error('GroupService: getEpicCreationRight error', error);
		}
	}

	// Invariant: between setHasScrumInfo() and the task.groupId write (inside taskService.update)
	// there must be no await — otherwise Vue can mount the Epic component and fire a competing
	// mount-fetch for the old group before the new groupId lands, reintroducing a race.
	setHasScrumInfo(taskId: number): boolean
	{
		// Reset Scrum rights too (fail-safe): until the force refetch confirms the new group's
		// rights, do not keep the old group's interactive controls. This write is synchronous, so
		// the no-await invariant above still holds. The server enforces the rights regardless.
		// The generation bump invalidates in-flight fetches started before the group change,
		// so a late response cannot resurrect stale data over this fail-safe reset.
		this.#scrumInfoGen[taskId] = (this.#scrumInfoGen[taskId] ?? 0) + 1;
		this.#updateStoreTask(taskId, {
			epicId: 0,
			storyPoints: '',
			canCreateEpic: false,
			canUpdateScrumFields: false,
		});
		this.#scrumInfoPromises[taskId] = new Resolvable();
		this.#scrumInfoPromises[taskId].resolve();
		this.#scrumInfoContexts[taskId] = {
			store: this.#getCore().getStore(),
			groupId: this.#getStoreTask(taskId)?.groupId,
			hasTask: Boolean(this.#getStoreTask(taskId)),
		};
		this.#setScrumInfoState(taskId, 'loading');
	}

	#isScrumInfoContextCurrent(taskId: number | string, context: Object): boolean
	{
		const task = this.#getStoreTask(taskId);

		return context.store === this.#getCore().getStore()
			&& context.groupId === task?.groupId
			&& context.hasTask === Boolean(task)
		;
	}


	#invalidateScrumInfo(taskId: number | string): void
	{
		if (this.#scrumInfoGen[taskId] == null)
		{
			return;
		}

		this.#scrumInfoGen[taskId] += 1;
		delete this.#scrumInfoPromises[taskId];
		delete this.#scrumInfoContexts[taskId];
		this.#setScrumInfoState(taskId, this.#getStoreTask(taskId) ? 'loading' : 'missing');
	}


	#getStoreTask(taskId: number | string): ?TaskModel
	{
		const task = this.#getCore().getStore().getters[`${Model.Tasks}/getById`](taskId);

		return task ? { ...task } : null;
	}

	#updateStoreTask(taskId: number | string, fields: Partial<TaskModel>): Promise<void>
	{
		if (this.#getStoreTask(taskId))
		{
			return this.#getCore().getStore().dispatch(`${Model.Tasks}/update`, { id: taskId, fields });
		}

		return Promise.resolve();
	}

	#getCore(): CoreApplication
	{
		const core = BX.Tasks?.V2?.Core;
		if (!core)
		{
			throw new Error('GroupService: tasks.v2.core must be initialized before use');
		}

		return core;
	}

	#isRealTaskId(taskId: number | string): boolean
	{
		return Number.isInteger(taskId) && taskId > 0;
	}

	hasScrumInfo(taskId: number | string): boolean
	{
		if (!this.#isRealTaskId(taskId))
		{
			return true;
		}

		const context = this.#scrumInfoContexts[taskId];
		if (context && !this.#isScrumInfoContextCurrent(taskId, context))
		{
			this.#invalidateScrumInfo(taskId);
		}

		return taskId in this.#scrumInfoPromises;
	}

	getScrumInfoState(taskId: number | string): string
	{
		if (!this.#isRealTaskId(taskId))
		{
			return 'loaded';
		}

		this.hasScrumInfo(taskId);

		return this.#scrumInfoStates[taskId] ?? 'loading';
	}

	subscribeScrumInfoState(taskId: number | string, callback: (state: string) => void): () => void
	{
		this.#scrumInfoSubscribers[taskId] ??= new Set();
		const subscribers = this.#scrumInfoSubscribers[taskId];
		subscribers.add(callback);

		if (this.#isRealTaskId(taskId) && !this.#scrumInfoUnsubscribers[taskId])
		{
			const store = this.#getCore().getStore();
			const getTask = () => store.getters[`${Model.Tasks}/getById`](taskId);
			let hasTask = Boolean(getTask());
			this.#scrumInfoUnsubscribers[taskId] = store.subscribe(() => {
				if (this.#getCore().getStore() !== store)
				{
					return;
				}

				const isPresent = Boolean(getTask());
				if (isPresent === hasTask)
				{
					return;
				}

				hasTask = isPresent;
				this.#invalidateScrumInfo(taskId);
				if (!isPresent)
				{
					if (this.#scrumInfoStates[taskId] !== 'missing')
					{
						this.#setScrumInfoState(taskId, 'missing');
					}

					return;
				}

				// Let component watchers start their refresh before joining the current request.
				void Promise.resolve().then(() => {
					if (
						this.#scrumInfoSubscribers[taskId]?.size
						&& this.#getCore().getStore() === store
						&& getTask()
					)
					{
						return this.getScrumInfo(taskId);
					}

					return undefined;
				});
			});

			if (!hasTask)
			{
				this.#setScrumInfoState(taskId, 'missing');
			}
		}

		return () => {
			subscribers.delete(callback);
			if (subscribers.size === 0 && this.#scrumInfoSubscribers[taskId] === subscribers)
			{
				delete this.#scrumInfoSubscribers[taskId];
				this.#scrumInfoUnsubscribers[taskId]?.();
				delete this.#scrumInfoUnsubscribers[taskId];
				this.#invalidateScrumInfo(taskId);
			}
		};
	}

	#setScrumInfoState(taskId: number | string, state: string): void
	{
		this.#scrumInfoStates[taskId] = state;
		this.#scrumInfoSubscribers[taskId]?.forEach((callback) => callback(state));
	}

	#groupInfoPromises: { [groupId: number]: Promise<GroupInfo> } = {};

	async getGroupInfo(groupId: number): Promise<GroupInfo>
	{
		if (this.#groupInfoPromises[groupId])
		{
			return this.#groupInfoPromises[groupId];
		}

		this.#groupInfoPromises[groupId] = new Resolvable();

		try
		{
			const GroupFields = Object.freeze({
				OwnerData: 'OWNER_DATA',
				DateCreate: 'DATE_CREATE',
				SubjectData: 'SUBJECT_DATA',
				NumberOfMembers: 'NUMBER_OF_MEMBERS',
			});

			const { data } = await BX.ajax.runAction('socialnetwork.api.workgroup.get', {
				data: {
					params: {
						select: Object.values(GroupFields),
						groupId,
					},
				},
			});

			this.#groupInfoPromises[groupId].resolve({
				ownerId: data[GroupFields.OwnerData]?.ID,
				ownerName: data[GroupFields.OwnerData]?.FORMATTED_NAME,
				dateCreate: data[GroupFields.DateCreate],
				subjectTitle: data[GroupFields.SubjectData]?.NAME,
				numberOfMembers: data[GroupFields.NumberOfMembers],
			});

			return this.#groupInfoPromises[groupId];
		}
		catch (error)
		{
			const emptyGroupInfo = {};

			this.#groupInfoPromises[groupId].resolve(emptyGroupInfo);

			console.error('GroupService: getGroupInfo error', error);

			return emptyGroupInfo;
		}
	}

	getProjectUrl(id: number, type: string): string
	{
		if (type === GroupType.Scrum)
		{
			return `/workgroups/group/${id}/tasks/?scrum=y`;
		}

		return `/workgroups/group/${id}/`;
	}
}

export const groupService = new GroupService();

function Resolvable(): Promise
{
	const promise = new Promise((resolve) => {
		this.resolve = resolve;
	});

	promise.resolve = this.resolve;

	return promise;
}
