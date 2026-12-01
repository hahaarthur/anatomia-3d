# Baixa da Stanford (Lane Medical Library) as fotos escolhidas da Bassett Collection (CC BY-SA 4.0):
# foto em alta (esquerda do par estéreo), desenho numerado e a página com a legenda.
$ids = @(
  '35-4','36-5','4-4','13-1','15-6','49-1','49-3','50-1','50-2','54-1','62-6','72-7','75-3','77-2','84-3',
  '89-2','91-4','92-7','93-6','94-3','95-3','96-7','97-1','98-6','101-1','101-4','102-7','106-1','109-3','100-2',
  '116-3','117-1','119-2','121-4','122-4','123-1','123-3','126-4','126-6','130-6',
  '133-6','135-6','136-5','138-3','139-5','142-6','144-5','144-7','146-2','148-2','149-2','149-5',
  '165-3','169-6','170-3','170-6',
  '179-3','180-2','182-6','183-1','185-5','186-4','189-7','190-5','191-7','193-1','194-4','200-2','202-7',
  '212-1','213-5','216-6'
)
$out = Join-Path $PSScriptRoot 'bassett'
New-Item -ItemType Directory -Force $out | Out-Null
$base = 'https://lane.stanford.edu/elane/public/L254573'
$ProgressPreference = 'SilentlyContinue'
foreach ($id in $ids) {
  $a, $b = $id.Split('-')
  $code = 'LD.B.{0:D4}.{1:D3}' -f [int]($a -replace '\D', ''), [int]$b
  if ($a -match '\D') { $code = 'LD.B.{0:D4}{1}.{2:D3}' -f [int]($a -replace '\D', ''), ($a -replace '\d', ''), [int]$b }
  $jobs = @(
    @("$base/high/${id}_l.jpg", "$out\$id-foto.jpg"),
    @("$base/large/$code.D.jpg", "$out\$id-desenho.jpg"),
    @("https://lane.stanford.edu/biomed-resources/bassett/bassettView.html?bn=$id", "$out\$id.html")
  )
  foreach ($j in $jobs) {
    if (Test-Path $j[1]) { continue }
    try { Invoke-WebRequest -UseBasicParsing -Uri $j[0] -OutFile $j[1] -UserAgent 'anatomia-3d (estudo)' }
    catch { Write-Host "FALHOU $($j[0]): $($_.Exception.Message)" }
    Start-Sleep -Milliseconds 300
  }
}
$n = (Get-ChildItem $out -Filter *-foto.jpg).Count
$mb = [math]::Round(((Get-ChildItem $out | Measure-Object Length -Sum).Sum / 1MB), 1)
Write-Host "fotos: $n de $($ids.Count) | total: $mb MB"
