import { Type } from 'main.core';
import { ClusterIconFactory, MarkerType } from 'location.check-in';

export type OfficeClusterIcon = {
	html: string,
	className: string,
	iconSize: number[],
	iconAnchor: number[],
};

type OfficeClusterMember = {
	markerType: string,
	officeId?: unknown,
	live?: unknown,
};

function toOfficeMember(config: unknown): OfficeClusterMember
{
	const source = Type.isPlainObject(config) ? config : {};

	return { ...source, markerType: MarkerType.OFFICE };
}

export function createOfficeClusterIcon(markerConfigs: unknown[], animated: boolean = true): OfficeClusterIcon
{
	const members = (Array.isArray(markerConfigs) ? markerConfigs : []).map((config) => toOfficeMember(config));
	const officeIds = members
		.map((member) => member.officeId)
		.filter((officeId) => Type.isInteger(officeId))
		.join(',')
	;
	const glow = members.some((member) => member.live === true)
		? '<div class="stafftrack-offices-cluster__glow"></div>'
		: ''
	;
	const icon = ClusterIconFactory.createIcon(members, animated);

	return {
		html: '<div class="stafftrack-offices-cluster" data-testid="stafftrack-offices-cluster"'
			+ ` data-count="${members.length}" data-office-ids="${officeIds}">`
			+ `${glow}${icon.html}</div>`,
		className: 'stafftrack-offices-cluster-marker',
		iconSize: icon.iconSize,
		iconAnchor: icon.iconAnchor,
	};
}
