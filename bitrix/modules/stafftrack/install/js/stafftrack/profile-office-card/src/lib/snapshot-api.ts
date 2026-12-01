import { ajax } from 'main.core';

const SNAPSHOT_ACTION = 'stafftrack.EmployeeOffice.getSnapshot';
const LAST_POINT_SNAPSHOT_ACTION = 'stafftrack.CheckInRoute.getLastPointSnapshot';

export async function requestOfficeSnapshot(employeeId: number): Promise<string | null>
{
	try
	{
		const response = await ajax.runAction(SNAPSHOT_ACTION, { data: { employeeId } });

		return response?.data?.snapshotUrl ?? null;
	}
	catch
	{
		return null;
	}
}

export async function requestLastPointSnapshot(employeeId: number): Promise<string | null>
{
	try
	{
		const response = await ajax.runAction(LAST_POINT_SNAPSHOT_ACTION, { data: { employeeId } });

		return response?.data?.snapshotUrl ?? null;
	}
	catch
	{
		return null;
	}
}
