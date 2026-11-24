<?php
namespace Luggar\DocGen\Scan;

/**
 * Читает QR-коды на страницах скана и режет файл на документы.
 * Не зависит от портала: на вход путь к файлу, на выходе части во временной папке (удалить через cleanup()).
 *
 * Нужны консольные утилиты: zbarimg (пакет zbar-tools) и pdftoppm/pdfseparate/pdfunite (пакет poppler-utils).
 */
final class ScanReader
{
	public const UNREADABLE_MANUAL = 'manual';     // страница без QR → в нераспознанные
	public const UNREADABLE_PREVIOUS = 'previous'; // страница без QR → к предыдущему документу

	private const IMAGE_EXT = ['jpg', 'jpeg', 'png'];
	private const DIRS = ['/usr/bin', '/usr/local/bin', '/bin', '/opt/homebrew/bin'];

	/** @var callable(string):string[] */
	private $decoder;

	/** @param callable(string):string[]|null $decoder распознаватель картинки (для тестов); по умолчанию zbarimg */
	public function __construct(?callable $decoder = null)
	{
		$this->decoder = $decoder ?? [self::class, 'zbar'];
	}

	/**
	 * @return array{
	 *   work:string, pages:int,
	 *   parts:list<array{code:?array{workflow_id:string,tag:string}, pages:int[], path:string}>,
	 *   foreign:array<int,string>
	 * }
	 * parts: документы в порядке появления; code=null — страницы без QR (нераспознанные).
	 * foreign: страница => QR, который нашёлся, но не наш (чужой формат).
	 */
	public function split(string $path, string $fileName, string $unreadable = self::UNREADABLE_MANUAL): array
	{
		if (!is_file($path))
		{
			throw new \RuntimeException('Нет файла скана: ' . $fileName);
		}
		@set_time_limit(0);
		$ext = strtolower(pathinfo($fileName, PATHINFO_EXTENSION));
		$isPdf = $ext === 'pdf' || self::isPdf($path);
		if (!$isPdf && !in_array($ext, self::IMAGE_EXT, true))
		{
			throw new \RuntimeException('Формат файла не поддерживается (нужен PDF, JPG или PNG): ' . $fileName);
		}

		$work = sys_get_temp_dir() . '/lscan_' . bin2hex(random_bytes(6));
		if (!@mkdir($work, 0700, true))
		{
			throw new \RuntimeException('Не удалось создать временную папку');
		}

		try
		{
			$src = $work . '/src.' . ($isPdf ? 'pdf' : $ext);
			if (!copy($path, $src))
			{
				throw new \RuntimeException('Не удалось скопировать файл скана');
			}

			$images = $isPdf ? self::render($src, $work . '/r200', 200) : [1 => $src];
			$codes = [];
			$foreign = [];
			foreach ($images as $page => $img)
			{
				$code = $this->readPage($img, $foreign, $page);
				if ($code === null && $isPdf)
				{
					// мелкий или смазанный код: вторая попытка с большим разрешением
					$retry = self::render($src, $work . '/r300_' . $page, 300, $page);
					$code = $retry ? $this->readPage(reset($retry), $foreign, $page) : null;
				}
				$codes[$page] = $code;
			}

			$groups = self::group($codes, $unreadable);
			$parts = [];
			$all = array_keys($images);
			foreach ($groups as $i => $g)
			{
				if (!$isPdf || $g['pages'] === $all)
				{
					$out = $src;
				}
				else
				{
					$out = $work . '/part' . ($i + 1) . '.pdf';
					self::extract($src, $g['pages'], $out, $work);
				}
				$parts[] = ['code' => $g['code'], 'pages' => $g['pages'], 'path' => $out];
			}

			return ['work' => $work, 'pages' => count($images), 'parts' => $parts, 'foreign' => $foreign];
		}
		catch (\Throwable $e)
		{
			self::cleanup($work);
			throw $e;
		}
	}

	/**
	 * Группировка страниц по кодам. Одинаковые коды в разных местах пачки собираются в один документ.
	 * @param array<int,?array{workflow_id:string,tag:string}> $codes
	 * @return list<array{code:?array, pages:int[]}>
	 */
	public static function group(array $codes, string $unreadable = self::UNREADABLE_MANUAL): array
	{
		$groups = [];
		$index = [];
		$current = null;
		ksort($codes);
		foreach ($codes as $page => $code)
		{
			if ($code === null)
			{
				$key = ($unreadable === self::UNREADABLE_PREVIOUS && $current !== null) ? $current : '';
			}
			else
			{
				$key = $code['workflow_id'] . '|' . $code['tag'];
				$current = $key;
			}
			if (!isset($index[$key]))
			{
				$index[$key] = count($groups);
				$groups[] = ['code' => $key === '' ? null : $code, 'pages' => []];
			}
			$groups[$index[$key]]['pages'][] = $page;
		}

		return $groups;
	}

	/** @param array<int,string> $foreign */
	private function readPage(string $image, array &$foreign, int $page): ?array
	{
		foreach (($this->decoder)($image) as $text)
		{
			$code = ScanCode::parse($text);
			if ($code !== null)
			{
				return $code;
			}
			$foreign[$page] = $text;
		}

		return null;
	}

	/** @return string[] тексты всех QR-кодов на картинке */
	public static function zbar(string $image): array
	{
		$bin = self::tool('zbarimg', 'ZBARIMG_PATH');
		$out = [];
		$code = 0;
		exec(escapeshellarg($bin) . ' -q --raw -Sdisable -Sqrcode.enable ' . escapeshellarg($image) . ' 2>/dev/null', $out, $code);
		// 0: найдено, 4: кодов нет, остальное — ошибка утилиты
		if ($code !== 0 && $code !== 4)
		{
			throw new \RuntimeException('zbarimg завершился с кодом ' . $code);
		}

		return array_values(array_filter(array_map('trim', $out), 'strlen'));
	}

	/** @return array<int,string> номер страницы => png */
	private static function render(string $pdf, string $prefix, int $dpi, int $page = 0): array
	{
		$cmd = escapeshellarg(self::tool('pdftoppm', 'POPPLER_PATH')) . ' -r ' . $dpi . ' -gray -png';
		if ($page > 0)
		{
			$cmd .= ' -f ' . $page . ' -l ' . $page;
		}
		self::run($cmd . ' ' . escapeshellarg($pdf) . ' ' . escapeshellarg($prefix), 'pdftoppm');

		$out = [];
		foreach (glob($prefix . '-*.png') ?: [] as $f)
		{
			if (preg_match('/-(\d+)\.png$/', $f, $m))
			{
				$out[(int)$m[1]] = $f;
			}
		}
		ksort($out);
		if (!$out && $page === 0)
		{
			throw new \RuntimeException('В PDF не найдено ни одной страницы');
		}

		return $out;
	}

	/** @param int[] $pages */
	private static function extract(string $pdf, array $pages, string $out, string $work): void
	{
		$sep = $work . '/sep';
		if (!is_dir($sep))
		{
			@mkdir($sep, 0700);
			self::run(escapeshellarg(self::tool('pdfseparate', 'POPPLER_PATH')) . ' ' . escapeshellarg($pdf) . ' ' . escapeshellarg($sep . '/p-%d.pdf'), 'pdfseparate');
		}
		$files = array_map(static fn ($p) => $sep . '/p-' . $p . '.pdf', $pages);
		if (count($files) === 1)
		{
			copy($files[0], $out);
		}
		else
		{
			self::run(escapeshellarg(self::tool('pdfunite', 'POPPLER_PATH')) . ' ' . implode(' ', array_map('escapeshellarg', $files)) . ' ' . escapeshellarg($out), 'pdfunite');
		}
		if (!is_file($out) || filesize($out) === 0)
		{
			throw new \RuntimeException('Не удалось собрать PDF из страниц ' . implode(', ', $pages));
		}
	}

	private static function run(string $cmd, string $name): void
	{
		$prefix = is_executable('/usr/bin/timeout') ? '/usr/bin/timeout 300 ' : '';
		$out = [];
		$code = 0;
		exec($prefix . $cmd . ' 2>&1', $out, $code);
		if ($code !== 0)
		{
			throw new \RuntimeException($name . ' завершился с кодом ' . $code . ': ' . mb_substr(trim(implode(' ', $out)), 0, 300));
		}
	}

	/** Путь к утилите: настройка модуля (файл или папка), иначе стандартные места. */
	public static function tool(string $name, string $setting = ''): string
	{
		$custom = '';
		if ($setting !== '' && class_exists(\Luggar\DocGen\Settings\Settings::class))
		{
			try
			{
				$custom = trim((string)\Luggar\DocGen\Settings\Settings::get($setting));
			}
			catch (\Throwable $e)
			{
				$custom = '';
			}
		}
		if ($custom !== '')
		{
			$path = is_dir($custom) ? rtrim($custom, '/') . '/' . $name : $custom;
			if (is_executable($path))
			{
				return $path;
			}
		}
		foreach (self::DIRS as $dir)
		{
			if (is_executable($dir . '/' . $name))
			{
				return $dir . '/' . $name;
			}
		}
		$pkg = $name === 'zbarimg' ? 'zbar-tools' : 'poppler-utils';
		throw new \RuntimeException('На сервере не найдена утилита ' . $name . ' (установите пакет ' . $pkg . ')');
	}

	private static function isPdf(string $path): bool
	{
		$h = @fopen($path, 'rb');
		$head = $h ? (string)fread($h, 5) : '';
		if ($h)
		{
			fclose($h);
		}

		return $head === '%PDF-';
	}

	public static function cleanup(string $work): void
	{
		if ($work === '' || strpos(basename($work), 'lscan_') !== 0 || !is_dir($work))
		{
			return;
		}
		$it = new \RecursiveIteratorIterator(
			new \RecursiveDirectoryIterator($work, \FilesystemIterator::SKIP_DOTS),
			\RecursiveIteratorIterator::CHILD_FIRST
		);
		foreach ($it as $f)
		{
			$f->isDir() ? @rmdir($f->getPathname()) : @unlink($f->getPathname());
		}
		@rmdir($work);
	}
}
