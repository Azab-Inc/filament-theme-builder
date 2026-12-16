<?php

namespace App\Http\Controllers;

use App\Support\Sharing\SharePayloadValidator;
use App\Support\Sharing\ShareStore;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

final class ThemeShareController extends Controller
{
    /**
     * Maximum accepted request body: the 256 KiB canonical theme limit plus 1 KiB
     * for the JSON wrapper and optional whitespace.
     */
    public const MAX_REQUEST_BODY_BYTES = 263_168;

    public function store(Request $request, ShareStore $shares): JsonResponse
    {
        $contentLength = $request->headers->get('Content-Length');
        if (is_string($contentLength)
            && preg_match('/^\d+$/', trim($contentLength)) === 1
            && (int) $contentLength > self::MAX_REQUEST_BODY_BYTES) {
            return $this->payloadTooLarge();
        }

        $content = $request->getContent();
        if (strlen($content) > self::MAX_REQUEST_BODY_BYTES) {
            return $this->payloadTooLarge();
        }

        try {
            $payload = json_decode($content, false, 512, JSON_THROW_ON_ERROR);
        } catch (\JsonException) {
            return response()->json(['error' => 'invalid_theme'], 422);
        }

        if (! $payload instanceof \stdClass) {
            return response()->json(['error' => 'invalid_theme'], 422);
        }

        $payloadValues = get_object_vars($payload);
        if (count($payloadValues) !== 1 || ! array_key_exists('theme', $payloadValues)) {
            return response()->json(['error' => 'invalid_theme'], 422);
        }

        $rawTheme = $payloadValues['theme'];
        if (! $rawTheme instanceof \stdClass) {
            return response()->json(['error' => 'invalid_theme'], 422);
        }

        if (SharePayloadValidator::validate($rawTheme) !== null) {
            return response()->json(['error' => 'invalid_theme'], 422);
        }

        try {
            $encodedTheme = json_encode(
                $rawTheme,
                JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR,
            );
        } catch (\JsonException) {
            return response()->json(['error' => 'invalid_theme'], 422);
        }

        try {
            $share = $shares->create($encodedTheme);
        } catch (\Throwable) {
            return response()->json(['error' => 'share_unavailable'], 503);
        }

        $publicId = (string) $share->public_id;

        return response()->json([
            'publicId' => $publicId,
            'path' => '/theme/'.$publicId,
            'expiresAt' => $share->expires_at?->toIso8601String(),
        ], 201);
    }

    private function payloadTooLarge(): JsonResponse
    {
        return response()->json(['error' => 'payload_too_large'], 413);
    }

    public function show(string $publicId, ShareStore $shares): JsonResponse
    {
        try {
            $share = $shares->find($publicId);
        } catch (\Throwable) {
            return response()->json(['error' => 'share_unavailable'], 503);
        }

        if ($share === null) {
            return response()->json(['error' => 'not_found'], 404);
        }

        if ($share->expires_at === null || $share->expires_at->isPast()) {
            return response()->json(['error' => 'expired'], 410);
        }

        try {
            $theme = json_decode((string) $share->theme, false, 512, JSON_THROW_ON_ERROR);
        } catch (\Throwable) {
            return response()->json(['error' => 'share_unavailable'], 503);
        }

        return response()->json([
            'publicId' => (string) $share->public_id,
            'expiresAt' => $share->expires_at->toIso8601String(),
            'theme' => $theme,
        ]);
    }
}
