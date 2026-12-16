<?php

namespace App\Support\Sharing;

use App\Models\Share;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\Config;
use Illuminate\Support\Facades\DB;

final class ShareStore
{
    private const CONNECTION = 'shares';

    public function create(string $theme): Share
    {
        $this->configure();

        return Share::on(self::CONNECTION)->create([
            'public_id' => bin2hex(random_bytes(16)),
            'theme' => $theme,
            'expires_at' => now()->addDays(5),
        ]);
    }

    public function find(string $publicId): ?Share
    {
        $this->configure();

        return Share::on(self::CONNECTION)->where('public_id', $publicId)->first();
    }

    private function configure(): void
    {
        $database = (string) config('maintenance.shares_database');

        if ($database !== ':memory:') {
            $directory = dirname($database);
            if (! is_dir($directory) && ! mkdir($directory, 0775, true) && ! is_dir($directory)) {
                throw new \RuntimeException('Unable to create the share database directory.');
            }
            if (! is_file($database) && ! touch($database)) {
                throw new \RuntimeException('Unable to create the share database file.');
            }
        }

        Config::set('database.connections.'.self::CONNECTION, [
            'driver' => 'sqlite',
            'database' => $database,
        ]);
        DB::purge(self::CONNECTION);

        $connection = DB::connection(self::CONNECTION);
        $connection->statement(
            'CREATE TABLE IF NOT EXISTS "shares" ('
            .'"id" integer primary key autoincrement not null, '
            .'"public_id" varchar not null, '
            .'"theme" text not null, '
            .'"expires_at" datetime not null)',
        );
        $connection->statement(
            'CREATE UNIQUE INDEX IF NOT EXISTS "shares_public_id_unique" ON "shares" ("public_id")',
        );

        if (! self::hasThemeColumn()) {
            try {
                $connection->statement('ALTER TABLE "shares" ADD COLUMN "theme" text');
            } catch (QueryException $exception) {
                if (! self::hasThemeColumn()) {
                    throw $exception;
                }
            }
        }
    }

    /** @phpstan-impure */
    private static function hasThemeColumn(): bool
    {
        foreach (DB::connection(self::CONNECTION)->select('PRAGMA table_info("shares")') as $column) {
            $row = (array) $column;
            if (($row['name'] ?? null) === 'theme') {
                return true;
            }
        }

        return false;
    }
}
