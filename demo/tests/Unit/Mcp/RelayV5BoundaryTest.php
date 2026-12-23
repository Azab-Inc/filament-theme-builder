<?php

declare(strict_types=1);

namespace Tests\Unit\Mcp;

use App\Mcp\ThemeRelay\OperationResultValidator;
use App\Mcp\ThemeRelay\RelayImportPreviewValidator;
use PHPUnit\Framework\TestCase;

final class RelayV5BoundaryTest extends TestCase
{
    public function test_v5_import_preview_is_accepted_for_current_output(): void
    {
        self::assertTrue(RelayImportPreviewValidator::valid([
            'sourceVersion' => 5, 'targetVersion' => 5, 'migrationPath' => [5], 'displayName' => 'Current',
            'summary' => [], 'payloadDigest' => str_repeat('a', 64), 'byteLength' => 2,
        ]));
    }

    public function test_v5_export_result_is_accepted_for_current_output(): void
    {
        self::assertTrue(OperationResultValidator::valid('export', [
            'version' => 1, 'filename' => 'filament-theme.json', 'schemaVersion' => 5, 'json' => '{}',
        ]));
    }

    public function test_export_diagnostic_metadata_is_sibling_data_not_import_json(): void
    {
        self::assertTrue(OperationResultValidator::valid('export', [
            'version' => 1, 'filename' => 'filament-theme.json', 'schemaVersion' => 10, 'json' => '{"schemaVersion":10}',
            'borderRead' => [['targetId' => 'table.header']],
        ]));
    }

    public function test_schema_11_export_and_import_preview_are_accepted_while_schema_12_is_rejected(): void
    {
        self::assertTrue(OperationResultValidator::valid('export', [
            'version' => 1, 'filename' => 'filament-theme.json', 'schemaVersion' => 11, 'json' => '{"schemaVersion":11}',
        ]));
        self::assertFalse(OperationResultValidator::valid('export', [
            'version' => 1, 'filename' => 'filament-theme.json', 'schemaVersion' => 12, 'json' => '{"schemaVersion":12}',
        ]));
        self::assertTrue(RelayImportPreviewValidator::valid([
            'sourceVersion' => 10, 'targetVersion' => 11, 'migrationPath' => [10, 11], 'displayName' => 'Current',
            'summary' => [], 'payloadDigest' => str_repeat('a', 64), 'byteLength' => 2,
        ]));
        self::assertFalse(RelayImportPreviewValidator::valid([
            'sourceVersion' => 12, 'targetVersion' => 12, 'migrationPath' => [12], 'displayName' => 'Future',
            'summary' => [], 'payloadDigest' => str_repeat('a', 64), 'byteLength' => 2,
        ]));
    }
}
