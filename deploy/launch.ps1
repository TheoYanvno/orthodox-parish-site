<#
.SYNOPSIS
  Creates the parish server on Amazon Lightsail ($5 a month) and starts it. Run it when the first parish signs up.

.DESCRIPTION
  Needs the AWS CLI (https://aws.amazon.com/cli/), set up once with `aws configure` using your own AWS keys.
  It creates a Ubuntu server, gives it a fixed IP address, opens the web ports, turns on daily snapshots
  (backups), and runs deploy/cloud-init.sh on it, which installs and starts the server with HTTPS.
  Nothing here creates an AWS account or stores your password: you do that yourself.

.EXAMPLE
  .\deploy\launch.ps1 -ApiDomain api.parishsites.org
  .\deploy\launch.ps1 -ApiDomain api.parishsites.org -DatabaseUrl "postgresql://user:pass@host/db" -SmtpHost email-smtp.us-east-1.amazonaws.com -SmtpUser AKIA... -SmtpPassword ... -MailFrom "Parish Sites <no-reply@parishsites.org>"
#>
param(
  [Parameter(Mandatory = $true)][string]$ApiDomain,
  [string]$Name = "parish-server",
  [string]$Region = "us-east-1",
  [string]$Zone = "us-east-1a",
  [string]$Bundle = "nano_3_0",          # the $5-a-month size
  [string]$Repo = "https://github.com/TheoYanvno/orthodox-parish-site.git",
  [string]$Branch = "main",
  [string]$DatabaseUrl = "",              # empty: a SQLite file on the server, backed up by snapshots
  [string]$SmtpHost = "", [string]$SmtpUser = "", [string]$SmtpPassword = "", [string]$MailFrom = "",
  [string]$TurnstileSecret = ""
)
$ErrorActionPreference = "Stop"
if (-not (Get-Command aws -ErrorAction SilentlyContinue)) { throw "Install the AWS CLI first: https://aws.amazon.com/cli/ then run 'aws configure'." }

$script = Get-Content -Raw (Join-Path $PSScriptRoot "cloud-init.sh")
$fill = @{ "__API_DOMAIN__" = $ApiDomain; "__REPO__" = $Repo; "__BRANCH__" = $Branch; "__DATABASE_URL__" = $DatabaseUrl;
           "__SMTP_HOST__" = $SmtpHost; "__SMTP_USER__" = $SmtpUser; "__SMTP_PASSWORD__" = $SmtpPassword;
           "__MAIL_FROM__" = $MailFrom; "__TURNSTILE_SECRET__" = $TurnstileSecret }
foreach ($k in $fill.Keys) { $script = $script.Replace($k, $fill[$k]) }
$file = Join-Path $env:TEMP "parish-cloud-init.sh"
[IO.File]::WriteAllText($file, $script.Replace("`r`n", "`n"))

Write-Host "Creating $Name in $Zone ($Bundle)..."
aws lightsail create-instances --region $Region --instance-names $Name --availability-zone $Zone `
  --blueprint-id ubuntu_24_04 --bundle-id $Bundle --user-data "file://$file" | Out-Null
Remove-Item $file

Write-Host "Waiting for it to start..."
do { Start-Sleep 10; $state = aws lightsail get-instance-state --region $Region --instance-name $Name --query "state.name" --output text } while ($state -ne "running")

aws lightsail allocate-static-ip --region $Region --static-ip-name "$Name-ip" | Out-Null
aws lightsail attach-static-ip --region $Region --static-ip-name "$Name-ip" --instance-name $Name | Out-Null
aws lightsail open-instance-public-ports --region $Region --instance-name $Name --port-info "fromPort=443,toPort=443,protocol=TCP" | Out-Null
aws lightsail open-instance-public-ports --region $Region --instance-name $Name --port-info "fromPort=80,toPort=80,protocol=TCP" | Out-Null
aws lightsail enable-add-on --region $Region --resource-name $Name --add-on-request "addOnType=AutoSnapshot,autoSnapshotAddOnRequest={snapshotTimeOfDay=07:00}" | Out-Null
$ip = aws lightsail get-static-ip --region $Region --static-ip-name "$Name-ip" --query "staticIp.ipAddress" --output text

Write-Host ""
Write-Host "Done. The server is setting itself up (about 5 minutes)."
Write-Host "1. At your domain registrar, add an A record: $ApiDomain -> $ip"
Write-Host "2. Check it: https://$ApiDomain/api/health should say {""ok"": true} (HTTPS starts once the A record works)."
Write-Host "3. Add the first parish and its rector, from the Lightsail browser terminal (Connect using SSH):"
Write-Host "     sudo parish-admin add-parish st-example ""St. Example Orthodox Church"" ""St. Example"" https://stexample.org"
Write-Host "     sudo parish-admin add-account st-example frjohn ""Fr. John Smith"" rector 1970-01-01"
Write-Host "4. In that parish's src/data/parish.json, set ""api"": ""https://$ApiDomain"" and ""slug"": ""st-example"", then build and publish its site."
