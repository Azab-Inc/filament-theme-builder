<?php

require '/var/www/html/vendor/autoload.php';

// Replaced by the literal output from the builder exporter.
/* GENERATED_EXPORT_INSERTION_POINT */

\Illuminate\Container\Container::setInstance(new \Illuminate\Container\Container());

echo json_encode([
    'brandName' => $panel->getBrandName(),
    'logoHeight' => $panel->getBrandLogoHeight(),
    'contentWidth' => $panel->getMaxContentWidth()->value,
    'sidebarCollapsible' => $panel->isSidebarCollapsibleOnDesktop(),
    'sidebarFullyCollapsible' => $panel->isSidebarFullyCollapsibleOnDesktop(),
    'topNavigation' => $panel->hasTopNavigation(),
    'topbar' => $panel->hasTopbar(),
], JSON_THROW_ON_ERROR), PHP_EOL;
