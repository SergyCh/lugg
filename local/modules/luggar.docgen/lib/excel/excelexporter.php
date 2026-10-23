<?php
namespace Luggar\DocGen\Excel;

use PhpOffice\PhpSpreadsheet\Cell\Coordinate;
use PhpOffice\PhpSpreadsheet\Cell\DataType;
use PhpOffice\PhpSpreadsheet\Shared\Date;
use PhpOffice\PhpSpreadsheet\Spreadsheet;
use PhpOffice\PhpSpreadsheet\Style\Alignment;
use PhpOffice\PhpSpreadsheet\Style\Border;
use PhpOffice\PhpSpreadsheet\Style\Fill;
use PhpOffice\PhpSpreadsheet\Writer\Xlsx;

/**
 * Универсальный экспорт таблицы в .xlsx (PhpSpreadsheet). О Битриксе не знает:
 * получает заголовок, описание колонок и строки, возвращает путь к временному файлу.
 *
 * Колонка: ['key', 'label', 'type' => text|id|date|number, 'width' => int, 'sum' => bool].
 * Для типа date строка должна содержать ключ <key>_ymd (Y-m-d); без него значение выводится текстом.
 * Текст всегда записывается как строка, поэтому значение вида «=...» не превращается в формулу.
 */
class ExcelExporter
{
    public static function ensureAvailable(): void
    {
        if (class_exists(Spreadsheet::class)) {
            return;
        }

        $autoload = dirname(__DIR__, 2) . '/vendor/autoload.php';
        if (is_file($autoload)) {
            require_once $autoload;
        }

        if (!class_exists(Spreadsheet::class)) {
            throw new \RuntimeException(
                'Не найдена библиотека phpoffice/phpspreadsheet для Excel. Установите зависимости: '
                . 'выполните composer install в каталоге модуля luggar.docgen или подключите библиотеку через общий Composer портала.'
            );
        }
    }

    /**
     * @param array<int, array> $columns
     * @param array<int, array> $rows
     * @return string путь к временному .xlsx
     */
    public function build(
        string $title,
        string $periodText,
        string $approveText,
        array $columns,
        array $rows): string
    {
        self::ensureAvailable();

        $spreadsheet = new Spreadsheet();
        $sheet = $spreadsheet->getActiveSheet();
        $sheet->setTitle('Реестр');

        $colCount = count($columns);
        $lastCol = Coordinate::stringFromColumnIndex($colCount);

        // --- Строка 1: дата слева + "УТВЕРЖДАЮ" справа ---
        //удаляем буквы и пробелы
        $periodText = preg_replace('/[^0-9.]/', '', $periodText);
        // 1. Дата в левом верхнем углу
        $sheet->setCellValueExplicit('A1', $periodText, DataType::TYPE_STRING);
        $sheet->getStyle('A1')->getAlignment()
            ->setHorizontal(Alignment::HORIZONTAL_LEFT)
            ->setVertical(Alignment::VERTICAL_TOP);

        // 2. "УТВЕРЖДАЮ" в правом верхнем углу
		//    Резервируем под него последние 3 колонки (можно 4 — подберите под ширину)
		$approveStartCol = Coordinate::stringFromColumnIndex(max(1, $colCount - 2)); // например, "F", если всего 8 колонок
		$approveRange    = $approveStartCol . '1:' . $lastCol . '1';

		if(strlen($approveText) == 0){
		    $approveText = "УТВЕРЖДАЮ\nГенеральный директор\nА.С.Клоков\n________________________";
        }
        else{
            $approveText = str_replace('\n', "\n", $approveText);
        }
		$sheet->setCellValueExplicit($approveStartCol . '1', $approveText, DataType::TYPE_STRING);
		$sheet->mergeCells($approveRange);
		$sheet->getStyle($approveStartCol . '1')->getAlignment()
			->setHorizontal(Alignment::HORIZONTAL_RIGHT)
			->setVertical(Alignment::VERTICAL_TOP)
			->setWrapText(true);
		$sheet->getStyle($approveStartCol . '1')->getFont()->setSize(10);

		// Высота строки 1, чтобы поместился 4-строчный блок
		$sheet->getRowDimension(1)->setRowHeight(70);

		// --- Строка 2: заголовок по центру объединённой области ---
		$sheet->setCellValueExplicit('A2', $title, DataType::TYPE_STRING);
		$sheet->mergeCells('A2:' . $lastCol . '2');
		$sheet->getStyle('A2')->getFont()->setBold(true)->setSize(14);
		$sheet->getStyle('A2')->getAlignment()
			->setHorizontal(Alignment::HORIZONTAL_CENTER)
			->setVertical(Alignment::VERTICAL_CENTER)
			->setWrapText(true);
		$sheet->getRowDimension(2)->setRowHeight(24);


        // Заголовок документа
       /* $sheet->setCellValueExplicit('A1', $title, DataType::TYPE_STRING);
        $sheet->mergeCells('A1:' . $lastCol . '1');
        $sheet->getStyle('A1')->getFont()->setBold(true)->setSize(14);*/

        // Шапка таблицы
        $headerRow = 3;
        foreach ($columns as $i => $column) {
            $coord = Coordinate::stringFromColumnIndex($i + 1) . $headerRow;
            $sheet->setCellValueExplicit($coord, (string)$column['label'], DataType::TYPE_STRING);
        }
        $headerRange = 'A' . $headerRow . ':' . $lastCol . $headerRow;
        $sheet->getStyle($headerRange)->getFont()->setBold(true);
        $sheet->getStyle($headerRange)->getFill()->setFillType(Fill::FILL_SOLID)->getStartColor()->setRGB('E6EEF8');
        $sheet->getStyle($headerRange)->getAlignment()
            ->setHorizontal(Alignment::HORIZONTAL_CENTER)
            ->setVertical(Alignment::VERTICAL_CENTER)
            ->setWrapText(true);

        // Данные
        $rowNum = $headerRow + 1;
        $firstDataRow = $rowNum;
        $totals = [];

        foreach ($rows as $row) {
            foreach ($columns as $i => $column) {
                $coord = Coordinate::stringFromColumnIndex($i + 1) . $rowNum;
                $key = (string)$column['key'];
                $type = (string)($column['type'] ?? 'text');
                $value = $row[$key] ?? null;

                if ($type === 'number') {
                    $sheet->setCellValueExplicit($coord, (float)$value, DataType::TYPE_NUMERIC);
                    $sheet->getStyle($coord)->getNumberFormat()->setFormatCode('#,##0.00');
                } elseif ($type === 'id') {
                    $sheet->setCellValueExplicit($coord, (int)$value, DataType::TYPE_NUMERIC);
                    $sheet->getStyle($coord)->getNumberFormat()->setFormatCode('0');
                } elseif ($type === 'date' && !empty($row[$key . '_ymd'])) {
                    $date = new \DateTime($row[$key . '_ymd'] . ' 00:00:00', new \DateTimeZone('UTC'));
                    $sheet->setCellValueExplicit($coord, Date::PHPToExcel($date), DataType::TYPE_NUMERIC);
                    $sheet->getStyle($coord)->getNumberFormat()->setFormatCode('DD.MM.YYYY');
                    $sheet->getStyle($coord)->getAlignment()->setHorizontal(Alignment::HORIZONTAL_CENTER);
                } else {
                    $sheet->setCellValueExplicit($coord, (string)$value, DataType::TYPE_STRING);
                }

                if (!empty($column['sum'])) {
                    $totals[$i] = ($totals[$i] ?? 0.0) + (float)$value;
                }
            }
            $rowNum++;
        }
        $lastDataRow = $rowNum - 1;

        // Итоговая строка
        if ($totals) {
            $sheet->setCellValueExplicit('A' . $rowNum, 'Итого:', DataType::TYPE_STRING);
            foreach ($totals as $i => $sum) {
                $coord = Coordinate::stringFromColumnIndex($i + 1) . $rowNum;
                $sheet->setCellValueExplicit($coord, round($sum, 2), DataType::TYPE_NUMERIC);
                $sheet->getStyle($coord)->getNumberFormat()->setFormatCode('#,##0.00');
            }
            $sheet->getStyle('A' . $rowNum . ':' . $lastCol . $rowNum)->getFont()->setBold(true);
            $lastRow = $rowNum;
        } else {
            $lastRow = $lastDataRow;
        }

        // Оформление
        $tableRange = 'A' . $headerRow . ':' . $lastCol . $lastRow;
        $sheet->getStyle($tableRange)->getBorders()->getAllBorders()->setBorderStyle(Border::BORDER_THIN);
        $sheet->getStyle('A' . $firstDataRow . ':' . $lastCol . $lastRow)->getAlignment()
            ->setVertical(Alignment::VERTICAL_TOP)
            ->setWrapText(true);

        foreach ($columns as $i => $column) {
            $sheet->getColumnDimension(Coordinate::stringFromColumnIndex($i + 1))
                ->setWidth((float)($column['width'] ?? 18));
        }

        $sheet->freezePane('A' . ($headerRow + 1));
        if ($lastDataRow >= $firstDataRow) {
            $sheet->setAutoFilter('A' . $headerRow . ':' . $lastCol . $lastDataRow);
        }

        $tmp = sys_get_temp_dir() . '/' . uniqid('registry_', true) . '.xlsx';
        (new Xlsx($spreadsheet))->save($tmp);
        $spreadsheet->disconnectWorksheets();

        return $tmp;
    }
}
