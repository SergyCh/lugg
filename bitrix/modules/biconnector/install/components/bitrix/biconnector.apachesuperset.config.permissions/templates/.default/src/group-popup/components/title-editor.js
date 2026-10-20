import type { BitrixVueComponentProps } from 'ui.vue3';
import { BIcon, Set } from 'ui.icon-set.api.vue';

export const TitleEditor: BitrixVueComponentProps = {
	props: {
		canEdit: {
			required: false,
			default: true,
		},
	},
	data(): Object
	{
		return {
			editMode: false,
		};
	},
	computed: {
		groupName: {
			get(): string
			{
				return this.$store.getters.groupName;
			},
			set(value): void
			{
				this.$store.commit('setGroupName', value);
			},
		},
		set(): Set
		{
			return Set;
		},
	},
	methods: {
		setEditMode()
		{
			this.editMode = true;
			this.$nextTick(() => {
				this.$refs.nameInput.focus();
			});
		},
		setViewMode()
		{
			this.editMode = false;
			this.$emit('onNameUpdate');
		},
	},
	emits: [
		'onNameUpdate',
	],
	components: {
		BIcon,
	},
	template: `
		<template v-if="canEdit">
			<input v-if="editMode" class="group-name-input" @blur="setViewMode" v-model="groupName" ref="nameInput">
			<div v-else class="group-name">{{groupName}}</div>
			<BIcon
				v-if="!editMode"
				:name="set.PENCIL_40"
				:size="20"
				color="#BDC1C6"
				:class="'group-name-edit-icon'"
				@click="setEditMode"
			></BIcon>
		</template>
		<template v-else>
			<div class="group-name">{{groupName}}</div>
		</template>
	`,
};
