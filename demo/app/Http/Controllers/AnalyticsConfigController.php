<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Support\Analytics\ClarityProjectId;
use Illuminate\Http\JsonResponse;

final class AnalyticsConfigController
{
    public function __invoke(): JsonResponse
    {
        $projectId = ClarityProjectId::normalize(config('analytics.clarity_project_id'));

        return response()
            ->json([
                'version' => 1,
                'enabled' => $projectId !== null,
                'projectId' => $projectId,
            ])
            ->header('Cache-Control', 'no-store');
    }
}
