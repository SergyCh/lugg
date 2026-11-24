<?php
namespace Luggar\DocGen\Document;

/**
 * Генератор QR-кода без внешних библиотек: байтовый режим, уровень коррекции M (~15%), версии 1–10 (до 213 байт).
 * Для идентификатора процесса этого с запасом хватает. Картинка PNG рисуется через GD.
 */
final class QrCode
{
	/** версия => [всего кодовых слов, EC-слов на блок, [[блоков, данных в блоке], ...]] для уровня M */
	private const BLOCKS = [
		1 => [26, 10, [[1, 16]]],
		2 => [44, 16, [[1, 28]]],
		3 => [70, 26, [[1, 44]]],
		4 => [100, 18, [[2, 32]]],
		5 => [134, 24, [[2, 43]]],
		6 => [172, 16, [[4, 27]]],
		7 => [196, 18, [[4, 31]]],
		8 => [242, 22, [[2, 38], [2, 39]]],
		9 => [292, 22, [[3, 36], [2, 37]]],
		10 => [346, 26, [[4, 43], [1, 44]]],
	];

	private const ALIGN = [
		1 => [], 2 => [6, 18], 3 => [6, 22], 4 => [6, 26], 5 => [6, 30],
		6 => [6, 34], 7 => [6, 22, 38], 8 => [6, 24, 42], 9 => [6, 26, 46], 10 => [6, 28, 50],
	];

	/** @var bool[][] */
	private array $modules = [];
	/** @var bool[][] */
	private array $isFunction = [];
	private int $size = 0;
	private int $version = 0;

	/**
	 * Матрица модулей: [строка][столбец] => true (чёрный).
	 * @return bool[][]
	 */
	public static function matrix(string $text): array
	{
		$qr = new self();
		$qr->encode($text);

		return $qr->modules;
	}

	/** PNG-картинка: $scale пикселей на модуль, $quiet модулей белого поля вокруг. */
	public static function png(string $text, int $scale = 10, int $quiet = 4): string
	{
		if (!function_exists('imagecreate'))
		{
			throw new \RuntimeException('Для QR-кода нужно расширение PHP GD');
		}
		$m = self::matrix($text);
		$n = count($m);
		$px = ($n + 2 * $quiet) * $scale;
		$img = imagecreate($px, $px);
		$white = imagecolorallocate($img, 255, 255, 255);
		$black = imagecolorallocate($img, 0, 0, 0);
		imagefill($img, 0, 0, $white);
		foreach ($m as $y => $row)
		{
			foreach ($row as $x => $dark)
			{
				if ($dark)
				{
					$x0 = ($x + $quiet) * $scale;
					$y0 = ($y + $quiet) * $scale;
					imagefilledrectangle($img, $x0, $y0, $x0 + $scale - 1, $y0 + $scale - 1, $black);
				}
			}
		}
		ob_start();
		imagepng($img, null, 9);
		$data = (string)ob_get_clean();
		imagedestroy($img);

		return $data;
	}

	private function encode(string $text): void
	{
		$len = strlen($text);
		$version = 0;
		foreach (self::BLOCKS as $v => $b)
		{
			$capacityBits = $this->dataCodewords($v) * 8;
			$needBits = 4 + ($v < 10 ? 8 : 16) + $len * 8;
			if ($needBits <= $capacityBits)
			{
				$version = $v;
				break;
			}
		}
		if ($version === 0)
		{
			throw new \RuntimeException('Слишком длинный текст для QR-кода (максимум 213 байт)');
		}
		$this->version = $version;
		$this->size = $version * 4 + 17;
		$this->modules = array_fill(0, $this->size, array_fill(0, $this->size, false));
		$this->isFunction = $this->modules;

		$this->drawFunctionPatterns();
		$this->drawCodewords($this->interleave($this->dataBytes($text)));

		$best = -1;
		$bestPenalty = PHP_INT_MAX;
		for ($mask = 0; $mask < 8; $mask++)
		{
			$this->applyMask($mask);
			$this->drawFormatBits($mask);
			$p = $this->penalty();
			if ($p < $bestPenalty)
			{
				$bestPenalty = $p;
				$best = $mask;
			}
			$this->applyMask($mask); // XOR снимает маску обратно
		}
		$this->applyMask($best);
		$this->drawFormatBits($best);
	}

	private function dataCodewords(int $v): int
	{
		$n = 0;
		foreach (self::BLOCKS[$v][2] as [$count, $data])
		{
			$n += $count * $data;
		}

		return $n;
	}

	/** @return int[] */
	private function dataBytes(string $text): array
	{
		$bits = '';
		$bits .= '0100';
		$bits .= str_pad(decbin(strlen($text)), $this->version < 10 ? 8 : 16, '0', STR_PAD_LEFT);
		foreach (str_split($text) as $ch)
		{
			$bits .= str_pad(decbin(ord($ch)), 8, '0', STR_PAD_LEFT);
		}
		$capacity = $this->dataCodewords($this->version) * 8;
		$bits .= str_repeat('0', min(4, $capacity - strlen($bits)));
		if (strlen($bits) % 8 !== 0)
		{
			$bits .= str_repeat('0', 8 - strlen($bits) % 8);
		}
		$bytes = array_map('bindec', str_split($bits, 8));
		for ($pad = 0xEC; count($bytes) < $capacity / 8; $pad ^= 0xEC ^ 0x11)
		{
			$bytes[] = $pad;
		}

		return $bytes;
	}

	/** @param int[] $data @return int[] */
	private function interleave(array $data): array
	{
		[, $ecLen, $groups] = self::BLOCKS[$this->version];
		$divisor = self::rsDivisor($ecLen);
		$blocks = [];
		$ecs = [];
		$pos = 0;
		foreach ($groups as [$count, $len])
		{
			for ($i = 0; $i < $count; $i++)
			{
				$block = array_slice($data, $pos, $len);
				$pos += $len;
				$blocks[] = $block;
				$ecs[] = self::rsRemainder($block, $divisor);
			}
		}
		$out = [];
		$maxLen = max(array_map('count', $blocks));
		for ($i = 0; $i < $maxLen; $i++)
		{
			foreach ($blocks as $b)
			{
				if (isset($b[$i]))
				{
					$out[] = $b[$i];
				}
			}
		}
		for ($i = 0; $i < $ecLen; $i++)
		{
			foreach ($ecs as $e)
			{
				$out[] = $e[$i];
			}
		}

		return $out;
	}

	private static function gfMul(int $x, int $y): int
	{
		$z = 0;
		for ($i = 7; $i >= 0; $i--)
		{
			$z = (($z << 1) ^ (($z >> 7) * 0x11D)) & 0xFF;
			$z ^= (($y >> $i) & 1) * $x;
		}

		return $z;
	}

	/** @return int[] */
	private static function rsDivisor(int $degree): array
	{
		$result = array_fill(0, $degree, 0);
		$result[$degree - 1] = 1;
		$root = 1;
		for ($i = 0; $i < $degree; $i++)
		{
			for ($j = 0; $j < $degree; $j++)
			{
				$result[$j] = self::gfMul($result[$j], $root);
				if ($j + 1 < $degree)
				{
					$result[$j] ^= $result[$j + 1];
				}
			}
			$root = self::gfMul($root, 0x02);
		}

		return $result;
	}

	/** @param int[] $data @param int[] $divisor @return int[] */
	private static function rsRemainder(array $data, array $divisor): array
	{
		$result = array_fill(0, count($divisor), 0);
		foreach ($data as $b)
		{
			$factor = $b ^ array_shift($result);
			$result[] = 0;
			foreach ($divisor as $i => $coef)
			{
				$result[$i] ^= self::gfMul($coef, $factor);
			}
		}

		return $result;
	}

	private function set(int $x, int $y, bool $dark): void
	{
		$this->modules[$y][$x] = $dark;
		$this->isFunction[$y][$x] = true;
	}

	private function drawFunctionPatterns(): void
	{
		$n = $this->size;
		for ($i = 0; $i < $n; $i++)
		{
			$this->set(6, $i, $i % 2 === 0);
			$this->set($i, 6, $i % 2 === 0);
		}
		foreach ([[3, 3], [$n - 4, 3], [3, $n - 4]] as [$cx, $cy])
		{
			for ($dy = -4; $dy <= 4; $dy++)
			{
				for ($dx = -4; $dx <= 4; $dx++)
				{
					$x = $cx + $dx;
					$y = $cy + $dy;
					if ($x >= 0 && $x < $n && $y >= 0 && $y < $n)
					{
						$d = max(abs($dx), abs($dy));
						$this->set($x, $y, $d !== 2 && $d !== 4);
					}
				}
			}
		}
		$pos = self::ALIGN[$this->version];
		$k = count($pos);
		for ($i = 0; $i < $k; $i++)
		{
			for ($j = 0; $j < $k; $j++)
			{
				if (($i === 0 && $j === 0) || ($i === 0 && $j === $k - 1) || ($i === $k - 1 && $j === 0))
				{
					continue;
				}
				for ($dy = -2; $dy <= 2; $dy++)
				{
					for ($dx = -2; $dx <= 2; $dx++)
					{
						$this->set($pos[$i] + $dx, $pos[$j] + $dy, max(abs($dx), abs($dy)) !== 1);
					}
				}
			}
		}
		$this->drawFormatBits(0); // резервирует место, настоящие биты позже
		if ($this->version >= 7)
		{
			$rem = $this->version;
			for ($i = 0; $i < 12; $i++)
			{
				$rem = ($rem << 1) ^ (($rem >> 11) * 0x1F25);
			}
			$bits = ($this->version << 12) | $rem;
			for ($i = 0; $i < 18; $i++)
			{
				$bit = (($bits >> $i) & 1) === 1;
				$a = $n - 11 + $i % 3;
				$b = intdiv($i, 3);
				$this->set($a, $b, $bit);
				$this->set($b, $a, $bit);
			}
		}
	}

	private function drawFormatBits(int $mask): void
	{
		$data = (0b00 << 3) | $mask; // уровень M = 00
		$rem = $data;
		for ($i = 0; $i < 10; $i++)
		{
			$rem = ($rem << 1) ^ (($rem >> 9) * 0x537);
		}
		$bits = (($data << 10) | $rem) ^ 0x5412;
		$bit = static fn (int $i): bool => (($bits >> $i) & 1) === 1;
		$n = $this->size;

		for ($i = 0; $i <= 5; $i++)
		{
			$this->set(8, $i, $bit($i));
		}
		$this->set(8, 7, $bit(6));
		$this->set(8, 8, $bit(7));
		$this->set(7, 8, $bit(8));
		for ($i = 9; $i < 15; $i++)
		{
			$this->set(14 - $i, 8, $bit($i));
		}
		for ($i = 0; $i < 8; $i++)
		{
			$this->set($n - 1 - $i, 8, $bit($i));
		}
		for ($i = 8; $i < 15; $i++)
		{
			$this->set(8, $n - 15 + $i, $bit($i));
		}
		$this->set(8, $n - 8, true);
	}

	/** @param int[] $data */
	private function drawCodewords(array $data): void
	{
		$n = $this->size;
		$total = count($data) * 8;
		$i = 0;
		for ($right = $n - 1; $right >= 1; $right -= 2)
		{
			if ($right === 6)
			{
				$right = 5;
			}
			for ($vert = 0; $vert < $n; $vert++)
			{
				for ($j = 0; $j < 2; $j++)
				{
					$x = $right - $j;
					$upward = (($right + 1) & 2) === 0;
					$y = $upward ? $n - 1 - $vert : $vert;
					if (!$this->isFunction[$y][$x] && $i < $total)
					{
						$this->modules[$y][$x] = (($data[$i >> 3] >> (7 - ($i & 7))) & 1) === 1;
						$i++;
					}
				}
			}
		}
	}

	private function applyMask(int $mask): void
	{
		$n = $this->size;
		for ($y = 0; $y < $n; $y++)
		{
			for ($x = 0; $x < $n; $x++)
			{
				if ($this->isFunction[$y][$x])
				{
					continue;
				}
				switch ($mask)
				{
					case 0: $inv = ($x + $y) % 2 === 0; break;
					case 1: $inv = $y % 2 === 0; break;
					case 2: $inv = $x % 3 === 0; break;
					case 3: $inv = ($x + $y) % 3 === 0; break;
					case 4: $inv = (intdiv($x, 3) + intdiv($y, 2)) % 2 === 0; break;
					case 5: $inv = $x * $y % 2 + $x * $y % 3 === 0; break;
					case 6: $inv = ($x * $y % 2 + $x * $y % 3) % 2 === 0; break;
					default: $inv = (($x + $y) % 2 + $x * $y % 3) % 2 === 0;
				}
				if ($inv)
				{
					$this->modules[$y][$x] = !$this->modules[$y][$x];
				}
			}
		}
	}

	/** Штраф по правилам стандарта: выбираем маску, с которой код читается надёжнее. */
	private function penalty(): int
	{
		$n = $this->size;
		$m = $this->modules;
		$score = 0;
		$lines = [];
		for ($i = 0; $i < $n; $i++)
		{
			$lines[] = $m[$i];
			$lines[] = array_column($m, $i);
		}
		foreach ($lines as $line)
		{
			$run = 1;
			for ($i = 1; $i <= $n; $i++)
			{
				if ($i < $n && $line[$i] === $line[$i - 1])
				{
					$run++;
					continue;
				}
				if ($run >= 5)
				{
					$score += 3 + $run - 5;
				}
				$run = 1;
			}
			$s = implode('', array_map(static fn ($b) => $b ? '1' : '0', $line));
			$score += 40 * (preg_match_all('/(?=00001011101|10111010000)/', $s));
		}
		$dark = 0;
		for ($y = 0; $y < $n; $y++)
		{
			for ($x = 0; $x < $n; $x++)
			{
				$dark += $m[$y][$x] ? 1 : 0;
				if ($x < $n - 1 && $y < $n - 1
					&& $m[$y][$x] === $m[$y][$x + 1] && $m[$y][$x] === $m[$y + 1][$x] && $m[$y][$x] === $m[$y + 1][$x + 1])
				{
					$score += 3;
				}
			}
		}
		$score += 10 * intdiv(abs($dark * 20 - $n * $n * 10), $n * $n);

		return $score;
	}
}
