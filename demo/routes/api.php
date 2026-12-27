<?php

use App\Http\Controllers\AnalyticsConfigController;
use App\Http\Controllers\PanelBrandingUploadController;
use App\Http\Controllers\ThemeShareController;
use Illuminate\Support\Facades\Route;

Route::get('/health', fn () => response()->json(['status' => 'ok']));
Route::get('/analytics-config', AnalyticsConfigController::class);
Route::post('/shares', [ThemeShareController::class, 'store']);
Route::get('/shares/{publicId}', [ThemeShareController::class, 'show'])->where('publicId', '[a-f0-9]{32}');
Route::post('/branding-assets', [PanelBrandingUploadController::class, 'store']);
Route::get('/branding-assets/{reference}', [PanelBrandingUploadController::class, 'show'])->where('reference', '[a-f0-9]{64}/[a-f0-9]{40}\\.(jpg|jpeg|png|webp)');
