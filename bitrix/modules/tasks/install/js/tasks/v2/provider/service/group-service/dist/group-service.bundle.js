/* eslint-disable */
this.BX = this.BX || {};
this.BX.Tasks = this.BX.Tasks || {};
this.BX.Tasks.V2 = this.BX.Tasks.V2 || {};
this.BX.Tasks.V2.Provider = this.BX.Tasks.V2.Provider || {};
(function (exports, tasks_v2_model_groups, tasks_v2_const, tasks_v2_lib_apiClient, main_core) {
	'use strict';

	/* global Partial */

	class GroupService {
		async getUrl(id, type) {
			if (this.#getCore().getParams().features.isNewProjectsOn) {
				return this.getProjectUrl(id, type);
			}
			if (type !== tasks_v2_const.GroupType.Collab) {
				return `/workgroups/group/${id}/`;
			}
			try {
				return tasks_v2_lib_apiClient.apiClient.post(tasks_v2_const.Endpoint.GroupUrlGet, {
					group: {
						id,
						type
					}
				});
			} catch (error) {
				console.error('GroupService: getUrl error', error);
				return '';
			}
		}
		async getStages(id) {
			try {
				const data = await tasks_v2_lib_apiClient.apiClient.post(tasks_v2_const.Endpoint.GroupStageList, {
					group: {
						id
					}
				});
				const stages = data.map(stage => tasks_v2_model_groups.mapStageDtoToModel(stage));
				const stagesIds = stages.map(stage => stage.id);
				await Promise.all([this.#getCore().getStore().dispatch(`${tasks_v2_const.Model.Stages}/upsertMany`, stages), this.#getCore().getStore().dispatch(`${tasks_v2_const.Model.Groups}/update`, {
					id,
					fields: {
						stagesIds
					}
				})]);
			} catch (error) {
				console.error('GroupService: getStages error', error);
			}
		}
		async getGroup(id) {
			try {
				const data = await tasks_v2_lib_apiClient.apiClient.post(tasks_v2_const.Endpoint.GroupGet, {
					group: {
						id
					}
				});
				const group = tasks_v2_model_groups.mapDtoToModel(data);
				await this.#getCore().getStore().dispatch(`${tasks_v2_const.Model.Groups}/insert`, group);
				return group;
			} catch (error) {
				console.error('GroupService: getGroup error', error);
				return null;
			}
		}
		async getGroupByTaskId(id) {
			try {
				const data = await tasks_v2_lib_apiClient.apiClient.post(tasks_v2_const.Endpoint.GroupGetByTaskId, {
					task: {
						id
					}
				});
				const group = tasks_v2_model_groups.mapDtoToModel(data);
				await this.#getCore().getStore().dispatch(`${tasks_v2_const.Model.Groups}/insert`, group);
				return group;
			} catch (error) {
				console.error('GroupService: getGroupByTaskId error', error);
				return null;
			}
		}
		#scrumInfoPromises = {};
		#scrumInfoStates = {};
		#scrumInfoSubscribers = {};
		#scrumInfoUnsubscribers = {};
		#scrumInfoContexts = {};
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
		#scrumInfoGen = {};
		async getScrumInfo(taskId, options = {}) {
			// A create-mode draft has a string taskId; force skips hasScrumInfo, so guard here too —
			// otherwise the string reaches Scrum.getTaskInfo(int) and throws a BinderArgumentException.
			if (!this.#isRealTaskId(taskId)) {
				return;
			}

			// Skip the refetch when the current group is known to be non-scrum: Epic/StoryPoints —
			// the only consumers of this data — are not mounted for such groups, so there is nothing
			// to update. Skip ONLY on a known non-scrum type; when the group is not in the store yet
			// (type undefined) fall through to the fetch to preserve current behavior.
			const store = this.#getCore().getStore();
			const task = this.#getStoreTask(taskId);
			const groupId = task?.groupId;
			if (groupId != null && groupId <= 0) {
				this.#invalidateScrumInfo(taskId);
				return;
			}
			const group = store.getters[`${tasks_v2_const.Model.Groups}/getById`](groupId ?? 0);
			if (group && group.type !== tasks_v2_const.GroupType.Scrum) {
				this.#invalidateScrumInfo(taskId);
				return;
			}
			const force = options.force === true;
			if (!force && this.hasScrumInfo(taskId)) {
				await this.#scrumInfoPromises[taskId];
				return;
			}
			const gen = (this.#scrumInfoGen[taskId] ?? 0) + 1;
			this.#scrumInfoGen[taskId] = gen;
			const promise = new Resolvable();
			this.#scrumInfoPromises[taskId] = promise;
			const context = {
				store,
				groupId,
				hasTask: Boolean(task)
			};
			this.#scrumInfoContexts[taskId] = context;
			const isCurrent = () => {
				if (this.#scrumInfoGen[taskId] !== gen) {
					return false;
				}
				if (!this.#isScrumInfoContextCurrent(taskId, context)) {
					this.#invalidateScrumInfo(taskId);
					return false;
				}
				return true;
			};
			const unsubscribe = store.subscribe(() => isCurrent());
			this.#setScrumInfoState(taskId, 'loading');
			try {
				const data = await tasks_v2_lib_apiClient.apiClient.post(tasks_v2_const.Endpoint.ScrumGetTaskInfo, {
					taskId
				});
				if (data?.status === 'error') {
					throw new Error('Scrum information request failed');
				}

				// Drop the result if a newer fetch superseded this one; last writer wins.
				if (isCurrent()) {
					if (!this.#getStoreTask(taskId)) {
						this.#invalidateScrumInfo(taskId);
						return;
					}
					await Promise.all([store.dispatch(`${tasks_v2_const.Model.Epics}/upsert`, data.epic), this.#updateStoreTask(taskId, {
						storyPoints: data.storyPoints,
						epicId: data.epic?.id,
						canCreateEpic: data.canCreateEpic === true,
						canUpdateScrumFields: data.canUpdateScrumFields === true
					})]);
					if (isCurrent()) {
						this.#setScrumInfoState(taskId, 'loaded');
					}
				}
			} catch (error) {
				console.error('GroupService: getScrumInfo error', error);

				// Drop the cache entry: otherwise hasScrumInfo() keeps reporting data that never
				// arrived, every plain retry short-circuits on the resolved promise, and the task is
				// stuck with the fail-safe canCreateEpic: false until a force refetch or a reload.
				// Guarded by the generation — a newer fetch may already own the entry.
				if (isCurrent()) {
					this.#setScrumInfoState(taskId, 'error');
					delete this.#scrumInfoPromises[taskId];
					delete this.#scrumInfoContexts[taskId];
				}
			} finally {
				unsubscribe();

				// A superseded caller must wait for the current generation before it observes completion.
				// Otherwise a component that started before a group change can keep the loading state after
				// the new force request has already started.
				const current = this.#scrumInfoPromises[taskId];
				if (current && current !== promise) {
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
		async getEpicCreationRight(taskId) {
			if (this.#isRealTaskId(taskId)) {
				return;
			}
			const groupId = this.#getStoreTask(taskId)?.groupId ?? 0;
			const group = this.#getCore().getStore().getters[`${tasks_v2_const.Model.Groups}/getById`](groupId);
			if (groupId <= 0 || group?.type !== tasks_v2_const.GroupType.Scrum) {
				return;
			}

			// Share getScrumInfo's generation guard: setHasScrumInfo() bumps it on every group/flow change
			// and resets canCreateEpic to false, so a late response for a superseded group must not
			// overwrite the fresh state. Bump-and-capture, apply only if still current — last writer wins.
			const gen = (this.#scrumInfoGen[taskId] ?? 0) + 1;
			this.#scrumInfoGen[taskId] = gen;
			try {
				const canCreateEpic = await tasks_v2_lib_apiClient.apiClient.post(tasks_v2_const.Endpoint.ScrumGetEpicCreationRight, {
					groupId
				});
				if (this.#scrumInfoGen[taskId] === gen) {
					this.#updateStoreTask(taskId, {
						canCreateEpic: canCreateEpic === true
					});
				}
			} catch (error) {
				console.error('GroupService: getEpicCreationRight error', error);
			}
		}

		// Invariant: between setHasScrumInfo() and the task.groupId write (inside taskService.update)
		// there must be no await — otherwise Vue can mount the Epic component and fire a competing
		// mount-fetch for the old group before the new groupId lands, reintroducing a race.
		setHasScrumInfo(taskId) {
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
				canUpdateScrumFields: false
			});
			this.#scrumInfoPromises[taskId] = new Resolvable();
			this.#scrumInfoPromises[taskId].resolve();
			this.#scrumInfoContexts[taskId] = {
				store: this.#getCore().getStore(),
				groupId: this.#getStoreTask(taskId)?.groupId,
				hasTask: Boolean(this.#getStoreTask(taskId))
			};
			this.#setScrumInfoState(taskId, 'loading');
		}
		#isScrumInfoContextCurrent(taskId, context) {
			const task = this.#getStoreTask(taskId);
			return context.store === this.#getCore().getStore() && context.groupId === task?.groupId && context.hasTask === Boolean(task);
		}
		#invalidateScrumInfo(taskId) {
			if (this.#scrumInfoGen[taskId] == null) {
				return;
			}
			this.#scrumInfoGen[taskId] += 1;
			delete this.#scrumInfoPromises[taskId];
			delete this.#scrumInfoContexts[taskId];
			this.#setScrumInfoState(taskId, this.#getStoreTask(taskId) ? 'loading' : 'missing');
		}
		#getStoreTask(taskId) {
			const task = this.#getCore().getStore().getters[`${tasks_v2_const.Model.Tasks}/getById`](taskId);
			return task ? {
				...task
			} : null;
		}
		#updateStoreTask(taskId, fields) {
			if (this.#getStoreTask(taskId)) {
				return this.#getCore().getStore().dispatch(`${tasks_v2_const.Model.Tasks}/update`, {
					id: taskId,
					fields
				});
			}
			return Promise.resolve();
		}
		#getCore() {
			const core = BX.Tasks?.V2?.Core;
			if (!core) {
				throw new Error('GroupService: tasks.v2.core must be initialized before use');
			}
			return core;
		}
		#isRealTaskId(taskId) {
			return Number.isInteger(taskId) && taskId > 0;
		}
		hasScrumInfo(taskId) {
			if (!this.#isRealTaskId(taskId)) {
				return true;
			}
			const context = this.#scrumInfoContexts[taskId];
			if (context && !this.#isScrumInfoContextCurrent(taskId, context)) {
				this.#invalidateScrumInfo(taskId);
			}
			return taskId in this.#scrumInfoPromises;
		}
		getScrumInfoState(taskId) {
			if (!this.#isRealTaskId(taskId)) {
				return 'loaded';
			}
			this.hasScrumInfo(taskId);
			return this.#scrumInfoStates[taskId] ?? 'loading';
		}
		subscribeScrumInfoState(taskId, callback) {
			this.#scrumInfoSubscribers[taskId] ??= new Set();
			const subscribers = this.#scrumInfoSubscribers[taskId];
			subscribers.add(callback);
			if (this.#isRealTaskId(taskId) && !this.#scrumInfoUnsubscribers[taskId]) {
				const store = this.#getCore().getStore();
				const getTask = () => store.getters[`${tasks_v2_const.Model.Tasks}/getById`](taskId);
				let hasTask = Boolean(getTask());
				this.#scrumInfoUnsubscribers[taskId] = store.subscribe(() => {
					if (this.#getCore().getStore() !== store) {
						return;
					}
					const isPresent = Boolean(getTask());
					if (isPresent === hasTask) {
						return;
					}
					hasTask = isPresent;
					this.#invalidateScrumInfo(taskId);
					if (!isPresent) {
						if (this.#scrumInfoStates[taskId] !== 'missing') {
							this.#setScrumInfoState(taskId, 'missing');
						}
						return;
					}

					// Let component watchers start their refresh before joining the current request.
					void Promise.resolve().then(() => {
						if (this.#scrumInfoSubscribers[taskId]?.size && this.#getCore().getStore() === store && getTask()) {
							return this.getScrumInfo(taskId);
						}
						return undefined;
					});
				});
				if (!hasTask) {
					this.#setScrumInfoState(taskId, 'missing');
				}
			}
			return () => {
				subscribers.delete(callback);
				if (subscribers.size === 0 && this.#scrumInfoSubscribers[taskId] === subscribers) {
					delete this.#scrumInfoSubscribers[taskId];
					this.#scrumInfoUnsubscribers[taskId]?.();
					delete this.#scrumInfoUnsubscribers[taskId];
					this.#invalidateScrumInfo(taskId);
				}
			};
		}
		#setScrumInfoState(taskId, state) {
			this.#scrumInfoStates[taskId] = state;
			this.#scrumInfoSubscribers[taskId]?.forEach(callback => callback(state));
		}
		#groupInfoPromises = {};
		async getGroupInfo(groupId) {
			if (this.#groupInfoPromises[groupId]) {
				return this.#groupInfoPromises[groupId];
			}
			this.#groupInfoPromises[groupId] = new Resolvable();
			try {
				const GroupFields = Object.freeze({
					OwnerData: 'OWNER_DATA',
					DateCreate: 'DATE_CREATE',
					SubjectData: 'SUBJECT_DATA',
					NumberOfMembers: 'NUMBER_OF_MEMBERS'
				});
				const {
					data
				} = await BX.ajax.runAction('socialnetwork.api.workgroup.get', {
					data: {
						params: {
							select: Object.values(GroupFields),
							groupId
						}
					}
				});
				this.#groupInfoPromises[groupId].resolve({
					ownerId: data[GroupFields.OwnerData]?.ID,
					ownerName: data[GroupFields.OwnerData]?.FORMATTED_NAME,
					dateCreate: data[GroupFields.DateCreate],
					subjectTitle: data[GroupFields.SubjectData]?.NAME,
					numberOfMembers: data[GroupFields.NumberOfMembers]
				});
				return this.#groupInfoPromises[groupId];
			} catch (error) {
				const emptyGroupInfo = {};
				this.#groupInfoPromises[groupId].resolve(emptyGroupInfo);
				console.error('GroupService: getGroupInfo error', error);
				return emptyGroupInfo;
			}
		}
		getProjectUrl(id, type) {
			if (type === tasks_v2_const.GroupType.Scrum) {
				return `/workgroups/group/${id}/tasks/?scrum=y`;
			}
			return `/workgroups/group/${id}/`;
		}
	}
	const groupService = new GroupService();
	function Resolvable() {
		const promise = new Promise(resolve => {
			this.resolve = resolve;
		});
		promise.resolve = this.resolve;
		return promise;
	}

	function createGroupDto(raw) {
		return {
			id: raw.id ?? null,
			name: raw.name ?? '',
			image: raw.image ?? null,
			type: raw.type ?? null,
			isRestrictedView: raw.isRestrictedView ?? null,
			stages: main_core.Type.isArray(raw.stages) ? raw.stages.map(stage => createStageDto(stage)) : []
		};
	}
	function createStageDto(raw) {
		return {
			id: raw.id ?? null,
			title: raw.title ?? '',
			color: raw.color ?? '',
			systemType: raw.systemType ?? '',
			sort: raw.sort ?? 0
		};
	}

	const GroupMappers = {
		mapDtoToModel: tasks_v2_model_groups.mapDtoToModel,
		mapStageDtoToModel: tasks_v2_model_groups.mapStageDtoToModel
	};

	exports.GroupMappers = GroupMappers;
	exports.createGroupDto = createGroupDto;
	exports.groupService = groupService;

})(this.BX.Tasks.V2.Provider.Service = this.BX.Tasks.V2.Provider.Service || {}, BX.Tasks.V2.Model, BX.Tasks.V2.Const, BX.Tasks.V2.Lib, BX);
//# sourceMappingURL=group-service.bundle.js.map
