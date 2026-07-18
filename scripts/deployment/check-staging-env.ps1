<#
.SYNOPSIS
    ColiGo — Vérificateur d'environnement STAGING (PHASE 63).

.DESCRIPTION
    Script EN LECTURE SEULE. Vérifie qu'un fichier d'environnement staging est
    cohérent AVANT déploiement. Il :
      - ne modifie aucun fichier ;
      - ne contacte ni Azure ni Stripe ;
      - ne supprime rien ;
      - masque les secrets à l'affichage.

    Contrôles :
      - NODE_ENV = staging ;
      - variables obligatoires présentes et non vides ;
      - refus de sk_live / clé Stripe non sk_test_ ;
      - refus de STRIPE_WEBHOOK_SECRET vide ou placeholder ;
      - refus de localhost / 127.0.0.1 dans les URLs staging ;
      - NEXT_PUBLIC_API_URL contient /api/v1 ;
      - CORS_ORIGINS contient au moins le web ET l'admin ;
      - aucun placeholder "change_me" résiduel.

.PARAMETER EnvFile
    Chemin du fichier d'environnement à vérifier. Défaut : .env.staging

.EXAMPLE
    powershell -File scripts/deployment/check-staging-env.ps1 -EnvFile .env.staging

.NOTES
    Code de sortie 0 = tout OK. 1 = au moins une erreur bloquante.
#>

param(
    [string]$EnvFile = ".env.staging"
)

$ErrorActionPreference = "Stop"

$script:Errors = 0
$script:Warnings = 0

function Write-Result {
    param(
        [string]$Level,   # OK | WARN | FAIL
        [string]$Message
    )
    if ($Level -eq "OK") {
        Write-Host ("  [OK]   " + $Message) -ForegroundColor Green
    }
    elseif ($Level -eq "WARN") {
        Write-Host ("  [WARN] " + $Message) -ForegroundColor Yellow
        $script:Warnings = $script:Warnings + 1
    }
    else {
        Write-Host ("  [FAIL] " + $Message) -ForegroundColor Red
        $script:Errors = $script:Errors + 1
    }
}

function Mask-Secret {
    param([string]$Value)
    if ([string]::IsNullOrEmpty($Value)) { return "(vide)" }
    if ($Value.Length -le 6) { return "******" }
    return $Value.Substring(0, 4) + "****" + $Value.Substring($Value.Length - 2, 2)
}

# --- Chargement du fichier (lecture seule) --------------------------------
if (-not (Test-Path $EnvFile)) {
    Write-Host ""
    Write-Host ("Fichier introuvable : " + $EnvFile) -ForegroundColor Red
    Write-Host "Astuce : copiez .env.staging.example puis renseignez les valeurs." -ForegroundColor Yellow
    exit 1
}

Write-Host ""
Write-Host ("=== ColiGo — vérification staging : " + $EnvFile + " ===") -ForegroundColor Cyan

$vars = @{}
foreach ($line in (Get-Content $EnvFile)) {
    $trimmed = $line.Trim()
    if ($trimmed -eq "" -or $trimmed.StartsWith("#")) { continue }
    $idx = $trimmed.IndexOf("=")
    if ($idx -lt 1) { continue }
    $key = $trimmed.Substring(0, $idx).Trim()
    $value = $trimmed.Substring($idx + 1).Trim()
    if (($value.StartsWith('"') -and $value.EndsWith('"')) -or `
        ($value.StartsWith("'") -and $value.EndsWith("'"))) {
        if ($value.Length -ge 2) { $value = $value.Substring(1, $value.Length - 2) }
    }
    $vars[$key] = $value
}

function Get-Var {
    param([string]$Name)
    if ($vars.ContainsKey($Name)) { return $vars[$Name] }
    return $null
}

$secretNames = @(
    "DATABASE_URL", "JWT_ACCESS_SECRET", "JWT_REFRESH_SECRET",
    "STRIPE_SECRET_KEY", "STRIPE_WEBHOOK_SECRET", "RESEND_API_KEY",
    "BREVO_API_KEY", "OPENAI_API_KEY", "AZURE_STORAGE_CONNECTION_STRING"
)

# --- 1. NODE_ENV ----------------------------------------------------------
Write-Host ""
Write-Host "1. Environnement" -ForegroundColor Cyan
$nodeEnv = Get-Var "NODE_ENV"
if ($nodeEnv -eq "staging") {
    Write-Result "OK" "NODE_ENV = staging"
}
else {
    Write-Result "FAIL" ("NODE_ENV doit valoir 'staging' (trouvé : '" + $nodeEnv + "')")
}

# --- 2. Variables obligatoires présentes ----------------------------------
Write-Host ""
Write-Host "2. Variables obligatoires" -ForegroundColor Cyan
$required = @(
    "DATABASE_URL", "JWT_ACCESS_SECRET", "CORS_ORIGINS",
    "PUBLIC_WEB_APP_URL", "STRIPE_SECRET_KEY", "STRIPE_WEBHOOK_SECRET",
    "NEXT_PUBLIC_API_URL"
)
foreach ($name in $required) {
    $val = Get-Var $name
    if ([string]::IsNullOrEmpty($val)) {
        Write-Result "FAIL" ($name + " est absent ou vide")
    }
    else {
        if ($secretNames -contains $name) {
            Write-Result "OK" ($name + " présent (" + (Mask-Secret $val) + ")")
        }
        else {
            Write-Result "OK" ($name + " présent")
        }
    }
}

# --- 3. Placeholders change_me résiduels ----------------------------------
Write-Host ""
Write-Host "3. Placeholders" -ForegroundColor Cyan
$placeholderFound = $false
foreach ($key in $vars.Keys) {
    $v = $vars[$key]
    if ($v -match "change_me" -or $v -match "change-me") {
        Write-Result "FAIL" ($key + " contient encore un placeholder 'change_me'")
        $placeholderFound = $true
    }
}
if (-not $placeholderFound) {
    Write-Result "OK" "Aucun placeholder 'change_me' résiduel"
}

# --- 4. Stripe : jamais de live -------------------------------------------
Write-Host ""
Write-Host "4. Stripe (test uniquement)" -ForegroundColor Cyan
$stripeKey = Get-Var "STRIPE_SECRET_KEY"
if ($null -ne $stripeKey -and $stripeKey.StartsWith("sk_live")) {
    Write-Result "FAIL" "STRIPE_SECRET_KEY est une clé LIVE (sk_live) — INTERDIT en staging"
}
elseif ($null -ne $stripeKey -and $stripeKey.StartsWith("sk_test_")) {
    Write-Result "OK" "STRIPE_SECRET_KEY est une clé de test (sk_test_)"
}
else {
    Write-Result "FAIL" "STRIPE_SECRET_KEY doit commencer par sk_test_"
}

$whsec = Get-Var "STRIPE_WEBHOOK_SECRET"
if ([string]::IsNullOrEmpty($whsec)) {
    Write-Result "FAIL" "STRIPE_WEBHOOK_SECRET est vide"
}
elseif ($whsec -eq "whsec_change_me" -or (-not $whsec.StartsWith("whsec_"))) {
    Write-Result "FAIL" "STRIPE_WEBHOOK_SECRET invalide (doit être un whsec_ réel du Dashboard)"
}
else {
    Write-Result "OK" ("STRIPE_WEBHOOK_SECRET présent (" + (Mask-Secret $whsec) + ")")
}

# --- 5. URLs staging : pas de localhost -----------------------------------
Write-Host ""
Write-Host "5. URLs staging" -ForegroundColor Cyan
$urlVars = @(
    "PUBLIC_WEB_APP_URL", "STRIPE_WEB_APP_URL", "PUBLIC_ADMIN_APP_URL",
    "NEXT_PUBLIC_API_URL", "CORS_ORIGINS"
)
foreach ($name in $urlVars) {
    $val = Get-Var $name
    if ([string]::IsNullOrEmpty($val)) { continue }
    if ($val -match "localhost" -or $val -match "127\.0\.0\.1") {
        Write-Result "FAIL" ($name + " contient localhost/127.0.0.1 (interdit en staging)")
    }
    else {
        Write-Result "OK" ($name + " sans localhost")
    }
}

# --- 6. NEXT_PUBLIC_API_URL contient /api/v1 ------------------------------
Write-Host ""
Write-Host "6. Préfixe API" -ForegroundColor Cyan
$apiUrl = Get-Var "NEXT_PUBLIC_API_URL"
if ([string]::IsNullOrEmpty($apiUrl)) {
    Write-Result "FAIL" "NEXT_PUBLIC_API_URL absent"
}
elseif ($apiUrl -match "/api/v1") {
    Write-Result "OK" "NEXT_PUBLIC_API_URL contient /api/v1"
}
else {
    Write-Result "FAIL" "NEXT_PUBLIC_API_URL DOIT contenir /api/v1 (sinon 404 côté front)"
}
if ($null -ne $apiUrl -and $apiUrl.StartsWith("http://")) {
    Write-Result "WARN" "NEXT_PUBLIC_API_URL est en http:// (préférer https en staging)"
}

# --- 7. CORS_ORIGINS contient web + admin ---------------------------------
Write-Host ""
Write-Host "7. CORS" -ForegroundColor Cyan
$cors = Get-Var "CORS_ORIGINS"
if ([string]::IsNullOrEmpty($cors)) {
    Write-Result "FAIL" "CORS_ORIGINS vide (le backend refuse de démarrer en staging)"
}
else {
    $origins = $cors.Split(",") | ForEach-Object { $_.Trim() } | Where-Object { $_ -ne "" }
    if ($origins.Count -lt 2) {
        Write-Result "WARN" ("CORS_ORIGINS ne contient qu'une origine (" + $origins.Count + ") — web ET admin attendus")
    }
    else {
        Write-Result "OK" ("CORS_ORIGINS contient " + $origins.Count + " origines")
    }
    if ($cors -match "\*") {
        Write-Result "FAIL" "CORS_ORIGINS contient un wildcard '*' (interdit)"
    }
    $webUrl = Get-Var "PUBLIC_WEB_APP_URL"
    if ($null -ne $webUrl -and $webUrl -ne "" -and (-not ($cors -match [regex]::Escape($webUrl)))) {
        Write-Result "WARN" "PUBLIC_WEB_APP_URL ne figure pas dans CORS_ORIGINS"
    }
}

# --- Rapport final --------------------------------------------------------
Write-Host ""
Write-Host "=== Rapport ===" -ForegroundColor Cyan
Write-Host ("  Erreurs bloquantes : " + $script:Errors)
Write-Host ("  Avertissements     : " + $script:Warnings)
Write-Host ""

if ($script:Errors -gt 0) {
    Write-Host "RÉSULTAT : NON PRÊT pour le staging (corriger les [FAIL])." -ForegroundColor Red
    exit 1
}
else {
    Write-Host "RÉSULTAT : environnement staging valide." -ForegroundColor Green
    exit 0
}
