<?php
namespace Luggar\DocGen\Document;

/**
 * Конвертация docx → PDF через LibreOffice (soffice --headless).
 * Путь к soffice: настройка модуля SOFFICE_PATH, иначе поиск в стандартных местах.
 */
final class PdfConverter
{
	private const CANDIDATES = [
		'/usr/bin/soffice',
		'/usr/bin/libreoffice',
		'/usr/local/bin/soffice',
		'/usr/lib/libreoffice/program/soffice',
		'/usr/lib64/libreoffice/program/soffice',
		'/opt/libreoffice/program/soffice',
	];

	public static function binary(): string
	{
		$custom = '';
		if (class_exists(\Luggar\DocGen\Settings\Settings::class))
		{
			$custom = trim(\Luggar\DocGen\Settings\Settings::get('SOFFICE_PATH'));
		}
		if ($custom !== '')
		{
			return is_executable($custom) ? $custom : '';
		}
		foreach (self::CANDIDATES as $path)
		{
			if (is_executable($path))
			{
				return $path;
			}
		}
		foreach (glob('/opt/libreoffice*/program/soffice') ?: [] as $path)
		{
			if (is_executable($path))
			{
				return $path;
			}
		}

		return '';
	}

	/**
	 * @return string путь к PDF во временной папке (удалить после загрузки вместе с папкой: см. cleanup)
	 * @throws \RuntimeException
	 */
	public static function convert(string $docxPath): string
	{
		$bin = self::binary();
		if ($bin === '')
		{
			throw new \RuntimeException('LibreOffice (soffice) не найден на сервере: установите пакет или укажите путь в настройке модуля SOFFICE_PATH');
		}
		if (!is_file($docxPath))
		{
			throw new \RuntimeException('Нет исходного файла для конвертации в PDF');
		}

		$work = sys_get_temp_dir() . '/lsz_pdf_' . bin2hex(random_bytes(6));
		if (!@mkdir($work . '/profile', 0700, true))
		{
			throw new \RuntimeException('Не удалось создать временную папку для PDF');
		}
		$src = $work . '/doc.docx';
		copy($docxPath, $src);

		// отдельный профиль на каждый запуск: параллельные процессы не мешают друг другу, не нужен HOME веб-пользователя
		$cmd = (is_executable('/usr/bin/timeout') ? '/usr/bin/timeout 120 ' : '')
			. escapeshellarg($bin)
			. ' -env:UserInstallation=file://' . $work . '/profile'
			. ' --headless --norestore --nologo --convert-to pdf --outdir ' . escapeshellarg($work)
			. ' ' . escapeshellarg($src) . ' 2>&1';

		$out = [];
		$code = 0;
		$env = 'HOME=' . escapeshellarg($work) . ' ';
		exec($env . $cmd, $out, $code);

		$pdf = $work . '/doc.pdf';
		if (!is_file($pdf) || filesize($pdf) === 0)
		{
			self::cleanup($pdf);
			throw new \RuntimeException('LibreOffice не создал PDF (код ' . $code . '): ' . mb_substr(trim(implode(' ', $out)), 0, 300));
		}

		return $pdf;
	}

	/** Удалить временную папку конвертации по пути к PDF. */
	public static function cleanup(string $pdfPath): void
	{
		$dir = dirname($pdfPath);
		if (strpos(basename($dir), 'lsz_pdf_') !== 0 || !is_dir($dir))
		{
			return;
		}
		$it = new \RecursiveIteratorIterator(
			new \RecursiveDirectoryIterator($dir, \FilesystemIterator::SKIP_DOTS),
			\RecursiveIteratorIterator::CHILD_FIRST
		);
		foreach ($it as $f)
		{
			$f->isDir() ? @rmdir($f->getPathname()) : @unlink($f->getPathname());
		}
		@rmdir($dir);
	}
}
