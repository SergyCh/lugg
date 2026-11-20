import { Type } from 'main.core';

export const MAX_FILES_COUNT_IN_ONE_MESSAGE = 10;
export const MAX_FILES_COUNT = 100;
export const MAX_PARALLEL_LOADS = 10;

type MakeChunksOptions<T> = {
	files: Array<T>,
	chunkSize?: number,
	maxFilesCount?: number,
};

export function makeChunks<T>(options: MakeChunksOptions<T>): Array<Array<T>>
{
	const {
		files,
		chunkSize = MAX_FILES_COUNT_IN_ONE_MESSAGE,
		maxFilesCount = MAX_FILES_COUNT,
	}: MakeChunksOptions<T> = options;

	const chunks: Array<Array<T>> = [];
	if (Type.isArray(files))
	{
		const preparedFiles: Array<T> = files.slice(0, maxFilesCount);
		for (let i = 0; i < preparedFiles.length; i += chunkSize)
		{
			const chunk = preparedFiles.slice(i, i + chunkSize);
			chunks.push(chunk);
		}
	}

	return chunks;
}

export function getMaxParallelLoads<T>(chunks: Array<Array<T>>): number
{
	return Math.floor(MAX_PARALLEL_LOADS / chunks.length);
}
