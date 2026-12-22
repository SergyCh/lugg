<?php

namespace Luggar\DocGen\Printing;

/**
 * Печать PDF через CUPS командами lp / lpstat (пакет cups-client).
 * Команды запускаются без оболочки (proc_open с массивом аргументов), поэтому подстановка в командную строку исключена.
 *
 * Каталог с утилитами при необходимости задаётся опцией модуля:
 * Option::set('luggar.docgen', 'cups_bin_dir', '/usr/bin').
 */
final class CupsPrinter
{
	public const SIDES = [
		'' => 'Как настроено на принтере',
		'one-sided' => 'Односторонняя печать',
		'two-sided-long-edge' => 'Двусторонняя (переплёт по длинной стороне)',
		'two-sided-short-edge' => 'Двусторонняя (переплёт по короткой стороне)',
	];

	private const COMMAND_TIMEOUT = 30;
	/** Для окна настроек: список принтеров не должен подвешивать конструктор процессов. */
	private const LIST_TIMEOUT = 5;

	/**
	 * Очереди печати, доступные серверу.
	 *
	 * @return array<string,string> имя очереди => подпись для списка
	 */
	public static function listPrinters(): array
	{
		$res = self::run('lpstat', ['-e'], self::LIST_TIMEOUT);
		if ($res['code'] !== 0)
		{
			throw new \RuntimeException(self::message($res, 'Не удалось получить список принтеров'));
		}

		$default = '';
		try
		{
			$def = self::run('lpstat', ['-d'], self::LIST_TIMEOUT);
			if ($def['code'] === 0 && preg_match('/:\s*(\S+)\s*$/m', $def['out'], $m))
			{
				$default = $m[1];
			}
		}
		catch (\Throwable $e)
		{
			// принтер по умолчанию нужен только для пометки в списке
		}

		$printers = [];
		foreach (preg_split('/\R/', trim($res['out'])) as $line)
		{
			$name = trim($line);
			if ($name !== '' && self::validName($name))
			{
				$printers[$name] = $name . ($name === $default ? ' (по умолчанию)' : '');
			}
		}
		ksort($printers, SORT_NATURAL | SORT_FLAG_CASE);

		return $printers;
	}

	/**
	 * Ставит PDF в очередь печати. Успех означает, что CUPS принял задание и вернул его номер.
	 *
	 * @return array{ok:bool,job:string,error:string}
	 */
	public static function submit(string $path, string $printer, int $copies = 1, string $sides = '', string $title = ''): array
	{
		$out = ['ok' => false, 'job' => '', 'error' => ''];

		if ($path === '' || $path[0] !== '/')
		{
			// только абсолютный путь: он не может быть принят за параметр lp
			$out['error'] = 'Недопустимый путь к файлу';

			return $out;
		}
		if (!self::validName($printer))
		{
			$out['error'] = 'Недопустимое имя принтера: ' . $printer;

			return $out;
		}
		if (!isset(self::SIDES[$sides]))
		{
			$out['error'] = 'Недопустимый режим печати: ' . $sides;

			return $out;
		}
		$copies = max(1, min(99, $copies));

		$args = ['-d', $printer, '-n', (string)$copies];
		if ($title !== '')
		{
			$args[] = '-t';
			$args[] = mb_substr($title, 0, 120);
		}
		if ($sides !== '')
		{
			$args[] = '-o';
			$args[] = 'sides=' . $sides;
		}
		$args[] = $path;

		$res = self::run('lp', $args);
		if ($res['code'] !== 0)
		{
			$out['error'] = self::message($res, 'lp завершилась с ошибкой');

			return $out;
		}
		// «request id is Printer-123 (1 file(s))»
		if (!preg_match('/request id is\s+(\S+)/i', $res['out'], $m))
		{
			$out['error'] = 'CUPS не вернул номер задания: ' . trim($res['out']);

			return $out;
		}
		$out['ok'] = true;
		$out['job'] = $m[1];

		return $out;
	}

	/**
	 * Ждёт, пока задание уйдёт из активной очереди принтера (не дольше $seconds секунд).
	 * Это значит «CUPS закончил обработку»; отличить успешную печать от отмены задания по lpstat нельзя.
	 *
	 * @return array{done:bool,error:string}
	 */
	public static function waitForJob(string $job, string $printer, int $seconds): array
	{
		$deadline = time() + max(0, $seconds);
		do
		{
			$res = self::run('lpstat', ['-W', 'not-completed', '-o', $printer]);
			if ($res['code'] !== 0)
			{
				return ['done' => false, 'error' => self::message($res, 'Не удалось проверить очередь')];
			}
			$active = false;
			foreach (preg_split('/\R/', $res['out']) as $line)
			{
				if (preg_match('/^' . preg_quote($job, '/') . '\s/', $line . ' '))
				{
					$active = true;
					break;
				}
			}
			if (!$active)
			{
				return ['done' => true, 'error' => ''];
			}
			if (time() >= $deadline)
			{
				break;
			}
			sleep(2);
		}
		while (true);

		return ['done' => false, 'error' => 'Задание ' . $job . ' ещё в очереди'];
	}

	public static function validName(string $name): bool
	{
		return (bool)preg_match('/^[A-Za-z0-9][A-Za-z0-9._@-]{0,126}$/', $name);
	}

	/** Файл должен быть PDF: проверяется сигнатура, а не расширение. */
	public static function isPdf(string $path): bool
	{
		$h = @fopen($path, 'rb');
		if (!$h)
		{
			return false;
		}
		$head = (string)fread($h, 1024);
		fclose($h);

		return strpos($head, '%PDF-') !== false;
	}

	/**
	 * @param string[] $args
	 * @return array{code:int,out:string,err:string}
	 */
	private static function run(string $tool, array $args, int $timeout = self::COMMAND_TIMEOUT): array
	{
		if (!function_exists('proc_open'))
		{
			throw new \RuntimeException('Функция proc_open отключена в php.ini (disable_functions)');
		}
		$bin = self::binary($tool);

		$env = ['PATH' => '/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin', 'LC_ALL' => 'C', 'LANG' => 'C'];
		$server = getenv('CUPS_SERVER');
		if ($server !== false && $server !== '')
		{
			$env['CUPS_SERVER'] = $server;
		}

		$proc = @proc_open(array_merge([$bin], $args), [1 => ['pipe', 'w'], 2 => ['pipe', 'w']], $pipes, null, $env);
		if (!is_resource($proc))
		{
			throw new \RuntimeException('Не удалось запустить ' . $tool);
		}
		foreach ($pipes as $p)
		{
			stream_set_blocking($p, false);
		}

		$out = $err = '';
		$deadline = time() + $timeout;
		while (true)
		{
			$out .= (string)stream_get_contents($pipes[1]);
			$err .= (string)stream_get_contents($pipes[2]);
			$status = proc_get_status($proc);
			if (!$status['running'])
			{
				break;
			}
			if (time() > $deadline)
			{
				proc_terminate($proc);
				foreach ($pipes as $p)
				{
					fclose($p);
				}
				proc_close($proc);
				throw new \RuntimeException($tool . ': превышено время ожидания ' . $timeout . ' с');
			}
			usleep(50000);
		}
		$out .= (string)stream_get_contents($pipes[1]);
		$err .= (string)stream_get_contents($pipes[2]);
		foreach ($pipes as $p)
		{
			fclose($p);
		}
		$exit = $status['exitcode'];
		$closed = proc_close($proc);

		return ['code' => $exit >= 0 ? $exit : $closed, 'out' => $out, 'err' => $err];
	}

	private static function binary(string $tool): string
	{
		$dirs = [];
		try
		{
			$custom = (string)\Bitrix\Main\Config\Option::get('luggar.docgen', 'cups_bin_dir', '');
			if ($custom !== '')
			{
				$dirs[] = rtrim($custom, '/');
			}
		}
		catch (\Throwable $e)
		{
		}
		$dirs = array_merge($dirs, ['/usr/bin', '/usr/local/bin', '/bin', '/usr/sbin']);
		foreach ($dirs as $dir)
		{
			if (is_executable($dir . '/' . $tool))
			{
				return $dir . '/' . $tool;
			}
		}

		throw new \RuntimeException('Не найдена утилита ' . $tool . ' (установите пакет cups-client или задайте cups_bin_dir)');
	}

	/** @param array{code:int,out:string,err:string} $res */
	private static function message(array $res, string $default): string
	{
		$text = trim($res['err'] !== '' ? $res['err'] : $res['out']);

		return $text !== '' ? $default . ': ' . mb_substr($text, 0, 300) : $default . ' (код ' . $res['code'] . ')';
	}
}
