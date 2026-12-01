# Junta os dados das peças (bassett-en.json) com as traduções (pt-*.json) em pecas/pecas.json, o arquivo que o app lê.
# Confere se cada legenda traduzida tem o mesmo número de itens que a original.
$dir = Join-Path (Split-Path $PSScriptRoot) 'pecas'
$en = Get-Content (Join-Path $dir 'bassett-en.json') -Raw -Encoding UTF8 | ConvertFrom-Json
$pt = @{}
foreach ($f in Get-ChildItem $dir -Filter 'pt-*.json') {
  $j = Get-Content $f.FullName -Raw -Encoding UTF8 | ConvertFrom-Json
  foreach ($p in $j.PSObject.Properties) { $pt[$p.Name] = $p.Value }
}
$ids = . (Join-Path $PSScriptRoot 'pecas-ordem.ps1')
$out = New-Object System.Collections.ArrayList
$faltam = @(); $erros = @()
foreach ($id in $ids) {
  $e = $en.$id; $e.itens = @($e.itens | ? { -not $_.StartsWith('[') })  # notas da fonte entre colchetes não são estruturas
  $t = $pt[$id]
  if (-not $t) { $faltam += $id; $t = $e }
  else { $t.itens = @($t.itens | ? { -not $_.StartsWith('[') }) }
  if ($t -ne $e -and $t.itens.Count -ne $e.itens.Count) { $erros += "$id ($($t.itens.Count) x $($e.itens.Count))"; $t = $e }
  [void]$out.Add([ordered]@{ id = $id; regiao = $e.regiao; titulo = $t.titulo; sub = $t.sub; itens = @($t.itens); foto = @($e.foto) })
}
$json = ConvertTo-Json -InputObject $out.ToArray() -Depth 5 -Compress
[IO.File]::WriteAllText((Join-Path $dir 'pecas.json'), $json, (New-Object Text.UTF8Encoding $false))
"peças: $($out.Count) | sem tradução: $($faltam -join ', ') | contagem diferente: $($erros -join ', ')"
